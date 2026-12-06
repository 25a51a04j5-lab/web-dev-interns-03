jest.mock('../src/repositories/companyRepository', () => ({
  findById: jest.fn(),
  update: jest.fn(),
}));

const companyRepository = require('../src/repositories/companyRepository');
const service = require('../src/services/companyService');

beforeEach(() => jest.clearAllMocks());

describe('Company configuration', () => {
  test('returns only the authenticated administrator company', async () => {
    companyRepository.findById.mockResolvedValue({ id: 4, name: 'Northstar' });
    await expect(service.getCompany({ id: 2, role: 'ADMIN', companyId: 4 }))
      .resolves.toMatchObject({ id: 4, name: 'Northstar' });
    expect(companyRepository.findById).toHaveBeenCalledWith(4);
  });

  test('updates validated company profile fields', async () => {
    companyRepository.update.mockResolvedValue({
      id: 4,
      name: 'Northstar Labs',
      website: 'https://northstar.example.test',
      description: 'Recruitment workspace',
    });
    await expect(service.updateCompany({
      name: ' Northstar Labs ',
      website: 'https://northstar.example.test',
      description: ' Recruitment workspace ',
    }, { id: 2, role: 'ADMIN', companyId: 4 })).resolves.toMatchObject({
      name: 'Northstar Labs',
      website: 'https://northstar.example.test',
    });
    expect(companyRepository.update).toHaveBeenCalledWith(4, {
      name: 'Northstar Labs',
      website: 'https://northstar.example.test',
      description: 'Recruitment workspace',
    });
  });

  test('rejects non-admin access and invalid websites', async () => {
    await expect(service.getCompany({ role: 'HR', companyId: 4 })).rejects.toMatchObject({ status: 403 });
    await expect(service.updateCompany({
      name: 'Northstar',
      website: 'javascript:alert(1)',
    }, { role: 'ADMIN', companyId: 4 })).rejects.toMatchObject({ status: 400 });
    expect(companyRepository.update).not.toHaveBeenCalled();
  });
});
