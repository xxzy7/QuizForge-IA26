import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { saveAs } from 'file-saver';
import { db } from './firebase';
import type { Language, Question, Quiz } from '../types';

export interface PublicQuizDoc {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  language: Language;
  questions: Question[];
  isActive: boolean;
  timeLimitMinutes?: number; // اختياري: مؤقت للاختبار العام
  publishedAt: number;
  updatedAt: number;
}

export interface StudentSubmission {
  id: string;
  studentName: string;
  studentClass?: string;
  score: number;
  total: number;
  percentage: number;
  durationSeconds: number;
  wrongQuestionIds: string[];
  submittedAt: number;
  tabSwitches?: number;
  awaySeconds?: number;
  screenshotAttempts?: number;
  copyAttempts?: number;
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function csvEscape(value: string | number): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * بناء الرابط العام القابل للمشاركة (يعمل على localhost وعلى أي استضافة مباشرة)
 */
export function buildShareUrl(publicQuizId: string): string {
  const url = new URL(window.location.href);
  url.search = `?play=${encodeURIComponent(publicQuizId)}`;
  url.hash = '';
  return url.toString();
}

/**
 * نشر أو تحديث الاختبار في غرفة الصف المباشرة
 */
export async function publishQuizToClassroom(params: {
  quiz: Quiz;
  ownerId: string;
  ownerName: string;
  timeLimitMinutes?: number;
}): Promise<PublicQuizDoc> {
  if (!db) throw new Error('Firebase Firestore is not configured.');

  const publicId = `${params.ownerId.slice(0, 6)}_${params.quiz.id}`;
  const ref = doc(db, 'public_quizzes', publicId);

  const payload: PublicQuizDoc = {
    id: publicId,
    ownerId: params.ownerId,
    ownerName: params.ownerName || 'Teacher',
    title: params.quiz.title,
    language: params.quiz.language,
    questions: params.quiz.questions,
    isActive: true,
    ...(params.timeLimitMinutes && params.timeLimitMinutes > 0
      ? { timeLimitMinutes: params.timeLimitMinutes }
      : {}),
    publishedAt: Date.now(),
    updatedAt: Date.now(),
  };

  await setDoc(ref, stripUndefined(payload), { merge: true });
  return payload;
}

/**
 * إيقاف استقبال الإجابات أو حذف الرابط العام
 */
export async function unpublishQuizFromClassroom(publicQuizId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, 'public_quizzes', publicQuizId));
}

/**
 * جلب الاختبار العام لصفحة الطالب
 */
export async function getPublicQuiz(publicQuizId: string): Promise<PublicQuizDoc | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'public_quizzes', publicQuizId));
  if (!snap.exists()) return null;
  return snap.data() as PublicQuizDoc;
}

/**
 * إرسال نتيجة الطالب (بدون الحاجة لحساب)
 */
export async function submitStudentAttempt(
  publicQuizId: string,
  submission: Omit<StudentSubmission, 'id' | 'submittedAt'>,
): Promise<void> {
  if (!db) throw new Error('Firebase Firestore is not configured.');
  const ref = collection(db, 'public_quizzes', publicQuizId, 'submissions');
  await addDoc(
    ref,
    stripUndefined({
      ...submission,
      submittedAt: Date.now(),
    }),
  );
}

/**
 * الاشتراك المباشر (Real-time) في نتائج الطلاب للوحة الأستاذ
 */
export function subscribeToSubmissions(
  publicQuizId: string,
  onData: (list: StudentSubmission[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  if (!db) {
    onData([]);
    return () => {};
  }

  const ref = collection(db, 'public_quizzes', publicQuizId, 'submissions');
  const q = query(ref, orderBy('submittedAt', 'desc'));

  return onSnapshot(
    q,
    (snap) => {
      const list: StudentSubmission[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StudentSubmission, 'id'>),
      }));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

/**
 * تصدير جدول نقاط الطلاب إلى ملف Excel / CSV جاهز باللغة العربية وغيرها
 */
export function exportClassroomResultsCsv(
  quizTitle: string,
  submissions: StudentSubmission[],
): void {
  const ranked = [...submissions].sort(
    (a, b) => b.percentage - a.percentage || a.durationSeconds - b.durationSeconds,
  );

  const header = [
    'Rank',
    'Student Name',
    'Class / Group',
    'Score',
    'Total',
    'Percentage (%)',
    'Grade (/20)',
    'Time (sec)',
    'Submitted At',
  ];

  const rows = [header.join(',')];

  ranked.forEach((s, idx) => {
    const grade20 = s.total > 0 ? ((s.score / s.total) * 20).toFixed(2) : '0.00';
    rows.push(
      [
        idx + 1,
        csvEscape(s.studentName),
        csvEscape(s.studentClass || '-'),
        s.score,
        s.total,
        s.percentage,
        grade20,
        s.durationSeconds,
        csvEscape(new Date(s.submittedAt).toLocaleString()),
      ].join(','),
    );
  });

  const safeTitle =
    (quizTitle || 'classroom_results')
      .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 50) || 'classroom_results';

  const blob = new Blob(['\uFEFF' + rows.join('\n')], {
    type: 'text/csv;charset=utf-8',
  });
  saveAs(blob, `${safeTitle}_results.csv`);
}
export interface ClassroomProfileScore extends StudentSubmission {
  quizId: string;
  quizTitle: string;
  folder: string;
}

/**
 * جلب نتائج التلاميذ من رابط الصف لجميع اختبارات المستخدم وربط كل نتيجة بمجلد اختبارها
 */
export function subscribeClassroomScoresForQuizzes(params: {
  ownerId: string;
  quizzes: Quiz[];
  onChange: (scores: ClassroomProfileScore[]) => void;
}): Unsubscribe {
  const { ownerId, quizzes, onChange } = params;
  if (!ownerId || !quizzes.length) {
    onChange([]);
    return () => {};
  }

  const byQuizId = new Map<string, ClassroomProfileScore[]>();

  const emitSorted = () => {
    const merged: ClassroomProfileScore[] = [];
    for (const list of byQuizId.values()) {
      merged.push(...list);
    }
    merged.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(merged);
  };

  const unsubs = quizzes.map((quiz) => {
    const publicId = `${ownerId.slice(0, 6)}_${quiz.id}`;
    const folder = quiz.folder?.trim() || '__uncategorized__';
    return subscribeToSubmissions(
      publicId,
      (submissions) => {
        byQuizId.set(
          quiz.id,
          submissions.map((sub) => ({
            ...sub,
            quizId: quiz.id,
            quizTitle: quiz.title,
            folder,
          })),
        );
        emitSorted();
      },
      () => {
        byQuizId.set(quiz.id, []);
        emitSorted();
      },
    );
  });

  return () => {
    unsubs.forEach((u) => u());
  };
}