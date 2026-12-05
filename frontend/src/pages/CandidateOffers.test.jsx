import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CandidateOffers from './CandidateOffers';

const { api } = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../api/client', () => ({ api }));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function issuedOffer(status = 'ISSUED') {
  return {
    id: 17,
    application_id: 42,
    status,
    issued_at: '2026-11-27T10:00:00Z',
    start_date: '2027-01-15',
    expiry_date: '2026-12-10',
    salary: 50000,
    salary_currency: 'INR',
    template_snapshot: { jobTitle: 'Software Engineer' },
  };
}

function setupOffer(offer = issuedOffer()) {
  api.get.mockImplementation((endpoint) => {
    if (endpoint === '/applications/mine') {
      return Promise.resolve({
        applications: [{ id: 42, jobId: 3, stage: 'OFFERED' }],
      });
    }
    return Promise.resolve({ success: true, data: offer ? [offer] : [] });
  });
}

describe('CandidateOffers', () => {
  it('loads and displays an issued offer for an application', async () => {
    setupOffer();
    render(<CandidateOffers />);

    expect(await screen.findByText('Software Engineer')).toBeTruthy();
    expect(screen.getByText('ISSUED')).toBeTruthy();
    expect(screen.getByText('INR 50,000')).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith('/applications/42/offers');
  });

  it('requires confirmation before accepting an offer and locks the response after success', async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    setupOffer();
    api.patch.mockResolvedValue({
      success: true,
      data: { ...issuedOffer('ACCEPTED'), responded_at: '2026-11-27T11:00:00Z' },
    });
    render(<CandidateOffers />);

    fireEvent.click(await screen.findByRole('button', { name: 'Accept offer' }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(api.patch).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.change(screen.getByLabelText('Note to HR (optional)'), {
      target: { value: 'Thank you. I accept.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Accept offer' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/offers/17/respond', {
        status: 'ACCEPTED',
        responseNote: 'Thank you. I accept.',
      });
    });
    expect(await screen.findByText('You accepted the offer.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Decline offer' })).toBeNull();
  });

  it('does not expose response controls once the offer is declined', async () => {
    setupOffer(issuedOffer('DECLINED'));
    render(<CandidateOffers />);

    expect(await screen.findByText('You have declined this offer.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept offer' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Decline offer' })).toBeNull();
  });

  it('reports server errors instead of claiming an offer was loaded', async () => {
    api.get.mockImplementation((endpoint) => (
      endpoint === '/applications/mine'
        ? Promise.resolve({ applications: [{ id: 42, jobId: 3, stage: 'OFFERED' }] })
        : Promise.reject(new Error('Offer not found'))
    ));
    render(<CandidateOffers />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Offer not found');
    expect(screen.queryByRole('button', { name: 'Accept offer' })).toBeNull();
  });

  it('shows an empty state when the candidate has no applications', async () => {
    api.get.mockResolvedValue({ applications: [] });
    render(<CandidateOffers />);

    expect(await screen.findByText('Submit a job application to see its offer here.')).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('does not expose a draft offer to the candidate', async () => {
    setupOffer(null);
    render(<CandidateOffers />);

    expect(await screen.findByText('There is no issued offer for this application yet.')).toBeTruthy();
  });

  it('confirms decline and records the final declined state', async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    setupOffer();
    api.patch.mockResolvedValue({
      success: true,
      data: { ...issuedOffer('DECLINED'), responded_at: '2026-11-27T11:00:00Z' },
    });
    render(<CandidateOffers />);

    fireEvent.click(await screen.findByRole('button', { name: 'Decline offer' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/offers/17/respond', {
        status: 'DECLINED',
        responseNote: undefined,
      });
    });
    expect(confirm).toHaveBeenCalledOnce();
    expect(await screen.findByText('You declined the offer.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Accept offer' })).toBeNull();
  });

  it('does not claim a response succeeded without a confirmed terminal status', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    setupOffer();
    api.patch.mockResolvedValue({ success: true, data: issuedOffer() });
    render(<CandidateOffers />);

    fireEvent.click(await screen.findByRole('button', { name: 'Accept offer' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server did not confirm your offer response.',
    );
    expect(screen.queryByText('You accepted the offer.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Accept offer' })).toBeTruthy();
  });
});
