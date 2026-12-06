import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HROffers from './HROffers';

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

function draftOffer(status = 'DRAFT') {
  return {
    id: 5,
    application_id: 8,
    status,
    salary: 50000,
    salary_currency: 'INR',
    start_date: '2027-01-15',
    expiry_date: '2027-01-20',
    issued_at: status === 'ISSUED' ? '2026-11-26T10:00:00Z' : null,
    template_snapshot: { jobTitle: 'Software Engineer' },
  };
}

describe('HROffers', () => {
  it('creates a draft using the implemented offer contract', async () => {
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({
          applications: [{ id: 8, jobId: 3, stage: 'SELECTED' }],
        });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    api.post.mockResolvedValue({ success: true, data: draftOffer() });

    render(<HROffers />);

    fireEvent.change(await screen.findByLabelText('Annual salary'), {
      target: { value: '50000' },
    });
    fireEvent.change(screen.getByLabelText('Expected start date'), {
      target: { value: '2027-01-15' },
    });
    fireEvent.change(screen.getByLabelText('Candidate response deadline'), {
      target: { value: '2027-01-20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save offer draft' }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/applications/8/offers', {
        salary: 50000,
        currency: 'INR',
        joiningDate: '2027-01-15',
        expiresAt: '2027-01-20',
      });
    });
    expect(await screen.findByText('Software Engineer')).toBeTruthy();
    expect(screen.getByText('Offer draft saved. Review the terms before issuing it.')).toBeTruthy();
  });

  it('confirms before issuing a saved draft and displays its issued status', async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({
          applications: [{ id: 9, jobId: 4, stage: 'OFFERED' }],
        });
      }
      return Promise.resolve({ success: true, data: [{ ...draftOffer(), id: 6, application_id: 9 }] });
    });
    api.patch.mockResolvedValue({ success: true, data: { ...draftOffer('ISSUED'), id: 6, application_id: 9 } });

    render(<HROffers />);
    fireEvent.click(await screen.findByRole('button', { name: 'Issue offer' }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/offers/6/issue', {});
    });
    expect(confirm).toHaveBeenCalledOnce();
    expect(await screen.findByText('ISSUED')).toBeTruthy();
    expect(screen.getByText('Offer issued successfully.')).toBeTruthy();
  });

  it('only offers applications that reached selected or offered stages', async () => {
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({
          applications: [
            { id: 1, jobId: 1, stage: 'SCREENING' },
            { id: 2, jobId: 2, stage: 'SELECTED' },
            { id: 3, jobId: 3, stage: 'OFFERED' },
          ],
        });
      }
      return Promise.resolve({ success: true, data: [] });
    });

    render(<HROffers />);

    const picker = await screen.findByLabelText('Application');
    expect(picker.querySelectorAll('option')).toHaveLength(2);
    expect(picker.textContent).not.toContain('Application #1');
  });

  it('does not show success when the server omits the saved draft', async () => {
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({
          applications: [{ id: 8, jobId: 3, stage: 'SELECTED' }],
        });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    api.post.mockResolvedValue({ success: true });

    render(<HROffers />);
    fireEvent.change(await screen.findByLabelText('Annual salary'), {
      target: { value: '50000' },
    });
    fireEvent.change(screen.getByLabelText('Expected start date'), {
      target: { value: '2027-01-15' },
    });
    fireEvent.change(screen.getByLabelText('Candidate response deadline'), {
      target: { value: '2027-01-20' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save offer draft' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server did not confirm that the offer draft was saved.',
    );
    expect(screen.queryByText('Offer draft saved. Review the terms before issuing it.')).toBeNull();
  });

  it('does not issue a draft when confirmation is cancelled', async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    api.get.mockImplementation((endpoint) => {
      if (endpoint === '/applications') {
        return Promise.resolve({
          applications: [{ id: 9, jobId: 4, stage: 'OFFERED' }],
        });
      }
      return Promise.resolve({
        success: true,
        data: [{ ...draftOffer(), id: 6, application_id: 9 }],
      });
    });

    render(<HROffers />);
    fireEvent.click(await screen.findByRole('button', { name: 'Issue offer' }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(api.patch).not.toHaveBeenCalled();
    expect(screen.getByText('DRAFT')).toBeTruthy();
  });
});
