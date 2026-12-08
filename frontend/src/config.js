const PROD_API_BASE = 'https://yt-rag-chatbot-production-7bdd.up.railway.app';
const DEV_API_BASE = 'http://localhost:5001';

export const API_BASE =
  process.env.REACT_APP_API_URL ||
  (process.env.NODE_ENV === 'development' ? DEV_API_BASE : PROD_API_BASE);
