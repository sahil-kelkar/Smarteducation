const dotenv = require('dotenv');
dotenv.config();
// ═══ PROXY SETUP — must be first, before other requires ═══
if (process.env.PROXY_HOST) {
  process.env.GLOBAL_AGENT_HTTP_PROXY = `http://${process.env.PROXY_USERNAME}:${process.env.PROXY_PASSWORD}@${process.env.PROXY_HOST}:${process.env.PROXY_PORT}`;
  const { bootstrap } = require('global-agent');
  bootstrap();
  console.log('Proxy configured:', process.env.PROXY_HOST);
}
const connectDB = require('./db');
const authRoutes = require('./routes/auth');
const authMiddleware = require('./middleware/auth');
const VideoHistory = require('./models/VideoHistory');
connectDB();


const express = require('express');
const cors = require('cors');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const { getSubtitles } = require('youtube-caption-extractor');
const User = require('./models/User');
const {
  checkAndResetWeeklyScore,
  awardPoints,
  formatUserPayload,
  getWeekStartDate
} = require('./rewards');
const { chunkText } = require('./chunking');
const { getEmbedding } = require('./embeddings');
const { saveChunks, similaritySearch, isProcessed } = require('./vectorStore');
const { getHistory, addToHistory, clearHistory } = require('./memoryStore');
const { GoogleGenAI } = require('@google/genai');
const { trimVideo } = require('./trimmer');
const { generateAnswer } = require('./chat');
const { generateStructuredNotes, summarizeVideo, generatePDF } = require('./notesGenerator');
const { generateMCQs } = require('./mcqGenerator');
const { generateInterviewQuestions } = require('./interviewGenerator');
const {
  extractInstagramContent
} = require('./socialExtractor');
const app = express();
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://yt-rag-chatbot-alpha.vercel.app'
];
const localOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || localOriginPattern.test(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  exposedHeaders: [
    'X-Weekly-Score',
    'X-Total-Score',
    'X-Earned-Points',
    'X-New-Badges',
    'X-Badges',
    'X-Streak-Days'
  ]
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use('/api/auth', authRoutes);


function getVideoId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id || null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam) return vParam;

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
        return parts[1];
      }
    }
  } catch {
    // Fall back to regex if URL constructor fails
  }

  const match = trimmed.match(/(?:v=|youtu\.be\/|\/(?:shorts|live|embed)\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

function cleanTranscript(transcriptArr) {
  return transcriptArr
    .map(chunk => chunk.text)
    .join(' ')
    .replace(/\[.*?\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

app.post('/api/extract', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ error: 'URL is required' });

  const videoId = getVideoId(url);
  if (!videoId) return res.status(400).json({ error: 'Invalid YouTube URL' });

  // Try free method first (works fine on localhost, sometimes fails on cloud)
  try {
    const subtitles = await getSubtitles({ videoID: videoId, lang: 'en' });

    if (subtitles && subtitles.length > 0) {
      const cleanedText = subtitles
        .map(item => item.text)
        .join(' ')
        .replace(/\[.*?\]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const rawTranscript = subtitles.map(item => ({
        text: item.text,
        offset: Math.floor(parseFloat(item.start)),
        duration: Math.floor(parseFloat(item.dur))
      }));

      console.log('Transcript fetched via free method');
      return res.json({
        videoId,
        transcript: cleanedText,
        rawTranscript,
        wordCount: cleanedText.split(' ').length
      });
    }
  } catch (err) {
    console.log('Free method failed, falling back to Supadata:', err.message);
  }

  // Fallback — Supadata (reliable, works on cloud, handles IP blocking)
  if (!process.env.SUPADATA_API_KEY) {
    console.warn('Supadata fallback skipped: SUPADATA_API_KEY is not set in backend/.env');
    return res.status(400).json({
      error: 'Could not fetch transcript. Make sure the video is public, available, and has captions.'
    });
  }

  try {
    const response = await axios.get('https://api.supadata.ai/v1/youtube/transcript', {
      params: { videoId },
      headers: { 'x-api-key': process.env.SUPADATA_API_KEY }
    });

    const content = response.data.content;

    if (!content || content.length === 0) {
      return res.status(400).json({ error: 'No captions found for this video.' });
    }

    const cleanedText = content
      .map(item => item.text)
      .join(' ')
      .replace(/\[.*?\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    const rawTranscript = content.map(item => ({
      text: item.text,
      offset: Math.floor(item.offset / 1000),
      duration: Math.floor(item.duration / 1000)
    }));

    console.log('Transcript fetched via Supadata');
    res.json({
      videoId,
      transcript: cleanedText,
      rawTranscript,
      wordCount: cleanedText.split(' ').length
    });

  } catch (err) {
    console.error('Supadata fetch error:', err.message);
    res.status(500).json({ error: 'Could not fetch transcript. Make sure the video has captions.' });
  }
});

app.post('/api/extract/instagram', async (req, res) => {
  try {
    const result = await extractInstagramContent(req.body || {});
    res.json(result);
  } catch (err) {
    console.error('Instagram extract error:', err.message);
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});


app.post('/api/process', authMiddleware, async (req, res) => {
  const { transcript, videoId } = req.body;
  const userId = req.userId;

  if (!transcript) return res.status(400).json({ error: 'Transcript is required' });

  if (isProcessed(userId, videoId)) {
    console.log(`Video ${videoId} already processed for user ${userId}, skipping...`);
    return res.json({
      videoId,
      totalChunks: 0,
      message: 'Video already processed',
      cached: true
    });
  }

  try {
    const chunks = chunkText(transcript);
    const embeddedChunks = [];

    for (let i = 0; i < chunks.length; i++) {
      const embedding = await getEmbedding(chunks[i]);
      embeddedChunks.push({ id: i, text: chunks[i], embedding });
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    saveChunks(userId, videoId, embeddedChunks);
    res.json({
      videoId,
      totalChunks: embeddedChunks.length,
      message: 'Video processed and stored successfully'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to process transcript' });
  }
});

app.post('/api/search', authMiddleware, async (req, res) => {
  const { videoId, question } = req.body;
  const userId = req.userId;

  if (!videoId || !question) {
    return res.status(400).json({ error: 'videoId and question are required' });
  }

  try {
    const questionEmbedding = await getEmbedding(question);
    const results = similaritySearch(userId, videoId, questionEmbedding);
    res.json({ question, results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

app.post('/api/chat', authMiddleware, async (req, res) => {
  const { videoId, question } = req.body;
  const userId = req.userId;

  if (!videoId || !question) {
    return res.status(400).json({ error: 'videoId and question are required' });
  }

  try {
    const questionEmbedding = await getEmbedding(question);
    const relevantChunks = similaritySearch(userId, videoId, questionEmbedding, 3);

    if (relevantChunks.length === 0) {
      return res.status(404).json({ error: 'No content found for this video. Please process it first.' });
    }

    const history = getHistory(userId, videoId);
    const answer = await generateAnswer(question, relevantChunks, history);

    addToHistory(userId, videoId, 'user', question);
    addToHistory(userId, videoId, 'assistant', answer);

    await VideoHistory.findOneAndUpdate(
      { userId, videoId },
      {
        $push: {
          chatMessages: {
            $each: [
              { role: 'user', content: question, timestamp: new Date() },
              { role: 'assistant', content: answer, timestamp: new Date() }
            ]
          }
        }
      }
    );

    res.json({
      question,
      answer,
      sourceChunks: relevantChunks.map(c => ({ id: c.id, text: c.text, score: c.score }))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate answer' });
  }
});

app.post('/api/clear-history', authMiddleware, (req, res) => {
  const { videoId } = req.body;
  const userId = req.userId;

  if (!videoId) {
    return res.status(400).json({ error: 'videoId is required' });
  }

  clearHistory(userId, videoId);
  res.json({ message: 'Conversation history cleared successfully' });
});

app.post('/api/summarize', authMiddleware, async (req, res) => {
  const { videoId, transcript } = req.body;
  const userId = req.userId;

  if (!videoId || !transcript) {
    return res.status(400).json({ error: 'videoId and transcript are required' });
  }

  try {
    const summary = await summarizeVideo(transcript);

    await VideoHistory.findOneAndUpdate(
      { userId, videoId },
      { summary }
    );

    res.json({ videoId, summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to summarize video' });
  }
});

app.post('/api/notes', async (req, res) => {
  const { videoId, transcript } = req.body;

  if (!videoId || !transcript) {
    return res.status(400).json({ error: 'videoId and transcript are required' });
  }

  try {
    console.log(`Transcript length: ${transcript.length}`);
    const structuredNotes = await generateStructuredNotes(transcript);
    console.log('Structured notes:', JSON.stringify(structuredNotes, null, 2).slice(0, 500));
    const pdfBuffer = await generatePDF(structuredNotes);

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        const reward = await awardPoints(decoded.userId, 10, { reason: 'notes' });
        if (reward) {
          res.setHeader('X-Weekly-Score', String(reward.weeklyScore));
          res.setHeader('X-Total-Score', String(reward.totalScore));
          res.setHeader('X-Earned-Points', String(reward.earnedPoints));
          res.setHeader('X-New-Badges', JSON.stringify(reward.newBadges || []));
          res.setHeader('X-Badges', JSON.stringify(reward.badges || []));
          res.setHeader('X-Streak-Days', String(reward.streakDays || 0));
        }
      } catch (tokenErr) {
        console.log('Notes reward skipped (invalid token):', tokenErr.message);
      }
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="learnex-core-notes-${videoId}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);

  } catch (err) {
    console.error('Notes error:', err.message);
    res.status(500).json({ error: 'Failed to generate notes: ' + err.message });
  }
});

app.post('/api/mcq', authMiddleware, async (req, res) => {
  const { videoId, transcript } = req.body;
  const userId = req.userId;

  if (!videoId || !transcript) {
    return res.status(400).json({ error: 'videoId and transcript are required' });
  }

  try {
    const result = await generateMCQs(transcript);

    await VideoHistory.findOneAndUpdate(
      { userId, videoId },
      { mcqs: result }
    );

    res.json({ videoId, ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate MCQs: ' + err.message });
  }
});

app.post('/api/mcq/submit', authMiddleware, async (req, res) => {
  const { videoId, answers, correctCount: clientCorrect, totalQuestions: clientTotal } = req.body || {};

  try {
    let score = 0;
    let totalQuestions = 0;

    if (videoId && answers && typeof answers === 'object') {
      const record = await VideoHistory.findOne({ userId: req.userId, videoId });
      const savedMcqs = record?.mcqs?.mcqs;
      if (Array.isArray(savedMcqs) && savedMcqs.length > 0) {
        totalQuestions = savedMcqs.length;
        score = savedMcqs.reduce((acc, q, idx) => (answers[idx] === q.correct ? acc + 1 : acc), 0);
      }
    }

    if (totalQuestions === 0) {
      totalQuestions = Math.max(1, Number(clientTotal) || 0);
      score = Math.max(0, Math.min(totalQuestions, Number(clientCorrect) || 0));
    }

    const percentage = Math.round((score / totalQuestions) * 100);
    const bonusAwarded = percentage >= 80;
    const pointsToAward = score * 10 + (bonusAwarded ? 25 : 0);

    const reward = await awardPoints(req.userId, pointsToAward, {
      reason: 'mcq',
      quizMaster: bonusAwarded
    });

    res.json({
      score,
      totalQuestions,
      percentage,
      bonusAwarded,
      ...(reward || {
        weeklyScore: 0,
        totalScore: 0,
        earnedPoints: pointsToAward,
        newBadges: []
      })
    });
  } catch (err) {
    console.error('MCQ submit error:', err);
    res.status(500).json({ error: 'Failed to submit quiz score' });
  }
});

app.post('/api/interview', authMiddleware, async (req, res) => {
  const { videoId, transcript } = req.body;
  const userId = req.userId;

  if (!videoId || !transcript) {
    return res.status(400).json({ error: 'videoId and transcript are required' });
  }

  try {
    const result = await generateInterviewQuestions(transcript);

    await VideoHistory.findOneAndUpdate(
      { userId, videoId },
      { interviewQuestions: result }
    );

    const reward = await awardPoints(userId, 15, { reason: 'interview' });

    res.json({
      videoId,
      ...result,
      ...(reward || {})
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate interview questions: ' + err.message });
  }
});

app.post('/api/trim', authMiddleware, async (req, res) => {
  const { videoId, rawTranscript } = req.body;
  const userId = req.userId;

  if (!videoId || !rawTranscript) {
    return res.status(400).json({ error: 'videoId and rawTranscript are required' });
  }

  try {
    const result = await trimVideo(rawTranscript, videoId);

    await VideoHistory.findOneAndUpdate(
      { userId, videoId },
      { trimResult: result }
    );

    res.json({ videoId, ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to trim video' });
  }
});

// Save video to user's history (protected route)
app.post('/api/history/save', authMiddleware, async (req, res) => {
  const { videoId, platform = 'youtube', title, url, transcript, rawTranscript } = req.body;

  try {
    const existing = await VideoHistory.findOne({ userId: req.userId, videoId });
    if (existing) {
      return res.json({ message: 'Already in history', earnedPoints: 0 });
    }

    await VideoHistory.create({
      userId: req.userId,
      videoId,
      platform,
      title,
      url,
      transcript,
      rawTranscript
    });

    const reward = await awardPoints(req.userId, 20, { reason: 'analyze' });

    res.json({
      message: 'Saved to history',
      ...(reward || {})
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save history' });
  }
});

// Get live user rewards & weekly score (protected route)
app.get('/api/user/rewards', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    await checkAndResetWeeklyScore(user);
    res.json(formatUserPayload(user));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch rewards' });
  }
});

// Weekly Leaderboard (protected route)
app.get('/api/leaderboard', authMiddleware, async (req, res) => {
  try {
    const currentMonday = getWeekStartDate(new Date());
    await User.updateMany(
      {
        $or: [
          { weekStartDate: { $lt: currentMonday } },
          { weekStartDate: { $exists: false } },
          { weekStartDate: null }
        ]
      },
      { $set: { weeklyScore: 0, weekStartDate: currentMonday } }
    );

    const leaders = await User.find({})
      .select('name weeklyScore totalScore badges streakDays')
      .sort({ weeklyScore: -1, totalScore: -1 })
      .limit(15)
      .lean();

    res.json({
      weekStartDate: currentMonday,
      leaderboard: leaders.map((entry, idx) => ({
        rank: idx + 1,
        id: entry._id,
        name: entry.name,
        weeklyScore: entry.weeklyScore || 0,
        totalScore: entry.totalScore || 0,
        badges: Array.isArray(entry.badges) ? entry.badges : [],
        streakDays: entry.streakDays || 0,
        isCurrentUser: String(entry._id) === String(req.userId)
      }))
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
});

// Get user's video history (protected route)
app.get('/api/history/list', authMiddleware, async (req, res) => {
  try {
    const history = await VideoHistory.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(25);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// Get full cached data for a specific video (protected route)
app.get('/api/history/:videoId', authMiddleware, async (req, res) => {
  try {
    const record = await VideoHistory.findOne({
      userId: req.userId,
      videoId: req.params.videoId
    });

    if (!record) {
      return res.status(404).json({ error: 'No history found for this video' });
    }

    res.json({ history: record });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch video history' });
  }
});


const PORT = process.env.PORT || 5000
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));