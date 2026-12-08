import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import {
  PlayBrandIcon,
  ChatIcon,
  BookOpenIcon,
  ScissorsIcon,
  EyeIcon,
  EyeOffIcon,
  SparklesIcon
} from './Icons';

function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup, login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await signup(name, email, password);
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
            <span className="brand-mark">
              <PlayBrandIcon size={20} />
            </span>
            <span>YouTube Learning Assistant</span>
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
                <span>{isLogin ? 'Welcome back' : 'Create your workspace'}</span>
              </div>
              <h2>{isLogin ? 'Sign in to continue' : 'Start learning smarter'}</h2>
              <p>
                {isLogin
                  ? 'Access your saved videos, chat history, and study kits.'
                  : 'Create a free account to save transcripts, notes, and quiz progress.'}
              </p>
            </div>

            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={isLogin}
                className={`auth-tab ${isLogin ? 'active' : ''}`}
                onClick={() => {
                  setIsLogin(true);
                  setError('');
                }}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isLogin}
                className={`auth-tab ${!isLogin ? 'active' : ''}`}
                onClick={() => {
                  setIsLogin(false);
                  setError('');
                }}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {!isLogin && (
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
                  required
                />
              </label>

              <label className="field-group">
                <span className="field-label">Password</span>
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder={isLogin ? 'Enter your password' : 'At least 6 characters'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="auth-input"
                    minLength={!isLogin ? 6 : undefined}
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

              {error && (
                <div className="auth-error" role="alert">
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading
                  ? 'Please wait...'
                  : (isLogin ? 'Login to Studio' : 'Create Account')}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Auth;
