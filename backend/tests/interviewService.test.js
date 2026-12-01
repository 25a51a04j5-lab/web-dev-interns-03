jest.mock('../src/repositories/interviewRepository');
jest.mock('../src/services/applicationService');
jest.mock('../src/services/activityLogService');

const repository = require('../src/repositories/interviewRepository');
const applicationService = require('../src/services/applicationService');
const activityLogService = require('../src/services/activityLogService');
const service = require('../src/services/interviewService');

const actor = { id: 2, role: 'HR' };

beforeEach(() => {
  jest.clearAllMocks();
  activityLogService.logActivity.mockResolvedValue({});
});

describe('Interview lifecycle', () => {
  test('schedules an interview with a valid HR interviewer', async () => {
    applicationService.getVisible.mockResolvedValue({
      id: 1,
      stage: 'INTERVIEW',
    });
    repository.isHrInterviewer.mockResolvedValue(true);
    repository.hasScheduleConflict.mockResolvedValue(false);
    repository.create.mockResolvedValue({ id: 10 });

    const result = await service.scheduleInterview({
      applicationId: 1,
      interviewerId: 2,
      scheduledAt: '2035-01-01T10:00:00',
    }, actor);

    expect(result.id).toBe(10);
    expect(repository.create).toHaveBeenCalled();
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });

  test('rejects scheduling when the interviewer has a conflict', async () => {
    applicationService.getVisible.mockResolvedValue({
      id: 1,
      stage: 'INTERVIEW',
    });
    repository.isHrInterviewer.mockResolvedValue(true);
    repository.hasScheduleConflict.mockResolvedValue(true);

    await expect(service.scheduleInterview({
      applicationId: 1,
      interviewerId: 2,
      scheduledAt: '2035-01-01T10:00:00',
    }, actor)).rejects.toThrow('overlapping interview');

    expect(repository.create).not.toHaveBeenCalled();
  });

  test('reschedules an interview and records history', async () => {
    repository.findById.mockResolvedValue({
      id: 10,
      application_id: 1,
      interviewer_id: 2,
      scheduled_at: '2035-01-01T10:00:00',
      meeting_url: 'https://old.example.com',
      duration_minutes: 60,
    });
    applicationService.getVisible.mockResolvedValue({ id: 1 });
    repository.hasScheduleConflict.mockResolvedValue(false);
    repository.updateSchedule.mockResolvedValue({ id: 10 });
    repository.createRescheduleHistory.mockResolvedValue({});

    const result = await service.rescheduleInterview(
      10,
      '2035-01-02T10:00:00',
      'https://new.example.com',
      actor
    );

    expect(result.id).toBe(10);
    expect(repository.createRescheduleHistory).toHaveBeenCalled();
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });

  test('cancels an interview and stores its reason', async () => {
    repository.findById.mockResolvedValue({
      id: 10,
      application_id: 1,
    });
    applicationService.getVisible.mockResolvedValue({ id: 1 });
    repository.cancelWithReason.mockResolvedValue({
      id: 10,
      status: 'CANCELLED',
    });

    const result = await service.cancelInterview(
      10,
      actor,
      'Interviewer unavailable'
    );

    expect(result.status).toBe('CANCELLED');
    expect(repository.cancelWithReason).toHaveBeenCalledWith(
      10,
      'Interviewer unavailable'
    );
    expect(activityLogService.logActivity).toHaveBeenCalled();
  });
});
