import React from 'react';
import {
  PlayBrandIcon,
  InstagramIcon,
  ChatIcon,
  FileTextIcon,
  BookOpenIcon,
  CheckCircleIcon,
  BriefcaseIcon,
  ScissorsIcon
} from './Icons';

export const PLATFORMS = {
  youtube: {
    id: 'youtube',
    path: '/youtube',
    navLabel: 'YouTube',
    name: 'YouTube Learning Assistant',
    tagline: 'CORE • YouTube AI Studio',
    eyebrow: 'YouTube RAG • Gemini & Groq • PDF Notes',
    heroTitlePrefix: 'Chat with any',
    heroTitleAccent: 'YouTube video',
    heroTitleSuffix: 'and master it in minutes.',
    heroSubtitle:
      'Paste a YouTube URL to index its transcript. Ask questions, export structured revision notes, quiz yourself, and skip sponsor fluff automatically.',
    urlPlaceholder: 'Paste YouTube URL (youtube.com/watch?v=... or youtu.be/...)',
    analyzeLabel: 'Analyze Video',
    extractEndpoint: '/api/extract',
    supportsTrim: true,
    supportsManualText: false,
    stackPills: ['Vector Embeddings', 'Source-Grounded Chat', 'PDF Export', 'Smart Video Trimmer'],
    quickPrompts: [
      'Summarize the core ideas in 5 bullet points',
      'Explain the hardest concept in simple terms',
      'What examples or frameworks are discussed?'
    ],
    renderIcon: (size = 16) => <PlayBrandIcon size={size} />,
    features: [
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
    ]
  },
  instagram: {
    id: 'instagram',
    path: '/instagram',
    navLabel: 'Instagram',
    name: 'Instagram Learning Assistant',
    tagline: 'CORE • Reels & Posts AI Studio',
    eyebrow: 'Reels & Carousels • RAG Q&A • Study Notes',
    heroTitlePrefix: 'Turn any',
    heroTitleAccent: 'Instagram Reel',
    heroTitleSuffix: 'or post into an interactive study kit.',
    heroSubtitle:
      'Paste an Instagram Reel or Post URL (or paste its caption/transcript for private reels) to chat, summarize, export PDF notes, and test yourself.',
    urlPlaceholder: 'Paste Instagram URL (instagram.com/reel/... or instagram.com/p/...)',
    manualToggleLabel: 'Add reel transcript or caption (optional)',
    manualPlaceholder:
      'Paste spoken transcript, carousel slides, or caption text here (helpful for private or audio-only reels)...',
    analyzeLabel: 'Analyze Reel',
    extractEndpoint: '/api/extract/instagram',
    supportsTrim: false,
    supportsManualText: true,
    stackPills: ['Reels & Posts', 'Caption + Transcript RAG', 'PDF Export', 'MCQ & Interview Prep'],
    quickPrompts: [
      'Break down the main lesson from this reel',
      'Turn this post into actionable study steps',
      'What key terms or tips should I remember?'
    ],
    renderIcon: (size = 16) => <InstagramIcon size={size} />,
    features: [
      {
        icon: <InstagramIcon size={19} />,
        tone: 'crimson',
        title: 'Reels & Post Extraction',
        desc: 'Pull captions and post context from public Instagram /reel/, /p/, and /tv/ links.'
      },
      {
        icon: <ChatIcon size={19} />,
        tone: 'indigo',
        title: 'Ask Follow-Up Questions',
        desc: 'Turn dense 60-second explainers and carousels into an interactive Q&A tutor.'
      },
      {
        icon: <FileTextIcon size={19} />,
        tone: 'amber',
        title: 'Actionable Summaries',
        desc: 'Convert scattered reel tips and creator captions into structured notes.'
      },
      {
        icon: <BookOpenIcon size={19} />,
        tone: 'emerald',
        title: 'Downloadable PDF Notes',
        desc: 'Save clean, formatted study sheets from your favorite educational creators.'
      },
      {
        icon: <CheckCircleIcon size={19} />,
        tone: 'crimson',
        title: 'Quick Recall MCQs',
        desc: 'Verify you actually retained what you scrolled past with instant-graded quizzes.'
      },
      {
        icon: <BriefcaseIcon size={19} />,
        tone: 'indigo',
        title: 'Concept & Interview Drill',
        desc: 'Generate Basic to Advanced interview questions from coding or career reels.'
      }
    ]
  }
};

export function inferPlatformFromPath(pathname) {
  const clean = (pathname || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  if (clean === 'instagram' || clean === 'insta') return 'instagram';
  return 'youtube';
}

export function inferPlatformFromHistoryItem(item) {
  if (item?.platform && PLATFORMS[item.platform]) return item.platform;
  if (item?.videoId?.startsWith('ig_')) return 'instagram';
  return 'youtube';
}
