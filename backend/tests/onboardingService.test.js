jest.mock('../src/services/applicationService', () => ({
  getVisible: jest.fn(),
}));
jest.mock('../src/repositories/offerRepository', () => ({
  findByApplicationId: jest.fn(),
}));
jest.mock('../src/repositories/onboardingRepository', () => ({
  create: jest.fn(),
  findById: jest.fn(),
  listByApplication: jest.fn(),
  update: jest.fn(),
  complete: jest.fn(),
  _reset: jest.fn(),
}));

const applicationService = require('../src/services/applicationService');
const offerRepository = require('../src/repositories/offerRepository');
const onboardingRepository = require('../src/repositories/onboardingRepository');
const service = require('../src/services/onboardingService');

const hr = { id: 2, role: 'HR', companyId: 1 };
const candidate = { id: 7, role: 'CANDIDATE' };

beforeEach(() => {
  jest.clearAllMocks();
  applicationService.getVisible.mockResolvedValue({ id: 12, stage: 'OFFERED', candidateId: 7 });
  offerRepository.findByApplicationId.mockResolvedValue([{ status: 'ACCEPTED' }]);
});

describe('Onboarding task workflow', () => {
  test('creates a validated task only after an offer is accepted', async () => {
    onboardingRepository.create.mockImplementation(async (data) => ({ id: 30, ...data }));
    const result = await service.createTask(12, {
      title: '  Verify identity  ',
      description: '  Upload required identification  ',
      dueAt: '2035-01-15T00:00:00Z',
    }, hr);

    expect(result).toMatchObject({
      id: 30,
      applicationId: 12,
      title: 'Verify identity',
      description: 'Upload required identification',
      createdBy: 2,
    });
    expect(offerRepository.findByApplicationId).toHaveBeenCalledWith(12);
  });

  test('rejects task creation before the candidate accepts the offer', async () => {
    offerRepository.findByApplicationId.mockResolvedValue([{ status: 'ISSUED' }]);
    await expect(service.createTask(12, { title: 'Verify identity' }, hr))
      .rejects.toMatchObject({ status: 409 });
    expect(onboardingRepository.create).not.toHaveBeenCalled();
  });

  test('only the owning candidate can complete a task, once', async () => {
    onboardingRepository.findById.mockResolvedValue({
      id: 30,
      applicationId: 12,
      completedAt: null,
    });
    onboardingRepository.complete.mockResolvedValue({
      id: 30,
      completedAt: '2035-01-15T10:00:00Z',
      completedBy: candidate.id,
    });

    await expect(service.completeTask(30, candidate)).resolves.toMatchObject({
      completedBy: candidate.id,
    });
    expect(applicationService.getVisible).toHaveBeenCalledWith(12, candidate);

    applicationService.getVisible.mockRejectedValueOnce({ status: 404, message: 'Not found' });
    await expect(service.completeTask(30, { ...candidate, id: 8 })).rejects.toMatchObject({ status: 404 });
  });

  test('rejects completed task updates and validates task fields', async () => {
    onboardingRepository.findById.mockResolvedValue({
      id: 30,
      applicationId: 12,
      completedAt: '2035-01-15T10:00:00Z',
    });
    await expect(service.updateTask(30, { title: 'Updated title' }, hr))
      .rejects.toMatchObject({ status: 409 });
    await expect(service.createTask(12, { title: 'x' }, hr))
      .rejects.toMatchObject({ status: 400 });
  });

  test('prevents candidates from creating onboarding tasks', async () => {
    await expect(service.createTask(12, { title: 'Verify identity' }, candidate))
      .rejects.toMatchObject({ status: 403 });
    expect(onboardingRepository.create).not.toHaveBeenCalled();
  });
});
