import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import type { Quiz } from '../types';

const LOCAL_KEY = 'quizforge:quizzes';

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

// --- التخزين المحلي (للزوار قبل تسجيل الدخول) ---

export function loadQuizzes(): Quiz[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Quiz[]) : [];
  } catch {
    return [];
  }
}

export function getQuiz(id: string): Quiz | undefined {
  return loadQuizzes().find((q) => q.id === id);
}

export function saveQuiz(quiz: Quiz): Quiz[] {
  const list = loadQuizzes();
  const updated: Quiz = { ...quiz, updatedAt: Date.now() };
  const idx = list.findIndex((q) => q.id === quiz.id);
  if (idx >= 0) list[idx] = updated;
  else list.unshift(updated);

  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  return list;
}

export function deleteQuiz(id: string): Quiz[] {
  const list = loadQuizzes().filter((q) => q.id !== id);
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
  return list;
}

export function clearLocalQuizzes(): void {
  localStorage.removeItem(LOCAL_KEY);
}

// --- التخزين السحابي (Firestore للمستخدمين المسجلين) ---

export async function loadCloudQuizzes(uid: string): Promise<Quiz[]> {
  if (!db) return [];
  const ref = collection(db, 'users', uid, 'quizzes');
  const q = query(ref, orderBy('updatedAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as Quiz);
}

export async function saveCloudQuiz(uid: string, quiz: Quiz): Promise<Quiz> {
  const updated: Quiz = { ...quiz, updatedAt: Date.now() };
  if (!db) return updated;
  const ref = doc(db, 'users', uid, 'quizzes', quiz.id);
  await setDoc(ref, stripUndefined(updated));
  return updated;
}

export async function deleteCloudQuiz(uid: string, quizId: string): Promise<void> {
  if (!db) return;
  const ref = doc(db, 'users', uid, 'quizzes', quizId);
  await deleteDoc(ref);
}

/**
 * عند تسجيل الدخول: ينقل أي اختبارات أنشأها الزائر محلياً إلى حسابه في السحابة
 * ثم يدمجها مع أرشيفه السحابي ويمسح النسخة المحلية المؤقتة.
 */
export async function syncLocalQuizzesToCloud(uid: string): Promise<Quiz[]> {
  const localQuizzes = loadQuizzes();
  const cloudQuizzes = await loadCloudQuizzes(uid);

  if (localQuizzes.length === 0) {
    return cloudQuizzes;
  }

  const cloudIds = new Set(cloudQuizzes.map((q) => q.id));
  const merged = [...cloudQuizzes];

  for (const localQuiz of localQuizzes) {
    if (!cloudIds.has(localQuiz.id)) {
      const saved = await saveCloudQuiz(uid, localQuiz);
      merged.unshift(saved);
    }
  }

  clearLocalQuizzes();
  return merged.sort((a, b) => b.updatedAt - a.updatedAt);
}