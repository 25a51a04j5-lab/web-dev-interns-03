import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import './AdminWorkspace.css';

const emptyStaff = { name: '', email: '', password: '', role: 'HR' };

export default function AdminWorkspace() {
  const [company, setCompany] = useState({ name: '', website: '', description: '' });
  const [staff, setStaff] = useState([]);
  const [staffForm, setStaffForm] = useState(emptyStaff);
  const [loading, setLoading] = useState(true);
  const [savingCompany, setSavingCompany] = useState(false);
  const [savingStaff, setSavingStaff] = useState(false);
  const [updatingUser, setUpdatingUser] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function loadWorkspace() {
    setError('');
    const [companyResult, staffResult] = await Promise.all([
      api.get('/company/me'),
      api.get('/auth/users'),
    ]);
    if (!companyResult.company || !Array.isArray(staffResult.users)) {
      throw new Error('The administration response was incomplete.');
    }
    setCompany({
      name: companyResult.company.name || '',
      website: companyResult.company.website || '',
      description: companyResult.company.description || '',
    });
    setStaff(staffResult.users);
  }

  useEffect(() => {
    let active = true;
    loadWorkspace()
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Unable to load administration data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function saveCompany(event) {
    event.preventDefault();
    try {
      setSavingCompany(true);
      setError('');
      setMessage('');
      const result = await api.patch('/company/me', company);
      if (!result.company?.id) throw new Error('The server did not confirm the company update.');
      setCompany({
        name: result.company.name || '',
        website: result.company.website || '',
        description: result.company.description || '',
      });
      setMessage('Company profile updated.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to update the company profile.');
    } finally {
      setSavingCompany(false);
    }
  }

  async function createStaff(event) {
    event.preventDefault();
    try {
      setSavingStaff(true);
      setError('');
      setMessage('');
      const result = await api.post('/auth/users', staffForm);
      if (!result.user?.id) throw new Error('The server did not confirm the staff account.');
      setStaffForm(emptyStaff);
      await loadWorkspace();
      setMessage('Staff account created.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to create the staff account.');
    } finally {
      setSavingStaff(false);
    }
  }

  async function setUserStatus(user) {
    const isActive = !user.isActive;
    try {
      setUpdatingUser(user.id);
      setError('');
      setMessage('');
      const result = await api.patch(`/auth/users/${user.id}/status`, { isActive });
      if (result.user?.isActive !== isActive) throw new Error('The server did not confirm the account status change.');
      setStaff((current) => current.map((item) => item.id === user.id ? result.user : item));
      setMessage(isActive ? 'Staff account reactivated.' : 'Staff account deactivated.');
    } catch (requestError) {
      setError(requestError.message || 'Unable to update this staff account.');
    } finally {
      setUpdatingUser(null);
    }
  }

  if (loading) return <p className="muted" role="status">Loading administration workspace...</p>;

  return (
    <div className="admin-page">
      <header className="admin-heading">
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Company and team</h1>
        <p className="muted">Manage your company profile and staff access for this workspace.</p>
      </header>
      {error && <div className="hr-alert error" role="alert">{error}</div>}
      {message && <div className="hr-alert success" role="status">{message}</div>}

      <section className="panel admin-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">COMPANY PROFILE</p><h2>Workspace details</h2></div>
        </div>
        <form className="admin-company-form" onSubmit={saveCompany}>
          <label>
            Company name
            <input
              value={company.name}
              maxLength="160"
              onChange={(event) => setCompany((current) => ({ ...current, name: event.target.value }))}
              required
            />
          </label>
          <label>
            Website
            <input
              type="url"
              value={company.website}
              maxLength="255"
              onChange={(event) => setCompany((current) => ({ ...current, website: event.target.value }))}
              placeholder="https://example.com"
            />
          </label>
          <label className="admin-form-wide">
            Description
            <textarea
              rows="3"
              maxLength="10000"
              value={company.description}
              onChange={(event) => setCompany((current) => ({ ...current, description: event.target.value }))}
            />
          </label>
          <button className="primary-button" type="submit" disabled={savingCompany}>
            {savingCompany ? 'Saving...' : 'Save company profile'}
          </button>
        </form>
      </section>

      <section className="panel admin-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">STAFF ACCESS</p><h2>Create a staff account</h2></div>
        </div>
        <form className="admin-staff-form" onSubmit={createStaff}>
          <label>
            Full name
            <input
              value={staffForm.name}
              minLength="2"
              maxLength="100"
              onChange={(event) => setStaffForm((current) => ({ ...current, name: event.target.value }))}
              required
            />
          </label>
          <label>
            Email address
            <input
              type="email"
              value={staffForm.email}
              maxLength="254"
              onChange={(event) => setStaffForm((current) => ({ ...current, email: event.target.value }))}
              required
            />
          </label>
          <label>
            Temporary password
            <input
              type="password"
              value={staffForm.password}
              minLength="8"
              maxLength="72"
              onChange={(event) => setStaffForm((current) => ({ ...current, password: event.target.value }))}
              required
            />
          </label>
          <label>
            Role
            <select
              value={staffForm.role}
              onChange={(event) => setStaffForm((current) => ({ ...current, role: event.target.value }))}
            >
              <option value="HR">HR</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </label>
          <p className="admin-password-hint">Use at least 8 characters with uppercase, lowercase, and a number.</p>
          <button className="primary-button" type="submit" disabled={savingStaff}>
            {savingStaff ? 'Creating account...' : 'Create staff account'}
          </button>
        </form>
      </section>

      <section className="panel admin-panel">
        <div className="admin-section-heading">
          <div><p className="eyebrow">TEAM DIRECTORY</p><h2>Company staff</h2></div>
          <span className="muted">{staff.length} accounts</span>
        </div>
        {staff.length === 0 ? <p className="empty-state">No staff accounts found for this company.</p> : (
          <div className="admin-staff-list">
            {staff.map((user) => (
              <article className="admin-staff-row" key={user.id}>
                <div>
                  <strong>{user.name}</strong>
                  <span>{user.email}</span>
                  <small>{user.role} · {user.isActive ? 'Active' : 'Inactive'}</small>
                </div>
                <button
                  className={user.isActive ? 'candidate-offer-decline' : 'small-action'}
                  type="button"
                  disabled={updatingUser === user.id}
                  onClick={() => setUserStatus(user)}
                >
                  {updatingUser === user.id ? 'Updating...' : user.isActive ? 'Deactivate' : 'Reactivate'}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
