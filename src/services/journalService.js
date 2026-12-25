import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../firebase';

const CACHE_PREFIX = 'eala-cache-v1';
const JOURNAL_LIMIT = 150;
const INITIAL_FETCH_TIMEOUT_MS = 8000;

function cacheKey(uid, bucket) {
  return `${CACHE_PREFIX}:${uid}:${bucket}`;
}

function readBucket(uid, bucket) {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(cacheKey(uid, bucket));
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeBucket(uid, bucket, value) {
  if (!uid) return;
  try {
    localStorage.setItem(cacheKey(uid, bucket), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function syncCachedCheckIn(uid, payload) {
  try {
    const cached = readBucket(uid, 'checkins');
    if (!Array.isArray(cached)) return;
    const exists = cached.some((x) => x.id === payload.id);
    const next = exists
      ? cached.map((x) => (x.id === payload.id ? { ...payload, at: x.at } : x))
      : [payload, ...cached];
    writeBucket(uid, 'checkins', next);
  } catch {
    // Secondary cache sync must never fail a confirmed Firestore save
  }
}

export function readCachedUserState(uid) {
  if (!uid) {
    return { checkins: null, lessons: null, quizzes: null };
  }
  return {
    checkins: readBucket(uid, 'checkins'),
    lessons: readBucket(uid, 'lessons'),
    quizzes: readBucket(uid, 'quizzes'),
  };
}

export function clearCachedUserState(uid) {
  if (!uid) return;
  try {
    localStorage.removeItem(cacheKey(uid, 'checkins'));
    localStorage.removeItem(cacheKey(uid, 'lessons'));
    localStorage.removeItem(cacheKey(uid, 'quizzes'));
  } catch {
    // Ignore storage errors
  }
}

function assertOwnership(uid) {
  if (!db) throw new Error('Database is not connected.');
  const currentUser = auth?.currentUser;
  if (!currentUser || !uid || currentUser.uid !== uid) {
    throw new Error('Authentication required. Please log in to access your private data.');
  }
}

function mapCheckInDocs(snap, uid) {
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((item) => !item.userId || item.userId === uid);
}

export function subscribeJournal(uid, onData, onError) {
  if (!db || !uid || auth?.currentUser?.uid !== uid) return () => {};

  let active = true;
  let receivedSnapshot = false;
  const q = query(
    collection(db, 'users', uid, 'checkins'),
    orderBy('at', 'desc'),
    limit(JOURNAL_LIMIT)
  );

  // Safety timeout so loading skeletons never spin forever on slow/offline networks
  const safetyTimer = setTimeout(() => {
    if (active && !receivedSnapshot) {
      const cached = readBucket(uid, 'checkins');
      if (cached !== null) {
        onData(cached);
      } else if (onError) {
        onError(new Error('Taking longer than expected to load your check-ins.'));
      }
    }
  }, INITIAL_FETCH_TIMEOUT_MS);

  // Parallel one-shot fetch for fast initial hydration alongside the real-time listener
  getDocs(q)
    .then((snap) => {
      if (!active || receivedSnapshot) return;
      receivedSnapshot = true;
      clearTimeout(safetyTimer);
      const items = mapCheckInDocs(snap, uid);
      writeBucket(uid, 'checkins', items);
      onData(items);
    })
    .catch(() => {
      // Errors are handled by onSnapshot or the safety timeout
    });

  const unsub = onSnapshot(
    q,
    (snap) => {
      if (!active) return;
      receivedSnapshot = true;
      clearTimeout(safetyTimer);
      const items = mapCheckInDocs(snap, uid);
      writeBucket(uid, 'checkins', items);
      onData(items);
    },
    (err) => {
      if (!active) return;
      clearTimeout(safetyTimer);
      if (onError) onError(err);
    }
  );

  return () => {
    active = false;
    clearTimeout(safetyTimer);
    unsub();
  };
}

export async function saveCheckIn(uid, entry, existingAt) {
  assertOwnership(uid);

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Failed to save. Try again.');
  }

  const ref = doc(db, 'users', uid, 'checkins', entry.id);
  const payload = {
    id: entry.id,
    userId: uid,
    at: existingAt ?? entry.at,
    eid: entry.eid,
    fname: entry.fname,
    level: entry.level,
    note: typeof entry.note === 'string' ? entry.note.trim().slice(0, 400) : '',
    updatedAt: Date.now(),
  };

  // Before retrying an existing ID, check if this exact payload was already committed on server
  if (entry.isRetry) {
    try {
      const serverSnap = await getDocFromServer(ref);
      if (serverSnap.exists()) {
        const remote = serverSnap.data();
        if (
          remote.eid === payload.eid &&
          remote.fname === payload.fname &&
          remote.level === payload.level &&
          (remote.note || '') === payload.note
        ) {
          const confirmed = { id: serverSnap.id, ...remote };
          syncCachedCheckIn(uid, confirmed);
          return confirmed;
        }
      }
    } catch {
      // If server check fails, proceed to setDoc against the same document ID
    }
  }

  // Primary Firestore write — confirm via setDoc resolution OR verified server snapshot
  await new Promise((resolve, reject) => {
    let settled = false;
    let pollTimer = null;
    let maxTimer = null;

    const cleanup = () => {
      if (pollTimer) clearInterval(pollTimer);
      if (maxTimer) clearTimeout(maxTimer);
    };

    const finishOk = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const finishErr = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const verifyOnServer = async () => {
      try {
        const snap = await getDocFromServer(ref);
        if (snap.exists() && snap.data().updatedAt === payload.updatedAt) {
          finishOk({ id: snap.id, ...snap.data() });
          return true;
        }
      } catch {
        // Ignore transient verification read errors while write is still in flight
      }
      return false;
    };

    setDoc(ref, payload, { merge: true })
      .then(() => finishOk(payload))
      .catch(async (writeErr) => {
        const alreadySaved = await verifyOnServer();
        if (!alreadySaved) {
          finishErr(writeErr);
        }
      });

    // Fallback server verification if WebChannel write ACK lags after server commit
    pollTimer = setInterval(() => {
      verifyOnServer();
    }, 2500);

    maxTimer = setTimeout(async () => {
      const alreadySaved = await verifyOnServer();
      if (!alreadySaved) {
        finishErr(new Error('Failed to save. Try again.'));
      }
    }, 15000);
  });

  // Secondary local cache update is isolated so it can never override a successful Firestore save
  syncCachedCheckIn(uid, payload);

  return payload;
}

export async function deleteCheckIn(uid, id) {
  assertOwnership(uid);
  await deleteDoc(doc(db, 'users', uid, 'checkins', id));
  try {
    const cached = readBucket(uid, 'checkins');
    if (Array.isArray(cached)) {
      writeBucket(
        uid,
        'checkins',
        cached.filter((x) => x.id !== id)
      );
    }
  } catch {
    // Ignore secondary cache errors
  }
}

export async function clearJournal(uid) {
  assertOwnership(uid);
  const snap = await getDocs(collection(db, 'users', uid, 'checkins'));
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 450) {
    const batch = writeBatch(db);
    docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  writeBucket(uid, 'checkins', []);
}

export function subscribeLessons(uid, onData) {
  if (!db || !uid || auth?.currentUser?.uid !== uid) return () => {};
  const ref = doc(db, 'users', uid, 'meta', 'lessons');
  return onSnapshot(
    ref,
    (snap) => {
      const data = snap.exists() ? snap.data() : {};
      writeBucket(uid, 'lessons', data);
      onData(data);
    },
    () => {
      // Lesson progress falls back gracefully if unreadable
    }
  );
}

export async function markLessonDone(uid, lessonId, alreadyDone = false) {
  assertOwnership(uid);
  if (alreadyDone) return;
  const ref = doc(db, 'users', uid, 'meta', 'lessons');
  await setDoc(
    ref,
    {
      [lessonId]: true,
      userId: uid,
      updatedAt: Date.now(),
    },
    { merge: true }
  );
}

export function subscribeQuizResults(uid, onData) {
  if (!db || !uid || auth?.currentUser?.uid !== uid) return () => {};
  const colRef = collection(db, 'users', uid, 'quizResults');
  return onSnapshot(
    colRef,
    (snap) => {
      const map = {};
      snap.docs.forEach((d) => {
        map[d.id] = d.data();
      });
      writeBucket(uid, 'quizzes', map);
      onData(map);
    },
    () => {
      // Quiz scores fall back gracefully if unreadable
    }
  );
}

export async function saveQuizResult(uid, lessonId, result, previousResult) {
  assertOwnership(uid);
  const ref = doc(db, 'users', uid, 'quizResults', lessonId);
  const previouslyPassed = Boolean(previousResult?.passed);
  const bestScore = Math.max(previousResult?.bestScore ?? 0, result.score);
  const bestPercentage = Math.max(previousResult?.bestPercentage ?? 0, result.percentage);
  const attempts = (previousResult?.attempts ?? 0) + 1;
  const now = Date.now();

  const payload = {
    lessonId,
    userId: uid,
    score: result.score,
    totalQuestions: result.totalQuestions,
    percentage: result.percentage,
    passed: previouslyPassed || result.passed,
    bestScore,
    bestPercentage,
    attempts,
    completedAt: previouslyPassed
      ? previousResult?.completedAt ?? now
      : result.passed
        ? now
        : null,
    updatedAt: now,
  };

  await setDoc(ref, payload, { merge: true });
  return payload;
}
