const MODEL_URL =
  'https://router.huggingface.co/hf-inference/models/j-hartmann/emotion-english-distilroberta-base';

const VALID_EMOTIONS = {
  joy: 'Joy',
  sadness: 'Sadness',
  anger: 'Anger',
  fear: 'Fear',
  surprise: 'Surprise',
  disgust: 'Disgust',
  neutral: 'Neutral',
};

const DISCLAIMER =
  'For emotional awareness and self-reflection only. AI emotion detection is not a medical or clinical diagnosis.';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ detail: 'Method not allowed. Use POST.' });
  }

  const hfToken = (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim();
  if (!hfToken) {
    return res.status(503).json({
      detail:
        'AI Emotion Analysis is not configured on the server yet. Add HF_TOKEN in Vercel Environment Variables (or configure VITE_EMOTION_API_URL to point to your FastAPI backend).',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ detail: 'Invalid JSON request body.' });
    }
  }

  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (text.length < 2 || text.length > 1500) {
    return res.status(400).json({
      detail: 'Please write between 2 and 1500 characters describing how you feel.',
    });
  }

  try {
    const hfRes = await fetch(MODEL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hfToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: text,
        options: { wait_for_model: true },
      }),
    });

    const raw = await hfRes.json().catch(() => null);
    if (!hfRes.ok) {
      const msg =
        raw?.error ||
        (hfRes.status === 503
          ? 'The Hugging Face emotion model is warming up. Please try again in a few seconds.'
          : `Emotion model request failed (${hfRes.status}).`);
      return res.status(hfRes.status === 503 ? 503 : 502).json({ detail: msg });
    }

    const items = Array.isArray(raw) && Array.isArray(raw[0]) ? raw[0] : raw;
    if (!Array.isArray(items)) {
      return res.status(502).json({ detail: 'Unexpected response from Hugging Face model.' });
    }

    const scores = items
      .map((item) => {
        const key = String(item?.label || '').trim().toLowerCase();
        if (!VALID_EMOTIONS[key]) return null;
        return {
          emotion: key,
          label: VALID_EMOTIONS[key],
          confidence: Number((Number(item?.score || 0) * 100).toFixed(1)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.confidence - a.confidence);

    if (!scores.length) {
      return res.status(502).json({ detail: 'Could not interpret emotion scores from the model.' });
    }

    const top = scores[0];
    return res.status(200).json({
      emotion: top.emotion,
      label: top.label,
      confidence: top.confidence,
      scores,
      disclaimer: DISCLAIMER,
    });
  } catch {
    return res.status(503).json({
      detail: 'Unable to reach Hugging Face Inference API right now. Please try again shortly.',
    });
  }
}
