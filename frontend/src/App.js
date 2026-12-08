import { useAuth } from './AuthContext';
import Auth from './Auth';
import WelcomePage from './WelcomePage';
import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import './App.css';
import { API_BASE } from './config';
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
  ZapIcon
} from './Icons';

const QUICK_PROMPTS = [
  'Summarize the core ideas in 5 bullet points',
  'Explain the hardest concept in simple terms',
  'What examples or frameworks are discussed?'
];

const FEATURES = [
  {
    icon: <ChatIcon size={19} />,
    tone: 'crimson',
    title: 'Grounded Video Chat',
    desc: 'Vector-indexed RAG answers pulled strictly from the transcript with follow-up memory.'
  },
  {
    icon: <FileTextIcon size={19} />,
    tone: 'indigo',
    title: 'Structured Summaries',
    desc: 'Condense hour-long lectures into clear, scannable takeaways in seconds.'
  },
  {
    icon: <BookOpenIcon size={19} />,
    tone: 'emerald',
    title: 'PDF Study Notes',
    desc: 'Generate downloadable exam-ready notes with headings, formulas, and key terms.'
  },
  {
    icon: <CheckCircleIcon size={19} />,
    tone: 'amber',
    title: 'Interactive MCQ Quiz',
    desc: 'Test comprehension immediately with instant scoring and per-question explanations.'
  },
  {
    icon: <BriefcaseIcon size={19} />,
    tone: 'indigo',
    title: 'Interview Prep',
    desc: 'Practice Basic, Intermediate, and Advanced questions tailored to the video topic.'
  },
  {
    icon: <ScissorsIcon size={19} />,
    tone: 'crimson',
    title: 'Smart Video Trimmer',
    desc: 'Detect filler intros, sponsors, and fluff to watch only high-value timestamps.'
  }
];

function App() {
  const { token, user, loading, logout } = useAuth();
  const [url, setUrl] = useState('');
  const [videoId, setVideoId] = useState(null);
  const [videoTitle, setVideoTitle] = useState('');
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

  useEffect(() => {
    if (!user) {
      sessionStorage.removeItem('learnex_welcomed');
      setShowWelcome(true);
    }
  }, [user]);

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

  if (showWelcome) {
    return (
      <WelcomePage
        user={user}
        onLogout={logout}
        onContinue={() => {
          sessionStorage.setItem('learnex_welcomed', '1');
          setShowWelcome(false);
        }}
      />
    );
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

  const handleAnalyze = async () => {
    if (!url.trim()) return;
    setError('');
    setToolError('');

    const existingVideo = videoHistory.find(v => v.url === url.trim());
    if (existingVideo) {
      console.log('Video already in history, reusing cached data');
      await handleSwitchVideo(existingVideo);
      return;
    }

    setIsProcessing(true);
    setStage('extracting');
    setMessages([]);
    resetAllTools();

    try {
      const extractRes = await axios.post(`${API_BASE}/api/extract`, { url });
      const { videoId: vid, transcript: extractedTranscript, rawTranscript: extractedRaw } = extractRes.data;
      const title = `Video: ${vid}`;

      setVideoId(vid);
      setVideoTitle(title);
      setTranscript(extractedTranscript);
      setRawTranscript(extractedRaw);
      setStage('processing');

      await axios.post(
        `${API_BASE}/api/process`,
        { videoId: vid, transcript: extractedTranscript },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setStage('ready');
      setActiveTab('chat');
      setMessages([{
        role: 'assistant',
        content: 'Video analyzed and indexed. Ask anything about the transcript or launch a study tool from the left panel.',
        timestamp: new Date()
      }]);

      try {
        await axios.post(
          `${API_BASE}/api/history/save`,
          { videoId: vid, title, url, transcript: extractedTranscript, rawTranscript: extractedRaw },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        const historyRes = await axios.get(`${API_BASE}/api/history/list`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setVideoHistory(historyRes.data.history);
      } catch (err) {
        console.log('History save failed, continuing anyway');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
      setStage('idle');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSwitchVideo = async (historyItem) => {
    if (historyItem.videoId === videoId) return;

    setError('');
    resetAllTools();
    setMessages([]);
    setUrl(historyItem.url);
    setVideoId(historyItem.videoId);
    setVideoTitle(historyItem.title);
    setTranscript(historyItem.transcript);
    setRawTranscript(historyItem.rawTranscript);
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
          content: `Switched to ${historyItem.title}. Ask anything about this video.`,
          timestamp: new Date()
        }]);
      }

      if (cached.summary) setSummary(cached.summary);
      if (cached.mcqs) setMcqs(cached.mcqs);
      if (cached.interviewQuestions) setInterviewQs(cached.interviewQuestions);
      if (cached.trimResult) setTrimResult(cached.trimResult);
    } catch (err) {
      setError('Failed to switch video. Please try again.');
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
        { responseType: 'blob' }
      );
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const blobUrl = window.URL.createObjectURL(blob);
      setNotesBlobUrl(blobUrl);
      setNotesReady(true);
    } catch (err) {
      setToolError('Failed to generate notes. Please try again.');
    } finally {
      setIsGeneratingNotes(false);
    }
  };

  const handleDownloadNotes = () => {
    const link = document.createElement('a');
    link.href = notesBlobUrl;
    link.download = `study-notes-${videoId}.pdf`;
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

  const handleSubmitQuiz = () => {
    if (Object.keys(userAnswers).length < mcqs.mcqs.length) {
      setToolError('Please answer all questions before submitting the quiz.');
      return;
    }
    setToolError('');
    setShowResults(true);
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
    setUrl('');
    setVideoId(null);
    setVideoTitle('');
    setMessages([]);
    setQuestion('');
    setError('');
    setStage('idle');
    setTranscript('');
    setRawTranscript([]);
    resetAllTools();
  };

  const userInitial = (user.name || user.email || 'U').trim().charAt(0).toUpperCase();
  const shortVideoId = videoTitle ? videoTitle.replace('Video: ', '') : videoId;

  const availableTabs = [
    { id: 'chat', label: 'AI Chat', icon: <ChatIcon size={15} />, always: true },
    { id: 'summary', label: 'Summary', icon: <FileTextIcon size={15} />, visible: Boolean(summary || isSummarizing) },
    { id: 'notes', label: 'PDF Notes', icon: <BookOpenIcon size={15} />, visible: Boolean(notesReady || isGeneratingNotes) },
    { id: 'mcqs', label: 'MCQ Quiz', icon: <CheckCircleIcon size={15} />, visible: Boolean(mcqs || isGeneratingMcqs) },
    { id: 'interview', label: 'Interview', icon: <BriefcaseIcon size={15} />, visible: Boolean(interviewQs || isGeneratingInterview) },
    { id: 'trim', label: 'Smart Trim', icon: <ScissorsIcon size={15} />, visible: Boolean(trimResult || isTrimming) }
  ].filter(t => t.always || t.visible);

  const mcqScore = mcqs?.mcqs
    ? mcqs.mcqs.filter((q, i) => userAnswers[i] === q.correct).length
    : 0;

  return (
    <div className="app">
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
              <span className="brand-tag brand-core">CORE • AI Video Learning</span>
            </div>
          </div>

          <div className="topbar-actions">
            {videoId && (
              <button type="button" className="nav-btn ghost" onClick={handleClear}>
                <PlusIcon size={15} />
                <span>New Video</span>
              </button>
            )}

            <div className="user-pill" title={user.email}>
              <span className="user-avatar">{userInitial}</span>
              <span className="user-name">{user.name || user.email}</span>
            </div>

            <button type="button" className="nav-btn danger" onClick={logout}>
              <LogoutIcon size={15} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* RECENT VIDEOS STRIP */}
      {videoHistory.length > 0 && (
        <div className="history-strip">
          <div className="history-strip-inner">
            <span className="history-title">
              <ClockIcon size={14} />
              <span>Recent videos</span>
            </span>
            <div className="history-chips">
              {videoHistory.map((v, idx) => (
                <button
                  type="button"
                  key={v.videoId || idx}
                  className={`history-chip ${v.videoId === videoId ? 'active' : ''}`}
                  onClick={() => handleSwitchVideo(v)}
                  disabled={isProcessing}
                >
                  <span className="chip-dot"></span>
                  <span className="mono">{v.title.replace('Video: ', '')}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <main className="main-container">
        {/* LANDING / IDLE VIEW */}
        {stage === 'idle' && (
          <div className="landing-view">
            <section className="hero-panel">
              <div className="hero-eyebrow">
                <SparklesIcon size={14} />
                <span>RAG Search • Gemini &amp; Llama • PDF Notes</span>
              </div>

              <h1 className="hero-title">
                Chat with any <span className="heading-accent">YouTube video</span>
                <br />
                and master it in minutes.
              </h1>

              <p className="hero-subtitle">
                Paste a YouTube URL to index its transcript. Ask questions, export structured
                revision notes, quiz yourself, and skip sponsor fluff automatically.
              </p>

              <div className="command-bar">
                <div className="command-input-wrap">
                  <span className="command-icon">
                    <LinkIcon size={18} />
                  </span>
                  <input
                    type="text"
                    className="command-input"
                    placeholder="Paste YouTube URL (youtube.com/watch?v=... or youtu.be/...)"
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
                  disabled={isProcessing || !url.trim()}
                >
                  <ZapIcon size={16} />
                  <span>Analyze Video</span>
                </button>
              </div>

              {error && <div className="inline-alert error">{error}</div>}

              <div className="stack-pills">
                <span>Vector Embeddings</span>
                <span>•</span>
                <span>Source-Grounded Chat</span>
                <span>•</span>
                <span>PDF Export</span>
                <span>•</span>
                <span>Multi-Video History</span>
              </div>
            </section>

            <section className="bento-grid">
              {FEATURES.map((f, idx) => (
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
                <span>{stage === 'extracting' ? 'Step 1 of 2 — Extracting Captions' : 'Step 2 of 2 — Building Vector Index'}</span>
              </div>

              <h2>Preparing your study studio</h2>
              <p className="processing-sub">
                Reading transcript chunks and generating semantic embeddings for fast Q&amp;A.
              </p>

              <div className="progress-track">
                <div className={`progress-meter ${stage}`}></div>
              </div>

              <div className="pipeline-steps">
                <div className={`pipeline-step ${stage === 'extracting' ? 'active' : 'done'}`}>
                  <span className="step-indicator">1</span>
                  <div>
                    <strong>Extract Transcript</strong>
                    <span>Fetching &amp; cleaning video captions</span>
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
                    placeholder="Analyze another YouTube URL..."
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
                  disabled={isProcessing || !url.trim()}
                >
                  <ZapIcon size={15} />
                  <span>Analyze</span>
                </button>
              </div>
              {error && <div className="inline-alert error">{error}</div>}
            </div>

            <div className="studio-grid">
              {/* LEFT SIDEBAR: VIDEO PLAYER + TOOLKIT */}
              <aside className="studio-sidebar">
                <div className="video-card">
                  <div className="video-frame">
                    <iframe
                      src={`https://www.youtube.com/embed/${videoId}`}
                      title={`YouTube player ${videoId}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <div className="video-meta">
                    <div className="status-pill">
                      <span className="pulse-dot"></span>
                      <span>Indexed &amp; Ready</span>
                    </div>
                    <span className="video-id-chip mono">{shortVideoId}</span>
                  </div>
                  <p className="video-tip">
                    Best Notes &amp; MCQ quality on videos under 30 minutes.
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
                          {QUICK_PROMPTS.map((prompt, i) => (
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
                          placeholder="Ask anything about the video transcript..."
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
                        <h3>Video Summary</h3>
                        <p>Structured key points extracted from the video</p>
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
                        <h4>study-notes-{videoId}.pdf</h4>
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
                        <p>Creating quiz questions from the video...</p>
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

                {/* TAB: SMART TRIM */}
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
    </div>
  );
}

export default App;
