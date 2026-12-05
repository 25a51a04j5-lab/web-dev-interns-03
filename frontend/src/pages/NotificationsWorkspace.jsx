import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import './NotificationsWorkspace.css';

function notificationPayload(value) {
  if (!value) return {};
  if (typeof value !== 'string') return value;
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('A notification payload was malformed.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('A notification payload was malformed.');
  }
  return parsed;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

export default function NotificationsWorkspace() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadNotifications() {
    try {
      setLoading(true);
      setError('');
      const result = await api.get('/notifications/mine');
      if (!Array.isArray(result.data)) throw new Error('The notification list response was incomplete.');
      setNotifications(result.data.map((event) => ({
        ...event,
        payload: notificationPayload(event.payload),
      })));
    } catch (requestError) {
      setError(requestError.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadNotifications(); }, []);

  return (
    <div className="notification-page">
      <header className="notification-heading">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h1>Notifications</h1>
          <p className="muted">Updates related to your applications and hiring activity.</p>
        </div>
        <button className="small-action" type="button" onClick={loadNotifications} disabled={loading}>
          Refresh
        </button>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {loading ? <p className="muted" role="status">Loading notifications...</p>
        : error ? null
          : notifications.length === 0 ? (
            <section className="panel notification-empty">
              <h2>You’re all caught up</h2>
              <p className="muted">New workflow updates will appear here.</p>
            </section>
          ) : (
            <div className="notification-list">
              {notifications.map((event) => (
                <article className="panel notification-card" key={event.id}>
                  <div className="notification-marker" aria-hidden="true">•</div>
                  <div className="notification-copy">
                    <p className="eyebrow">{String(event.event_type || 'UPDATE').replaceAll('_', ' ')}</p>
                    <h2>{event.payload.subject || 'Recruitment update'}</h2>
                    <p>{event.payload.message || 'There is a new update in your recruitment workspace.'}</p>
                    {event.payload.scheduledAt && <p className="muted">Scheduled: {formatDate(event.payload.scheduledAt)}</p>}
                    <small>{formatDate(event.created_at)}</small>
                  </div>
                  <div className="notification-delivery">
                    <span className={`notification-status ${event.delivery_status || 'pending'}`}>
                      {event.delivery_status || 'pending'}
                    </span>
                    {event.payload.deliveryMode === 'mock' && (
                      <span className="notification-mode mock">Simulated · no email sent</span>
                    )}
                    {event.payload.deliveryMode === 'smtp' && (
                      <span className="notification-mode">Email delivery enabled</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
    </div>
  );
}
