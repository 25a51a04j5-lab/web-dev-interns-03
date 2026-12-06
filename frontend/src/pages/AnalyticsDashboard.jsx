import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api/client';
import './AnalyticsDashboard.css';

const ranges = [
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '12m', label: 'Last 12 months' },
];

const stageLabels = {
  APPLIED: 'Applied',
  SCREENING: 'Screening',
  INTERVIEW: 'Interview',
  SELECTED: 'Selected',
  OFFERED: 'Offered',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
};

const jobStatuses = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ARCHIVED', label: 'Archived' },
];

function formatPeriod(value, range) {
  const date = new Date(`${value}${value.length === 7 ? '-01' : ''}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: range === '12m' ? undefined : 'numeric',
    year: range === '12m' ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

function TrendChart({ data, range }) {
  const points = useMemo(() => {
    const width = 720;
    const height = 220;
    const left = 28;
    const right = 18;
    const top = 18;
    const bottom = 32;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const max = Math.max(1, ...data.map((item) => item.applications));

    return data.map((item, index) => {
      const x = left + (data.length < 2 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
      const y = top + plotHeight - (item.applications / max) * plotHeight;
      return { ...item, x, y };
    });
  }, [data]);

  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = points.length
    ? `${points[0].x},188 ${line} ${points[points.length - 1].x},188`
    : '';
  const max = Math.max(1, ...data.map((item) => item.applications));

  return (
    <div className="analytics-chart">
      {data.every((item) => item.applications === 0) ? (
        <div className="analytics-chart-empty">No applications in this period yet.</div>
      ) : (
        <svg
          viewBox="0 0 720 220"
          role="img"
          aria-label={`Application trend for ${ranges.find((item) => item.value === range)?.label}`}
          preserveAspectRatio="none"
        >
          {[0, 1, 2, 3].map((step) => {
            const y = 18 + step * 56;
            const value = Math.round(max * (3 - step) / 3);
            return (
              <g key={step}>
                <line x1="28" x2="702" y1={y} y2={y} className="chart-gridline" />
                <text x="0" y={y + 4} className="chart-axis-label">{value}</text>
              </g>
            );
          })}
          <polygon points={area} className="chart-area" />
          {points.length > 1 && <polyline points={line} className="chart-line" />}
          {points.map((point) => (
            <circle
              key={point.period}
              cx={point.x}
              cy={point.y}
              r={points.length > 16 ? 2 : 4}
              className="chart-point"
            >
              <title>{`${formatPeriod(point.period, range)}: ${point.applications} applications`}</title>
            </circle>
          ))}
          {points.length > 0 && (
            <>
              <text x="28" y="214" className="chart-axis-label">
                {formatPeriod(points[0].period, range)}
              </text>
              <text x="702" y="214" textAnchor="end" className="chart-axis-label">
                {formatPeriod(points[points.length - 1].period, range)}
              </text>
            </>
          )}
        </svg>
      )}
    </div>
  );
}

function StageConversionChart({ data }) {
  const stages = data || [];
  const maxReached = Math.max(1, ...stages.map((stage) => stage.reached));

  if (!stages.some((stage) => stage.reached > 0)) {
    return <div className="analytics-chart-empty">No stage history in this period yet.</div>;
  }

  return (
    <div className="analytics-breakdown">
      {stages.map((stage, index) => (
        <div className="analytics-breakdown-row" key={stage.stage}>
          <span>{stageLabels[stage.stage] || stage.stage}</span>
          <div className="pipeline-breakdown-track">
            <span
              className={`pipeline-bar pipeline-bar-${index}`}
              style={{ width: `${(stage.reached / maxReached) * 100}%` }}
            />
          </div>
          <strong>{stage.reached}</strong>
          <small>{stage.conversionRate === null ? '—' : `${stage.conversionRate}%`}</small>
        </div>
      ))}
    </div>
  );
}

function OfferOutcomesChart({ outcomes }) {
  const items = [
    { key: 'accepted', label: 'Accepted' },
    { key: 'declined', label: 'Declined' },
    { key: 'issued', label: 'Awaiting response' },
    { key: 'draft', label: 'Draft' },
  ];
  const maxCount = Math.max(1, ...items.map((item) => Number(outcomes?.[item.key] || 0)));
  const total = items.reduce((sum, item) => sum + Number(outcomes?.[item.key] || 0), 0);

  if (!total) return <div className="analytics-chart-empty">No offers in this period yet.</div>;

  return (
    <div className="analytics-breakdown">
      {items.map((item, index) => (
        <div className="analytics-breakdown-row offer-outcome-row" key={item.key}>
          <span>{item.label}</span>
          <div className="pipeline-breakdown-track">
            <span
              className={`pipeline-bar pipeline-bar-${index}`}
              style={{ width: `${(Number(outcomes?.[item.key] || 0) / maxCount) * 100}%` }}
            />
          </div>
          <strong>{Number(outcomes?.[item.key] || 0)}</strong>
        </div>
      ))}
    </div>
  );
}

function AnalyticsDashboard() {
  const [range, setRange] = useState('30d');
  const [jobId, setJobId] = useState('all');
  const [jobStatus, setJobStatus] = useState('ALL');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestId = useRef(0);

  async function loadAnalytics(
    selectedRange = range,
    selectedJobId = jobId,
    selectedJobStatus = jobStatus
  ) {
    const activeRequest = ++requestId.current;
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams({ range: selectedRange, jobStatus: selectedJobStatus });
      if (selectedJobId !== 'all') params.set('jobId', selectedJobId);
      const result = await api.get(`/analytics/overview?${params}`);
      if (!result.analytics) throw new Error('The analytics response was incomplete.');
      if (activeRequest !== requestId.current) return;
      setAnalytics(result.analytics);
      setLastUpdated(new Date());
    } catch (requestError) {
      if (activeRequest === requestId.current) {
        setError(requestError.message || 'Unable to load hiring analytics.');
      }
    } finally {
      if (activeRequest === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics(range, jobId, jobStatus);
    return () => {
      requestId.current += 1;
    };
  }, [range, jobId, jobStatus]);

  const summary = analytics?.summary;
  const pipeline = analytics?.pipeline || [];
  const maxStage = Math.max(1, ...pipeline.map((stage) => stage.count));

  const cards = [
    {
      label: 'Published roles',
      definition: 'Currently published jobs in the selected role scope. This is a current snapshot.',
      value: summary?.activeJobs,
      marker: '01',
      tone: 'sage',
    },
    {
      label: 'Applications',
      definition: 'Applications submitted within the selected reporting period.',
      value: summary?.applications,
      marker: '02',
      tone: 'blue',
    },
    {
      label: 'Interviews booked',
      definition: 'Non-cancelled interviews scheduled within the selected reporting period.',
      value: summary?.interviews,
      marker: '03',
      tone: 'amber',
    },
    {
      label: 'Offers awaiting response',
      definition: 'Offers issued within the selected reporting period.',
      value: summary?.pendingOffers,
      marker: '04',
      tone: 'rose',
    },
  ];

  return (
    <div className="analytics-page">
      <header className="analytics-heading">
        <div>
          <p className="eyebrow">WORKSPACE / INSIGHTS</p>
          <h1>Hiring intelligence</h1>
          <p className="muted">A clear view of pipeline health, momentum, and outcomes.</p>
        </div>
        <div className="analytics-controls">
          <label>
            Job
            <select
              value={jobId}
              onChange={(event) => setJobId(event.target.value)}
              aria-label="Filter by job"
            >
              <option value="all">All jobs</option>
              {(analytics?.jobOptions || []).map((job) => (
                <option key={job.jobId} value={job.jobId}>{job.title}</option>
              ))}
            </select>
          </label>
          <label>
            Job status
            <select
              value={jobStatus}
              onChange={(event) => setJobStatus(event.target.value)}
              aria-label="Filter by job status"
            >
              {jobStatuses.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </select>
          </label>
          <label>
            Reporting period
            <select
              value={range}
              onChange={(event) => setRange(event.target.value)}
              aria-label="Reporting period"
            >
              {ranges.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <button
            className="analytics-refresh"
            type="button"
            onClick={() => loadAnalytics()}
            disabled={loading}
          >
            {loading ? 'Updating…' : 'Refresh'}
          </button>
        </div>
      </header>

      {error && (
        <div className="analytics-error" role="alert">
          <div>
            <strong>Analytics couldn’t load</strong>
            <p>{error}</p>
          </div>
          <button type="button" onClick={() => loadAnalytics()} disabled={loading}>Try again</button>
        </div>
      )}

      <section className="analytics-summary" aria-label="Hiring summary">
        {cards.map((card) => (
          <article className={`analytics-stat ${card.tone}`} key={card.label}>
            <div className="analytics-stat-top">
              <span
                title={card.definition}
                aria-label={`${card.label}: ${card.definition}`}
                tabIndex={0}
              >
                {card.label}
              </span>
              <span className="analytics-stat-marker">{card.marker}</span>
            </div>
            <strong>{!analytics ? '—' : (card.value ?? 0)}</strong>
            <span className="analytics-stat-foot">
              {card.label === 'Published roles' ? 'Current snapshot' : 'In selected period'}
            </span>
          </article>
        ))}
      </section>

      <section className="analytics-main-grid">
        <article className="analytics-card trend-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">MOMENTUM</p>
              <h2
                title="Applications are grouped by submission date in the selected reporting period."
                tabIndex={0}
              >
                Application activity
              </h2>
            </div>
            <span className="analytics-period-tag">
              {ranges.find((item) => item.value === range)?.label}
            </span>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Gathering your hiring data…</div>
          ) : analytics ? (
            <TrendChart data={analytics.applicationTrend || []} range={range} />
          ) : (
            <div className="analytics-chart-empty">Connect to the API to view hiring activity.</div>
          )}
          {analytics && (
            <p className="analytics-footnote">
              {analytics.applicationTrend?.reduce((total, item) => total + item.applications, 0) || 0}
              {' '}applications received during this period
            </p>
          )}
        </article>

        <article className="analytics-card outcome-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">OUTCOMES</p>
              <h2
                title="Accepted offers divided by accepted plus declined offers in the selected period."
                tabIndex={0}
              >
                Offer acceptance
              </h2>
            </div>
            <span className="outcome-icon" aria-hidden="true">↗</span>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Calculating outcomes…</div>
          ) : analytics ? (
            <>
              <div className="acceptance-value">
                <strong>{summary.offerAcceptanceRate}%</strong>
                <span>of responded offers accepted</span>
              </div>
              <div
                className="acceptance-track"
                role="progressbar"
                aria-label="Offer acceptance rate"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={summary.offerAcceptanceRate}
              >
                <span style={{ width: `${summary.offerAcceptanceRate}%` }} />
              </div>
              <div className="outcome-detail">
                <span>Average time to hire</span>
                <strong>
                  {summary.averageTimeToHireDays === null
                    ? 'Not available'
                    : `${summary.averageTimeToHireDays} days`}
                </strong>
              </div>
            </>
          ) : (
            <div className="analytics-chart-empty">Outcome metrics will appear when data is available.</div>
          )}
          <p className="analytics-footnote">Offer responses are calculated from accepted and declined offers.</p>
        </article>
      </section>

      <section className="analytics-lower-grid">
        <article className="analytics-card pipeline-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">CANDIDATE JOURNEY</p>
              <h2
                title="Counts the current stage for applications submitted within the selected period."
                tabIndex={0}
              >
                Pipeline distribution
              </h2>
            </div>
            <span className="analytics-total">
              {pipeline.reduce((total, stage) => total + stage.count, 0)} candidates
            </span>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Loading pipeline…</div>
          ) : !analytics ? (
            <div className="analytics-chart-empty">Pipeline data is unavailable.</div>
          ) : pipeline.length ? (
            <div className="pipeline-breakdown">
              {pipeline.map((stage, index) => (
                <div className="pipeline-breakdown-row" key={stage.stage}>
                  <span>{stageLabels[stage.stage] || stage.stage}</span>
                  <div className="pipeline-breakdown-track">
                    <span
                      className={`pipeline-bar pipeline-bar-${index}`}
                      style={{ width: `${(stage.count / maxStage) * 100}%` }}
                    />
                  </div>
                  <strong>{stage.count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="analytics-chart-empty">No pipeline activity in this period.</div>
          )}
        </article>

        <article className="analytics-card conversion-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">STAGE PROGRESSION</p>
              <h2
                title="Counts distinct applications in the selected cohort that reached each stage; each conversion rate compares to the prior stage."
                tabIndex={0}
              >
                Stage conversion
              </h2>
            </div>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Loading stage history…</div>
          ) : !analytics ? (
            <div className="analytics-chart-empty">Stage conversion data is unavailable.</div>
          ) : (
            <StageConversionChart data={analytics.stageConversion} />
          )}
        </article>

        <article className="analytics-card outcomes-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">OFFER STATUS</p>
              <h2
                title="Offer counts are grouped by current status for offers created within the selected reporting period."
                tabIndex={0}
              >
                Offer outcomes
              </h2>
            </div>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Loading offer outcomes…</div>
          ) : !analytics ? (
            <div className="analytics-chart-empty">Offer outcome data is unavailable.</div>
          ) : (
            <OfferOutcomesChart outcomes={analytics.offerOutcomes} />
          )}
        </article>

        <article className="analytics-card jobs-card">
          <div className="analytics-card-heading">
            <div>
              <p className="eyebrow">ROLE PERFORMANCE</p>
              <h2>Most applied roles</h2>
            </div>
          </div>
          {loading && !analytics ? (
            <div className="analytics-loading" role="status">Loading roles…</div>
          ) : !analytics ? (
            <div className="analytics-chart-empty">Role performance data is unavailable.</div>
          ) : analytics.topJobs?.length ? (
            <ol className="top-jobs-list">
              {analytics.topJobs.map((job, index) => (
                <li key={job.jobId}>
                  <span className="job-rank">{String(index + 1).padStart(2, '0')}</span>
                  <span className="job-title">{job.title}</span>
                  <strong>{job.applications}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className="analytics-chart-empty">No job applications to rank yet.</div>
          )}
        </article>
      </section>

      <footer className="analytics-footer">
        <span>Metrics follow the definitions in the project KPI guide.</span>
        <span>{lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Waiting for data'}</span>
      </footer>
    </div>
  );
}

export default AnalyticsDashboard;
