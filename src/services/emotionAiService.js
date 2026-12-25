import { auth } from '../firebase';

const API_BASE = (import.meta.env.VITE_EMOTION_API_URL || '').replace(/\/$/, '');

export async function analyzeEmotionText(text) {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  if (trimmed.length < 2) {
    throw new Error('Please write a few words describing how you are feeling.');
  }

  const headers = {
    'Content-Type': 'application/json',
  };

  if (auth?.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed without breaking local dev if token retrieval fails transiently
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(`${API_BASE}/api/analyze-emotion`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: trimmed }),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      throw new Error(
        data?.detail || `Emotion analysis failed (${response.status}). Please try again.`
      );
    }

    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('The AI model took too long to respond. Please try again in a moment.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Cannot reach the Emotion AI backend. Make sure the FastAPI server is running or VITE_EMOTION_API_URL is configured.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
