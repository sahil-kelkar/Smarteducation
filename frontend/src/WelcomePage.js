import React from 'react';
import { PLATFORMS } from './platformConfig';
import {
  LearnexMarkIcon,
  SparklesIcon,
  ChatIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ScissorsIcon,
  ArrowUpRightIcon,
  LogoutIcon
} from './Icons';

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: <ChatIcon size={18} />,
    tone: 'teal',
    title: 'Grounded RAG Chat',
    desc: 'Semantic vector indexing across YouTube and Instagram content.'
  },
  {
    step: '02',
    icon: <BookOpenIcon size={18} />,
    tone: 'indigo',
    title: 'Summaries & PDF Notes',
    desc: 'Condense lectures and reels into structured takeaways and revision PDFs.'
  },
  {
    step: '03',
    icon: <CheckCircleIcon size={18} />,
    tone: 'emerald',
    title: 'MCQs & Interview Prep',
    desc: 'Test retention with instant-scored quizzes and Basic-to-Advanced questions.'
  },
  {
    step: '04',
    icon: <ScissorsIcon size={18} />,
    tone: 'amber',
    title: 'Smart Video Trimmer',
    desc: 'Automatically cut intros, sponsors, and filler on YouTube videos.'
  }
];

function WelcomePage({ user, onContinue, onSelectPlatform, onLogout }) {
  const userLabel = user.name || user.email;
  const userInitial = (userLabel || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="welcome-shell">
      <div className="studio-backdrop" aria-hidden="true">
        <div className="backdrop-glow glow-learnex-teal"></div>
        <div className="backdrop-glow glow-indigo"></div>
        <div className="backdrop-grid"></div>
      </div>

      <header className="welcome-topbar">
        <div className="brand">
          <span className="brand-mark learnex">
            <LearnexMarkIcon size={28} />
          </span>
          <div className="brand-text">
            <span className="brand-name">Learnex</span>
            <span className="brand-tag brand-core">CORE • AI Learning Studio</span>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="user-pill" title={user.email}>
            <span className="user-avatar">{userInitial}</span>
            <span className="user-name">{userLabel}</span>
          </div>
          <button type="button" className="nav-btn danger" onClick={onLogout}>
            <LogoutIcon size={15} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="welcome-fullpage">
        <section className="welcome-hero">
          <div className="welcome-logo-lockup">
            <span className="welcome-logo-ring">
              <LearnexMarkIcon size={44} />
            </span>
            <span className="welcome-badge">
              <SparklesIcon size={13} />
              <span>Workspace ready for {userLabel}</span>
            </span>
          </div>

          <h1 className="welcome-title">
            Welcome to <span className="welcome-brand-accent">LEARNEX-CORE</span>
          </h1>

          <p className="welcome-subtitle">
            Your AI-powered YouTube and Instagram learning studio is ready. Choose a platform
            to chat with content, export PDF study notes, take MCQs, and prep for interviews.
          </p>

          <div className="welcome-cta-row">
            <button type="button" className="welcome-cta" onClick={onContinue}>
              <span>Enter Study Studio</span>
              <ArrowUpRightIcon size={18} />
            </button>

            <div className="welcome-platform-links">
              {Object.values(PLATFORMS).map(item => (
                <button
                  type="button"
                  key={item.id}
                  className="welcome-platform-chip"
                  onClick={() => onSelectPlatform(item.id)}
                >
                  {item.renderIcon(15)}
                  <span>{item.navLabel}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="welcome-grid" aria-label="Platform capabilities">
          {WORKFLOW_STEPS.map(item => (
            <article key={item.step} className="welcome-feature-tile">
              <div className="tile-top">
                <span className={`bento-icon ${item.tone}`}>{item.icon}</span>
                <span className="tile-step mono">{item.step}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}

export default WelcomePage;
