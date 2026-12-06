jest.mock('../src/repositories/offerRepository', () => ({
  create: jest.fn(),
  findById: jest.fn(),
  findByApplicationId: jest.fn(),
  updateStatus: jest.fn(),
}));
jest.mock('../src/services/applicationService', () => ({
  getVisible: jest.fn(),
  getOfferDetails: jest.fn(),
  changeStage: jest.fn(),
}));
jest.mock('../src/services/activityLogService', () => ({
  logActivity: jest.fn(),
}));
const offerRepository = require('../src/repositories/offerRepository');
const applicationService = require('../src/services/applicationService');
const activityLogService = require('../src/services/activityLogService');
const service = require('../src/services/offerService');
const actor = { id: 2, role: 'HR' };
beforeEach(() => jest.clearAllMocks());
describe('Offer service', () => {
  test('creates offer with trusted template snapshot', async () => {
    applicationService.getVisible.mockResolvedValue({ id: 5, stage: 'SELECTED' });
    applicationService.getOfferDetails.mockResolvedValue({
      company_name: 'Qveto', job_title: 'Developer', candidate_name: 'Casey',
    });
    offerRepository.create.mockImplementation(async data => ({ id: 9, ...data }));
    const result = await service.createOffer(5, {
      salary: 50000, joiningDate: '2027-01-10', expiresAt: '2027-01-05',
      companyName: 'Fake Company', candidateName: 'Fake Candidate',
    }, actor);
    expect(result.details).toMatchObject({
      companyName: 'Qveto', jobTitle: 'Developer', candidateName: 'Casey',
      salary: 50000,
    });
    expect(result.details.companyName).not.toBe('Fake Company');
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });
  test('rejects offer creation before selection', async () => {
    applicationService.getVisible.mockResolvedValue({ id: 5, stage: 'INTERVIEW' });
    await expect(service.createOffer(5, {
      salary: 50000, joiningDate: '2027-01-10', expiresAt: '2027-01-05',
    }, actor)).rejects.toMatchObject({ status: 409 });
    expect(offerRepository.create).not.toHaveBeenCalled();
  });
  test('candidate can view own issued and responded offers', async () => {
    const candidate = { id: 7, role: 'CANDIDATE' };
    applicationService.getVisible.mockResolvedValue({ id: 5, stage: 'OFFERED' });
    offerRepository.findById.mockResolvedValue({
      id: 9, application_id: 5, status: 'ACCEPTED',
    });
    await expect(service.getOffer(9, candidate)).resolves.toMatchObject({ status: 'ACCEPTED' });
  });
});


describe('Offer issue and response workflow', () => {
  test('issues a draft offer and moves application to OFFERED', async () => {
    const draft = { id: 9, application_id: 5, status: 'DRAFT' };
    applicationService.getVisible.mockResolvedValue({ id: 5, stage: 'SELECTED' });
    offerRepository.findById.mockResolvedValue(draft);
    offerRepository.updateStatus.mockResolvedValue({ ...draft, status: 'ISSUED' });
    const result = await service.issueOffer(9, actor);
    expect(result.status).toBe('ISSUED');
    expect(applicationService.changeStage).toHaveBeenCalledWith(5, 'OFFERED', actor);
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });

  test('accepts an issued offer and records activity', async () => {
    const candidate = { id: 7, role: 'CANDIDATE' };
    applicationService.getVisible.mockResolvedValue({ id: 5, stage: 'OFFERED' });
    offerRepository.findById.mockResolvedValue({
      id: 9, application_id: 5, status: 'ISSUED',
    });
    offerRepository.updateStatus.mockResolvedValue({ id: 9, status: 'ACCEPTED' });
    const result = await service.respondToOffer(
      9, 'ACCEPTED', candidate, 'Thank you. I accept.'
    );
    expect(result.status).toBe('ACCEPTED');
    expect(offerRepository.updateStatus).toHaveBeenCalledWith(
      9, 'ACCEPTED', 'Thank you. I accept.'
    );
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });

  test('rejects response notes longer than 2000 characters', async () => {
    const candidate = { id: 7, role: 'CANDIDATE' };
    await expect(service.respondToOffer(9, 'ACCEPTED', candidate, 'x'.repeat(2001)))
      .rejects.toMatchObject({ status: 400 });
    expect(offerRepository.updateStatus).not.toHaveBeenCalled();
  });
});
