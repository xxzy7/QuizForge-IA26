import { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { Landing } from './pages/Landing';
import { Dashboard } from './pages/Dashboard';
import { CreateQuiz } from './pages/CreateQuiz';
import { QuizEditor } from './pages/QuizEditor';
import { QuizPlayer } from './pages/QuizPlayer';
import { ProfilePage } from './pages/ProfilePage';
import { FlashcardsPlayer } from './pages/FlashcardsPlayer';
import { PublicQuizPage } from './pages/PublicQuizPage';
import { AuthModal } from './components/AuthModal';
import { PricingModal } from './components/PricingModal';
import { ExamPredictor } from './pages/ExamPredictor';
import type { Quiz } from './types';

type View =
  | 'landing'
  | 'dashboard'
  | 'create'
  | 'editor'
  | 'player'
  | 'profile'
  | 'flashcards'
  | 'exam-predictor';

function AppInner() {
  const {
    quizzes,
    authModalOpen,
    openAuthModal,
    closeAuthModal,
    profileModalOpen,
    closeProfileModal,
    pricingModalOpen,
    closePricingModal,
  } = useApp();

  const [publicQuizId, setPublicQuizId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('play');
  });

  const [view, setView] = useState<View>('landing');
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  const exitPublicQuiz = () => {
    window.history.replaceState({}, '', window.location.pathname);
    setPublicQuizId(null);
    setView('landing');
  };

  if (publicQuizId) {
    return <PublicQuizPage publicQuizId={publicQuizId} onGoHome={exitPublicQuiz} />;
  }

  const openQuizById = (id: string) => {
    const q = quizzes.find((item) => item.id === id);
    if (q) {
      setActiveQuiz(q);
      setView('editor');
      closeProfileModal();
    }
  };

  const openFlashcardsById = (id: string) => {
    const q = quizzes.find((item) => item.id === id);
    if (q) {
      setActiveQuiz(q);
      setView('flashcards');
      closeProfileModal();
    }
  };

  const openQuiz = (q: Quiz) => {
    setActiveQuiz(q);
    setView('editor');
  };

  const showingProfile = profileModalOpen || view === 'profile';

  return (
    <>
      {showingProfile ? (
        <ProfilePage
          onBack={() => {
            closeProfileModal();
            if (view === 'profile') setView('dashboard');
          }}
          onOpenQuiz={openQuizById}
          onQuizCreated={(q) => {
            closeProfileModal();
            openQuiz(q);
          }}
        />
      ) : (
        <>
          {view === 'landing' && <Landing onGetStarted={() => setView('dashboard')} />}
          {view === 'dashboard' && (
            <Dashboard
              onCreate={() => setView('create')}
              onOpenQuiz={openQuizById}
              onOpenFlashcards={openFlashcardsById}
              onOpenExamPredictor={() => setView('exam-predictor')}
            />
          )}
          {view === 'create' && (
            <CreateQuiz onBack={() => setView('dashboard')} onGenerated={openQuiz} />
          )}
          {view === 'editor' && activeQuiz && (
            <QuizEditor
              quiz={activeQuiz}
              onBack={() => setView('dashboard')}
              onTakeQuiz={(q) => {
                setActiveQuiz(q);
                setView('player');
              }}
            />
          )}
          {view === 'player' && activeQuiz && (
            <QuizPlayer quiz={activeQuiz} onExit={() => setView('editor')} />
          )}
          {view === 'flashcards' && activeQuiz && (
            <FlashcardsPlayer quiz={activeQuiz} onExit={() => setView('dashboard')} />
          )}
          {view === 'exam-predictor' && (
            <ExamPredictor
              onBack={() => setView('dashboard')}
              onGenerated={openQuiz}
            />
          )}
        </>
      )}

      {authModalOpen && <AuthModal onClose={closeAuthModal} />}
      {pricingModalOpen && (
        <PricingModal
          onClose={closePricingModal}
          onRequireAuth={openAuthModal}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppInner />
      </AppProvider>
    </AuthProvider>
  );
}