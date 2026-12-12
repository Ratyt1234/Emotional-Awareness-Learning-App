import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';

export function subscribeJournal(uid, onData, onError) {
  if (!db || !uid) return () => {};
  const q = query(collection(db, 'users', uid, 'checkins'), orderBy('at', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      onData(items);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveCheckIn(uid, entry, existingAt) {
  if (!db || !uid) throw new Error('Database is not connected.');
  const ref = doc(db, 'users', uid, 'checkins', entry.id);
  const payload = {
    id: entry.id,
    at: existingAt ?? entry.at,
    eid: entry.eid,
    fname: entry.fname,
    level: entry.level,
    note: entry.note,
    updatedAt: Date.now(),
  };
  await setDoc(ref, payload, { merge: true });
  return payload;
}

export async function deleteCheckIn(uid, id) {
  if (!db || !uid) throw new Error('Database is not connected.');
  await deleteDoc(doc(db, 'users', uid, 'checkins', id));
}

export async function clearJournal(uid) {
  if (!db || !uid) throw new Error('Database is not connected.');
  const snap = await getDocs(collection(db, 'users', uid, 'checkins'));
  const docs = snap.docs;
  for (let i = 0; i < docs.length; i += 450) {
    const batch = writeBatch(db);
    docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export function subscribeLessons(uid, onData) {
  if (!db || !uid) return () => {};
  const ref = doc(db, 'users', uid, 'meta', 'lessons');
  return onSnapshot(
    ref,
    (snap) => {
      onData(snap.exists() ? snap.data() : {});
    },
    () => {
      // Lesson progress falls back gracefully if unreadable
    }
  );
}

export async function markLessonDone(uid, lessonId) {
  if (!db || !uid) return;
  const ref = doc(db, 'users', uid, 'meta', 'lessons');
  await setDoc(ref, { [lessonId]: true }, { merge: true });
}
