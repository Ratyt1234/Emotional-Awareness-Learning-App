import { env, pipeline } from '@huggingface/transformers';

export const MODEL_ID = 'onnx-community/emotion-english-distilroberta-base-ONNX';

export const VALID_EMOTIONS = {
  anger: 'Anger',
  disgust: 'Disgust',
  fear: 'Fear',
  joy: 'Joy',
  neutral: 'Neutral',
  sadness: 'Sadness',
  surprise: 'Surprise',
};

export const DISCLAIMER =
  'AI-generated estimate for emotional awareness and self-reflection only. Predictions are not a medical diagnosis and may not capture everything you feel.';

// Configure browser-based inference cleanly (no local /models/ server path; enable Cache API when available)
env.allowLocalModels = false;
env.useBrowserCache = typeof caches !== 'undefined';

let classifierPromise = null;
let activeDevice = null;
let inferenceQueue = Promise.resolve();
const progressSubscribers = new Set();

function notifyProgress(info) {
  progressSubscribers.forEach((cb) => {
    try {
      cb(info);
    } catch {
      // ignore subscriber errors
    }
  });
}

async function detectPreferredDevice() {
  if (typeof window === 'undefined') {
    return 'cpu';
  }
  if (typeof navigator === 'undefined' || !('gpu' in navigator) || !navigator.gpu) {
    return 'wasm';
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    return adapter ? 'webgpu' : 'wasm';
  } catch {
    return 'wasm';
  }
}

async function createClassifier() {
  const preferredDevice = await detectPreferredDevice();
  const fallbackDevice = typeof window === 'undefined' ? 'cpu' : 'wasm';

  const progress_callback = (data) => {
    notifyProgress({
      status: data?.status || 'loading',
      file: data?.file || '',
      progress: typeof data?.progress === 'number' ? Math.round(data.progress) : null,
      device: activeDevice || preferredDevice,
    });
  };

  if (preferredDevice === 'webgpu') {
    try {
      activeDevice = 'webgpu';
      const pipe = await pipeline('text-classification', MODEL_ID, {
        device: 'webgpu',
        dtype: 'q4f16',
        progress_callback,
      });
      notifyProgress({ status: 'ready', progress: 100, device: 'webgpu' });
      return pipe;
    } catch {
      // Fall back seamlessly to WASM if WebGPU initialization fails on this device
      activeDevice = fallbackDevice;
    }
  }

  activeDevice = fallbackDevice;
  const pipe = await pipeline('text-classification', MODEL_ID, {
    device: fallbackDevice,
    dtype: 'q8',
    progress_callback,
  });
  notifyProgress({ status: 'ready', progress: 100, device: fallbackDevice });
  return pipe;
}

export function isModelLoaded() {
  return Boolean(classifierPromise && activeDevice);
}

export function getActiveDevice() {
  return activeDevice;
}

async function getClassifier(onProgress) {
  if (typeof onProgress === 'function') {
    progressSubscribers.add(onProgress);
  }

  if (!classifierPromise) {
    classifierPromise = createClassifier().catch((err) => {
      classifierPromise = null;
      activeDevice = null;
      throw err;
    });
  }

  try {
    return await classifierPromise;
  } finally {
    if (typeof onProgress === 'function') {
      progressSubscribers.delete(onProgress);
    }
  }
}

function normalizeOutput(output) {
  const items = Array.isArray(output?.[0])
    ? output[0]
    : Array.isArray(output)
      ? output
      : output
        ? [output]
        : [];

  return items
    .map((item) => {
      const emotion = String(item?.label || '').trim().toLowerCase();
      if (!VALID_EMOTIONS[emotion]) return null;
      return {
        emotion,
        label: VALID_EMOTIONS[emotion],
        confidence: Number((Number(item?.score || 0) * 100).toFixed(1)),
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.confidence - a.confidence);
}

export async function analyzeEmotionText(text, { onProgress } = {}) {
  const trimmed = typeof text === 'string' ? text.trim() : '';

  if (trimmed.length < 2 || trimmed.length > 1500) {
    throw new Error('Please write between 2 and 1500 characters describing how you feel.');
  }

  // Serialize inference calls so simultaneous requests never collide or re-download the model
  const runTask = async () => {
    try {
      const classifier = await getClassifier(onProgress);
      const output = await classifier(trimmed, { top_k: null });
      const scores = normalizeOutput(output);

      if (!scores.length) {
        throw new Error('The emotion model did not return valid emotion labels.');
      }

      const top = scores[0];
      return {
        emotion: top.emotion,
        label: top.label,
        confidence: top.confidence,
        isUncertain: top.confidence < 40,
        device: activeDevice || 'wasm',
        modelId: MODEL_ID,
        scores,
        disclaimer: DISCLAIMER,
      };
    } catch (error) {
      // Never log user journal text
      console.error('Local browser emotion analysis failed:', error?.name || 'Error');

      const msg = String(error?.message || '');
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error(
          'You appear to be offline and the AI model is not cached yet. Reconnect once to load it locally.'
        );
      }
      if (msg.includes('between 2 and 1500')) {
        throw error;
      }
      throw new Error(
        'Unable to load or run the local emotion model right now. Please check your connection and try again.'
      );
    }
  };

  const taskPromise = inferenceQueue.then(runTask, runTask);
  inferenceQueue = taskPromise.catch(() => {});
  return taskPromise;
}
