// Lightweight local vector embedding (no external API key required)
const VECTOR_DIM = 384;

function getEmbedding(text) {
  const vector = new Array(VECTOR_DIM).fill(0);
  const tokens = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    let hash = 2166136261;
    for (let j = 0; j < token.length; j++) {
      hash ^= token.charCodeAt(j);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % VECTOR_DIM;
    vector[idx] += 1;
  }

  // L2 normalize for accurate cosine similarity
  const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0)) || 1;
  return vector.map((val) => val / norm);
}

module.exports = { getEmbedding };