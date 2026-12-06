import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import './NotificationsWorkspace.css';

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

function metadataText(metadata) {
  if (typeof metadata === 'string') {
    const parsed = JSON.parse(metadata);
    return JSON.stringify(parsed, null, 2);
  }
  return JSON.stringify(metadata || {}, null, 2);
}

export default function ActivityWorkspace() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadActivity() {
      try {
        const result = await api.get('/activity-logs?limit=200');
        if (!Array.isArray(result.data)) throw new Error('The activity log response was incomplete.');
        const formatted = result.data.map((event) => ({
          ...event,
          metadataText: metadataText(event.metadata),
        }));
        if (active) setEvents(formatted);
      } catch (requestError) {
        if (active) setError(requestError.message || 'Unable to load activity history.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadActivity();
    return () => { active = false; };
  }, []);

  return (
    <div className="notification-page">
      <header className="notification-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Activity history</h1>
          <p className="muted">A trace of sensitive and workflow actions across this system.</p>
        </div>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {loading ? <p className="muted" role="status">Loading activity history...</p>
        : error ? null
          : events.length === 0 ? <p className="empty-state">No recorded activity yet.</p>
            : (
              <div className="notification-list">
                {events.map((event) => (
                  <article className="panel activity-card" key={event.id}>
                    <div className="activity-event-heading">
                      <div>
                        <p className="eyebrow">{event.entity_type || 'SYSTEM'} · #{event.entity_id || '—'}</p>
                        <h2>{String(event.action).replaceAll('_', ' ')}</h2>
                      </div>
                      <time>{formatDate(event.created_at)}</time>
                    </div>
                    <p className="muted">Actor #{event.actor_id || 'system'}</p>
                    <pre>{event.metadataText}</pre>
                  </article>
                ))}
              </div>
            )}
    </div>
  );
}
