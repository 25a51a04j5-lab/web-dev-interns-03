import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';

const emptyTerms = {
  salary: '',
  currency: 'INR',
  startDate: '',
  expiresAt: '',
};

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
    terms: {
      position: snapshot.jobTitle || '',
      salary: offer.salary,
      currency: offer.salary_currency || 'INR',
      startDate: dateInput(offer.start_date),
      expiresAt: dateInput(offer.expiry_date),
    },
  };
}

function getTerms(offer) {
  return {
    salary: offer?.terms?.salary ?? '',
    currency: offer?.terms?.currency || 'INR',
    startDate: offer?.terms?.startDate || '',
    expiresAt: offer?.terms?.expiresAt || '',
  };
}

function HROffers() {
  const [applications, setApplications] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [offer, setOffer] = useState(null);
  const [loadedOfferFor, setLoadedOfferFor] = useState('');
  const [terms, setTerms] = useState(emptyTerms);
  const [loadingApplications, setLoadingApplications] = useState(true);
  const [loadingOffer, setLoadingOffer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const eligibleApplications = useMemo(
    () => applications.filter((application) => ['SELECTED', 'OFFERED'].includes(application.stage)),
    [applications],
  );
  const selectedApplication = eligibleApplications.find(
    (application) => String(application.id) === String(selectedId),
  );
  const isEditable = !offer && selectedApplication?.stage === 'SELECTED';

  useEffect(() => {
    let active = true;

    async function loadApplications() {
      try {
        setLoadingApplications(true);
        setError('');
        const result = await api.get('/applications');
        if (!active) return;

        if (!Array.isArray(result.applications)) {
          throw new Error('The application list response was incomplete.');
        }
        const eligible = result.applications.filter(
          (application) => ['SELECTED', 'OFFERED'].includes(application.stage),
        );
        setApplications(eligible);
        setSelectedId((current) => (
          eligible.some((application) => String(application.id) === String(current))
            ? current
            : String(eligible[0]?.id || '')
        ));
      } catch (err) {
        if (active) setError(err.message || 'Unable to load eligible applications.');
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
      if (!selectedId) {
        setOffer(null);
        setTerms(emptyTerms);
        setLoadedOfferFor('');
        return;
      }

      try {
        setLoadingOffer(true);
        setError('');
        setMessage('');
        const result = await api.get(`/applications/${selectedId}/offers`);
        if (!active) return;

        if (!Array.isArray(result.data)) throw new Error('The offer list response was incomplete.');
        const loadedOffer = normalizeOffer(result.data[0] || null);
        setOffer(loadedOffer);
        setTerms(getTerms(loadedOffer));
      } catch (err) {
        if (!active) return;
        if (err.status === 404) {
          setOffer(null);
          setTerms(emptyTerms);
        } else {
          setError(err.message || 'Unable to load offer details.');
        }
      } finally {
        if (active) {
          setLoadingOffer(false);
          setLoadedOfferFor(String(selectedId));
        }
      }
    }

    loadOffer();
    return () => {
      active = false;
    };
  }, [selectedId]);

  function updateTerm(event) {
    const { name, value } = event.target;
    setTerms((current) => ({ ...current, [name]: value }));
  }

  async function saveDraft(event) {
    event.preventDefault();
    if (!selectedId) return;

    try {
      setSaving(true);
      setError('');
      setMessage('');
      const result = await api.post(`/applications/${selectedId}/offers`, {
        salary: Number(terms.salary),
        currency: terms.currency,
        joiningDate: terms.startDate,
        expiresAt: terms.expiresAt,
      });
      const savedOffer = normalizeOffer(result.data);
      if (!savedOffer || savedOffer.status !== 'DRAFT') {
        throw new Error('The server did not confirm that the offer draft was saved.');
      }
      setOffer(savedOffer);
      setTerms(getTerms(savedOffer));
      setMessage('Offer draft saved. Review the terms before issuing it.');
    } catch (err) {
      setError(err.message || 'Unable to save the offer draft.');
    } finally {
      setSaving(false);
    }
  }

  async function issueOffer() {
    if (!selectedId || offer?.status !== 'DRAFT') return;
    if (!window.confirm('Issue this offer to the candidate? The issued offer cannot be edited.')) {
      return;
    }

    try {
      setIssuing(true);
      setError('');
      setMessage('');
      const result = await api.patch(`/offers/${offer.id}/issue`, {});
      const issuedOffer = normalizeOffer(result.data);
      if (!issuedOffer || issuedOffer.status !== 'ISSUED') {
        throw new Error('The server did not confirm that the offer was issued.');
      }
      setOffer(issuedOffer);
      setMessage('Offer issued successfully.');
    } catch (err) {
      setError(err.message || 'Unable to issue the offer.');
    } finally {
      setIssuing(false);
    }
  }

  function formatDate(value) {
    if (!value) return 'Not issued';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
  }

  return (
    <div className="hr-page">
      <div className="hr-page-heading">
        <div>
          <p className="eyebrow">RECRUITMENT / OFFERS</p>
          <h1>Offers &amp; onboarding</h1>
          <p className="muted">
            Prepare a candidate offer, review its generated letter, and issue it.
          </p>
        </div>
      </div>

      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}

      <section className="panel hr-panel offer-workspace">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">OFFER WORKFLOW</p>
            <h2>Selected candidates</h2>
          </div>
          <label className="offer-application-picker">
            Application
            <select
              value={selectedId}
              onChange={(event) => setSelectedId(event.target.value)}
              disabled={loadingApplications || eligibleApplications.length === 0}
            >
              {eligibleApplications.length === 0 ? (
                <option value="">No selected candidates</option>
              ) : (
                eligibleApplications.map((application) => (
                  <option key={application.id} value={application.id}>
                    Application #{application.id} · Job #{application.jobId} · {application.stage}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        {loadingApplications ? (
          <p className="muted" role="status">Loading selected candidates...</p>
        ) : eligibleApplications.length === 0 ? (
          <div className="empty-state">
            No selected candidates are ready for an offer yet. Move an application to
            Selected in the pipeline to begin.
          </div>
        ) : loadingOffer || loadedOfferFor !== String(selectedId) ? (
          <p className="muted" role="status">Loading offer details...</p>
        ) : (
          <div className="offer-layout">
            <div className="offer-form-column">
              <div className="offer-status-row">
                <span className="muted">Current offer status</span>
                <span className={`job-status status-${(offer?.status || 'DRAFT').toLowerCase()}`}>
                  {offer?.status || 'NOT DRAFTED'}
                </span>
              </div>

              <form className="offer-form" onSubmit={saveDraft}>
                <div className="offer-form-grid">
                  <label>
                    Annual salary
                    <input
                      name="salary"
                      type="number"
                      min="1"
                      step="0.01"
                      value={terms.salary}
                      onChange={updateTerm}
                      required
                      disabled={!isEditable || saving || issuing}
                    />
                  </label>
                  <label>
                    Currency
                    <select
                      name="currency"
                      value={terms.currency}
                      onChange={updateTerm}
                      disabled={!isEditable || saving || issuing}
                    >
                      <option value="INR">INR</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </label>
                </div>

                <div className="offer-form-grid">
                  <label>
                    Expected start date
                    <input
                      name="startDate"
                      type="date"
                      value={terms.startDate}
                      onChange={updateTerm}
                      required
                      disabled={!isEditable || saving || issuing}
                    />
                  </label>
                  <label>
                    Candidate response deadline
                    <input
                      name="expiresAt"
                      type="date"
                      value={terms.expiresAt}
                      onChange={updateTerm}
                      required
                      disabled={!isEditable || saving || issuing}
                    />
                  </label>
                </div>

                {isEditable && (
                  <div className="offer-actions">
                    <button className="primary-button" type="submit" disabled={saving || issuing}>
                      {saving ? 'Saving draft...' : 'Save offer draft'}
                    </button>
                  </div>
                )}
              </form>

              {offer?.status === 'DRAFT' && (
                <div className="offer-actions">
                  <button
                    className="small-action"
                    type="button"
                    onClick={issueOffer}
                    disabled={saving || issuing}
                  >
                    {issuing ? 'Issuing offer...' : 'Issue offer'}
                  </button>
                </div>
              )}

              {offer?.issuedAt && (
                <p className="muted offer-issued-at">
                  Issued {formatDate(offer.issuedAt)}
                </p>
              )}
            </div>

            <aside className="offer-preview" aria-label="Offer summary">
              <p className="eyebrow">OFFER SUMMARY</p>
              <h3>{offer?.terms?.position || 'Position is taken from the selected job'}</h3>
              <p>
                {offer
                  ? `${offer.terms.currency} ${Number(offer.terms.salary).toLocaleString()}`
                  : terms.salary
                    ? `${terms.currency} ${Number(terms.salary).toLocaleString()}`
                    : 'Enter salary to review the offer terms.'}
              </p>
              <p className="muted">
                Start date: {formatDate(offer?.terms?.startDate || terms.startDate)}
              </p>
              <p className="muted">
                Response deadline: {formatDate(offer?.terms?.expiresAt || terms.expiresAt)}
              </p>
              {!offer && selectedApplication?.stage !== 'SELECTED' && (
                <p className="muted">
                  Offers can only be created after the application reaches Selected.
                </p>
              )}
            </aside>
          </div>
        )}
      </section>

      <section className="panel hr-panel onboarding-notice">
        <p className="eyebrow">NEXT STEP</p>
        <h2>Onboarding tasks</h2>
        <p className="muted">
          Candidate onboarding task management will be available after an offer is accepted.
        </p>
      </section>
    </div>
  );
}

export default HROffers;
