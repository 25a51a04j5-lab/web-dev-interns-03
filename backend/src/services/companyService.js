const AppError = require('../utils/AppError');
const companyRepository = require('../repositories/companyRepository');

function companyIdFor(actor) {
  if (actor?.role !== 'ADMIN') throw AppError.forbidden();
  if (!Number.isInteger(Number(actor.companyId)) || Number(actor.companyId) <= 0) {
    throw AppError.forbidden('Administrator must belong to a company');
  }
  return Number(actor.companyId);
}

async function getCompany(actor) {
  const company = await companyRepository.findById(companyIdFor(actor));
  if (!company) throw AppError.notFound('Company not found');
  return company;
}

async function updateCompany(data, actor) {
  const id = companyIdFor(actor);
  if (typeof data.name !== 'string' || data.name.trim().length < 2 || data.name.trim().length > 160) {
    throw AppError.badRequest('Company name must be between 2 and 160 characters');
  }
  const website = data.website?.trim() || null;
  if (website) {
    let url;
    try {
      url = new URL(website);
    } catch {
      throw AppError.badRequest('Company website must be a valid HTTP or HTTPS URL');
    }
    if (!['http:', 'https:'].includes(url.protocol) || website.length > 255) {
      throw AppError.badRequest('Company website must be a valid HTTP or HTTPS URL');
    }
  }
  if (data.description !== undefined && data.description !== null
    && (typeof data.description !== 'string' || data.description.length > 10000)) {
    throw AppError.badRequest('Company description must be 10000 characters or fewer');
  }
  const company = await companyRepository.update(id, {
    name: data.name.trim(),
    website,
    description: data.description?.trim() || null,
  });
  if (!company) throw AppError.notFound('Company not found');
  return company;
}

module.exports = { getCompany, updateCompany };
