const dotenv = require('dotenv');
dotenv.config();

const Groq = require('groq-sdk');
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function generateAnswer(question, relevantChunks, history = []) {
  const context = relevantChunks
    .map((chunk, index) => `Context ${index + 1}:\n${chunk.text}`)
    .join('\n\n');

  const messages = [
    {
      role: 'system',
      content: `You are a helpful Smart Education AI assistant that answers questions about a YouTube video.
Priority order for answering:
1. First, try to answer using the provided video context below — this is the most accurate source.
2. If the exact answer is not in the video context, use your general educational knowledge while clearly noting what comes from the video.
Keep answers clear, structured, and student-friendly.

Video Context:
${context}`,
    },
  ];

  if (Array.isArray(history) && history.length > 0) {
    for (const msg of history.slice(-6)) {
      messages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      });
    }
  }

  messages.push({ role: 'user', content: question });

  const completion = await groq.chat.completions.create({
    model: 'openai/gpt-oss-20b',
    messages,
    temperature: 0.4,
    max_tokens: 1024,
  });

  return completion.choices[0]?.message?.content || 'No response generated.';
}

module.exports = { generateAnswer };