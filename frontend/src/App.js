import { useAuth } from './AuthContext';
import Auth from './Auth';
import WelcomePage from './WelcomePage';
import RewardsModal from './RewardsModal';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';
import { API_BASE } from './config';
import {
  PLATFORMS,
  inferPlatformFromPath,
  inferPlatformFromHistoryItem
} from './platformConfig';
import {
  LearnexMarkIcon,
  SparklesIcon,
  LinkIcon,
  ChatIcon,
  FileTextIcon,
  BookOpenIcon,
  CheckCircleIcon,
  BriefcaseIcon,
  ScissorsIcon,
  DownloadIcon,
  SendIcon,
  LogoutIcon,
  PlusIcon,
  RefreshIcon,
  CopyIcon,
  ArrowUpRightIcon,
  ClockIcon,
  ZapIcon,
  TrophyIcon
} from './Icons';

function App() {
  const { token, user, loading, logout, updateUserRewards, refreshRewards } = useAuth();
  const [activePlatform, setActivePlatform] = useState(() =>
    inferPlatformFromPath(window.location.pathname)
  );
  const [url, setUrl] = useState('');
  const [manualContent, setManualContent] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);

  const [videoId, setVideoId] = useState(null);
  const [videoTitle, setVideoTitle] = useState('');
  const [sourceMeta, setSourceMeta] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState('');
  const [toolError, setToolError] = useState('');
  const [stage, setStage] = useState('idle');
  const [transcript, setTranscript] = useState('');
  const [rawTranscript, setRawTranscript] = useState([]);
  const [activeTab, setActiveTab] = useState('chat');

  const [summary, setSummary] = useState('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [trimResult, setTrimResult] = useState(null);
  const [isTrimming, setIsTrimming] = useState(false);

  const [notesReady, setNotesReady] = useState(false);
  const [notesBlobUrl, setNotesBlobUrl] = useState('');
  const [isGeneratingNotes, setIsGeneratingNotes] = useState(false);

  const [mcqs, setMcqs] = useState(null);
  const [isGeneratingMcqs, setIsGeneratingMcqs] = useState(false);
  const [userAnswers, setUserAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);

  const [interviewQs, setInterviewQs] = useState(null);
  const [isGeneratingInterview, setIsGeneratingInterview] = useState(false);

  const [videoHistory, setVideoHistory] = useState([]);
  const [showWelcome, setShowWelcome] = useState(
    () => !sessionStorage.getItem('learnex_welcomed')
  );
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [xpToast, setXpToast] = useState(null);
  const toastTimerRef = useRef(null);

  const platform = PLATFORMS[activePlatform] || PLATFORMS.youtube;

  const triggerRewardUpdate = useCallback((rewardData, reasonLabel) => {
    if (!rewardData) return;
    updateUserRewards(rewardData);
    const pts = Number(rewardData.earnedPoints) || 0;
    if (pts > 0) {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setXpToast({
        id: Date.now(),
        points: pts,
        reason: reasonLabel,
        newBadges: Array.isArray(rewardData.newBadges) ? rewardData.newBadges : []
      });
      toastTimerRef.current = setTimeout(() => {
        setXpToast(null);
      }, 3800);
    }
  }, [updateUserRewards]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      sessionStorage.removeItem('learnex_welcomed');
      setShowWelcome(true);
    }
  }, [user]);

  useEffect(() => {
    document.title = `Learnex — ${platform.name}`;
  }, [platform.name]);

  useEffect(() => {
    const handlePopState = () => {
      setActivePlatform(inferPlatformFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (token) {
      axios.get(`${API_BASE}/api/history/list`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => setVideoHistory(res.data.history))
      .catch(() => setVideoHistory([]));
    }
  }, [token]);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAsking]);

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="loading-badge">
          <span className="spinner"></span>
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  const resetAllTools = () => {
    setSummary('');
    setCopiedSummary(false);
    setTrimResult(null);
    setNotesReady(false);
    setNotesBlobUrl('');
    setMcqs(null);
    setUserAnswers({});
    setShowResults(false);
    setInterviewQs(null);
    setToolError('');
    setActiveTab('chat');
  };

  const resetWorkspaceState = () => {
    setUrl('');
    setManualContent('');
    setShowManualInput(false);
    setVideoId(null);
    setVideoTitle('');
    setSourceMeta(null);
    setMessages([]);
    setQuestion('');
    setError('');
    setStage('idle');
    setTranscript('');
    setRawTranscript([]);
    resetAllTools();
  };

  const handleSelectPlatform = (nextId) => {
    if (!PLATFORMS[nextId] || isProcessing) return;
    const nextCfg = PLATFORMS[nextId];
    if (window.location.pathname !== nextCfg.path) {
      window.history.pushState({}, '', nextCfg.path);
    }
    if (nextId !== activePlatform) {
      setActivePlatform(nextId);
      resetWorkspaceState();
    }
  };

  if (showWelcome) {
    return (
      <WelcomePage
        user={user}
        onLogout={logout}
        onContinue={() => {
          sessionStorage.setItem('learnex_welcomed', '1');
          setShowWelcome(false);
        }}
        onSelectPlatform={(platformId) => {
          sessionStorage.setItem('learnex_welcomed', '1');
          setShowWelcome(false);
          handleSelectPlatform(platformId);
        }}
      />
    );
  }

  const handleAnalyze = async () => {
    const trimmedUrl = url.trim();
    const trimmedManual = manualContent.trim();

    if (activePlatform === 'youtube' && !trimmedUrl) return;
    if (activePlatform !== 'youtube' && !trimmedUrl && !trimmedManual) return;

    setError('');
    setToolError('');

    if (trimmedUrl && !trimmedManual) {
      const existingItem = videoHistory.find(
        v => v.url === trimmedUrl && inferPlatformFromHistoryItem(v) === activePlatform
      );
      if (existingItem) {
        await handleSwitchVideo(existingItem);
        return;
      }
    }

    setIsProcessing(true);
    setStage('extracting');
    setMessages([]);
    resetAllTools();

    try {
      const payload = activePlatform === 'youtube'
        ? { url: trimmedUrl }
        : { url: trimmedUrl, manualContent: trimmedManual };

      const extractRes = await axios.post(`${API_BASE}${platform.extractEndpoint}`, payload);
      const {
        videoId: contentId,
        transcript: extractedTranscript,
        rawTranscript: extractedRaw = [],
        title: extractedTitle,
        shortcode,
        mediaType,
        wordCount
      } = extractRes.data;

      const resolvedTitle = extractedTitle || (
        activePlatform === 'youtube' ? `Video: ${contentId}` : `${platform.navLabel}: ${contentId}`
      );
      const resolvedUrl = extractRes.data.url || trimmedUrl || `${activePlatform}://${contentId}`;
      const computedWords = wordCount || extractedTranscript.split(/\s+/).filter(Boolean).length;

      setVideoId(contentId);
      setVideoTitle(resolvedTitle);
      setTranscript(extractedTranscript);
      setRawTranscript(extractedRaw);
      setSourceMeta({
        shortcode: shortcode || null,
        mediaType: mediaType || 'reel',
        wordCount: computedWords,
        url: resolvedUrl
      });
      setStage('processing');

      await axios.post(
        `${API_BASE}/api/process`,
        { videoId: contentId, transcript: extractedTranscript },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setStage('ready');
      setActiveTab('chat');
      setMessages([{
        role: 'assistant',
        content: `${platform.name} indexed this content (${computedWords} words). Ask anything or launch a study tool from the left panel.`,
        timestamp: new Date()
      }]);

      try {
        const saveRes = await axios.post(
          `${API_BASE}/api/history/save`,
          {
            videoId: contentId,
            platform: activePlatform,
            title: resolvedTitle,
            url: resolvedUrl,
            transcript: extractedTranscript,
            rawTranscript: extractedRaw
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (saveRes.data?.earnedPoints > 0) {
          triggerRewardUpdate(
            saveRes.data,
            activePlatform === 'instagram' ? 'New Instagram Reel indexed' : 'New YouTube Video analyzed'
          );
        }

        const historyRes = await axios.get(`${API_BASE}/api/history/list`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setVideoHistory(historyRes.data.history);
      } catch (err) {
        console.log('History save failed, continuing anyway');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
      if (platform.supportsManualText) {
        setShowManualInput(true);
      }
      setStage('idle');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSwitchVideo = async (historyItem) => {
    if (historyItem.videoId === videoId) return;

    const itemPlatform = inferPlatformFromHistoryItem(historyItem);
    if (itemPlatform !== activePlatform) {
      const cfg = PLATFORMS[itemPlatform];
      if (window.location.pathname !== cfg.path) {
        window.history.pushState({}, '', cfg.path);
      }
      setActivePlatform(itemPlatform);
    }

    setError('');
    resetAllTools();
    setMessages([]);
    const isInternalUri = /^instagram:\/\//i.test(historyItem.url || '');
    setUrl(isInternalUri ? '' : (historyItem.url || ''));
    setManualContent('');
    setVideoId(historyItem.videoId);
    setVideoTitle(historyItem.title || historyItem.videoId);
    setTranscript(historyItem.transcript);
    setRawTranscript(historyItem.rawTranscript || []);
    setSourceMeta({
      shortcode: historyItem.videoId?.startsWith('ig_') ? historyItem.videoId.replace(/^ig_/, '') : null,
      mediaType: historyItem.url?.includes('/p/') ? 'p' : 'reel',
      wordCount: (historyItem.transcript || '').split(/\s+/).filter(Boolean).length,
      url: historyItem.url
    });
    setStage('processing');
    setIsProcessing(true);

    try {
      await axios.post(
        `${API_BASE}/api/process`,
        {
          videoId: historyItem.videoId,
          transcript: historyItem.transcript
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const cachedRes = await axios.get(`${API_BASE}/api/history/${historyItem.videoId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const cached = cachedRes.data.history;
      setStage('ready');
      setActiveTab('chat');

      if (cached.chatMessages && cached.chatMessages.length > 0) {
        setMessages(cached.chatMessages.map(m => ({
          role: m.role,
          content: m.content,
          timestamp: new Date(m.timestamp)
        })));
      } else {
        setMessages([{
          role: 'assistant',
          content: `Switched to ${historyItem.title}. Ask anything about this content.`,
          timestamp: new Date()
        }]);
      }

      if (cached.summary) setSummary(cached.summary);
      if (cached.mcqs) setMcqs(cached.mcqs);
      if (cached.interviewQuestions) setInterviewQs(cached.interviewQuestions);
      if (cached.trimResult) setTrimResult(cached.trimResult);
    } catch (err) {
      setError('Failed to switch item. Please try again.');
      setStage('idle');
    } finally {
      setIsProcessing(false);
    }
  };

  const sendQuestion = async (promptText) => {
    const trimmed = promptText.trim();
    if (!trimmed || !videoId || isAsking) return;

    const userMessage = {
      role: 'user',
      content: trimmed,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setQuestion('');
    setIsAsking(true);

    try {
      const res = await axios.post(
        `${API_BASE}/api/chat`,
        { videoId, question: userMessage.content },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: res.data.answer,
        timestamp: new Date(),
        sources: res.data.sourceChunks
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: err.response?.data?.error || 'Failed to get answer. Please try again.',
        timestamp: new Date(),
        isError: true
      }]);
    } finally {
      setIsAsking(false);
    }
  };

  const handleAsk = () => sendQuestion(question);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAsk();
    }
  };

  const handleSummarize = async (force = false) => {
    if (!videoId || !transcript || isSummarizing) return;
    if (summary && !force) {
      setActiveTab('summary');
      return;
    }
    setToolError('');
    setIsSummarizing(true);
    setSummary('');
    setActiveTab('summary');
    try {
      const res = await axios.post(
        `${API_BASE}/api/summarize`,
        { videoId, transcript },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSummary(res.data.summary);
    } catch (err) {
      setToolError('Failed to generate summary. Please try again.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleCopySummary = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1800);
    } catch {
      setToolError('Could not copy summary to clipboard.');
    }
  };

  const handleTrim = async (force = false) => {
    if (!videoId || !rawTranscript?.length || isTrimming) return;
    if (trimResult && !force) {
      setActiveTab('trim');
      return;
    }
    setToolError('');
    setIsTrimming(true);
    setTrimResult(null);
    setActiveTab('trim');
    try {
      const res = await axios.post(
        `${API_BASE}/api/trim`,
        { videoId, rawTranscript },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setTrimResult(res.data);
    } catch (err) {
      setToolError('Failed to trim video. Please try again.');
    } finally {
      setIsTrimming(false);
    }
  };

  const handleGenerateNotes = async (force = false) => {
    if (!videoId || !transcript || isGeneratingNotes) return;
    if (notesReady && !force) {
      setActiveTab('notes');
      return;
    }
    setToolError('');
    setIsGeneratingNotes(true);
    setNotesReady(false);
    setNotesBlobUrl('');
    setActiveTab('notes');

    try {
      const res = await axios.post(
        `${API_BASE}/api/notes`,
        { videoId, transcript },
        {
          responseType: 'blob',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const blobUrl = window.URL.createObjectURL(blob);
      setNotesBlobUrl(blobUrl);
      setNotesReady(true);

      const earnedHeader = Number(res.headers['x-earned-points'] || 0);
      if (earnedHeader > 0) {
        let parsedNewBadges = [];
        let parsedBadges;
        try { parsedNewBadges = JSON.parse(res.headers['x-new-badges'] || '[]'); } catch {}
        try { parsedBadges = JSON.parse(res.headers['x-badges'] || '[]'); } catch {}
        triggerRewardUpdate({
          earnedPoints: earnedHeader,
          weeklyScore: Number(res.headers['x-weekly-score']),
          totalScore: Number(res.headers['x-total-score']),
          streakDays: Number(res.headers['x-streak-days'] || 0),
          newBadges: parsedNewBadges,
          badges: parsedBadges
        }, 'Study Notes PDF generated');
      } else {
        refreshRewards();
      }
    } catch (err) {
      setToolError('Failed to generate notes. Please try again.');
    } finally {
      setIsGeneratingNotes(false);
    }
  };

  const handleDownloadNotes = () => {
    const link = document.createElement('a');
    link.href = notesBlobUrl;
    link.download = `learnex-core-notes-${videoId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerateMcqs = async (force = false) => {
    if (!videoId || !transcript || isGeneratingMcqs) return;
    if (mcqs && !force) {
      setActiveTab('mcqs');
      return;
    }
    setToolError('');
    setIsGeneratingMcqs(true);
    setMcqs(null);
    setUserAnswers({});
    setShowResults(false);
    setActiveTab('mcqs');

    try {
      const res = await axios.post(
        `${API_BASE}/api/mcq`,
        { videoId, transcript },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setMcqs(res.data);
    } catch (err) {
      setToolError('Failed to generate MCQs. Please try again.');
    } finally {
      setIsGeneratingMcqs(false);
    }
  };

  const handleAnswerSelect = (questionIndex, option) => {
    if (showResults) return;
    setUserAnswers(prev => ({ ...prev, [questionIndex]: option }));
  };

  const handleSubmitQuiz = async () => {
    if (Object.keys(userAnswers).length < mcqs.mcqs.length) {
      setToolError('Please answer all questions before submitting the quiz.');
      return;
    }
    setToolError('');
    setShowResults(true);

    const correctCount = mcqs.mcqs.filter((q, i) => userAnswers[i] === q.correct).length;
    try {
      const res = await axios.post(
        `${API_BASE}/api/mcq/submit`,
        {
          videoId,
          answers: userAnswers,
          correctCount,
          totalQuestions: mcqs.mcqs.length
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      triggerRewardUpdate(
        res.data,
        res.data.bonusAwarded ? 'MCQ Quiz + 80% Mastery Bonus' : 'MCQ Quiz completed'
      );
    } catch (err) {
      console.log('Failed to record quiz reward points:', err.message);
    }
  };

  const handleRetakeQuiz = () => {
    setUserAnswers({});
    setShowResults(false);
    setToolError('');
  };

  const handleGenerateInterview = async (force = false) => {
    if (!videoId || !transcript || isGeneratingInterview) return;
    if (interviewQs && !force) {
      setActiveTab('interview');
      return;
    }
    setToolError('');
    setIsGeneratingInterview(true);
    setInterviewQs(null);
    setActiveTab('interview');

    try {
      const res = await axios.post(
        `${API_BASE}/api/interview`,
        { videoId, transcript },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setInterviewQs(res.data);
      if (res.data?.earnedPoints > 0) {
        triggerRewardUpdate(res.data, 'Interview Prep drill completed');
      }
    } catch (err) {
      setToolError('Failed to generate interview questions. Please try again.');
    } finally {
      setIsGeneratingInterview(false);
    }
  };

  const handleClear = async () => {
    if (videoId) {
      try {
        await axios.post(
          `${API_BASE}/api/clear-history`,
          { videoId },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch {
        // Continue clearing client state even if server clear fails
      }
    }
    resetWorkspaceState();
  };

  const userInitial = (user.name || user.email || 'U').trim().charAt(0).toUpperCase();
  const shortContentId = videoTitle ? videoTitle.replace(/^Video:\s*/, '') : videoId;
  const platformHistory = videoHistory.filter(
    v => inferPlatformFromHistoryItem(v) === activePlatform
  );
  const canAnalyze = activePlatform === 'youtube'
    ? Boolean(url.trim())
    : Boolean(url.trim() || manualContent.trim());

  const availableTabs = [
    { id: 'chat', label: 'AI Chat', icon: <ChatIcon size={15} />, always: true },
    { id: 'summary', label: 'Summary', icon: <FileTextIcon size={15} />, visible: Boolean(summary || isSummarizing) },
    { id: 'notes', label: 'PDF Notes', icon: <BookOpenIcon size={15} />, visible: Boolean(notesReady || isGeneratingNotes) },
    { id: 'mcqs', label: 'MCQ Quiz', icon: <CheckCircleIcon size={15} />, visible: Boolean(mcqs || isGeneratingMcqs) },
    { id: 'interview', label: 'Interview', icon: <BriefcaseIcon size={15} />, visible: Boolean(interviewQs || isGeneratingInterview) },
    {
      id: 'trim',
      label: 'Smart Trim',
      icon: <ScissorsIcon size={15} />,
      visible: platform.supportsTrim && Boolean(trimResult || isTrimming)
    }
  ].filter(t => t.always || t.visible);

  const mcqScore = mcqs?.mcqs
    ? mcqs.mcqs.filter((q, i) => userAnswers[i] === q.correct).length
    : 0;

  return (
    <div className="app" data-platform={activePlatform}>
      <div className="studio-backdrop" aria-hidden="true">
        <div className="backdrop-glow glow-crimson"></div>
        <div className="backdrop-glow glow-indigo"></div>
        <div className="backdrop-grid"></div>
      </div>

      {/* TOP NAVIGATION */}
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand" onClick={stage === 'ready' ? handleClear : undefined} role={stage === 'ready' ? 'button' : undefined}>
            <span className="brand-mark learnex">
              <LearnexMarkIcon size={28} />
            </span>
            <div className="brand-text">
              <span className="brand-name">Learnex</span>
              <span className="brand-tag brand-core">{platform.tagline}</span>
            </div>
          </div>

          <nav className="platform-switcher" aria-label="Learning Assistant Pages">
            {Object.values(PLATFORMS).map(item => (
              <button
                type="button"
                key={item.id}
                className={`platform-pill ${activePlatform === item.id ? 'active' : ''}`}
                data-target={item.id}
                onClick={() => handleSelectPlatform(item.id)}
                disabled={isProcessing}
              >
                {item.renderIcon(15)}
                <span>{item.navLabel}</span>
              </button>
            ))}
          </nav>

          <div className="topbar-actions">
            {videoId && (
              <button type="button" className="nav-btn ghost" onClick={handleClear}>
                <PlusIcon size={15} />
                <span>New Session</span>
              </button>
            )}

            <button
              type="button"
              className="score-pill"
              onClick={() => setShowRewardsModal(true)}
              title="Open Student Profile & Weekly Rewards"
            >
              <TrophyIcon size={14} />
              <span className="score-pill-weekly">Weekly: {user.weeklyScore || 0} pts</span>
              <span className="score-pill-sep">·</span>
              <span className="score-pill-total">Total: {user.totalScore || 0} pts</span>
            </button>

            <button
              type="button"
              className="user-pill clickable"
              onClick={() => setShowRewardsModal(true)}
              title="View Student Profile & Rewards"
            >
              <span className="user-avatar">{userInitial}</span>
              <span className="user-name">{user.name || user.email}</span>
            </button>

            <button type="button" className="nav-btn danger" onClick={logout}>
              <LogoutIcon size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* RECENT ITEMS STRIP */}
      {platformHistory.length > 0 && (
        <div className="history-strip">
          <div className="history-strip-inner">
            <span className="history-title">
              <ClockIcon size={14} />
              <span>Recent {platform.navLabel}</span>
            </span>
            <div className="history-chips">
              {platformHistory.map((v, idx) => (
                <button
                  type="button"
                  key={v.videoId || idx}
                  className={`history-chip ${v.videoId === videoId ? 'active' : ''}`}
                  onClick={() => handleSwitchVideo(v)}
                  disabled={isProcessing}
                >
                  <span className="chip-dot"></span>
                  <span className="mono">{(v.title || v.videoId).replace(/^Video:\s*/, '')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="main-container">
        {/* LANDING / IDLE VIEW */}
        {stage === 'idle' && (
          <div className="landing-view" key={activePlatform}>
            <section className="hero-panel">
              <div className="hero-eyebrow">
                <SparklesIcon size={14} />
                <span>{platform.eyebrow}</span>
              </div>

              <h1 className="hero-title">
                {platform.heroTitlePrefix}{' '}
                <span className="heading-accent">{platform.heroTitleAccent}</span>
                <br />
                {platform.heroTitleSuffix}
              </h1>

              <p className="hero-subtitle">{platform.heroSubtitle}</p>

              <div className="command-bar">
                <div className="command-input-wrap">
                  <span className="command-icon">
                    <LinkIcon size={18} />
                  </span>
                  <input
                    type="text"
                    className="command-input"
                    placeholder={platform.urlPlaceholder}
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAnalyze()}
                    disabled={isProcessing}
                  />
                </div>
                <button
                  type="button"
                  className="primary-cta"
                  onClick={handleAnalyze}
                  disabled={isProcessing || !canAnalyze}
                >
                  <ZapIcon size={16} />
                  <span>{platform.analyzeLabel}</span>
                </button>
              </div>

              {platform.supportsManualText && (
                <div className="manual-box">
                  <button
                    type="button"
                    className="manual-toggle"
                    onClick={() => setShowManualInput(prev => !prev)}
                  >
                    <span>{showManualInput ? 'Hide text input' : `+ ${platform.manualToggleLabel}`}</span>
                  </button>

                  {showManualInput && (
                    <textarea
                      className="manual-textarea"
                      rows={4}
                      placeholder={platform.manualPlaceholder}
                      value={manualContent}
                      onChange={e => setManualContent(e.target.value)}
                      disabled={isProcessing}
                    />
                  )}
                </div>
              )}

              {error && <div className="inline-alert error">{error}</div>}

              <div className="stack-pills">
                {platform.stackPills.map((pill, idx) => (
                  <React.Fragment key={pill}>
                    {idx > 0 && <span>•</span>}
                    <span>{pill}</span>
                  </React.Fragment>
                ))}
              </div>
            </section>

            <section className="bento-grid">
              {platform.features.map((f, idx) => (
                <article key={idx} className="bento-card">
                  <div className={`bento-icon ${f.tone}`}>{f.icon}</div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                </article>
              ))}
            </section>
          </div>
        )}

        {/* PROCESSING PIPELINE VIEW */}
        {isProcessing && (
          <section className="processing-view">
            <div className="processing-card">
              <div className="processing-badge">
                <span className="spinner"></span>
                <span>
                  {stage === 'extracting'
                    ? `Step 1 of 2 — Extracting ${platform.navLabel} Content`
                    : 'Step 2 of 2 — Building Vector Index'}
                </span>
              </div>

              <h2>Preparing your {platform.navLabel} studio</h2>
              <p className="processing-sub">
                Reading content chunks and generating semantic embeddings for fast Q&amp;A.
              </p>

              <div className="progress-track">
                <div className={`progress-meter ${stage}`}></div>
              </div>

              <div className="pipeline-steps">
                <div className={`pipeline-step ${stage === 'extracting' ? 'active' : 'done'}`}>
                  <span className="step-indicator">1</span>
                  <div>
                    <strong>Extract {platform.navLabel} Content</strong>
                    <span>Fetching &amp; cleaning text for indexing</span>
                  </div>
                </div>
                <div className={`pipeline-step ${stage === 'processing' ? 'active' : ''}`}>
                  <span className="step-indicator">2</span>
                  <div>
                    <strong>Generate Embeddings</strong>
                    <span>Chunking context into vector memory</span>
                  </div>
                </div>
                <div className="pipeline-step">
                  <span className="step-indicator">3</span>
                  <div>
                    <strong>Launch Study Studio</strong>
                    <span>Enabling chat, summary, PDF notes &amp; quizzes</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* READY SPLIT STUDIO WORKSPACE */}
        {stage === 'ready' && !isProcessing && (
          <div className="studio-view">
            {/* Quick URL Bar */}
            <div className="studio-toolbar">
              <div className="command-bar compact">
                <div className="command-input-wrap">
                  <span className="command-icon">
                    <LinkIcon size={16} />
                  </span>
                  <input
                    type="text"
                    className="command-input"
                    placeholder={`Analyze another ${platform.navLabel} link...`}
                    value={url}
                    onChange={e => setUrl(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAnalyze()}
                    disabled={isProcessing}
                  />
                </div>
                <button
                  type="button"
                  className="primary-cta compact"
                  onClick={handleAnalyze}
                  disabled={isProcessing || !canAnalyze}
                >
                  <ZapIcon size={15} />
                  <span>Analyze</span>
                </button>
              </div>
              {error && <div className="inline-alert error">{error}</div>}
            </div>

            <div className="studio-grid">
              {/* LEFT SIDEBAR: PLATFORM PREVIEW + TOOLKIT */}
              <aside className="studio-sidebar">
                <div className="video-card">
                  {activePlatform === 'youtube' && (
                    <div className="video-frame">
                      <iframe
                        src={`https://www.youtube.com/embed/${videoId}`}
                        title={`YouTube player ${videoId}`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}

                  {activePlatform === 'instagram' && (
                    <div className="source-preview-card">
                      {sourceMeta?.shortcode && (
                        <div className="ig-embed-frame">
                          <iframe
                            src={`https://www.instagram.com/${sourceMeta.mediaType || 'reel'}/${sourceMeta.shortcode}/embed`}
                            title={`Instagram ${sourceMeta.shortcode}`}
                            allowTransparency="true"
                          />
                        </div>
                      )}
                      <div className="source-snippet">
                        <span className="snippet-label">Indexed Reel / Post Text</span>
                        <p>{transcript.slice(0, 220)}{transcript.length > 220 ? '...' : ''}</p>
                      </div>
                      {sourceMeta?.url && sourceMeta.url.startsWith('http') && (
                        <a
                          href={sourceMeta.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="external-link-btn"
                        >
                          <span>Open on Instagram</span>
                          <ArrowUpRightIcon size={14} />
                        </a>
                      )}
                    </div>
                  )}

                  <div className="video-meta">
                    <div className="status-pill">
                      <span className="pulse-dot"></span>
                      <span>Indexed &amp; Ready</span>
                    </div>
                    <span className="video-id-chip mono">{shortContentId}</span>
                  </div>
                  <p className="video-tip">
                    {activePlatform === 'youtube'
                      ? 'Best Notes & MCQ quality on videos under 30 minutes.'
                      : `Use AI Chat, Summary, PDF Notes, MCQs, and Interview Prep for this ${platform.navLabel} session.`}
                  </p>
                </div>

                <div className="toolkit-card">
                  <div className="toolkit-header">
                    <h3>AI Study Toolkit</h3>
                    <span>One-click generators</span>
                  </div>

                  <div className="toolkit-list">
                    <button
                      type="button"
                      className={`tool-btn ${activeTab === 'summary' ? 'selected' : ''}`}
                      onClick={() => handleSummarize(false)}
                      disabled={isSummarizing}
                    >
                      <span className="tool-icon indigo">
                        <FileTextIcon size={16} />
                      </span>
                      <span className="tool-copy">
                        <strong>Summarize</strong>
                        <small>{summary ? 'Ready to view' : 'Structured overview'}</small>
                      </span>
                      {isSummarizing ? (
                        <span className="spinner sm"></span>
                      ) : summary ? (
                        <span className="ready-dot"></span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      className={`tool-btn ${activeTab === 'notes' ? 'selected' : ''}`}
                      onClick={() => handleGenerateNotes(false)}
                      disabled={isGeneratingNotes}
                    >
                      <span className="tool-icon emerald">
                        <BookOpenIcon size={16} />
                      </span>
                      <span className="tool-copy">
                        <strong>Study Notes PDF</strong>
                        <small>{notesReady ? 'PDF ready to download' : 'College-style notes'}</small>
                      </span>
                      {isGeneratingNotes ? (
                        <span className="spinner sm"></span>
                      ) : notesReady ? (
                        <span className="ready-dot"></span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      className={`tool-btn ${activeTab === 'mcqs' ? 'selected' : ''}`}
                      onClick={() => handleGenerateMcqs(false)}
                      disabled={isGeneratingMcqs}
                    >
                      <span className="tool-icon amber">
                        <CheckCircleIcon size={16} />
                      </span>
                      <span className="tool-copy">
                        <strong>MCQ Quiz</strong>
                        <small>{mcqs ? `${mcqs.mcqs?.length || 0} questions ready` : 'Test your recall'}</small>
                      </span>
                      {isGeneratingMcqs ? (
                        <span className="spinner sm"></span>
                      ) : mcqs ? (
                        <span className="ready-dot"></span>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      className={`tool-btn ${activeTab === 'interview' ? 'selected' : ''}`}
                      onClick={() => handleGenerateInterview(false)}
                      disabled={isGeneratingInterview}
                    >
                      <span className="tool-icon indigo">
                        <BriefcaseIcon size={16} />
                      </span>
                      <span className="tool-copy">
                        <strong>Interview Prep</strong>
                        <small>{interviewQs ? '3 difficulty tiers ready' : 'Basic to advanced Qs'}</small>
                      </span>
                      {isGeneratingInterview ? (
                        <span className="spinner sm"></span>
                      ) : interviewQs ? (
                        <span className="ready-dot"></span>
                      ) : null}
                    </button>

                    {platform.supportsTrim && rawTranscript?.length > 0 && (
                      <button
                        type="button"
                        className={`tool-btn ${activeTab === 'trim' ? 'selected' : ''}`}
                        onClick={() => handleTrim(false)}
                        disabled={isTrimming}
                      >
                        <span className="tool-icon crimson">
                          <ScissorsIcon size={16} />
                        </span>
                        <span className="tool-copy">
                          <strong>Smart Trim</strong>
                          <small>{trimResult ? `${trimResult.timeSavedPercent}% fluff removed` : 'Skip sponsors & intros'}</small>
                        </span>
                        {isTrimming ? (
                          <span className="spinner sm"></span>
                        ) : trimResult ? (
                          <span className="ready-dot"></span>
                        ) : null}
                      </button>
                    )}
                  </div>
                </div>
              </aside>

              {/* RIGHT WORKSPACE: TABBED PANEL */}
              <section className="studio-workspace">
                <div className="workspace-tabs" role="tablist">
                  {availableTabs.map(tab => (
                    <button
                      type="button"
                      key={tab.id}
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      className={`workspace-tab ${activeTab === tab.id ? 'active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                {toolError && (
                  <div className="inline-alert error workspace-alert">
                    <span>{toolError}</span>
                    <button type="button" onClick={() => setToolError('')}>✕</button>
                  </div>
                )}

                {/* TAB: CHAT */}
                {activeTab === 'chat' && (
                  <div className="chat-panel">
                    <div className="chat-messages">
                      {messages.map((msg, idx) => (
                        <div key={idx} className={`chat-row ${msg.role}`}>
                          <div className={`chat-avatar ${msg.role}`}>
                            {msg.role === 'user' ? userInitial : <SparklesIcon size={15} />}
                          </div>
                          <div className={`chat-bubble ${msg.role} ${msg.isError ? 'is-error' : ''}`}>
                            <div className="chat-text">{msg.content}</div>
                            <div className="chat-time">
                              {msg.timestamp.toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit'
                              })}
                            </div>
                          </div>
                        </div>
                      ))}

                      {messages.length === 1 && !isAsking && (
                        <div className="quick-prompts">
                          {platform.quickPrompts.map((prompt, i) => (
                            <button
                              type="button"
                              key={i}
                              className="quick-prompt-chip"
                              onClick={() => sendQuestion(prompt)}
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      )}

                      {isAsking && (
                        <div className="chat-row assistant">
                          <div className="chat-avatar assistant">
                            <SparklesIcon size={15} />
                          </div>
                          <div className="chat-bubble assistant">
                            <div className="typing-dots">
                              <span></span><span></span><span></span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div ref={messagesEndRef} />
                    </div>

                    <div className="chat-composer">
                      <div className="composer-box">
                        <textarea
                          className="composer-input"
                          placeholder={`Ask anything about this ${platform.navLabel} content...`}
                          value={question}
                          onChange={e => setQuestion(e.target.value)}
                          onKeyDown={handleKeyDown}
                          disabled={isAsking || stage !== 'ready'}
                          rows={1}
                        />
                        <button
                          type="button"
                          className="send-cta"
                          onClick={handleAsk}
                          disabled={isAsking || !question.trim() || stage !== 'ready'}
                          aria-label="Send message"
                        >
                          {isAsking ? <span className="spinner sm"></span> : <SendIcon size={16} />}
                        </button>
                      </div>
                      <p className="composer-hint">Press Enter to send · Shift + Enter for new line</p>
                    </div>
                  </div>
                )}

                {/* TAB: SUMMARY */}
                {activeTab === 'summary' && (
                  <div className="tool-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Summary</h3>
                        <p>Structured key points extracted from this {platform.navLabel} content</p>
                      </div>
                      <div className="panel-actions">
                        {summary && (
                          <button type="button" className="icon-action-btn" onClick={handleCopySummary}>
                            <CopyIcon size={14} />
                            <span>{copiedSummary ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-action-btn"
                          onClick={() => handleSummarize(true)}
                          disabled={isSummarizing}
                        >
                          <RefreshIcon size={14} />
                          <span>Regenerate</span>
                        </button>
                      </div>
                    </div>

                    {isSummarizing ? (
                      <div className="panel-skeleton">
                        <span className="spinner"></span>
                        <p>Generating structured summary...</p>
                      </div>
                    ) : (
                      <div className="summary-prose">{summary}</div>
                    )}
                  </div>
                )}

                {/* TAB: PDF NOTES */}
                {activeTab === 'notes' && (
                  <div className="tool-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Study Notes PDF</h3>
                        <p>Downloadable revision sheet with headings, formulas &amp; key concepts</p>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => handleGenerateNotes(true)}
                        disabled={isGeneratingNotes}
                      >
                        <RefreshIcon size={14} />
                        <span>Regenerate</span>
                      </button>
                    </div>

                    {isGeneratingNotes ? (
                      <div className="panel-skeleton">
                        <span className="spinner"></span>
                        <p>Compiling your PDF study notes...</p>
                      </div>
                    ) : notesReady ? (
                      <div className="notes-box">
                        <div className="notes-icon-wrap">
                          <BookOpenIcon size={28} />
                        </div>
                        <h4>learnex-core-notes-{videoId}.pdf</h4>
                        <p>Your formatted study notes PDF is compiled and ready to download.</p>
                        <button type="button" className="primary-cta" onClick={handleDownloadNotes}>
                          <DownloadIcon size={16} />
                          <span>Download PDF Notes</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* TAB: MCQS */}
                {activeTab === 'mcqs' && (
                  <div className="tool-panel">
                    <div className="panel-header">
                      <div>
                        <h3>MCQ Quiz</h3>
                        <p>{mcqs?.topic || 'Multiple-choice comprehension test'}</p>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => handleGenerateMcqs(true)}
                        disabled={isGeneratingMcqs}
                      >
                        <RefreshIcon size={14} />
                        <span>New Quiz</span>
                      </button>
                    </div>

                    {isGeneratingMcqs ? (
                      <div className="panel-skeleton">
                        <span className="spinner"></span>
                        <p>Creating quiz questions...</p>
                      </div>
                    ) : mcqs ? (
                      <>
                        {showResults && (
                          <div className="score-banner">
                            <div className="score-metrics">
                              <span className="score-big">
                                {mcqScore}/{mcqs.mcqs.length}
                              </span>
                              <span className="score-pct">
                                {Math.round((mcqScore / mcqs.mcqs.length) * 100)}% Score
                              </span>
                            </div>
                            <button type="button" className="icon-action-btn" onClick={handleRetakeQuiz}>
                              <RefreshIcon size={14} />
                              <span>Retake Quiz</span>
                            </button>
                          </div>
                        )}

                        <div className="mcq-list">
                          {mcqs.mcqs.map((q, idx) => {
                            const userAnswer = userAnswers[idx];
                            const isCorrect = userAnswer === q.correct;

                            return (
                              <div
                                key={idx}
                                className={`mcq-card-item ${showResults ? (isCorrect ? 'is-correct' : 'is-wrong') : ''}`}
                              >
                                <p className="mcq-q-text">
                                  <span className="mcq-q-num">Q{idx + 1}.</span> {q.question}
                                </p>

                                <div className="mcq-options">
                                  {Object.entries(q.options).map(([key, value]) => {
                                    let optClass = 'mcq-option';
                                    if (showResults) {
                                      if (key === q.correct) optClass += ' correct';
                                      else if (key === userAnswer) optClass += ' wrong';
                                    } else if (userAnswer === key) {
                                      optClass += ' selected';
                                    }

                                    return (
                                      <button
                                        type="button"
                                        key={key}
                                        className={optClass}
                                        onClick={() => handleAnswerSelect(idx, key)}
                                      >
                                        <span className="opt-key">{key}</span>
                                        <span className="opt-val">{value}</span>
                                      </button>
                                    );
                                  })}
                                </div>

                                {showResults && (
                                  <div className={`mcq-explanation ${isCorrect ? 'correct' : 'wrong'}`}>
                                    <strong>{isCorrect ? 'Correct:' : 'Explanation:'}</strong> {q.explanation}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {!showResults && (
                          <div className="quiz-footer">
                            <span>
                              {Object.keys(userAnswers).length} of {mcqs.mcqs.length} answered
                            </span>
                            <button type="button" className="primary-cta" onClick={handleSubmitQuiz}>
                              Submit Quiz
                            </button>
                          </div>
                        )}
                      </>
                    ) : null}
                  </div>
                )}

                {/* TAB: INTERVIEW PREP */}
                {activeTab === 'interview' && (
                  <div className="tool-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Interview Prep</h3>
                        <p>{interviewQs?.topic || 'Role-ready interview questions'}</p>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => handleGenerateInterview(true)}
                        disabled={isGeneratingInterview}
                      >
                        <RefreshIcon size={14} />
                        <span>Regenerate</span>
                      </button>
                    </div>

                    {isGeneratingInterview ? (
                      <div className="panel-skeleton">
                        <span className="spinner"></span>
                        <p>Crafting tiered interview questions...</p>
                      </div>
                    ) : interviewQs ? (
                      <div className="interview-tiers">
                        {[
                          { key: 'basic', label: 'Basic Level', badge: 'basic' },
                          { key: 'intermediate', label: 'Intermediate Level', badge: 'intermediate' },
                          { key: 'advanced', label: 'Advanced Level', badge: 'advanced' }
                        ].map(tier => (
                          interviewQs[tier.key]?.length > 0 && (
                            <div key={tier.key} className="tier-section">
                              <span className={`tier-badge ${tier.badge}`}>{tier.label}</span>
                              <div className="tier-cards">
                                {interviewQs[tier.key].map((item, idx) => (
                                  <div key={idx} className="interview-item">
                                    <p className="iq-q">Q{idx + 1}. {item.question}</p>
                                    <p className="iq-hint"><strong>Answer tip:</strong> {item.tip}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}

                {/* TAB: SMART TRIM (YouTube) */}
                {activeTab === 'trim' && (
                  <div className="tool-panel">
                    <div className="panel-header">
                      <div>
                        <h3>Smart Video Trimmer</h3>
                        <p>High-signal timestamps without intros, sponsors, or filler</p>
                      </div>
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => handleTrim(true)}
                        disabled={isTrimming}
                      >
                        <RefreshIcon size={14} />
                        <span>Re-analyze</span>
                      </button>
                    </div>

                    {isTrimming ? (
                      <div className="panel-skeleton">
                        <span className="spinner"></span>
                        <p>Scanning transcript for filler segments...</p>
                      </div>
                    ) : trimResult ? (
                      <>
                        <div className="trim-kpis">
                          <div className="kpi-card">
                            <span className="kpi-val">{trimResult.totalDuration}</span>
                            <span className="kpi-lbl">Original</span>
                          </div>
                          <div className="kpi-card indigo">
                            <span className="kpi-val">{trimResult.contentDuration}</span>
                            <span className="kpi-lbl">Content Only</span>
                          </div>
                          <div className="kpi-card emerald">
                            <span className="kpi-val">{trimResult.timeSaved}</span>
                            <span className="kpi-lbl">Time Saved</span>
                          </div>
                          <div className="kpi-card crimson">
                            <span className="kpi-val">{trimResult.timeSavedPercent}%</span>
                            <span className="kpi-lbl">Shorter</span>
                          </div>
                        </div>

                        <div className="segment-list">
                          {trimResult.watchSegments.map((seg, idx) => (
                            <a
                              key={idx}
                              href={seg.youtubeLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="segment-row"
                            >
                              <span className="seg-index">{seg.index}</span>
                              <div className="seg-meta">
                                <strong className="mono">{seg.startTime} — {seg.endTime}</strong>
                                <span>{seg.duration}</span>
                              </div>
                              <span className="seg-jump">
                                <span>Watch</span>
                                <ArrowUpRightIcon size={15} />
                              </span>
                            </a>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {showRewardsModal && (
        <RewardsModal
          user={user}
          token={token}
          onClose={() => setShowRewardsModal(false)}
          onRefreshRewards={refreshRewards}
        />
      )}

      {xpToast && (
        <div key={xpToast.id} className="xp-toast" role="status" aria-live="polite">
          <span className="xp-toast-icon">
            <TrophyIcon size={17} />
          </span>
          <div className="xp-toast-copy">
            <strong>+{xpToast.points} XP Earned!</strong>
            <span>
              {xpToast.reason}
              {xpToast.newBadges?.length > 0 && ` · Badge: ${xpToast.newBadges.join(', ')}`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
