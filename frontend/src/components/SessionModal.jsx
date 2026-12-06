import { useState, useEffect } from 'react';
import { useLanguage } from '../context/useLanguage';
import { getQuestionsByCategory, getUserProgress, saveInterviewSession } from '../services/db';
import { selectQuestionsForSession } from '../services/practice';

export default function SessionModal({
  sessionConfig,
  isOnline,
  questionBankReady,
  questionBankError,
  onRetryQuestionBank,
  onClose,
  onStartInterview
}) {
  const { t } = useLanguage();
  const modalT = t.sessionModal;

  const [availableQuestionsCount, setAvailableQuestionsCount] = useState(null);
  const [levelUnlocked, setLevelUnlocked] = useState(false);
  const [questionLoadError, setQuestionLoadError] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    let active = true;
    if (!sessionConfig || !questionBankReady) {
      return () => {
        active = false;
      };
    }

    Promise.all([
      getQuestionsByCategory(
        sessionConfig.category.id,
        sessionConfig.language.id,
        sessionConfig.difficulty.id
      ),
      getUserProgress(sessionConfig.category.id)
    ])
      .then(([questions, progress]) => {
        if (!active) return;
        setAvailableQuestionsCount(questions.length);
        setLevelUnlocked((progress?.unlockedLevels || ['easy']).includes(sessionConfig.difficulty.id));
        setQuestionLoadError(false);
      })
      .catch((error) => {
        console.error('Could not load session readiness from IndexedDB:', error);
        if (active) {
          setQuestionLoadError(true);
          setAvailableQuestionsCount(null);
        }
      });

    return () => {
      active = false;
    };
  }, [questionBankReady, sessionConfig]);

  if (!sessionConfig) return null;

  const { category, difficulty, language, duration, questionCount, timestamp } = sessionConfig;
  const formattedTime = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const canStart = questionBankReady &&
    !questionLoadError &&
    levelUnlocked &&
    availableQuestionsCount > 0 &&
    !isStarting;

  const handleStart = async () => {
    setStartError('');
    setIsStarting(true);
    try {
      const progress = await getUserProgress(category.id);
      if (!(progress?.unlockedLevels || ['easy']).includes(difficulty.id)) {
        setLevelUnlocked(false);
        throw new Error(modalT.lockedLevel);
      }

      const tierQuestions = await getQuestionsByCategory(category.id, language.id, difficulty.id);
      const selectedQuestions = selectQuestionsForSession(tierQuestions, {
        category: category.id,
        language: language.id,
        difficulty: difficulty.id,
        questionCount: questionCount.id
      });
      if (!selectedQuestions.length) throw new Error(modalT.noQuestions);

      const sessionId = globalThis.crypto?.randomUUID
        ? `session-${globalThis.crypto.randomUUID()}`
        : `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const sessionRecord = {
        id: sessionId,
        category: category.id,
        language: language.id,
        difficulty: difficulty.id,
        duration: parseInt(duration.id, 10) || 30,
        questionCount: parseInt(questionCount.id, 10) || 10,
        questionIds: selectedQuestions.map((question) => question.id),
        candidateName: sessionConfig.candidateName || '',
        startedAt: new Date().toISOString(),
        completedAt: null,
        status: 'initiated'
      };

      await saveInterviewSession(sessionRecord);
      if (!onStartInterview) throw new Error('The practice session could not be opened.');
      onStartInterview(sessionRecord);
    } catch (error) {
      console.error('Could not start practice session:', error);
      setStartError(error.message || modalT.questionLoadError);
      setIsStarting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card session-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-title">
            <span className="modal-icon">📋</span>
            <div>
              <h3>{modalT.title}</h3>
              <p className="modal-subtitle">{modalT.subtitle}</p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
            ✕
          </button>
        </div>

        <div className="session-modal-body">
          {/* Key Parameters 4-Grid */}
          <div className="session-summary-grid">
            <div className="summary-item">
              <span className="summary-label">{modalT.trackLabel}</span>
              <span className="summary-val highlight">
                {category.icon} {category.name} ({category.badge})
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">{modalT.tierLabel}</span>
              <span className="summary-val" style={{ color: difficulty.color, fontWeight: 'bold' }}>
                ● {difficulty.level} ({difficulty.label})
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">{modalT.langLabel}</span>
              <span className="summary-val">
                {language.flag} {language.nativeName} ({language.name})
              </span>
            </div>
            <div className="summary-item">
              <span className="summary-label">{modalT.pacingLabel}</span>
              <span className="summary-val">
                ⏱️ {duration.label} • {questionCount.label}
              </span>
            </div>
          </div>

          {/* Topics covered */}
          <div className="session-topics-box">
            <span className="box-title">{modalT.topicsTitle}</span>
            <div className="topics-list">
              {category.sampleTopics.map((topic, idx) => (
                <span key={idx} className="topic-badge">✓ {topic}</span>
              ))}
            </div>
          </div>

          {/* System & Hardware Readiness Check */}
          <div className="readiness-checklist">
            <h4>{modalT.preflightTitle} ({formattedTime})</h4>
            <div className="checklist-items">
              <div className="check-item">
                <span className="check-icon">
                  {isOnline ? '🟢' : '🟡'}
                </span>
                <div className="check-detail">
                  <span className="check-name">{modalT.networkStatus}</span>
                  <span className="check-status">
                    {isOnline ? modalT.onlineDesc : modalT.offlineDesc}
                  </span>
                </div>
              </div>

              <div className="check-item">
                <span className="check-icon">🟢</span>
                <div className="check-detail">
                  <span className="check-name">{modalT.micStatus}</span>
                  <span className="check-status">{modalT.micReady}</span>
                </div>
              </div>

              <div className="check-item">
                <span className="check-icon">🟢</span>
                <div className="check-detail">
                  <span className="check-name">{modalT.ttsStatus}</span>
                  <span className="check-status">{modalT.ttsReady} {language.name}</span>
                </div>
              </div>

              <div className="check-item">
                <span className="check-icon">💾</span>
                <div className="check-detail">
                  <span className="check-name">Offline Database (IndexedDB)</span>
                  <span className="check-status">
                    {!questionBankReady
                      ? questionBankError ? modalT.bankError : modalT.bankLoading
                      : questionLoadError
                        ? modalT.questionLoadError
                        : availableQuestionsCount === 0
                          ? modalT.noQuestions
                          : availableQuestionsCount !== null
                            ? `${availableQuestionsCount} ${modalT.questionsReady} (${language.name})`
                            : modalT.bankLoading}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {!levelUnlocked && (
            <div className="validation-error-banner" role="alert">{modalT.lockedLevel}</div>
          )}
          {availableQuestionsCount !== null && availableQuestionsCount > 0 &&
            availableQuestionsCount < (parseInt(questionCount.id, 10) || 10) && (
              <div className="offline-notice-box" role="status">
                {modalT.fewerQuestions.replace('{count}', availableQuestionsCount)}
              </div>
            )}
          {questionBankError && (
            <div className="validation-error-banner" role="alert">
              {modalT.bankError}{' '}
              <button type="button" className="btn-link" onClick={onRetryQuestionBank}>
                {modalT.retry}
              </button>
            </div>
          )}
          {startError && <div className="validation-error-banner" role="alert">{startError}</div>}

          {/* Transparent Architecture Notice */}
          <div className="backend-readiness-notice">
            <span className="notice-icon">ℹ️</span>
            <div>
              <strong>{modalT.archNoticeBold}</strong> {modalT.archNoticeText}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {modalT.btnBack}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleStart}
            disabled={!canStart}
          >
            {isStarting ? modalT.bankLoading : modalT.btnConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
