import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import type { Language, Quiz } from '../types';
import { translations, isRtl, type Translation } from '../i18n';
import {
  loadQuizzes,
  saveQuiz as saveQuizLocal,
  deleteQuiz as deleteQuizLocal,
  saveCloudQuiz,
  deleteCloudQuiz,
  syncLocalQuizzesToCloud,
} from '../lib/storage';
import { useAuth } from './AuthContext';

type Theme = 'light' | 'dark';

interface AppContextValue {
  theme: Theme;
  toggleTheme: () => void;
  lang: Language;
  setLang: (l: Language) => void;
  t: Translation;
  rtl: boolean;
  quizzes: Quiz[];
  syncingQuizzes: boolean;
  persistQuiz: (q: Quiz) => void;
  removeQuiz: (id: string) => void;
  // التحكم بالنوافذ المنبثقة من أي مكان في المنصة
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  profileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  pricingModalOpen: boolean;
  openPricingModal: () => void;
  closePricingModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem('quizforge:theme') as Theme) || 'light',
  );
  const [lang, setLangState] = useState<Language>(
    () => (localStorage.getItem('quizforge:lang') as Language) || 'en',
  );
  const [quizzes, setQuizzes] = useState<Quiz[]>(() => loadQuizzes());
  const [syncingQuizzes, setSyncingQuizzes] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [pricingModalOpen, setPricingModalOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('quizforge:theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl(lang) ? 'rtl' : 'ltr';
    localStorage.setItem('quizforge:lang', lang);
  }, [lang]);

  // مزامنة تلقائية عند تسجيل الدخول أو الخروج
  useEffect(() => {
    let active = true;
    if (user) {
      setSyncingQuizzes(true);
      syncLocalQuizzesToCloud(user.uid)
        .then((cloudList) => {
          if (active) setQuizzes(cloudList);
        })
        .catch((err) => console.error('Cloud sync failed:', err))
        .finally(() => {
          if (active) setSyncingQuizzes(false);
        });
    } else {
      setQuizzes(loadQuizzes());
    }
    return () => {
      active = false;
    };
  }, [user]);

  const toggleTheme = useCallback(
    () => setTheme((p) => (p === 'light' ? 'dark' : 'light')),
    [],
  );
  const setLang = useCallback((l: Language) => setLangState(l), []);

  const persistQuiz = useCallback(
    (q: Quiz) => {
      if (user) {
        const updated: Quiz = { ...q, updatedAt: Date.now() };
        setQuizzes((prev) => {
          const exists = prev.some((item) => item.id === updated.id);
          return exists
            ? prev.map((item) => (item.id === updated.id ? updated : item))
            : [updated, ...prev];
        });
        saveCloudQuiz(user.uid, updated).catch((err) =>
          console.error('Failed to save cloud quiz:', err),
        );
      } else {
        setQuizzes(saveQuizLocal(q));
      }
    },
    [user],
  );

  const removeQuiz = useCallback(
    (id: string) => {
      if (user) {
        setQuizzes((prev) => prev.filter((q) => q.id !== id));
        deleteCloudQuiz(user.uid, id).catch((err) =>
          console.error('Failed to delete cloud quiz:', err),
        );
      } else {
        setQuizzes(deleteQuizLocal(id));
      }
    },
    [user],
  );

  const value: AppContextValue = {
    theme,
    toggleTheme,
    lang,
    setLang,
    t: translations[lang],
    rtl: isRtl(lang),
    quizzes,
    syncingQuizzes,
    persistQuiz,
    removeQuiz,
    authModalOpen,
    openAuthModal: () => setAuthModalOpen(true),
    closeAuthModal: () => setAuthModalOpen(false),
    profileModalOpen,
    openProfileModal: () => setProfileModalOpen(true),
    closeProfileModal: () => setProfileModalOpen(false),
    pricingModalOpen,
    openPricingModal: () => setPricingModalOpen(true),
    closePricingModal: () => setPricingModalOpen(false),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}