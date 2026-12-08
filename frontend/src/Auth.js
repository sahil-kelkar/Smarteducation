import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import {
  LearnexMarkIcon,
  ChatIcon,
  BookOpenIcon,
  ScissorsIcon,
  EyeIcon,
  EyeOffIcon,
  SparklesIcon
} from './Icons';

function Auth() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'verify'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup, login, requestPasswordReset, resetPassword } = useAuth();

  const isLogin = mode === 'login';
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    setShowPassword(false);
    if (nextMode === 'forgot') {
      setForgotStep('request');
      setResetCode('');
      setNewPassword('');
      setDevCodeHint('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else if (isSignup) {
        await signup(name, email, password);
      } else if (isForgot && forgotStep === 'request') {
        const res = await requestPasswordReset(email);
        setDevCodeHint(res.devResetCode || '');
        setNotice(res.message || 'Reset code generated.');
        setForgotStep('verify');
      } else if (isForgot && forgotStep === 'verify') {
        const res = await resetPassword(email, resetCode, newPassword);
        setMode('login');
        setPassword('');
        setResetCode('');
        setNewPassword('');
        setDevCodeHint('');
        setForgotStep('request');
        setNotice(res.message || 'Password updated. You can now log in.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="studio-backdrop" aria-hidden="true">
        <div className="backdrop-glow glow-crimson"></div>
        <div className="backdrop-glow glow-indigo"></div>
        <div className="backdrop-grid"></div>
      </div>

      <div className="auth-layout">
        <section className="auth-showcase">
          <div className="brand-pill">
            <span className="brand-mark learnex">
              <LearnexMarkIcon size={26} />
            </span>
            <span className="brand-wordmark">
              <strong>Learnex</strong>
              <small>CORE</small>
            </span>
          </div>

          <h1 className="auth-hero-heading">
            Turn long videos into
            <span className="heading-accent"> focused study sessions.</span>
          </h1>

          <p className="auth-hero-copy">
            Extract transcripts, ask grounded follow-up questions, generate revision PDFs,
            test yourself with MCQs, and trim away filler intros and sponsors.
          </p>

          <div className="auth-highlights">
            <div className="auth-highlight-item">
              <span className="highlight-icon crimson">
                <ChatIcon size={18} />
              </span>
              <div>
                <h3>Grounded Video Chat</h3>
                <p>Vector-indexed RAG responses directly from the transcript.</p>
              </div>
            </div>

            <div className="auth-highlight-item">
              <span className="highlight-icon indigo">
                <BookOpenIcon size={18} />
              </span>
              <div>
                <h3>Notes, Quizzes &amp; Interviews</h3>
                <p>Export PDF notes, take scored MCQs, and drill technical questions.</p>
              </div>
            </div>

            <div className="auth-highlight-item">
              <span className="highlight-icon emerald">
                <ScissorsIcon size={18} />
              </span>
              <div>
                <h3>Smart Timestamp Trimmer</h3>
                <p>Skip fluff segments and jump directly to high-signal content.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="auth-panel">
          <div className="auth-card">
            <div className="auth-card-header">
              <div className="auth-card-badge">
                <SparklesIcon size={14} />
                <span>
                  {isForgot
                    ? 'Account recovery'
                    : (isLogin ? 'Welcome back' : 'Create your workspace')}
                </span>
              </div>
              <h2>
                {isForgot
                  ? 'Reset your password'
                  : (isLogin ? 'Sign in to continue' : 'Start learning smarter')}
              </h2>
              <p>
                {isForgot
                  ? (forgotStep === 'request'
                    ? 'Enter your account email to generate a 6-digit reset code.'
                    : 'Enter the 6-digit code and choose a new password.')
                  : (isLogin
                    ? 'Access your saved videos, chat history, and study kits.'
                    : 'Create a free account to save transcripts, notes, and quiz progress.')}
              </p>
            </div>

            {!isForgot && (
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isLogin}
                  className={`auth-tab ${isLogin ? 'active' : ''}`}
                  onClick={() => switchMode('login')}
                >
                  Login
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSignup}
                  className={`auth-tab ${isSignup ? 'active' : ''}`}
                  onClick={() => switchMode('signup')}
                >
                  Sign Up
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              {isSignup && (
                <label className="field-group">
                  <span className="field-label">Full name</span>
                  <input
                    type="text"
                    placeholder="Alex Sharma"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="auth-input"
                    required
                  />
                </label>
              )}

              <label className="field-group">
                <span className="field-label">Email address</span>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="auth-input"
                  disabled={isForgot && forgotStep === 'verify'}
                  required
                />
              </label>

              {!isForgot && (
                <div className="field-group">
                  <div className="field-label-row">
                    <span className="field-label">Password</span>
                    {isLogin && (
                      <button
                        type="button"
                        className="forgot-password-btn"
                        onClick={() => switchMode('forgot')}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="password-field">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder={isLogin ? 'Enter your password' : 'At least 6 characters'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="auth-input"
                      minLength={isSignup ? 6 : undefined}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(prev => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>
                </div>
              )}

              {isForgot && forgotStep === 'verify' && (
                <>
                  {devCodeHint && (
                    <div className="auth-info-banner">
                      Reset code: <strong className="mono">{devCodeHint}</strong>
                    </div>
                  )}

                  <label className="field-group">
                    <span className="field-label">6-digit reset code</span>
                    <input
                      type="text"
                      placeholder="123456"
                      value={resetCode}
                      onChange={e => setResetCode(e.target.value)}
                      className="auth-input mono"
                      maxLength={6}
                      required
                    />
                  </label>

                  <label className="field-group">
                    <span className="field-label">New password</span>
                    <div className="password-field">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="At least 6 characters"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        className="auth-input"
                        minLength={6}
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        onClick={() => setShowPassword(prev => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                      </button>
                    </div>
                  </label>
                </>
              )}

              {notice && (
                <div className="auth-success" role="status">
                  <span>{notice}</span>
                </div>
              )}

              {error && (
                <div className="auth-error" role="alert">
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : (isForgot
                    ? (forgotStep === 'request' ? 'Send Reset Code' : 'Update Password')
                    : (isLogin ? 'Login to Studio' : 'Create Account'))}
              </button>

              {isForgot && (
                <button
                  type="button"
                  className="auth-back-btn"
                  onClick={() => switchMode('login')}
                >
                  Back to Login
                </button>
              )}
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Auth;
