import { useState, useEffect, useCallback, useRef } from 'react';
import { LanguageProvider } from './context/LanguageProvider';
import { useLanguage } from './context/useLanguage';
import { useAuth } from './context/AuthContext';
import { initAndSeedQuestions, getInterviewSession } from './services/db';
import { QUESTION_BANK } from './data/initialQuestions';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import InterviewConfigurator from './components/InterviewConfigurator';
import PracticeCategories from './components/PracticeCategories';
import Features from './components/Features';
import HowItWorks from './components/HowItWorks';
import About from './components/About';
import Faq from './components/Faq';
import Contact from './components/Contact';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import SessionModal from './components/SessionModal';
import InterviewArena from './components/InterviewArena';
import InterviewResultsModal from './components/InterviewResultsModal';
import InterviewHistory from './components/InterviewHistory';
import './App.css';

import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Dashboard from './pages/Dashboard';
import AIAssistant from './pages/AIAssistant';
import AdminDashboard from './pages/AdminDashboard';
import AdminSignIn from './pages/AdminSignIn';
import NotFound from './pages/NotFound';
import useTheme from './hooks/useTheme';

const seedQuestionBank = () => initAndSeedQuestions(QUESTION_BANK);

function AppContent() {
  const { language, languages, t } = useLanguage();
  const { user, login, logout } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState('upsc');
  const [selectedDifficulty, setSelectedDifficulty] = useState('easy');
  const [selectedDuration, setSelectedDuration] = useState('30');
  const [selectedQuestionCount, setSelectedQuestionCount] = useState('10');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });
  const [sessionConfig, setSessionConfig] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [resultsData, setResultsData] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [toast, setToast] = useState('');
  const [questionBankReady, setQuestionBankReady] = useState(false);
  const [questionBankError, setQuestionBankError] = useState('');

  // state variables declare ayyaake useTheme pilavali
  const sectionTheme = {
  home: 'obsidian',
  configurator: 'navy',
  categories: 'sand',
  features: 'nordic',
  about: 'sand',
  faq: 'navy',
  contact: 'nordic',
};

useTheme(
  activeSession ? 'obsidian'
  : authModal.open ? 'navy'
  : sectionTheme[activeSection] || 'obsidian'
);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast('');
    }, 4000);
  }, []);

  const initializeQuestionBank = useCallback(async () => {
    try {
      const result = await seedQuestionBank();
      if (result.insertedCount > 0) {
        console.info(`IndexedDB: Seeded ${result.insertedCount} offline practice questions.`);
      }
      setQuestionBankReady(true);
      setQuestionBankError('');
    } catch (error) {
      console.error('IndexedDB question bank initialization failed:', error);
      setQuestionBankError(error.message);
      setQuestionBankReady(false);
    }
  }, []);

  // Track language changes to display toast
  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    const currentLangObj = languages.find((l) => l.id === language);
    showToast(`${t.toasts.langSwitched} ${currentLangObj?.nativeName || language}`);
  }, [language, languages, showToast, t]);

  // Initialize and seed native IndexedDB for offline capability
  useEffect(() => {
    let active = true;
    seedQuestionBank()
      .then((result) => {
        if (result.insertedCount > 0) {
          console.info(`IndexedDB: Seeded ${result.insertedCount} offline practice questions.`);
        }
        if (active) {
          setQuestionBankReady(true);
          setQuestionBankError('');
        }
      })
      .catch((error) => {
        console.error('IndexedDB question bank initialization failed:', error);
        if (active) {
          setQuestionBankError(error.message);
          setQuestionBankReady(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!questionBankReady) return undefined;
    const savedActiveSessionId = localStorage.getItem('active_interview_session_id');
    if (savedActiveSessionId) {
      getInterviewSession(savedActiveSessionId)
        .then((existing) => {
          if (existing && existing.status === 'initiated') {
            setActiveSession(existing);
            showToast('🔄 Resumed active mock interview session from local IndexedDB.');
          } else {
            localStorage.removeItem('active_interview_session_id');
          }
        })
        .catch((error) => {
          console.error('Could not restore the saved practice session:', error);
          showToast('Could not restore the saved practice session. Reload to try again.');
        });
    }
    return undefined;
  }, [questionBankReady, showToast]);

  // Online / Offline window event listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast(t.toasts.onlineRestored);
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast(t.toasts.offlineActive);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast, t]);

  const handleNavigate = (sectionId) => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenAuth = (mode = 'login') => {
    setAuthModal({ open: true, mode });
  };

  const handleSelectCategory = (categoryId) => {
    setSelectedCategory(categoryId);
    setSelectedDifficulty('easy');
  };

  const handleCloseAuth = () => {
    setAuthModal({ open: false, mode: 'login' });
  };

  const handleLaunchSession = (config) => {
    setSessionConfig({ ...config, candidateName: user?.full_name || '' });
  };

  const handleCloseSessionModal = () => {
    setSessionConfig(null);
  };

  const handleStartActiveInterview = (sessionRecord) => {
    setSessionConfig(null);
    setActiveSession(sessionRecord);
  };

  const handleCompleteInterview = (sessionRecord, questions, answers) => {
    setActiveSession(null);
    setResultsData({
      session: sessionRecord,
      questions,
      answers
    });
  };

  const handleExitInterview = () => {
    setActiveSession(null);
  };

  const handleStartAnotherInterview = () => {
    setResultsData(null);
    handleNavigate('configurator');
  };

  // If in an active interview session, render full-screen InterviewArena
  if (activeSession) {
    return (
      <InterviewArena
        session={activeSession}
        isOnline={isOnline}
        onComplete={handleCompleteInterview}
        onExit={handleExitInterview}
      />
    );
  }

  return (
    <div className="app-layout">
      {/* Real-time Global Toast Alert */}
      {toast && (
        <div className="global-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* 1. Navigation Header */}
      <Navbar
        isOnline={isOnline}
        onOpenAuth={handleOpenAuth}
        currentUser={user}
        onLogout={() => {
          logout();
          showToast('You have been signed out.');
        }}
        activeSection={activeSection}
        onNavigate={handleNavigate}
      />

      <main className="main-content">
        {/* 2. Hero Section */}
        <Hero
          isOnline={isOnline}
          onStartClick={() => handleNavigate('configurator')}
          onExploreFeatures={() => handleNavigate('features')}
          selectedCategory={selectedCategory}
          selectedDifficulty={selectedDifficulty}
        />

        {/* 3. Interview Configuration Area */}
        <InterviewConfigurator
          selectedCategory={selectedCategory}
          setSelectedCategory={handleSelectCategory}
          selectedDifficulty={selectedDifficulty}
          setSelectedDifficulty={setSelectedDifficulty}
          selectedDuration={selectedDuration}
          setSelectedDuration={setSelectedDuration}
          selectedQuestionCount={selectedQuestionCount}
          setSelectedQuestionCount={setSelectedQuestionCount}
          isOnline={isOnline}
          onLaunchSession={handleLaunchSession}
          questionBankReady={questionBankReady}
          questionBankError={questionBankError}
          onRetryQuestionBank={initializeQuestionBank}
        />

        {/* 4. Practice Categories (UPSC, APPSC, RRB, SSC CGL, Banking, SI, Constable, Other) */}
        <PracticeCategories
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          selectedDifficulty={selectedDifficulty}
          selectedDuration={selectedDuration}
          selectedQuestionCount={selectedQuestionCount}
          questionBankReady={questionBankReady}
          onRetryQuestionBank={initializeQuestionBank}
          onLaunchSession={handleLaunchSession}
        />

        {/* 5. Platform Features (With Answer Evaluation UI Demo) */}
        <Features onStartClick={() => handleNavigate('configurator')} />

        {/* 6. How It Works (3-step workflow) */}
        <HowItWorks
          onStartClick={() => handleNavigate('configurator')}
          onOpenHistory={() => setShowHistoryModal(true)}
        />

        {/* 7. About Section */}
        <About />

        {/* 8. FAQ Section */}
        <Faq />

        {/* 9. Contact Section */}
        <Contact />
      </main>

      {/* 10. Footer */}
      <Footer
        isOnline={isOnline}
        onNavigate={handleNavigate}
        onSelectCategory={handleSelectCategory}
      />

      {/* Auth Modal (Login / Register) */}
      {authModal.open && (
        <AuthModal
          initialMode={authModal.mode}
          onClose={handleCloseAuth}
          onAuthenticated={(auth) => {
            login({ ...auth.user, token: auth.access_token });
            showToast(`Signed in as ${auth.user.full_name}.`);
          }}
        />
      )}

      {/* Session Modal (Configuration Summary & Readiness) */}
      {sessionConfig && (
        <SessionModal
          sessionConfig={sessionConfig}
          isOnline={isOnline}
          questionBankReady={questionBankReady}
          questionBankError={questionBankError}
          onRetryQuestionBank={initializeQuestionBank}
          onClose={handleCloseSessionModal}
          onStartInterview={handleStartActiveInterview}
        />
      )}

      {/* Results Modal */}
      {resultsData && (
        <InterviewResultsModal
          session={resultsData.session}
          questions={resultsData.questions}
          answers={resultsData.answers}
          onClose={() => setResultsData(null)}
          onOpenHistory={() => {
            setResultsData(null);
            setShowHistoryModal(true);
          }}
          onStartNew={handleStartAnotherInterview}
        />
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <InterviewHistory
          onClose={() => setShowHistoryModal(false)}
          onStartNew={handleStartAnotherInterview}
        />
      )}
    </div>
  );
}



export default function App() {
  return (
    <LanguageProvider>
      <Routes>
        <Route path="/" element={<AppContent />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/ai-assistant"
          element={
            <ProtectedRoute>
              <AIAssistant />
            </ProtectedRoute>
          }
        />
        <Route path="/admin/login" element={<AdminSignIn />} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute adminOnly>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </LanguageProvider>
  );
}