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

function buildPrompt(sampled, count) {
  return `You are an expert teacher creating multiple choice questions from a YouTube video transcript.

Create exactly ${count} high-quality MCQs based on the content.
IMPORTANT: Always respond in English, regardless of the language used in the transcript. Translate concepts into English if needed.

Rules:
- Questions must be based strictly on the video content
- Each question must have exactly 4 options (A, B, C, D)
- Only one option is correct
- Options should be plausible and not obviously wrong
- Mix easy, medium, and hard questions

Return ONLY valid JSON (no markdown, no backticks):
{
  "topic": "Main topic of the video",
  "mcqs": [
    {
      "question": "Question text here?",
      "options": { "A": "text", "B": "text", "C": "text", "D": "text" },
      "correct": "B",
      "explanation": "Brief explanation of why this is correct"
    }
  ]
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

async function tryGroq(sampled, count) {
  const prompt = buildPrompt(sampled, count);
  const completion = await groq.chat.completions.create({
    messages: [{ role: 'user', content: prompt }],
    model: 'openai/gpt-oss-20b',
    temperature: 0.4,
    max_tokens: 1800
  });
  const text = completion.choices[0].message.content.trim();
  console.log('MCQ (Groq) preview:', text.slice(0, 150));
  return parseJSON(text);
}

async function tryGemini(sampled, count) {
  const prompt = buildPrompt(sampled, count);

  for (const model of geminiModels) {
    try {
      console.log(`Trying Gemini model for MCQ: ${model}`);
      const response = await ai.models.generateContent({ model, contents: prompt });
      const text = response.text.trim();
      console.log('MCQ (Gemini) preview:', text.slice(0, 150));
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

async function generateMCQs(transcript, count = 8) {
  const sampled = smartSample(transcript);
  console.log(`MCQ sample size: ${sampled.length} chars`);

  // Try Groq first (fast, free) — fall back to Gemini if TPM/rate limited
  try {
    const result = await tryGroq(sampled, count);
    console.log(`Generated ${result.mcqs?.length} MCQs via Groq`);
    return result;
  } catch (err) {
    console.log(`Groq failed (${err.status || err.message}), falling back to Gemini...`);
  }

  const result = await tryGemini(sampled, count);
  console.log(`Generated ${result.mcqs?.length} MCQs via Gemini`);
  return result;
}

module.exports = { generateMCQs };