import React, { useEffect, useState } from 'react';

function AuthPage({ onSignIn, onRegister, initialError = '' }) {
  const [mode, setMode] = useState('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (mode === 'register') {
        await onRegister({ name, email, password });
      } else {
        await onSignIn({ email, password });
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to complete this request.');
    } finally {
      setSubmitting(false);
    }
  }

  const isRegister = mode === 'register';

  return (
    <main className="auth-screen">
      <section className="auth-story">
        <div className="auth-brand">
          <span className="brand-mark">Q</span>
          <span>Qveto <small>RECRUITMENT</small></span>
        </div>
        <div className="auth-story-copy">
          <p className="eyebrow">A MORE HUMAN HIRING WORKSPACE</p>
          <h1>Good hiring starts with a clearer view.</h1>
          <p>Bring people, opportunities, and thoughtful decisions together in one calm workspace.</p>
        </div>
        <div className="auth-story-footer">Northstar ATS · Recruitment workspace</div>
      </section>

      <section className="auth-form-region">
        <div className="auth-card">
          <p className="eyebrow">{isRegister ? 'CANDIDATE ACCESS' : 'WELCOME BACK'}</p>
          <h2>{isRegister ? 'Create your account' : 'Sign in to Qveto'}</h2>
          <p className="auth-description">
            {isRegister
              ? 'Create a candidate account to explore roles and track your applications.'
              : 'Use your work or candidate account to continue.'}
          </p>

          <div className="auth-mode-tabs" role="tablist" aria-label="Account access">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={!isRegister ? 'selected' : ''}
              onClick={() => { setMode('sign-in'); setError(''); }}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={isRegister ? 'selected' : ''}
              onClick={() => { setMode('register'); setError(''); }}
            >
              Create account
            </button>
          </div>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <form className="auth-form" onSubmit={submit}>
            {isRegister && (
              <label>
                Full name
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  minLength="2"
                  maxLength="100"
                  required
                />
              </label>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength="254"
                required
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={isRegister ? 8 : undefined}
                required
              />
              {isRegister && <small>Use 8 or more characters with uppercase, lowercase, and a number.</small>}
            </label>
            <button className="auth-submit" type="submit" disabled={submitting}>
              {submitting
                ? (isRegister ? 'Creating account…' : 'Signing in…')
                : (isRegister ? 'Create candidate account' : 'Sign in')}
            </button>
          </form>

          <p className="auth-security-note">
            Public registration creates candidate accounts only. Staff access is managed by an administrator.
          </p>
        </div>
      </section>
    </main>
  );
}

export default AuthPage;
