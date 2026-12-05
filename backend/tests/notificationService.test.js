jest.mock('../src/repositories/notificationRepository', () => ({
  create: jest.fn(),
  updateAttempt: jest.fn(),
  list: jest.fn(),
}));

jest.mock('../src/repositories/userRepository', () => ({
  findById: jest.fn(),
}));

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

const nodemailer = require('nodemailer');
const notificationRepository = require('../src/repositories/notificationRepository');
const userRepository = require('../src/repositories/userRepository');
const { notify, listForUser } = require('../src/services/notificationService');

describe('Notification service', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SMTP_HOST = '';
    process.env.SMTP_PORT = '';
    process.env.SMTP_USER = '';
    process.env.SMTP_PASS = '';
    process.env.SMTP_FROM = '';
    userRepository.findById.mockResolvedValue({
      id: 3,
      email: 'candidate@example.com',
    });
    notificationRepository.create.mockResolvedValue({ id: 10 });
    notificationRepository.updateAttempt.mockImplementation(
      async (id, status) => ({ id, delivery_status: status })
    );
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('records mock delivery when SMTP is not configured', async () => {
    const result = await notify('INTERVIEW_SCHEDULED', {
      recipientId: 3,
      scheduledAt: '2030-01-01T10:00:00',
    });

    expect(result.success).toBe(true);
    expect(result.mode).toBe('mock');
    expect(notificationRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ recipientId: 3, eventType: 'INTERVIEW_SCHEDULED' })
    );
    expect(notificationRepository.updateAttempt).toHaveBeenCalledWith(10, 'sent');
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  test('sends email through SMTP when configured', async () => {
    Object.assign(process.env, {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_USER: 'user',
      SMTP_PASS: 'password',
      SMTP_FROM: 'noreply@example.com',
    });

    const sendMail = jest.fn().mockResolvedValue({ messageId: 'test-message' });
    nodemailer.createTransport.mockReturnValue({ sendMail });

    const result = await notify('OFFER_ISSUED', {
      recipientId: 3,
      jobTitle: 'Developer',
    });

    expect(result.success).toBe(true);
    expect(result.mode).toBe('smtp');
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(notificationRepository.updateAttempt).toHaveBeenCalledWith(10, 'sent');
  });

  test('retries failed email delivery up to three times', async () => {
    Object.assign(process.env, {
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_USER: 'user',
      SMTP_PASS: 'password',
      SMTP_FROM: 'noreply@example.com',
    });

    const sendMail = jest.fn()
      .mockRejectedValueOnce(new Error('SMTP unavailable'))
      .mockRejectedValueOnce(new Error('SMTP unavailable'))
      .mockRejectedValueOnce(new Error('SMTP unavailable'));

    nodemailer.createTransport.mockReturnValue({ sendMail });

    const result = await notify('OFFER_ACCEPTED', { recipientId: 3 });

    expect(result.success).toBe(false);
    expect(result.attempts).toBe(3);
    expect(sendMail).toHaveBeenCalledTimes(3);
    expect(notificationRepository.updateAttempt).toHaveBeenNthCalledWith(1, 10, 'pending', 'SMTP unavailable');
    expect(notificationRepository.updateAttempt).toHaveBeenNthCalledWith(2, 10, 'pending', 'SMTP unavailable');
    expect(notificationRepository.updateAttempt).toHaveBeenNthCalledWith(3, 10, 'failed', 'SMTP unavailable');
  });

  test('rejects unsupported notification events', async () => {
    await expect(notify('UNKNOWN_EVENT', { recipientId: 3 }))
      .rejects.toThrow('Unsupported notification event');
  });

  test('lists notification events only for the authenticated recipient', async () => {
    notificationRepository.list.mockResolvedValue([{ id: 8, recipient_id: 3 }]);
    await expect(listForUser({ id: 3 }))
      .resolves.toEqual([{ id: 8, recipient_id: 3 }]);
    expect(notificationRepository.list).toHaveBeenCalledWith({ recipientId: 3 });
  });
});
