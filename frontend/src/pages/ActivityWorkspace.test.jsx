import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ActivityWorkspace from './ActivityWorkspace';

const { api } = vi.hoisted(() => ({ api: { get: vi.fn() } }));
vi.mock('../api/client', () => ({ api }));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('Activity history workspace', () => {
  it('renders audit events and requests the bounded activity list', async () => {
    api.get.mockResolvedValue({
      success: true,
      data: [{
        id: 12,
        action: 'OFFER_ISSUED',
        entity_type: 'OFFER',
        entity_id: 17,
        actor_id: 2,
        metadata: JSON.stringify({ applicationId: 42 }),
        created_at: '2035-01-01T10:00:00Z',
      }],
    });

    render(<ActivityWorkspace />);

    expect(await screen.findByText('OFFER ISSUED')).toBeInTheDocument();
    expect(screen.getByText(/applicationId/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/activity-logs?limit=200');
  });

  it('shows errors instead of an empty history when the API fails', async () => {
    api.get.mockRejectedValue(new Error('Forbidden'));
    render(<ActivityWorkspace />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden');
    expect(screen.queryByText('No recorded activity yet.')).not.toBeInTheDocument();
  });
});
