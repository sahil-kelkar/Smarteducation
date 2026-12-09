import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE } from './config';
import { TrophyIcon, FlameIcon, AwardIcon, CloseIcon, SparklesIcon } from './Icons';

const ALL_BADGES = [
  { name: 'Fast Learner', desc: 'Analyze your first video or reel (20+ XP)' },
  { name: 'Note Taker', desc: 'Export a Study Notes PDF' },
  { name: 'Quiz Master', desc: 'Score 80% or higher on an MCQ Quiz' },
  { name: 'Interview Ready', desc: 'Complete an Interview Prep drill' },
  { name: 'Weekly Topper', desc: 'Reach 100+ points in a single week' },
  { name: 'Dedicated Scholar', desc: 'Accumulate 250+ all-time points' }
];

const POINT_RULES = [
  { action: 'Analyze a new YouTube Video or Instagram Reel', points: '+20 pts' },
  { action: 'Correct MCQ Quiz answer', points: '+10 pts / Q' },
  { action: 'Quiz mastery bonus (score >= 80%)', points: '+25 pts bonus' },
  { action: 'Complete Interview Prep drill', points: '+15 pts' },
  { action: 'Generate & export Study Notes PDF', points: '+10 pts' }
];

function getRankTier(totalScore) {
  if (totalScore >= 500) return 'Legend';
  if (totalScore >= 250) return 'Master';
  if (totalScore >= 100) return 'Scholar';
  return 'Explorer';
}

function getResetCountdown(nextResetDate) {
  const target = nextResetDate ? new Date(nextResetDate).getTime() : null;
  if (!target || Number.isNaN(target)) return 'Resets every Monday at 00:00 IST';

  const diffMs = Math.max(0, target - Date.now());
  const days = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  const hours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return `Resets every Monday • ${days}d ${hours}h left in this cycle`;
}

function RewardsModal({ user, token, onClose, onRefreshRewards }) {
  const [modalTab, setModalTab] = useState('overview');
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  useEffect(() => {
    onRefreshRewards();
  }, [onRefreshRewards]);

  useEffect(() => {
    if (modalTab !== 'leaderboard' || !token) return;
    setLoadingBoard(true);
    axios.get(`${API_BASE}/api/leaderboard`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => setLeaderboard(res.data.leaderboard || []))
      .catch(() => setLeaderboard([]))
      .finally(() => setLoadingBoard(false));
  }, [modalTab, token]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const weeklyScore = user.weeklyScore || 0;
  const totalScore = user.totalScore || 0;
  const weeklyGoal = user.weeklyGoal || 150;
  const progressPct = Math.min(100, Math.round((weeklyScore / weeklyGoal) * 100));
  const badges = Array.isArray(user.badges) ? user.badges : [];
  const streakDays = user.streakDays || 0;
  const userInitial = (user.name || user.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="rewards-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="rewards-modal" onClick={e => e.stopPropagation()}>
        <div className="rewards-modal-header">
          <div className="rewards-user-block">
            <span className="rewards-avatar">{userInitial}</span>
            <div>
              <h2>{user.name || 'Student'}</h2>
              <p>{user.email}</p>
            </div>
          </div>

          <div className="rewards-header-right">
            <span className="streak-pill">
              <FlameIcon size={14} />
              <span>{streakDays} day streak</span>
            </span>
            <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
              <CloseIcon size={16} />
            </button>
          </div>
        </div>

        <div className="rewards-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={modalTab === 'overview'}
            className={`rewards-tab ${modalTab === 'overview' ? 'active' : ''}`}
            onClick={() => setModalTab('overview')}
          >
            <AwardIcon size={15} />
            <span>Profile &amp; Rewards</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modalTab === 'leaderboard'}
            className={`rewards-tab ${modalTab === 'leaderboard' ? 'active' : ''}`}
            onClick={() => setModalTab('leaderboard')}
          >
            <TrophyIcon size={15} />
            <span>Weekly Leaderboard</span>
          </button>
        </div>

        {modalTab === 'overview' && (
          <div className="rewards-body">
            <div className="score-cards-grid">
              <div className="reward-stat-card weekly">
                <div className="reward-stat-top">
                  <span className="reward-label">This Week&apos;s Score</span>
                  <span className="reward-goal-chip">{progressPct}% of {weeklyGoal} pts goal</span>
                </div>
                <div className="reward-big-num">
                  {weeklyScore} <span>pts</span>
                </div>
                <div className="rewards-progress-track">
                  <div className="rewards-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="reward-reset-note">{getResetCountdown(user.nextResetDate)}</p>
              </div>

              <div className="reward-stat-card total">
                <div className="reward-stat-top">
                  <span className="reward-label">All-Time Total Score</span>
                  <span className="rank-tier-chip">{getRankTier(totalScore)}</span>
                </div>
                <div className="reward-big-num gold">
                  {totalScore} <span>pts</span>
                </div>
                <p className="reward-reset-note">
                  Lifetime cumulative points never reset across weekly cycles.
                </p>
              </div>
            </div>

            <div className="rewards-section">
              <div className="rewards-section-head">
                <h3>Earned Badges</h3>
                <span>{badges.length} / {ALL_BADGES.length} unlocked</span>
              </div>
              <div className="badges-grid">
                {ALL_BADGES.map(b => {
                  const unlocked = badges.includes(b.name);
                  return (
                    <div key={b.name} className={`badge-tile ${unlocked ? 'unlocked' : 'locked'}`}>
                      <span className="badge-tile-icon">
                        {unlocked ? <SparklesIcon size={15} /> : <AwardIcon size={15} />}
                      </span>
                      <div>
                        <strong>{b.name}</strong>
                        <small>{b.desc}</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rewards-section">
              <div className="rewards-section-head">
                <h3>How to Earn More Points</h3>
                <span>Instant XP triggers</span>
              </div>
              <div className="earn-rules-list">
                {POINT_RULES.map(rule => (
                  <div key={rule.action} className="earn-rule-row">
                    <span>{rule.action}</span>
                    <strong className="mono">{rule.points}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {modalTab === 'leaderboard' && (
          <div className="rewards-body">
            {loadingBoard ? (
              <div className="panel-skeleton">
                <span className="spinner"></span>
                <p>Loading weekly rankings...</p>
              </div>
            ) : leaderboard.length === 0 ? (
              <div className="panel-skeleton">
                <p>No weekly scores recorded yet. Analyze a video to take #1!</p>
              </div>
            ) : (
              <div className="leaderboard-list">
                {leaderboard.map(entry => (
                  <div
                    key={entry.id}
                    className={`leaderboard-row ${entry.isCurrentUser ? 'is-me' : ''}`}
                  >
                    <span className={`lb-rank rank-${entry.rank <= 3 ? entry.rank : 'other'}`}>
                      #{entry.rank}
                    </span>
                    <div className="lb-student">
                      <strong>
                        {entry.name}
                        {entry.isCurrentUser && <span className="you-tag">You</span>}
                      </strong>
                      <small>
                        Total: {entry.totalScore} pts · {entry.badges.length} badges
                      </small>
                    </div>
                    <span className="lb-weekly-pts mono">{entry.weeklyScore} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default RewardsModal;
