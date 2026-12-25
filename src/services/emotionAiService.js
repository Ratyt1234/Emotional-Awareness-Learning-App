
import { pipeline } from '@huggingface/transformers';

const MODEL_ID =
  'nicky48/emotion-english-distilroberta-base-ONNX';

const VALID_EMOTIONS = {
  anger: 'Anger',
  disgust: 'Disgust',
  fear: 'Fear',
  joy: 'Joy',
  neutral: 'Neutral',
  sadness: 'Sadness',
  surprise: 'Surprise',
};

const DISCLAIMER =
  'For emotional awareness and self-reflection only. AI emotion detection is not a medical or clinical diagnosis.';

// Load the model only once and reuse it.
let classifierPromise = null;

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = pipeline('text-classification', MODEL_ID);
  }

  try {
    return await classifierPromise;
  } catch (error) {
    classifierPromise = null;
    throw error;
  }
}

export async function analyzeEmotionText(text) {
  const trimmed = typeof text === 'string' ? text.trim() : '';

  if (trimmed.length < 2 || trimmed.length > 1500) {
    throw new Error(
      'Please write between 2 and 1500 characters describing how you feel.'
    );
  }

  try {
    const classifier = await getClassifier();

    // Run AI inference directly in the browser.
    const output = await classifier(trimmed, {
      top_k: null,
    });

    const scores = (Array.isArray(output) ? output : [output])
      .map((item) => {
        const emotion = String(item.label || '').toLowerCase();

        if (!VALID_EMOTIONS[emotion]) return null;

        return {
          emotion,
          label: VALID_EMOTIONS[emotion],
          confidence: Number((item.score * 100).toFixed(1)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.confidence - a.confidence);

    if (scores.length !== 7) {
      throw new Error('The emotion model returned unexpected results.');
    }

    const top = scores[0];

    return {
      emotion: top.emotion,
      label: top.label,
      confidence: top.confidence,
      scores,
      disclaimer: DISCLAIMER,
    };
  } catch (error) {
    console.error('Browser emotion analysis failed:', error);

    throw new Error(
      error.message ||
      'Unable to load the emotion model. Please check your internet connection and try again.'
    );
  }
}
