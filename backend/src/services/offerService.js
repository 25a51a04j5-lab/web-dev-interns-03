const AppError = require('../utils/AppError');
const offerRepository = require('../repositories/offerRepository');
const applicationService = require('./applicationService');
const activityLogService = require('./activityLogService');
const notificationService = require('./notificationService');

async function createOffer(applicationId, data, actor) {
  const application = await applicationService.getVisible(applicationId, actor);
  if (application.stage !== 'SELECTED') {
    throw AppError.conflict('Offers can only be created for selected applications');
  }
  if (!data.salary || Number(data.salary) <= 0 || !data.joiningDate || !data.expiresAt) {
    throw AppError.badRequest('A valid salary, joining date and expiry date are required');
  }
  const details = await applicationService.getOfferDetails(applicationId, actor);
  const templateSnapshot = {
    companyName: details.company_name,
    jobTitle: details.job_title,
    candidateName: details.candidate_name,
    salary: Number(data.salary),
    currency: data.currency || 'INR',
    joiningDate: data.joiningDate,
    expiresAt: data.expiresAt,
  };
  const offer = await offerRepository.create({
    applicationId,
    createdBy: actor.id,
    salary: data.salary,
    currency: data.currency || 'INR',
    joiningDate: data.joiningDate,
    expiresAt: data.expiresAt,
    details: templateSnapshot,
  });
  await activityLogService.logActivity(actor, 'OFFER_CREATED',
    { type: 'OFFER', id: offer.id }, { applicationId });
  return offer;
}

async function getVisibleOffer(id, actor) {
  const offer = await offerRepository.findById(id);
  if (!offer) throw AppError.notFound('Offer not found');

  await applicationService.getVisible(offer.application_id, actor);
  return offer;
}

async function issueOffer(id, actor) {
  const offer = await getVisibleOffer(id, actor);
  const application = await applicationService.getVisible(offer.application_id, actor);

  if (application.stage !== 'SELECTED') {
    throw AppError.conflict('Application must be SELECTED before issuing an offer');
  }

  const updated = await offerRepository.updateStatus(id, 'ISSUED');
  if (!updated) throw AppError.conflict('Offer is not in DRAFT status');

  await applicationService.changeStage(offer.application_id, 'OFFERED', actor);

  await activityLogService.logActivity(actor, 'OFFER_ISSUED',
    { type: 'OFFER', id }, { applicationId: offer.application_id });
  await notificationService.notify('OFFER_ISSUED', { recipientId: application.candidate_id || application.candidateId, jobTitle: offer.template_snapshot?.jobTitle }).catch(() => null);

  return updated;
}

async function getOffer(id, actor) {
  const offer = await getVisibleOffer(id, actor);

  if (actor.role === 'CANDIDATE' && !['ISSUED', 'ACCEPTED', 'DECLINED'].includes(offer.status)) {
    throw AppError.notFound('Offer not found');
  }

  return offer;
}

async function getOffersByApplication(applicationId, actor) {
  await applicationService.getVisible(applicationId, actor);

  const offers = await offerRepository.findByApplicationId(applicationId);

  return actor.role === 'CANDIDATE'
    ? offers.filter((offer) => ['ISSUED', 'ACCEPTED', 'DECLINED'].includes(offer.status))
    : offers;
}

async function respondToOffer(id, status, actor, responseNote) {
  if (actor?.role !== 'CANDIDATE') throw AppError.forbidden('Only candidates can respond to offers');
  if (!['ACCEPTED', 'DECLINED'].includes(status)) {
    throw AppError.badRequest('Response must be ACCEPTED or DECLINED');
  }
  if (responseNote !== undefined && responseNote !== null
    && (typeof responseNote !== 'string' || responseNote.length > 2000)) {
    throw AppError.badRequest('Response note must be 2000 characters or fewer');
  }

  const offer = await getVisibleOffer(id, actor);

  if (offer.status !== 'ISSUED') {
    throw AppError.conflict('Only issued offers can be accepted or declined');
  }

  const updated = await offerRepository.updateStatus(id, status, responseNote?.trim() || null);
  if (!updated) throw AppError.conflict('Offer response could not be saved');

  await activityLogService.logActivity(actor,
    status === 'ACCEPTED' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED',
    { type: 'OFFER', id },
    { applicationId: offer.application_id });
  await notificationService.notify(status === 'ACCEPTED' ? 'OFFER_ACCEPTED' : 'OFFER_DECLINED', { recipientId: offer.issued_by, jobTitle: offer.template_snapshot?.jobTitle }).catch(() => null);

  return updated;
}

module.exports = {
  createOffer,
  issueOffer,
  getOffer,
  getOffersByApplication,
  respondToOffer,
};




