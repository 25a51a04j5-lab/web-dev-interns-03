import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NotificationsWorkspace from './NotificationsWorkspace';

const { api } = vi.hoisted(() => ({ api: { get: vi.fn() } }));
vi.mock('../api/client', () => ({ api }));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('Notifications workspace', () => {
  it('renders only the authenticated user notification response', async () => {
    api.get.mockResolvedValue({
      count: 1,
      data: [{
        id: 8,
        event_type: 'INTERVIEW_SCHEDULED',
        payload: JSON.stringify({ subject: 'Interview scheduled', message: 'Your interview is confirmed.' }),
        delivery_status: 'sent',
        created_at: '2035-01-01T10:00:00Z',
      }],
    });

    render(<NotificationsWorkspace />);

    expect(await screen.findByText('Your interview is confirmed.')).toBeInTheDocument();
    expect(screen.getByText('INTERVIEW SCHEDULED')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/notifications/mine');
  });

  it('shows errors for malformed notification data', async () => {
    api.get.mockResolvedValue({ data: [{ id: 1, payload: '{not json' }] });
    render(<NotificationsWorkspace />);
    expect(await screen.findByRole('alert')).toHaveTextContent('notification payload was malformed');
    expect(screen.queryByText('You’re all caught up')).not.toBeInTheDocument();
  });
});
