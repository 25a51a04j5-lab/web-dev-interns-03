import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OnboardingWorkspace from './OnboardingWorkspace';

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
});

const hrUser = { id: 2, role: 'HR', name: 'Morgan HR' };
const candidateUser = { id: 7, role: 'CANDIDATE', name: 'Casey Candidate' };

describe('Onboarding workspace', () => {
  it('lets HR assign a task only to an accepted offer application', async () => {
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'OFFERED' }] });
      }
      if (endpoint === '/applications/14/offers') {
        return Promise.resolve({ success: true, data: [{ id: 5, status: 'ACCEPTED' }] });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    api.post.mockResolvedValue({
      success: true,
      data: { id: 30, applicationId: 14, title: 'Verify identity', createdBy: 2 },
    });

    render(<OnboardingWorkspace user={hrUser} />);
    fireEvent.change(await screen.findByLabelText('Task title'), {
      target: { value: 'Verify identity' },
    });
    fireEvent.change(screen.getByLabelText('Instructions (optional)'), {
      target: { value: 'Upload identification documents.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Assign onboarding task' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(
      '/applications/14/onboarding-tasks',
      {
        title: 'Verify identity',
        description: 'Upload identification documents.',
        dueAt: null,
      },
    ));
    expect(await screen.findByText('Onboarding task assigned.')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Verify identity')).toBeInTheDocument();
  });

  it('does not make onboarding available before offer acceptance', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'OFFERED' }] })
        : Promise.resolve({ success: true, data: [{ id: 5, status: 'ISSUED' }] })
    ));

    render(<OnboardingWorkspace user={hrUser} />);
    expect(await screen.findByText('No accepted offers yet')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalledWith('/applications/14/onboarding-tasks');
  });

  it('lets a candidate mark their assigned task complete', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications/mine'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'OFFERED' }] })
        : Promise.resolve({ success: true, data: [{
          id: 30,
          applicationId: 14,
          title: 'Verify identity',
          description: 'Upload identification documents.',
          dueAt: '2035-01-15T00:00:00Z',
          completedAt: null,
        }] })
    ));
    api.patch.mockResolvedValue({
      success: true,
      data: {
        id: 30,
        applicationId: 14,
        title: 'Verify identity',
        completedAt: '2035-01-10T12:00:00Z',
      },
    });

    render(<OnboardingWorkspace user={candidateUser} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mark complete' }));

    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/onboarding-tasks/30/complete', {}));
    expect(await screen.findByText('Onboarding task marked complete.')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark complete' })).not.toBeInTheDocument();
  });

  it('reports candidate task load errors rather than presenting an empty checklist', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications/mine'
        ? Promise.resolve({ applications: [{ id: 14, jobId: 3, stage: 'OFFERED' }] })
        : Promise.reject(new Error('Task service unavailable'))
    ));

    render(<OnboardingWorkspace user={candidateUser} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Task service unavailable');
    expect(screen.queryByText('No onboarding tasks yet')).not.toBeInTheDocument();
  });
});
