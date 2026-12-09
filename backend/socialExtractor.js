const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const axios = require('axios');
const Groq = require('groq-sdk');

const execFileAsync = promisify(execFile);

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9'
};

const YT_DLP_CANDIDATES = [
  process.env.YT_DLP_PATH,
  'yt-dlp',
  '/usr/local/bin/yt-dlp',
  '/opt/homebrew/bin/yt-dlp'
].filter(Boolean);

const WHISPER_SUPPORTED_EXTS = new Set([
  '.flac', '.mp3', '.mp4', '.mpeg', '.mpga', '.m4a', '.ogg', '.wav', '.webm'
]);

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ');
}

function htmlToPlainText(html = '') {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractMetaTag(html, propertyName) {
  const regexes = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${propertyName}["'][^>]+content=["']([^"']*)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${propertyName}["']`, 'i')
  ];
  for (const re of regexes) {
    const match = html.match(re);
    if (match && match[1]) {
      return decodeHtmlEntities(match[1]).trim();
    }
  }
  return '';
}

function makeShortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 10);
}

function createBadRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function parseInstagramUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (!['instagram.com', 'instagr.am', 'm.instagram.com'].includes(host)) {
      return null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    for (let i = 0; i < parts.length - 1; i++) {
      if (['reel', 'reels', 'p', 'tv'].includes(parts[i])) {
        const type = parts[i] === 'reels' ? 'reel' : parts[i];
        return { type, shortcode: parts[i + 1] };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function runYtDlp(args) {
  let lastErr = null;
  for (const bin of YT_DLP_CANDIDATES) {
    try {
      return await execFileAsync(bin, args, {
        timeout: 45000,
        maxBuffer: 10 * 1024 * 1024
      });
    } catch (err) {
      if (err.code === 'ENOENT') {
        lastErr = err;
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('yt-dlp binary not found');
}

async function downloadInstagramWithYtDlp(targetUrl, tmpDir) {
  const baseArgs = [
    '--no-warnings',
    '--no-playlist',
    '--write-description',
    '-f',
    'bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio/best',
    '-o',
    path.join(tmpDir, '%(id)s.%(ext)s'),
    targetUrl
  ];

  try {
    await runYtDlp(baseArgs);
    return { usedCookies: false };
  } catch (firstErr) {
    console.log('yt-dlp direct attempt failed, retrying with Chrome cookies:', firstErr.message);
    await runYtDlp(['--cookies-from-browser', 'chrome', ...baseArgs]);
    return { usedCookies: true };
  }
}

async function transcribeAudioWithGroq(audioPath) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured for audio transcription.');
  }
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const transcription = await groq.audio.transcriptions.create({
    file: fs.createReadStream(audioPath),
    model: 'whisper-large-v3-turbo'
  });
  return typeof transcription?.text === 'string' ? transcription.text.trim() : '';
}

async function fetchInstagramHtmlCaption(parsed) {
  let fetchedText = '';
  let fetchedTitle = '';

  const embedUrl = `https://www.instagram.com/${parsed.type}/${parsed.shortcode}/embed/captioned/`;
  try {
    const embedRes = await axios.get(embedUrl, {
      headers: BROWSER_HEADERS,
      timeout: 12000
    });
    const html = typeof embedRes.data === 'string' ? embedRes.data : '';
    const captionMatch = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/i);
    if (captionMatch && captionMatch[1]) {
      const cleanedCaption = htmlToPlainText(
        captionMatch[1].replace(/<a[^>]*class="CaptionUsername"[^>]*>[\s\S]*?<\/a>/i, '')
      );
      if (cleanedCaption && cleanedCaption.length > 10) {
        fetchedText = cleanedCaption;
      }
    }
    if (!fetchedText) {
      const ogDesc = extractMetaTag(html, 'og:description');
      if (ogDesc) fetchedText = ogDesc;
    }
    fetchedTitle = extractMetaTag(html, 'og:title');
  } catch (err) {
    console.log('Instagram embed fallback failed:', err.message);
  }

  if (!fetchedText) {
    const pageUrl = `https://www.instagram.com/${parsed.type}/${parsed.shortcode}/`;
    try {
      const pageRes = await axios.get(pageUrl, {
        headers: BROWSER_HEADERS,
        timeout: 12000
      });
      const html = typeof pageRes.data === 'string' ? pageRes.data : '';
      const ogDesc = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
      const ogTitle = extractMetaTag(html, 'og:title');
      if (ogDesc && !/Log in to see/i.test(ogDesc)) {
        fetchedText = ogDesc;
      }
      if (ogTitle && !fetchedTitle) {
        fetchedTitle = ogTitle;
      }
    } catch (err) {
      console.log('Instagram page fallback failed:', err.message);
    }
  }

  return { fetchedText, fetchedTitle };
}

async function extractInstagramContent({ url = '', manualContent = '' }) {
  const trimmedUrl = typeof url === 'string' ? url.trim() : '';
  const trimmedManual = typeof manualContent === 'string' ? manualContent.trim() : '';
  const parsed = trimmedUrl ? parseInstagramUrl(trimmedUrl) : null;

  if (trimmedUrl && !parsed) {
    throw createBadRequest('Invalid Instagram URL. Use a /reel/, /p/, or /tv/ link.');
  }

  if (!trimmedUrl && !trimmedManual) {
    throw createBadRequest('Provide an Instagram URL or paste the reel caption/transcript.');
  }

  let captionText = '';
  let audioTranscript = '';
  let fetchedTitle = '';

  if (parsed) {
    const canonicalUrl = `https://www.instagram.com/${parsed.type}/${parsed.shortcode}/`;
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ig-ytdlp-'));

    try {
      await downloadInstagramWithYtDlp(canonicalUrl, tmpDir);
      const files = fs.readdirSync(tmpDir);

      const descFile = files.find(f => f.endsWith('.description'));
      if (descFile) {
        captionText = fs.readFileSync(path.join(tmpDir, descFile), 'utf8').trim();
      }

      const audioFile = files.find(f => {
        if (f.endsWith('.description') || f.endsWith('.part') || f.endsWith('.ytdl')) {
          return false;
        }
        const ext = path.extname(f).toLowerCase();
        return WHISPER_SUPPORTED_EXTS.has(ext);
      });

      if (audioFile) {
        const audioPath = path.join(tmpDir, audioFile);
        const stat = fs.statSync(audioPath);
        if (stat.size > 0) {
          audioTranscript = await transcribeAudioWithGroq(audioPath);
          console.log(`Instagram audio transcribed via Groq whisper-large-v3-turbo (${audioTranscript.length} chars)`);
        }
      }
    } catch (err) {
      console.log('yt-dlp + Whisper Instagram pipeline failed, trying HTML fallback:', err.message);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    if (!captionText) {
      const htmlFallback = await fetchInstagramHtmlCaption(parsed);
      if (htmlFallback.fetchedText) captionText = htmlFallback.fetchedText;
      if (htmlFallback.fetchedTitle) fetchedTitle = htmlFallback.fetchedTitle;
    }
  }

  const sections = [];
  if (captionText) sections.push(`Caption:\n${captionText}`);
  if (audioTranscript) sections.push(`Audio Transcript:\n${audioTranscript}`);
  if (trimmedManual) sections.push(`Additional Notes:\n${trimmedManual}`);

  const combined = sections.join('\n\n').trim();

  if (!combined) {
    throw createBadRequest(
      'Could not extract caption or audio transcript from this Instagram link. Paste the reel transcript or caption below to analyze it.'
    );
  }

  const contentId = parsed ? `ig_${parsed.shortcode}` : `ig_${makeShortHash(combined)}`;
  const title = parsed
    ? (fetchedTitle ? `IG: ${fetchedTitle.slice(0, 60)}` : `IG: ${parsed.shortcode}`)
    : 'IG: Custom Transcript';

  return {
    videoId: contentId,
    shortcode: parsed?.shortcode || null,
    mediaType: parsed?.type || 'note',
    title,
    url: trimmedUrl || `instagram://note/${contentId}`,
    caption: captionText,
    audioTranscript,
    transcript: combined,
    rawTranscript: [],
    wordCount: combined.split(/\s+/).filter(Boolean).length
  };
}

module.exports = {
  parseInstagramUrl,
  extractInstagramContent
};
