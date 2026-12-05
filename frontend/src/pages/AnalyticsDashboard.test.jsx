import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AnalyticsDashboard from './AnalyticsDashboard';
import { api } from '../api/client';

vi.mock('../api/client', () => ({
  api: { get: vi.fn() },
}));

const dashboard = {
  range: '30d',
  startAt: '2026-11-06',
  summary: {
    activeJobs: 4,
    applications: 11,
    interviews: 3,
    pendingOffers: 2,
    offerAcceptanceRate: 75,
    averageTimeToHireDays: 18.5,
  },
  pipeline: [
    { stage: 'APPLIED', count: 6 },
    { stage: 'SCREENING', count: 3 },
  ],
  stageConversion: [
    { stage: 'APPLIED', reached: 11, conversionRate: 100 },
    { stage: 'SCREENING', reached: 7, conversionRate: 64 },
  ],
  offerOutcomes: { draft: 1, issued: 2, accepted: 3, declined: 1 },
  applicationTrend: [
    { period: '2026-12-04', applications: 2 },
    { period: '2026-12-05', applications: 3 },
  ],
  topJobs: [{ jobId: 7, title: 'Product Engineer', applications: 5 }],
  jobOptions: [{ jobId: 7, title: 'Product Engineer', status: 'PUBLISHED' }],
};

describe('AnalyticsDashboard', () => {
  afterEach(() => vi.clearAllMocks());

  it('loads live metrics and renders analytics charts, filters, and definitions', async () => {
    api.get.mockResolvedValue({ analytics: dashboard });
    render(<AnalyticsDashboard />);

    expect(await screen.findByText('Hiring intelligence')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Product Engineer', { selector: '.job-title' })).toBeInTheDocument());
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('18.5 days')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /application trend/i })).toBeInTheDocument();
    expect(screen.getByText('Stage conversion')).toBeInTheDocument();
    expect(screen.getByText('Offer outcomes')).toBeInTheDocument();
    expect(screen.getByText('Awaiting response')).toBeInTheDocument();
    expect(screen.getByTitle(/distinct applications.*reached each stage/i)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/analytics/overview?range=30d&jobStatus=ALL');
  });

  it('reloads metrics when the reporting period changes', async () => {
    api.get.mockResolvedValue({ analytics: dashboard });
    render(<AnalyticsDashboard />);
    await waitFor(() => expect(screen.getByText('Product Engineer', { selector: '.job-title' })).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Reporting period'), { target: { value: '90d' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith('/analytics/overview?range=90d&jobStatus=ALL');
    });
  });

  it('applies job and job-status filters to the analytics request', async () => {
    api.get.mockResolvedValue({ analytics: dashboard });
    render(<AnalyticsDashboard />);
    await waitFor(() => expect(screen.getByText('Product Engineer', { selector: '.job-title' })).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText('Filter by job'), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText('Filter by job status'), { target: { value: 'PUBLISHED' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenLastCalledWith(
        '/analytics/overview?range=30d&jobStatus=PUBLISHED&jobId=7'
      );
    });
  });

  it('shows an explicit API error and retry action', async () => {
    api.get.mockRejectedValue(new Error('Authentication required'));
    render(<AnalyticsDashboard />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Authentication required');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByText('Connect to the API to view hiring activity.')).toBeInTheDocument();
    expect(screen.getByText('Role performance data is unavailable.')).toBeInTheDocument();
  });

  it('renders clear empty states for zero activity', async () => {
    api.get.mockResolvedValue({
      analytics: {
        ...dashboard,
        summary: {
          ...dashboard.summary,
          applications: 0,
          offerAcceptanceRate: 0,
          averageTimeToHireDays: null,
        },
        pipeline: [],
        stageConversion: [],
        offerOutcomes: { draft: 0, issued: 0, accepted: 0, declined: 0 },
        applicationTrend: [{ period: '2026-12-05', applications: 0 }],
        topJobs: [],
      },
    });
    render(<AnalyticsDashboard />);

    expect(await screen.findByText('No applications in this period yet.')).toBeInTheDocument();
    expect(screen.getByText('No job applications to rank yet.')).toBeInTheDocument();
    expect(screen.getByText('No stage history in this period yet.')).toBeInTheDocument();
    expect(screen.getByText('No offers in this period yet.')).toBeInTheDocument();
    expect(screen.getByText('Not available')).toBeInTheDocument();
  });
});
