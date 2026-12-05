const AppError = require('../utils/AppError');
const applicationService = require('./applicationService');
const offerRepository = require('../repositories/offerRepository');
const onboardingRepository = require('../repositories/onboardingRepository');

function isStaff(actor) {
  return actor?.role === 'ADMIN' || actor?.role === 'HR';
}

async function requireAcceptedOffer(applicationId) {
  const offers = await offerRepository.findByApplicationId(applicationId);
  if (!offers.some((offer) => offer.status === 'ACCEPTED')) {
    throw AppError.conflict('Onboarding tasks are available after an offer is accepted');
  }
}

function validateTask(data) {
  if (typeof data.title !== 'string' || data.title.trim().length < 2 || data.title.trim().length > 180) {
    throw AppError.badRequest('Task title must be between 2 and 180 characters');
  }
  if (data.description !== undefined && data.description !== null
    && (typeof data.description !== 'string' || data.description.length > 5000)) {
    throw AppError.badRequest('Task description must be 5000 characters or fewer');
  }
  if (data.dueAt !== undefined && data.dueAt !== null && data.dueAt !== '') {
    const dueAt = new Date(data.dueAt);
    if (Number.isNaN(dueAt.getTime())) throw AppError.badRequest('Task due date must be a valid date');
    return { title: data.title.trim(), description: data.description?.trim() || null, dueAt };
  }
  return { title: data.title.trim(), description: data.description?.trim() || null, dueAt: null };
}

async function listTasks(applicationId, actor) {
  await applicationService.getVisible(applicationId, actor);
  return onboardingRepository.listByApplication(applicationId);
}

async function createTask(applicationId, data, actor) {
  if (!isStaff(actor)) throw AppError.forbidden();
  await applicationService.getVisible(applicationId, actor);
  await requireAcceptedOffer(applicationId);
  const task = validateTask(data);
  return onboardingRepository.create({
    applicationId,
    ...task,
    createdBy: actor.id,
  });
}

async function getVisibleTask(id, actor) {
  const task = await onboardingRepository.findById(id);
  if (!task) throw AppError.notFound('Onboarding task not found');
  await applicationService.getVisible(task.applicationId, actor);
  return task;
}

async function updateTask(id, data, actor) {
  if (!isStaff(actor)) throw AppError.forbidden();
  const existing = await getVisibleTask(id, actor);
  await requireAcceptedOffer(existing.applicationId);
  if (existing.completedAt) throw AppError.conflict('Completed onboarding tasks cannot be edited');
  const task = validateTask(data);
  return onboardingRepository.update(id, task);
}

async function completeTask(id, actor) {
  if (actor?.role !== 'CANDIDATE') throw AppError.forbidden('Only candidates can complete their onboarding tasks');
  const task = await getVisibleTask(id, actor);
  if (task.completedAt) throw AppError.conflict('Onboarding task is already complete');
  const updated = await onboardingRepository.complete(id, actor.id);
  if (!updated) throw AppError.conflict('Onboarding task is already complete');
  return updated;
}

module.exports = { listTasks, createTask, updateTask, completeTask };
