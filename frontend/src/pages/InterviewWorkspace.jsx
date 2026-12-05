import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import './InterviewWorkspace.css';

function normalizeInterview(interview) {
  return {
    ...interview,
    applicationId: interview.application_id ?? interview.applicationId,
    scheduledAt: interview.scheduled_at ?? interview.scheduledAt,
    durationMinutes: interview.duration_minutes ?? interview.durationMinutes,
    meetingUrl: interview.meeting_url ?? interview.meetingUrl,
    cancellationReason: interview.cancellation_reason ?? interview.cancellationReason,
  };
}

function localDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Schedule unavailable' : date.toLocaleString();
}

function CandidateInterviews() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadInterviews() {
      try {
        setLoading(true);
        setError('');
        const result = await api.get('/applications/mine');
        if (!Array.isArray(result.applications)) {
          throw new Error('Your application list response was incomplete.');
        }
        const lists = await Promise.all(result.applications.map(
          (application) => api.get(`/applications/${application.id}/interviews`),
        ));
        const all = lists.flatMap((response, index) => {
          if (!Array.isArray(response.data)) throw new Error('An interview list response was incomplete.');
          return response.data.map((item) => ({
            ...normalizeInterview(item),
            applicationId: result.applications[index].id,
          }));
        });
        if (active) setInterviews(all.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)));
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load your interviews.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInterviews();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="interview-page">
      <header className="interview-heading">
        <p className="eyebrow">CANDIDATE WORKSPACE</p>
        <h1>My interviews</h1>
        <p className="muted">Review interview schedules shared by your hiring team.</p>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {loading ? (
        <p className="muted" role="status">Loading your interviews...</p>
      ) : !error && interviews.length === 0 ? (
        <section className="panel interview-empty">
          <h2>No interviews scheduled</h2>
          <p className="muted">When an interview is scheduled for one of your applications, it will appear here.</p>
        </section>
      ) : (
        <div className="interview-list">
          {interviews.map((interview) => (
            <article className="panel interview-card" key={interview.id}>
              <div className="interview-card-heading">
                <div>
                  <p className="eyebrow">APPLICATION #{interview.applicationId}</p>
                  <h2>{formatDate(interview.scheduledAt)}</h2>
                </div>
                <span className={`job-status status-${interview.status.toLowerCase()}`}>{interview.status}</span>
              </div>
              <p className="muted">{interview.durationMinutes} minutes</p>
              {interview.meetingUrl && (
                <a className="interview-link" href={interview.meetingUrl} target="_blank" rel="noreferrer">
                  Open meeting link
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function HRInterviews({ user }) {
  const [applications, setApplications] = useState([]);
  const [interviewers, setInterviewers] = useState([]);
  const [interviewerId, setInterviewerId] = useState(user.role === 'HR' ? String(user.id) : '');
  const [selectedId, setSelectedId] = useState('');
  const [interviews, setInterviews] = useState([]);
  const [feedbackHistory, setFeedbackHistory] = useState({});
  const [schedule, setSchedule] = useState({ scheduledAt: '', durationMinutes: '60', meetingUrl: '' });
  const [feedback, setFeedback] = useState({});
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [loadingInterviews, setLoadingInterviews] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const interviewableApplications = useMemo(
    () => applications.filter((application) => ['SCREENING', 'INTERVIEW'].includes(application.stage)),
    [applications],
  );
  const selectedApplication = interviewableApplications.find(
    (application) => String(application.id) === selectedId,
  );

  useEffect(() => {
    let active = true;
    async function loadApplications() {
      try {
        const result = await api.get('/applications');
        if (!Array.isArray(result.applications)) throw new Error('The application list response was incomplete.');
        const usersResult = user.role === 'ADMIN' ? await api.get('/auth/users') : null;
        if (usersResult && !Array.isArray(usersResult.users)) {
          throw new Error('The staff list response was incomplete.');
        }
        if (active) {
          setApplications(result.applications);
          if (usersResult) {
            const hrUsers = usersResult.users.filter((item) => item.role === 'HR');
            setInterviewers(hrUsers);
            setInterviewerId(String(hrUsers[0]?.id || ''));
          }
          const eligible = result.applications.filter(
            (application) => ['SCREENING', 'INTERVIEW'].includes(application.stage),
          );
          setSelectedId(String(eligible[0]?.id || ''));
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load applications.');
      } finally {
        if (active) setLoadingApplications(false);
      }
    }
    loadApplications();
    return () => { active = false; };
  }, []);

  async function refreshInterviews(applicationId = selectedId) {
    if (!applicationId) {
      setInterviews([]);
      return;
    }
    setLoadingInterviews(true);
    try {
      const result = await api.get(`/applications/${applicationId}/interviews`);
      if (!Array.isArray(result.data)) throw new Error('The interview list response was incomplete.');
      setInterviews(result.data.map(normalizeInterview));
    } finally {
      setLoadingInterviews(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (!selectedId) {
      setInterviews([]);
      return undefined;
    }
    async function loadInterviews() {
      try {
        setLoadingInterviews(true);
        setError('');
        const result = await api.get(`/applications/${selectedId}/interviews`);
        if (!Array.isArray(result.data)) throw new Error('The interview list response was incomplete.');
        if (active) setInterviews(result.data.map(normalizeInterview));
        if (user.role !== 'CANDIDATE') {
          const feedbackResults = await Promise.all(result.data.map(
            (interview) => api.get(`/interviews/${interview.id}/feedback`),
          ));
          const nextFeedback = {};
          feedbackResults.forEach((response, index) => {
            if (!Array.isArray(response.data)) throw new Error('An interview feedback response was incomplete.');
            nextFeedback[result.data[index].id] = response.data;
          });
          if (active) setFeedbackHistory(nextFeedback);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load interviews.');
      } finally {
        if (active) setLoadingInterviews(false);
      }
    }
    loadInterviews();
    return () => { active = false; };
  }, [selectedId]);

  async function scheduleInterview(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      const result = await api.post(`/applications/${selectedId}/interviews`, {
        interviewerId: Number(interviewerId),
        scheduledAt: new Date(schedule.scheduledAt).toISOString(),
        durationMinutes: Number(schedule.durationMinutes),
        meetingUrl: schedule.meetingUrl.trim() || null,
      });
      if (!result.data?.id) throw new Error('The server did not confirm the interview schedule.');
      setMessage('Interview scheduled successfully.');
      setSchedule({ scheduledAt: '', durationMinutes: '60', meetingUrl: '' });
      await refreshInterviews();
    } catch (requestError) {
      setError(requestError.message || 'Unable to schedule the interview.');
    } finally {
      setSaving(false);
    }
  }

  async function rescheduleInterview(interview) {
    const requested = window.prompt('Enter the new date and time (ISO format).', localDateTime(interview.scheduledAt));
    if (!requested) return;
    try {
      setError('');
      setMessage('');
      const result = await api.patch(`/interviews/${interview.id}/reschedule`, {
        scheduledAt: new Date(requested).toISOString(),
        meetingUrl: interview.meetingUrl || null,
      });
      if (!result.data?.id) throw new Error('The server did not confirm the new interview schedule.');
      setMessage('Interview rescheduled.');
      await refreshInterviews();
    } catch (requestError) {
      setError(requestError.message || 'Unable to reschedule the interview.');
    }
  }

  async function cancelInterview(interview) {
    const reason = window.prompt('Why is this interview being cancelled?', '');
    if (reason === null) return;
    try {
      setError('');
      setMessage('');
      const result = await api.patch(`/interviews/${interview.id}/cancel`, { reason });
      if (result.data?.status !== 'CANCELLED') throw new Error('The server did not confirm cancellation.');
      setMessage('Interview cancelled.');
      await refreshInterviews();
    } catch (requestError) {
      setError(requestError.message || 'Unable to cancel the interview.');
    }
  }

  async function submitFeedback(event, interviewId) {
    event.preventDefault();
    const entry = feedback[interviewId] || { rating: '', comments: '' };
    try {
      setError('');
      setMessage('');
      const result = await api.post(`/interviews/${interviewId}/feedback`, {
        rating: entry.rating ? Number(entry.rating) : undefined,
        comments: entry.comments,
      });
      if (!result.data?.id) throw new Error('The server did not confirm feedback was saved.');
      setMessage('Interview feedback saved.');
      setFeedback((current) => ({ ...current, [interviewId]: { rating: '', comments: '' } }));
      const latest = await api.get(`/interviews/${interviewId}/feedback`);
      if (!Array.isArray(latest.data)) throw new Error('The feedback list response was incomplete.');
      setFeedbackHistory((current) => ({ ...current, [interviewId]: latest.data }));
    } catch (requestError) {
      setError(requestError.message || 'Unable to save feedback.');
    }
  }

  if (loadingApplications) return <p className="muted" role="status">Loading applications...</p>;

  return (
    <div className="interview-page">
      <header className="interview-heading">
        <p className="eyebrow">RECRUITMENT WORKSPACE</p>
        <h1>Interview management</h1>
        <p className="muted">Schedule conversations, keep candidates informed, and capture panel feedback.</p>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}
      {interviewableApplications.length === 0 ? (
        <section className="panel interview-empty">
          <h2>No applications ready for interviews</h2>
          <p className="muted">Move an application into Screening or Interview to schedule a meeting.</p>
        </section>
      ) : (
        <>
          <section className="panel interview-panel">
            <label>
              Application
              <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                {interviewableApplications.map((application) => (
                  <option key={application.id} value={application.id}>
                    Application #{application.id} · Job #{application.jobId} · {application.stage}
                  </option>
                ))}
              </select>
            </label>
            <h2>Schedule an interview</h2>
            <form className="interview-form" onSubmit={scheduleInterview}>
              {user.role === 'ADMIN' && (
                <label>
                  HR interviewer
                  <select
                    value={interviewerId}
                    onChange={(event) => setInterviewerId(event.target.value)}
                    required
                  >
                    {interviewers.map((interviewer) => (
                      <option key={interviewer.id} value={interviewer.id}>{interviewer.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Date and time
                <input
                  type="datetime-local"
                  value={schedule.scheduledAt}
                  onChange={(event) => setSchedule((current) => ({ ...current, scheduledAt: event.target.value }))}
                  required
                />
              </label>
              <label>
                Duration
                <select
                  value={schedule.durationMinutes}
                  onChange={(event) => setSchedule((current) => ({ ...current, durationMinutes: event.target.value }))}
                >
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                  <option value="90">90 minutes</option>
                  <option value="120">120 minutes</option>
                </select>
              </label>
              <label className="interview-form-wide">
                Meeting link (optional)
                <input
                  type="url"
                  value={schedule.meetingUrl}
                  onChange={(event) => setSchedule((current) => ({ ...current, meetingUrl: event.target.value }))}
                  placeholder="https://..."
                />
              </label>
              <button className="primary-button" type="submit" disabled={saving || !selectedApplication || !interviewerId}>
                {saving ? 'Scheduling...' : 'Schedule interview'}
              </button>
            </form>
          </section>
          <section className="interview-section">
            <div className="interview-section-heading">
              <div><p className="eyebrow">APPLICATION #{selectedId}</p><h2>Interview timeline</h2></div>
            </div>
            {loadingInterviews ? <p className="muted" role="status">Loading interviews...</p>
              : interviews.length === 0 ? <p className="empty-state">No interviews scheduled for this application.</p>
                : interviews.map((interview) => (
                  <article className="panel interview-card" key={interview.id}>
                    <div className="interview-card-heading">
                      <div><p className="eyebrow">INTERVIEW #{interview.id}</p><h3>{formatDate(interview.scheduledAt)}</h3></div>
                      <span className={`job-status status-${interview.status.toLowerCase()}`}>{interview.status}</span>
                    </div>
                    <p className="muted">{interview.durationMinutes} minutes{interview.meetingUrl ? ` · ${interview.meetingUrl}` : ''}</p>
                    {interview.status !== 'CANCELLED' && (
                      <div className="interview-actions">
                        <button className="small-action" type="button" onClick={() => rescheduleInterview(interview)}>Reschedule</button>
                        <button className="candidate-offer-decline" type="button" onClick={() => cancelInterview(interview)}>Cancel interview</button>
                      </div>
                    )}
                    <form className="interview-feedback" onSubmit={(event) => submitFeedback(event, interview.id)}>
                      <label>
                        Interview feedback
                        <textarea
                          rows="3"
                          maxLength="5000"
                          value={feedback[interview.id]?.comments || ''}
                          onChange={(event) => setFeedback((current) => ({
                            ...current,
                            [interview.id]: { ...current[interview.id], comments: event.target.value },
                          }))}
                          required
                        />
                      </label>
                      <label>
                        Rating
                        <select
                          value={feedback[interview.id]?.rating || ''}
                          onChange={(event) => setFeedback((current) => ({
                            ...current,
                            [interview.id]: { ...current[interview.id], rating: event.target.value },
                          }))}
                        >
                          <option value="">No rating</option>
                          {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
                        </select>
                      </label>
                      <button className="small-action" type="submit">Save feedback</button>
                    </form>
                    {(feedbackHistory[interview.id] || []).length > 0 && (
                      <div className="interview-feedback-history">
                        <h4>Saved panel feedback</h4>
                        {feedbackHistory[interview.id].map((item) => (
                          <article key={item.id}>
                            <strong>{item.author_name || 'Recruiter'}{item.rating ? ` · ${item.rating}/5` : ''}</strong>
                            <p>{item.comments}</p>
                          </article>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
          </section>
        </>
      )}
    </div>
  );
}

export default function InterviewWorkspace({ user }) {
  return user.role === 'CANDIDATE' ? <CandidateInterviews /> : <HRInterviews user={user} />;
}
