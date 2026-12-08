const Groq = require('groq-sdk');
const { GoogleGenAI } = require('@google/genai');
const dotenv = require('dotenv');
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const geminiModels = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite-001',
  'gemini-1.5-flash-latest',
  'gemini-2.0-flash-001'
];

// Tighter cap — leaves room for prompt + schema + output tokens under Groq's 6000 TPM limit
function smartSample(transcript, maxChars = 4200) {
  if (transcript.length <= maxChars) return transcript;

  const start = transcript.slice(0, maxChars * 0.55);
  const end = transcript.slice(-maxChars * 0.3);

  return start + '\n[...]\n' + end;
}

function buildPrompt(sampled) {
  return `You are a senior technical interviewer preparing candidates based on a YouTube educational video transcript.

Create interview questions based on the topics covered in this video.
IMPORTANT: Always respond in English, regardless of the language used in the transcript. Translate concepts into English if needed.

Rules:
- Generate 3 questions for Basic level
- Generate 3 questions for Intermediate level
- Generate 2 questions for Advanced level
- Each question needs a short tip on how to answer well
- Questions should be realistic — the kind actually asked in technical interviews
- Base questions strictly on the video's topic

Return ONLY valid JSON (no markdown, no backticks):
{
  "topic": "Main topic of the video",
  "basic": [{ "question": "Question text?", "tip": "Short tip" }],
  "intermediate": [{ "question": "Question text?", "tip": "Short tip" }],
  "advanced": [{ "question": "Question text?", "tip": "Short tip" }]
}

TRANSCRIPT:
${sampled}`;
}

function parseJSON(text) {
  const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Could not extract JSON from response');
  return JSON.parse(jsonMatch[0]);
}

async function tryGroq(sampled) {
  const prompt = buildPrompt(sampled);
  const completion = await groq.chat.completions.create({
    messages: [{ role: 'user', content: prompt }],
    model: 'openai/gpt-oss-20b',
    temperature: 0.4,
    max_tokens: 1600
  });
  const text = completion.choices[0].message.content.trim();
  console.log('Interview (Groq) preview:', text.slice(0, 150));
  return parseJSON(text);
}

async function tryGemini(sampled) {
  const prompt = buildPrompt(sampled);

  for (const model of geminiModels) {
    try {
      console.log(`Trying Gemini model for interview: ${model}`);
      const response = await ai.models.generateContent({ model, contents: prompt });
      const text = response.text.trim();
      console.log('Interview (Gemini) preview:', text.slice(0, 150));
      return parseJSON(text);
    } catch (err) {
      if (err.status === 429 || err.status === 404 || err.status === 503) {
        console.log(`Gemini model ${model} failed (${err.status}), trying next...`);
        continue;
      }
      throw err;
    }
  }
  throw new Error('All Gemini models failed');
}

async function generateInterviewQuestions(transcript) {
  const sampled = smartSample(transcript);
  console.log(`Interview sample size: ${sampled.length} chars`);

  // Try Groq first (fast, free) — fall back to Gemini if TPM/rate limited
  try {
    const result = await tryGroq(sampled);
    console.log(`Generated: ${result.basic?.length} basic, ${result.intermediate?.length} intermediate, ${result.advanced?.length} advanced (via Groq)`);
    return result;
  } catch (err) {
    console.log(`Groq failed (${err.status || err.message}), falling back to Gemini...`);
  }

  const result = await tryGemini(sampled);
  console.log(`Generated: ${result.basic?.length} basic, ${result.intermediate?.length} intermediate, ${result.advanced?.length} advanced (via Gemini)`);
  return result;
}

module.exports = { generateInterviewQuestions };