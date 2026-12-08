<div align="center">

# 🎬 Smarteducation — YouTube Learning Assistant

### *Learn smarter. Skip the fluff. Keep the knowledge.*

An AI-powered full-stack platform that turns any YouTube video into an interactive learning workspace — chat with videos, generate structured summaries, export PDF study notes, test yourself with MCQs, prep for interviews, and trim filler content.

📂 **[GitHub Repo](https://github.com/sahil-kelkar/Smarteducation)**

![React](https://img.shields.io/badge/Frontend-React-61DAFB?logo=react&logoColor=white)
![Node](https://img.shields.io/badge/Backend-Node.js-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?logo=mongodb&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google_Gemini-4285F4?logo=google&logoColor=white)
![Groq](https://img.shields.io/badge/AI-Groq_Llama-F55036)

</div>

---

## Features

- **Grounded Video Chat (RAG):** Ask questions and follow-ups answered directly from the video transcript using vector embeddings and cosine similarity search.
- **Structured Summaries:** Condense long lectures into scannable takeaways.
- **PDF Study Notes:** Export formatted study notes with headings, key terms, and formulas.
- **Interactive MCQ Quiz:** Auto-generated multiple-choice questions with instant scoring and explanations.
- **Interview Prep:** Basic, Intermediate, and Advanced questions tailored to the video content.
- **Smart Video Trimmer:** Identify high-signal segments and skip intros, sponsors, and filler.
- **User Accounts & Video History:** JWT authentication with per-user saved video sessions.

---

## Tech Stack

- **Frontend:** React, Axios, custom Obsidian Studio UI
- **Backend:** Node.js, Express, MongoDB (Mongoose), JWT, PDFKit
- **AI / Embeddings:** Google Gemini API & Groq API

---

## Run Locally

### 1. Configure Backend Environment

Create `backend/.env` with:

```env
PORT=5001
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
```

### 2. Start Backend & Frontend Together

```bash
./start.sh
```

- **Frontend:** http://localhost:3000
- **Backend:** http://localhost:5001
