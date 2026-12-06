import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import './OnboardingWorkspace.css';

function normalizeTask(task) {
  const dueAt = task.due_at ?? task.dueAt;
  const completedAt = task.completed_at ?? task.completedAt;
  return {
    ...task,
    applicationId: task.application_id ?? task.applicationId,
    dueAt: dueAt instanceof Date ? dueAt.toISOString() : dueAt,
    completedAt: completedAt instanceof Date ? completedAt.toISOString() : completedAt,
  };
}

function formatDue(value) {
  if (!value) return 'No due date';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Due date unavailable' : date.toLocaleDateString();
}

function CandidateOnboarding() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingTask, setSavingTask] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadTasks() {
    setLoading(true);
    setError('');
    try {
      const result = await api.get('/applications/mine');
      if (!Array.isArray(result.applications)) throw new Error('Your application list response was incomplete.');
      const responses = await Promise.all(result.applications.map(
        (application) => api.get(`/applications/${application.id}/onboarding-tasks`),
      ));
      const items = responses.flatMap((response, index) => {
        if (!Array.isArray(response.data)) throw new Error('An onboarding task response was incomplete.');
        return response.data.map((task) => ({
          ...normalizeTask(task),
          applicationId: result.applications[index].id,
        }));
      });
      setTasks(items);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load your onboarding tasks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadTasks(); }, []);

  async function completeTask(task) {
    try {
      setSavingTask(task.id);
      setError('');
      setMessage('');
      const result = await api.patch(`/onboarding-tasks/${task.id}/complete`, {});
      if (!result.data?.completed_at && !result.data?.completedAt) {
        throw new Error('The server did not confirm the task completion.');
      }
      setTasks((current) => current.map((item) => (
        item.id === task.id ? normalizeTask(result.data) : item
      )));
      setMessage('Onboarding task marked complete.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to complete this task.');
    } finally {
      setSavingTask(null);
    }
  }

  const pending = tasks.filter((task) => !task.completedAt).length;

  return (
    <div className="onboarding-page">
      <header className="onboarding-heading">
        <p className="eyebrow">CANDIDATE WORKSPACE</p>
        <h1>My onboarding</h1>
        <p className="muted">Keep track of the next steps shared by your hiring team.</p>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}
      {!loading && tasks.length > 0 && (
        <section className="onboarding-summary panel">
          <strong>{pending}</strong>
          <span>{pending === 1 ? 'task left to complete' : 'tasks left to complete'}</span>
        </section>
      )}
      {loading ? <p className="muted" role="status">Loading your onboarding tasks...</p>
        : error ? null
          : tasks.length === 0 ? (
            <section className="panel onboarding-empty">
              <h2>No onboarding tasks yet</h2>
              <p className="muted">Your checklist will appear here after you accept an offer and the hiring team assigns tasks.</p>
            </section>
          ) : (
            <div className="onboarding-task-list">
              {tasks.map((task) => (
                <article className={`panel onboarding-task ${task.completedAt ? 'completed' : ''}`} key={task.id}>
                  <div className="onboarding-task-main">
                    <span className="onboarding-check" aria-hidden="true">{task.completedAt ? '✓' : '•'}</span>
                    <div>
                      <p className="eyebrow">APPLICATION #{task.applicationId} · DUE {formatDue(task.dueAt)}</p>
                      <h2>{task.title}</h2>
                      {task.description && <p className="muted">{task.description}</p>}
                    </div>
                  </div>
                  {task.completedAt ? (
                    <span className="onboarding-complete-label">Completed</span>
                  ) : (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => completeTask(task)}
                      disabled={savingTask === task.id}
                    >
                      {savingTask === task.id ? 'Saving...' : 'Mark complete'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
    </div>
  );
}

function HROnboarding() {
  const [applications, setApplications] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [tasks, setTasks] = useState([]);
  const [form, setForm] = useState({ title: '', description: '', dueAt: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const selectedApplication = useMemo(
    () => applications.find((application) => String(application.id) === selectedId),
    [applications, selectedId],
  );

  useEffect(() => {
    let active = true;
    async function loadAcceptedApplications() {
      try {
        const result = await api.get('/applications');
        if (!Array.isArray(result.applications)) throw new Error('The application list response was incomplete.');
        const offered = result.applications.filter((application) => application.stage === 'OFFERED');
        const offerLists = await Promise.all(offered.map(
          (application) => api.get(`/applications/${application.id}/offers`),
        ));
        const accepted = offered.filter((application, index) => {
          const offers = offerLists[index].data;
          if (!Array.isArray(offers)) throw new Error('An offer list response was incomplete.');
          return offers.some((offer) => offer.status === 'ACCEPTED');
        });
        if (active) {
          setApplications(accepted);
          setSelectedId(String(accepted[0]?.id || ''));
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load accepted offers.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAcceptedApplications();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedId) {
      setTasks([]);
      return undefined;
    }
    async function loadTasks() {
      try {
        setError('');
        const result = await api.get(`/applications/${selectedId}/onboarding-tasks`);
        if (!Array.isArray(result.data)) throw new Error('The onboarding task response was incomplete.');
        if (active) setTasks(result.data.map(normalizeTask));
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load onboarding tasks.');
      }
    }
    loadTasks();
    return () => { active = false; };
  }, [selectedId]);

  async function createTask(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError('');
      setMessage('');
      const result = await api.post(`/applications/${selectedId}/onboarding-tasks`, {
        title: form.title,
        description: form.description,
        dueAt: form.dueAt ? new Date(`${form.dueAt}T23:59:59`).toISOString() : null,
      });
      if (!result.data?.id) throw new Error('The server did not confirm the task was created.');
      setTasks((current) => [...current, normalizeTask(result.data)]);
      setForm({ title: '', description: '', dueAt: '' });
      setMessage('Onboarding task assigned.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to assign this task.');
    } finally {
      setSaving(false);
    }
  }

  async function updateTask(event, task) {
    event.preventDefault();
    try {
      setError('');
      setMessage('');
      const result = await api.patch(`/onboarding-tasks/${task.id}`, {
        title: task.title,
        description: task.description || '',
        dueAt: task.dueAt || null,
      });
      if (!result.data?.id) throw new Error('The server did not confirm the task update.');
      setTasks((current) => current.map((item) => item.id === task.id ? normalizeTask(result.data) : item));
      setMessage('Onboarding task updated.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this task.');
    }
  }

  if (loading) return <p className="muted" role="status">Loading accepted offers...</p>;

  return (
    <div className="onboarding-page">
      <header className="onboarding-heading">
        <p className="eyebrow">RECRUITMENT WORKSPACE</p>
        <h1>Onboarding checklists</h1>
        <p className="muted">Assign practical next steps after a candidate accepts an offer.</p>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}
      {applications.length === 0 ? (
        <section className="panel onboarding-empty">
          <h2>No accepted offers yet</h2>
          <p className="muted">Candidate checklists become available once an offer has been accepted.</p>
        </section>
      ) : (
        <>
          <section className="panel onboarding-panel">
            <label>
              Accepted application
              <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
                {applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    Application #{application.id} · Job #{application.jobId}
                  </option>
                ))}
              </select>
            </label>
            <h2>Assign a task{selectedApplication ? ` · Application #${selectedApplication.id}` : ''}</h2>
            <form className="onboarding-form" onSubmit={createTask}>
              <label>
                Task title
                <input
                  value={form.title}
                  maxLength="180"
                  onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                  required
                />
              </label>
              <label>
                Due date (optional)
                <input
                  type="date"
                  value={form.dueAt}
                  onChange={(event) => setForm((current) => ({ ...current, dueAt: event.target.value }))}
                />
              </label>
              <label className="onboarding-form-wide">
                Instructions (optional)
                <textarea
                  rows="3"
                  maxLength="5000"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                />
              </label>
              <button className="primary-button" type="submit" disabled={saving}>
                {saving ? 'Assigning...' : 'Assign onboarding task'}
              </button>
            </form>
          </section>
          <section className="onboarding-task-list">
            <h2>Assigned checklist</h2>
            {tasks.length === 0 ? <p className="empty-state">No tasks assigned to this application yet.</p>
              : tasks.map((task) => (
                <form className={`panel onboarding-task onboarding-edit-form ${task.completedAt ? 'completed' : ''}`} key={task.id} onSubmit={(event) => updateTask(event, task)}>
                  <div className="onboarding-task-status">
                    <strong>{task.completedAt ? 'Completed' : 'Pending'}</strong>
                    {task.completedAt && <span>{formatDue(task.completedAt)}</span>}
                  </div>
                  <label>
                    Task
                    <input
                      value={task.title}
                      disabled={Boolean(task.completedAt)}
                      onChange={(event) => setTasks((current) => current.map((item) => (
                        item.id === task.id ? { ...item, title: event.target.value } : item
                      )))}
                    />
                  </label>
                  <label>
                    Due date
                    <input
                      type="date"
                      value={task.dueAt ? String(task.dueAt).slice(0, 10) : ''}
                      disabled={Boolean(task.completedAt)}
                      onChange={(event) => setTasks((current) => current.map((item) => (
                        item.id === task.id ? { ...item, dueAt: event.target.value } : item
                      )))}
                    />
                  </label>
                  <label className="onboarding-form-wide">
                    Instructions
                    <textarea
                      rows="2"
                      value={task.description || ''}
                      disabled={Boolean(task.completedAt)}
                      onChange={(event) => setTasks((current) => current.map((item) => (
                        item.id === task.id ? { ...item, description: event.target.value } : item
                      )))}
                    />
                  </label>
                  {!task.completedAt && <button className="small-action" type="submit">Save changes</button>}
                </form>
              ))}
          </section>
        </>
      )}
    </div>
  );
}

export default function OnboardingWorkspace({ user }) {
  return user.role === 'CANDIDATE' ? <CandidateOnboarding /> : <HROnboarding />;
}
