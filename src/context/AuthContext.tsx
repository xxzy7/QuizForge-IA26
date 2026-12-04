import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, increment } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../lib/firebase';
import {
  PLAN_LIMITS,
  type AIProfile,
  type DefaultQuizPrefs,
  type PlanLimits,
  type PlanTier,
  type QuizAttempt,
  type UserProfileDoc,
} from '../types';

const GUEST_USAGE_KEY = 'quizforge:guest_generations';
const LOCAL_ATTEMPTS_KEY = 'quizforge:attempts';

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getGuestUsage(): number {
  try {
    return Number(localStorage.getItem(GUEST_USAGE_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

function loadLocalAttempts(): QuizAttempt[] {
  try {
    const raw = localStorage.getItem(LOCAL_ATTEMPTS_KEY);
    return raw ? (JSON.parse(raw) as QuizAttempt[]) : [];
  } catch {
    return [];
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfileDoc | null;
  loading: boolean;
  tier: PlanTier;
  limits: PlanLimits;
  generationsUsed: number;
  remainingGenerations: number;
  canGenerate: boolean;
  attempts: QuizAttempt[];
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateAIProfile: (aiProfile: AIProfile) => Promise<void>;
  updateDefaultPrefs: (prefs: DefaultQuizPrefs) => Promise<void>;
  updateAccountName: (displayName: string) => Promise<void>;
  recordQuizAttempt: (attempt: Omit<QuizAttempt, 'id' | 'completedAt'>) => Promise<void>;
  recordGenerationUsage: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [loading, setLoading] = useState(firebaseConfigured);
  const [guestUsage, setGuestUsage] = useState<number>(() => getGuestUsage());
  const [localAttempts, setLocalAttempts] = useState<QuizAttempt[]>(() => loadLocalAttempts());

  const loadOrCreateUserProfile = useCallback(async (fbUser: User) => {
    if (!db) return;
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    const monthKey = getCurrentMonthKey();

    if (snap.exists()) {
      const data = snap.data() as UserProfileDoc;
      if (data.usageMonth !== monthKey) {
        const updated = { ...data, usageMonth: monthKey, monthlyGenerations: 0, updatedAt: Date.now() };
        await updateDoc(userRef, {
          usageMonth: monthKey,
          monthlyGenerations: 0,
          updatedAt: Date.now(),
        });
        setProfile(updated);
      } else {
        setProfile(data);
      }
    } else {
      const newProfile: UserProfileDoc = {
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: fbUser.displayName,
        photoURL: fbUser.photoURL,
        plan: 'free',
        usageMonth: monthKey,
        monthlyGenerations: 0,
        recentAttempts: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await setDoc(userRef, newProfile);
      setProfile(newProfile);
    }
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          await loadOrCreateUserProfile(fbUser);
        } catch (err) {
          console.error('Failed to load user profile:', err);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, [loadOrCreateUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (!auth) throw new Error('Firebase Auth is not configured.');
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await loadOrCreateUserProfile(cred.user);
    },
    [loadOrCreateUserProfile],
  );

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
    setProfile(null);
  }, []);

  const updateAIProfile = useCallback(
    async (aiProfile: AIProfile) => {
      if (!user || !db) throw new Error('Please sign in to save your AI profile.');
      const userRef = doc(db, 'users', user.uid);
      const updatedAt = Date.now();
      await updateDoc(userRef, { aiProfile, updatedAt });
      setProfile((prev) => (prev ? { ...prev, aiProfile, updatedAt } : prev));
    },
    [user],
  );

  const updateDefaultPrefs = useCallback(
    async (defaultPrefs: DefaultQuizPrefs) => {
      if (!user || !db) throw new Error('Please sign in to save default preferences.');
      const userRef = doc(db, 'users', user.uid);
      const updatedAt = Date.now();
      await updateDoc(userRef, { defaultPrefs, updatedAt });
      setProfile((prev) => (prev ? { ...prev, defaultPrefs, updatedAt } : prev));
    },
    [user],
  );

  const updateAccountName = useCallback(
    async (displayName: string) => {
      const clean = displayName.trim();
      if (!user || !clean) return;
      await updateProfile(user, { displayName: clean });
      if (db) {
        const userRef = doc(db, 'users', user.uid);
        const updatedAt = Date.now();
        await updateDoc(userRef, { displayName: clean, updatedAt });
        setProfile((prev) => (prev ? { ...prev, displayName: clean, updatedAt } : prev));
      }
    },
    [user],
  );

  const recordQuizAttempt = useCallback(
    async (attemptInput: Omit<QuizAttempt, 'id' | 'completedAt'>) => {
      const entry: QuizAttempt = {
        ...attemptInput,
        id: Math.random().toString(36).slice(2, 11),
        completedAt: Date.now(),
      };

      if (!user || !db) {
        const next = [entry, ...localAttempts].slice(0, 50);
        localStorage.setItem(LOCAL_ATTEMPTS_KEY, JSON.stringify(next));
        setLocalAttempts(next);
        return;
      }

      const current = profile?.recentAttempts ?? [];
      const next = [entry, ...current].slice(0, 50);
      const userRef = doc(db, 'users', user.uid);
      const updatedAt = Date.now();
      await updateDoc(userRef, { recentAttempts: next, updatedAt });
      setProfile((prev) => (prev ? { ...prev, recentAttempts: next, updatedAt } : prev));
    },
    [user, profile, localAttempts],
  );

  const recordGenerationUsage = useCallback(async () => {
    if (!user || !db) {
      const next = guestUsage + 1;
      localStorage.setItem(GUEST_USAGE_KEY, String(next));
      setGuestUsage(next);
      return;
    }

    const userRef = doc(db, 'users', user.uid);
    const monthKey = getCurrentMonthKey();

    if (profile && profile.usageMonth !== monthKey) {
      await updateDoc(userRef, {
        usageMonth: monthKey,
        monthlyGenerations: 1,
        updatedAt: Date.now(),
      });
      setProfile((prev) =>
        prev ? { ...prev, usageMonth: monthKey, monthlyGenerations: 1 } : prev,
      );
    } else {
      await updateDoc(userRef, {
        monthlyGenerations: increment(1),
        updatedAt: Date.now(),
      });
      setProfile((prev) =>
        prev ? { ...prev, monthlyGenerations: (prev.monthlyGenerations || 0) + 1 } : prev,
      );
    }
  }, [user, guestUsage, profile]);

  const refreshProfile = useCallback(async () => {
    if (user) await loadOrCreateUserProfile(user);
  }, [user, loadOrCreateUserProfile]);

  const tier: PlanTier = !user ? 'guest' : profile?.plan === 'pro' ? 'pro' : 'free';
  const limits = PLAN_LIMITS[tier];
  const generationsUsed = !user ? guestUsage : profile?.monthlyGenerations ?? 0;
  const remainingGenerations =
    limits.maxGenerationsPerMonth === Infinity
      ? Infinity
      : Math.max(0, limits.maxGenerationsPerMonth - generationsUsed);
  const canGenerate = remainingGenerations > 0;
  const attempts = user ? (profile?.recentAttempts ?? []) : localAttempts;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        tier,
        limits,
        generationsUsed,
        remainingGenerations,
        canGenerate,
        attempts,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        logout,
        updateAIProfile,
        updateDefaultPrefs,
        updateAccountName,
        recordQuizAttempt,
        recordGenerationUsage,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}