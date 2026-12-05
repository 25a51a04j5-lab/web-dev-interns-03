import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

function dateInput(value) {
  return value ? String(value).slice(0, 10) : '';
}

function normalizeOffer(offer) {
  if (!offer) return null;
  const snapshot = offer.template_snapshot || {};
  return {
    ...offer,
    applicationId: offer.application_id,
    issuedAt: offer.issued_at,
    respondedAt: offer.responded_at,
    terms: {
      position: snapshot.jobTitle || '',
      salary: offer.salary,
      currency: offer.salary_currency || 'INR',
      startDate: dateInput(offer.start_date),
      expiresAt: dateInput(offer.expiry_date),
    },
  };
}

function CandidateOffers() {
  const [applications, setApplications] = useState([]);
  const [applicationId, setApplicationId] = useState('');
  const [offer, setOffer] = useState(null);
  const [responseNote, setResponseNote] = useState('');
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [loadingOffer, setLoadingOffer] = useState(false);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      try {
        setLoadingApplications(true);
        setError('');
        const result = await api.get('/applications/mine');
        if (!active) return;
        if (!Array.isArray(result.applications)) {
          throw new Error('Your application list response was incomplete.');
        }
        const ownedApplications = result.applications;
        setApplications(ownedApplications);
        setApplicationId((current) => (
          ownedApplications.some((application) => String(application.id) === current)
            ? current
            : String(ownedApplications[0]?.id || '')
        ));
      } catch (err) {
        if (active) setError(err.message || 'Unable to load your applications.');
      } finally {
        if (active) setLoadingApplications(false);
      }
    }

    loadApplications();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadOffer() {
      if (!applicationId) {
        setOffer(null);
        setLoadingOffer(false);
        return;
      }

      try {
        setLoadingOffer(true);
        setError('');
        setMessage('');
        setOffer(null);
        setResponseNote('');
        const result = await api.get(`/applications/${applicationId}/offers`);
        if (!active) return;
        if (!Array.isArray(result.data)) throw new Error('The offer list response was incomplete.');
        setOffer(normalizeOffer(result.data[0] || null));
      } catch (err) {
        if (active) setError(err.message || 'Unable to load this offer.');
      } finally {
        if (active) setLoadingOffer(false);
      }
    }

    loadOffer();
    return () => {
      active = false;
    };
  }, [applicationId]);

  async function respond(decision) {
    if (!offer || offer.status !== 'ISSUED') return;

    const action = decision === 'ACCEPTED' ? 'accept' : 'decline';
    if (!window.confirm(`Are you sure you want to ${action} this offer? This response cannot be changed.`)) {
      return;
    }

    try {
      setResponding(true);
      setError('');
      setMessage('');
      const result = await api.patch(`/offers/${offer.id}/respond`, {
        status: decision,
        responseNote: responseNote.trim() || undefined,
      });
      const updatedOffer = normalizeOffer(result.data);
      if (!updatedOffer || updatedOffer.status !== decision) {
        throw new Error('The server did not confirm your offer response.');
      }
      setOffer(updatedOffer);
      setMessage(decision === 'ACCEPTED'
        ? 'You accepted the offer.'
        : 'You declined the offer.');
    } catch (err) {
      setError(err.message || `Unable to ${action} this offer.`);
    } finally {
      setResponding(false);
    }
  }

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
  }

  return (
    <div className="hr-page">
      <div className="hr-page-heading">
        <div>
          <p className="eyebrow">CANDIDATE WORKSPACE / OFFERS</p>
          <h1>My offer</h1>
          <p className="muted">
            Review an offer shared by your recruitment contact and submit your decision.
          </p>
        </div>
      </div>

      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}

      <section className="panel hr-panel candidate-offer-lookup">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">YOUR APPLICATIONS</p>
            <h2>Select an application</h2>
          </div>
        </div>
        <div className="candidate-offer-lookup-form">
          <label>
            Application
            <select
              value={applicationId}
              onChange={(event) => setApplicationId(event.target.value)}
              disabled={loadingApplications || applications.length === 0}
            >
              {applications.length === 0 ? (
                <option value="">No applications found</option>
              ) : (
                applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    Application #{application.id} · Job #{application.jobId} · {application.stage}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>
      </section>

      {loadingApplications && <p className="muted" role="status">Loading your applications...</p>}
      {loadingOffer && <p className="muted" role="status">Loading offer details...</p>}
      {!loadingApplications && !loadingOffer && !error && applications.length === 0 && (
        <section className="panel hr-panel">
          <p className="empty-state">Submit a job application to see its offer here.</p>
        </section>
      )}
      {!loadingApplications && !loadingOffer && !error && applications.length > 0 && !offer && (
        <section className="panel hr-panel">
          <p className="empty-state">There is no issued offer for this application yet.</p>
        </section>
      )}

      {offer && (
        <section className="panel hr-panel candidate-offer-card">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">OFFER LETTER</p>
              <h2>{offer.terms?.position || 'Employment offer'}</h2>
            </div>
            <span className={`job-status status-${offer.status?.toLowerCase() || 'draft'}`}>
              {offer.status || 'UNKNOWN'}
            </span>
          </div>

          <dl className="candidate-offer-details">
            <div>
              <dt>Application</dt>
              <dd>#{offer.applicationId || applicationId}</dd>
            </div>
            <div>
              <dt>Start date</dt>
              <dd>{formatDate(offer.terms?.startDate)}</dd>
            </div>
            <div>
              <dt>Response deadline</dt>
              <dd>{formatDate(offer.terms?.expiresAt)}</dd>
            </div>
            <div>
              <dt>Issued</dt>
              <dd>{formatDate(offer.issuedAt)}</dd>
            </div>
          </dl>

          {offer.terms?.salary && (
            <div className="candidate-offer-terms">
              <h3>Annual salary</h3>
              <p>{offer.terms.currency} {Number(offer.terms.salary).toLocaleString()}</p>
            </div>
          )}

          <div className="candidate-offer-letter">
            <h3>Offer details</h3>
            <p>These terms were provided by the hiring team for your selected application.</p>
          </div>

          {offer.status === 'ISSUED' ? (
            <div className="candidate-offer-response">
              <label>
                Note to HR (optional)
                <textarea
                  rows="3"
                  maxLength="2000"
                  value={responseNote}
                  onChange={(event) => setResponseNote(event.target.value)}
                  disabled={responding}
                  placeholder="Add a note with your response"
                />
              </label>
              <div className="candidate-offer-actions">
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => respond('ACCEPTED')}
                  disabled={responding}
                >
                  {responding ? 'Submitting...' : 'Accept offer'}
                </button>
                <button
                  className="candidate-offer-decline"
                  type="button"
                  onClick={() => respond('DECLINED')}
                  disabled={responding}
                >
                  Decline offer
                </button>
              </div>
            </div>
          ) : (
            <p className="muted candidate-offer-closed">
              {offer.status === 'ACCEPTED'
                ? 'You have accepted this offer.'
                : offer.status === 'DECLINED'
                  ? 'You have declined this offer.'
                  : 'This offer is not open for a response.'}
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export default CandidateOffers;
