import React, { useEffect, useState } from 'react';
import { api, clearToken, getToken, setToken } from './api/client';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import CandidateDashboard from './pages/CandidateDashboard';
import CandidateOffers from './pages/CandidateOffers';
import CandidatePortal from './pages/CandidatePortal';
import HROffers from './pages/HROffers';
import HRApplications from './pages/HRApplications';
import HRJobs from './pages/HRJobs';
import HRSearch from './pages/HRSearch';
import InterviewWorkspace from './pages/InterviewWorkspace';
import OnboardingWorkspace from './pages/OnboardingWorkspace';
import AdminWorkspace from './pages/AdminWorkspace';
import NotificationsWorkspace from './pages/NotificationsWorkspace';
import ActivityWorkspace from './pages/ActivityWorkspace';
import PublicJobs from './pages/PublicJobs';
import AuthPage from './components/AuthPage';
import './App.css';

const navigation = [
  { label: 'Overview', icon: '◈', roles: ['ADMIN', 'HR', 'CANDIDATE'] },
  { label: 'Jobs', icon: '▤', roles: ['ADMIN', 'HR'] },
  { label: 'Applications', icon: '▣', roles: ['ADMIN', 'HR'] },
  { label: 'Candidates', icon: '♙', roles: ['ADMIN', 'HR'] },
  { label: 'Offers', icon: '✓', roles: ['ADMIN', 'HR'] },
  { label: 'Onboarding', icon: '▣', roles: ['ADMIN', 'HR'] },
  { label: 'My Onboarding', icon: '▣', roles: ['CANDIDATE'] },
  { label: 'Interviews', icon: '◷', roles: ['ADMIN', 'HR', 'CANDIDATE'] },
  { label: 'My Offer', icon: '✓', roles: ['CANDIDATE'] },
  { label: 'Analytics', icon: '▥', roles: ['ADMIN', 'HR'] },
  { label: 'Administration', icon: '⚙', roles: ['ADMIN'] },
  { label: 'Notifications', icon: '◉', roles: ['ADMIN', 'HR', 'CANDIDATE'] },
  { label: 'Activity History', icon: '◷', roles: ['ADMIN'] },
  { label: 'Public Jobs', icon: '⌕', roles: ['ADMIN', 'HR', 'CANDIDATE'] },
  { label: 'Candidate Portal', icon: '◉', roles: ['CANDIDATE'] },
  { label: 'Candidate Dashboard', icon: '▦', roles: ['CANDIDATE'] },
];

const roleLabels = {
  ADMIN: 'Administrator',
  HR: 'HR Manager',
  CANDIDATE: 'Candidate',
};

function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

function homePage() {
  return 'Overview';
}

function Overview({ user, onNavigate }) {
  const isCandidate = user.role === 'CANDIDATE';
  const actions = isCandidate
    ? [
      { title: 'Find your next opportunity', detail: 'Explore current openings and learn about each team.', page: 'Public Jobs', label: 'Browse open roles' },
      { title: 'Track your applications', detail: 'See the latest status of every application you submitted.', page: 'Candidate Dashboard', label: 'View my progress' },
      { title: 'Keep your profile ready', detail: 'Update your details and resume before the next application.', page: 'Candidate Portal', label: 'Review my profile' },
    ]
    : [
      { title: 'See the hiring picture', detail: 'Review pipeline health, applications, and offer outcomes.', page: 'Analytics', label: 'Open analytics' },
      { title: 'Build your talent pipeline', detail: 'Create a role or refine an existing job opening.', page: 'Jobs', label: 'Manage jobs' },
      { title: 'Move candidates forward', detail: 'Review applications and keep decisions moving.', page: 'Applications', label: 'Review applications' },
    ];

  return (
    <section className="overview-page">
      <div className="overview-hero">
        <p className="eyebrow">{isCandidate ? 'CANDIDATE WORKSPACE' : 'RECRUITMENT WORKSPACE'}</p>
        <h1>Hello, {user.name.split(/\s+/)[0]}</h1>
        <p>
          {isCandidate
            ? 'Your next step, your application progress, and your profile are all in one place.'
            : 'A thoughtful hiring process starts with a clear view of the work ahead.'}
        </p>
        <span className="overview-hero-note">
          Signed in as {roleLabels[user.role] || user.role}
        </span>
      </div>
      <div className="overview-section-heading">
        <div>
          <p className="eyebrow">YOUR NEXT STEP</p>
          <h2>Make progress</h2>
        </div>
      </div>
      <div className="overview-actions">
        {actions.map((action, index) => (
          <article className="overview-action-card" key={action.page}>
            <span className="overview-action-number">0{index + 1}</span>
            <h3>{action.title}</h3>
            <p>{action.detail}</p>
            <button type="button" onClick={() => onNavigate(action.page)}>
              {action.label}<span aria-hidden="true"> →</span>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function PageContent({ page, user, onNavigate }) {
  if (page === 'Overview') return <Overview user={user} onNavigate={onNavigate} />;
  if (page === 'Analytics') return <AnalyticsDashboard />;
  if (page === 'Jobs') return <HRJobs />;
  if (page === 'Applications') return <HRApplications />;
  if (page === 'Candidates') return <HRSearch />;
  if (page === 'Offers') return <HROffers />;
  if (page === 'Onboarding' || page === 'My Onboarding') return <OnboardingWorkspace user={user} />;
  if (page === 'Interviews') return <InterviewWorkspace user={user} />;
  if (page === 'Administration') return <AdminWorkspace />;
  if (page === 'Notifications') return <NotificationsWorkspace />;
  if (page === 'Activity History') return <ActivityWorkspace />;
  if (page === 'My Offer') return <CandidateOffers />;
  if (page === 'Public Jobs') return <PublicJobs />;
  if (page === 'Candidate Portal') return <CandidatePortal />;
  if (page === 'Candidate Dashboard') return <CandidateDashboard />;
  return (
    <section className="page-placeholder panel">
      <p className="eyebrow">QVETO WORKSPACE</p>
      <h1>{page}</h1>
      <p className="muted">This workspace section is not available yet.</p>
      <button className="primary-button" type="button" onClick={() => onNavigate('Overview')}>
        Back to overview
      </button>
    </section>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [activePage, setActivePage] = useState('Overview');
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getToken()) {
        setSessionLoading(false);
        return;
      }

      try {
        const result = await api.get('/auth/me');
        if (!result.user) throw new Error('The session response was incomplete.');
        if (active) {
          setUser(result.user);
          setActivePage(homePage(result.user.role));
        }
      } catch (error) {
        if (active) setSessionError(error.message || 'Unable to restore your session.');
      } finally {
        if (active) setSessionLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function signIn(credentials) {
    const result = await api.post('/auth/login', credentials);
    if (!result.token || !result.user) throw new Error('The sign-in response was incomplete.');
    setToken(result.token);
    setUser(result.user);
    setSessionError('');
    setActivePage(homePage(result.user.role));
  }

  async function registerCandidate(details) {
    const result = await api.post('/auth/register', details);
    if (!result.token || !result.user) throw new Error('The registration response was incomplete.');
    setToken(result.token);
    setUser(result.user);
    setSessionError('');
    setActivePage('Candidate Dashboard');
  }

  function signOut() {
    clearToken();
    setUser(null);
    setSessionError('');
    setActivePage('Overview');
  }

  if (sessionLoading) {
    return (
      <main className="session-loading" role="status">
        <span className="brand-mark">Q</span>
        <p>Preparing your workspace…</p>
      </main>
    );
  }

  if (!user) {
    return <AuthPage onSignIn={signIn} onRegister={registerCandidate} initialError={sessionError} />;
  }

  const allowedNavigation = navigation.filter((item) => item.roles.includes(user.role));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">Q</span>
          <span>Qveto <small>RECRUITMENT</small></span>
        </div>
        <p className="sidebar-label">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {allowedNavigation.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`nav-item ${activePage === item.label ? 'active' : ''}`}
              aria-current={activePage === item.label ? 'page' : undefined}
              onClick={() => setActivePage(item.label)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="account">
            <span className="avatar">{initials(user.name)}</span>
            <span className="account-details">
              <strong>{user.name}</strong>
              <small>{roleLabels[user.role] || user.role}</small>
            </span>
          </div>
          <button className="sign-out-button" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {activePage}
          </div>
          <span className="topbar-user">{user.name}</span>
        </header>
        <section className="content">
          <PageContent page={activePage} user={user} onNavigate={setActivePage} />
        </section>
      </main>
    </div>
  );
}

export default App;
