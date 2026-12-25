# Emotional Awareness Learning App

An emotional awareness learning app built with **React + Vite**, **Firebase Authentication & Cloud Firestore**, and a **Python FastAPI + Hugging Face Transformers** AI emotion detection backend (`j-hartmann/emotion-english-distilroberta-base`).

## Features

- **Firebase Auth & Private Cloud Journal**: Email/password login, signup with first name, password reset, and user-isolated Firestore storage (`users/{uid}/checkins`, `users/{uid}/meta/lessons`, `users/{uid}/quizResults`).
- **AI Emotion Analysis (7 Emotions)**: Analyzes free-text reflections into **Joy, Sadness, Anger, Fear, Surprise, Disgust, and Neutral** with confidence percentages, personalized learning recommendations, direct links to lessons/quizzes, and one-click saving to the Weekly Mood Chart and private Journal. *(For self-reflection only — not a medical diagnosis.)*
- **Guided Check-Ins & 1-Minute Grounding Exercises**: 6 core emotion categories, 30 feeling words, intensity ratings, crisis support detection, and timed grounding exercises.
- **Interactive Feelings Wheel**: Radial SVG wheel across all 6 core categories and 30 nuanced feeling words.
- **Lessons & 5-Question Quizzes**: 3 lessons with interactive exercises, progress bar (`X / Y` and `%`), and 5-question quizzes requiring 70%+ to pass.
- **Weekly Mood Overview**: 7-day Recharts visualization using real user check-in records from Firestore.

---

## Local Setup

### 1. Frontend (React + Vite)

```bash
npm install
cp .env.example .env
# Fill in your VITE_FIREBASE_* keys in .env
npm run dev
```

### 2. AI Emotion Backend (Python FastAPI)

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

During local development, `vite.config.js` proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Production Build Check

```bash
npm run build
```

---

## Firebase Security Rules

Publish the rules from `firestore.rules` in **Firebase Console → Firestore Database → Rules** so only authenticated owners (`request.auth.uid == userId`) can access their private check-ins, lesson progress, and quiz results.

---

## Deployment

### Backend (Render / Railway / Docker)

Deploy the `backend/` directory (or `backend/Dockerfile`) to a Python hosting service (e.g., Render, Railway, or Hugging Face Spaces):

1. Set `ALLOWED_ORIGINS` to your Vercel URL (e.g. `https://your-app.vercel.app`).
2. Optionally set `REQUIRE_FIREBASE_AUTH=true` and `FIREBASE_WEB_API_KEY=<your-firebase-web-api-key>` to enforce Firebase ID token verification on the API endpoint as well.

### Frontend (Vercel)

1. Push the repository to GitHub (excluding `.env`).
2. Import the repository in [Vercel](https://vercel.com/) (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
3. Add all `VITE_FIREBASE_*` environment variables AND set `VITE_EMOTION_API_URL` to your deployed FastAPI backend URL (no trailing slash).
4. Add your Vercel domain in **Firebase Console → Authentication → Settings → Authorized domains**.
