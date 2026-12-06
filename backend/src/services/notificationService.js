const nodemailer = require('nodemailer');
const AppError = require('../utils/AppError');
const notificationRepository = require('../repositories/notificationRepository');
const userRepository = require('../repositories/userRepository');

const MAX_ATTEMPTS = 3;

const templates = {
  APPLICATION_RECEIVED: {
    subject: 'Application received',
    message: (p) => `Your application for ${p.jobTitle || 'the position'} has been received.`,
  },
  INTERVIEW_SCHEDULED: {
    subject: 'Interview scheduled',
    message: (p) => `Your interview is scheduled for ${p.scheduledAt || 'the provided date and time'}.`,
  },
  INTERVIEW_RESCHEDULED: {
    subject: 'Interview rescheduled',
    message: (p) => `Your interview has been rescheduled to ${p.scheduledAt || 'a new date and time'}.`,
  },
  INTERVIEW_CANCELLED: {
    subject: 'Interview cancelled',
    message: (p) => `Your interview has been cancelled. ${p.reason || ''}`,
  },
  OFFER_ISSUED: {
    subject: 'Offer issued',
    message: (p) => `An offer has been issued for ${p.jobTitle || 'your application'}.`,
  },
  OFFER_ACCEPTED: {
    subject: 'Offer accepted',
    message: (p) => `The offer for ${p.jobTitle || 'the position'} has been accepted.`,
  },
  OFFER_DECLINED: {
    subject: 'Offer declined',
    message: (p) => `The offer for ${p.jobTitle || 'the position'} has been declined.`,
  },
};

function smtpConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.SMTP_FROM
  );
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

async function notify(eventType, payload = {}) {
  const template = templates[eventType];
  if (!template) throw new Error(`Unsupported notification event: ${eventType}`);
  if (!payload.recipientId) throw new Error('Notification recipientId is required');

  const recipient = await userRepository.findById(payload.recipientId);
  if (!recipient) throw new Error('Notification recipient not found');

  const email = payload.email || recipient.email;
  const subject = template.subject;
  const message = template.message(payload);
  const mockMode = !smtpConfigured();

  const event = await notificationRepository.create({
    recipientId: recipient.id,
    eventType,
    payload: {
      ...payload,
      recipientEmail: email,
      subject,
      message,
      deliveryMode: mockMode ? 'mock' : 'smtp',
    },
  });

  if (mockMode) {
    const saved = await notificationRepository.updateAttempt(event.id, 'sent');
    return { success: true, mode: 'mock', event: saved };
  }

  const transporter = createTransporter();
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject,
        text: message,
      });

      const saved = await notificationRepository.updateAttempt(event.id, 'sent');
      return { success: true, mode: 'smtp', event: saved };
    } catch (error) {
      lastError = error;
      await notificationRepository.updateAttempt(
        event.id,
        attempt === MAX_ATTEMPTS ? 'failed' : 'pending',
        error.message
      );
    }
  }

  return {
    success: false,
    mode: 'smtp',
    eventId: event.id,
    attempts: MAX_ATTEMPTS,
    error: lastError?.message,
  };
}

async function listForUser(user) {
  if (!user?.id) throw AppError.unauthorized();
  return notificationRepository.list({ recipientId: user.id });
}

module.exports = { notify, listForUser, templates, MAX_ATTEMPTS };
