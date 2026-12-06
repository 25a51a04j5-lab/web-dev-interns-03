import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import InterviewWorkspace from './InterviewWorkspace';

const { api } = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../api/client', () => ({ api }));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const hrUser = { id: 2, role: 'HR', name: 'Morgan HR' };
const candidateUser = { id: 7, role: 'CANDIDATE', name: 'Casey Candidate' };

describe('Interview workspace', () => {
  it('lets HR schedule an interview through the backend contract', async () => {
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'SCREENING' }] });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    api.post.mockResolvedValue({ success: true, data: { id: 21, status: 'SCHEDULED' } });

    render(<InterviewWorkspace user={hrUser} />);
    fireEvent.change(await screen.findByLabelText('Date and time'), {
      target: { value: '2035-01-01T10:00' },
    });
    fireEvent.change(screen.getByLabelText('Meeting link (optional)'), {
      target: { value: 'https://meet.example.test/room' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Schedule interview' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/applications/14/interviews', {
        interviewerId: 2,
        scheduledAt: new Date('2035-01-01T10:00').toISOString(),
        durationMinutes: 60,
        meetingUrl: 'https://meet.example.test/room',
      });
    });
    expect(await screen.findByText('Interview scheduled successfully.')).toBeInTheDocument();
  });

  it('lets HR submit feedback for an interview', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'INTERVIEW' }] })
        : Promise.resolve({ success: true, data: [{
          id: 21,
          application_id: 14,
          scheduled_at: '2035-01-01T10:00:00Z',
          duration_minutes: 60,
          status: 'SCHEDULED',
        }] })
    ));
    api.post.mockResolvedValue({ success: true, data: { id: 5 } });

    render(<InterviewWorkspace user={hrUser} />);
    fireEvent.change(await screen.findByLabelText('Interview feedback'), {
      target: { value: 'Clear communication and good technical depth.' },
    });
    fireEvent.change(screen.getByLabelText('Rating'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save feedback' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/interviews/21/feedback', {
      rating: 5,
      comments: 'Clear communication and good technical depth.',
    }));
    expect(await screen.findByText('Interview feedback saved.')).toBeInTheDocument();
  });

  it('lets a candidate see only their own interview schedule', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications/mine'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'INTERVIEW' }] })
        : Promise.resolve({ success: true, data: [{
          id: 21,
          application_id: 14,
          scheduled_at: '2035-01-01T10:00:00Z',
          duration_minutes: 60,
          meeting_url: 'https://meet.example.test/room',
          status: 'SCHEDULED',
        }] })
    ));

    render(<InterviewWorkspace user={candidateUser} />);

    expect(await screen.findByText(/APPLICATION #14/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open meeting link' })).toHaveAttribute(
      'href',
      'https://meet.example.test/room',
    );
    expect(screen.queryByRole('button', { name: 'Schedule interview' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Interview feedback')).not.toBeInTheDocument();
  });

  it('reports an interview loading error instead of showing an empty success state', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications/mine'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'INTERVIEW' }] })
        : Promise.reject(new Error('Interview service unavailable'))
    ));

    render(<InterviewWorkspace user={candidateUser} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Interview service unavailable');
    expect(screen.queryByText('No interviews scheduled')).not.toBeInTheDocument();
  });
});
