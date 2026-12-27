# Emotional Awareness Learning App

An emotional awareness learning app built with **React + Vite**, **Firebase Authentication & Cloud Firestore**, and **100% free local browser-based AI emotion analysis** powered by **Hugging Face Transformers.js** (`onnx-community/emotion-english-distilroberta-base-ONNX`).

## Features

- **Firebase Auth & Private Cloud Journal**: Email/password login, Google Sign-In, signup with first name, password reset, and user-isolated Firestore storage (`users/{uid}/checkins`, `users/{uid}/meta/lessons`, `users/{uid}/quizResults`).
- **Browser-Based AI Emotion Analysis (7 Emotions)**: Runs `onnx-community/emotion-english-distilroberta-base-ONNX` directly in the user's browser via WebGPU (when supported) with automatic WASM fallback and browser caching — no API keys, paid inference providers, or external AI backend required.
- **Guided Check-Ins & 1-Minute Grounding Exercises**: 6 core emotion categories, 30 feeling words, intensity ratings, crisis support detection, and timed grounding exercises.
- **Interactive Feelings Wheel**: Radial SVG wheel across all 6 core categories and 30 nuanced feeling words.
- **Lessons & 5-Question Quizzes**: 3 lessons with interactive exercises, progress bar, and 5-question quizzes requiring 70%+ to pass.
- **Weekly Mood Overview**: 7-day Recharts visualization using real user check-in records from Firestore.

---

## Local Setup

```bash
npm install
cp .env.example .env
# Fill in your VITE_FIREBASE_* keys in .env
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Firebase Security Rules

Publish the rules from `firestore.rules` in **Firebase Console → Firestore Database → Rules** so only authenticated owners (`request.auth.uid == userId`) can access their private check-ins, lesson progress, and quiz results.

---

## Deploying to Vercel

1. Push the repository to GitHub (excluding `.env`).
2. Import the repository in [Vercel](https://vercel.com/) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
3. Add the six `VITE_FIREBASE_*` environment variables in **Vercel → Project Settings → Environment Variables** (no `HF_TOKEN` or AI API keys are needed).
4. Add your Vercel domain in **Firebase Console → Authentication → Settings → Authorized domains**.
