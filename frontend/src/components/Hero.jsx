import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/useLanguage';
import { QUESTION_BANK } from '../data/initialQuestions';
import { evaluatePracticeAnswers } from '../services/practice';

export default function Hero({
  isOnline,
  onStartClick,
  onExploreFeatures,
  selectedCategory = 'upsc',
  selectedDifficulty = 'easy'
}) {
  const { language, languages, categories, difficulties, t } = useLanguage();
  const currentLang = languages.find((item) => item.id === language) || languages[0];
  const currentCategory = categories.find((item) => item.id === selectedCategory) || categories[0];
  const currentDifficulty = difficulties.find((item) => item.id === selectedDifficulty) || difficulties[0];
  const heroT = t.hero;
  const sampleQuestions = useMemo(
    () => QUESTION_BANK.filter(
      (item) =>
        item.category === currentCategory.id &&
        item.language === currentLang.id &&
        item.difficulty === currentDifficulty.id
    ),
    [currentCategory.id, currentDifficulty.id, currentLang.id]
  );
  const selectionKey = `${currentCategory.id}:${currentDifficulty.id}:${currentLang.id}`;
  const [sampleSelection, setSampleSelection] = useState({ key: '', index: 0 });
  const sampleIndex = sampleSelection.key === selectionKey ? sampleSelection.index : 0;
  const question = sampleQuestions.length
    ? sampleQuestions[sampleIndex % sampleQuestions.length]
    : null;
  const previewQuestion = question || {
    id: 'preview-question',
    category: currentCategory.id,
    difficulty: currentDifficulty.id,
    language: currentLang.id,
    question: heroT.sampleQuestion,
    explanation: heroT.modelGuidanceUnavailable
  };
  const [answerState, setAnswerState] = useState({ questionId: '', value: '' });
  const answer = answerState.questionId === previewQuestion.id ? answerState.value : '';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechMessage, setSpeechMessage] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingUrl, setRecordingUrl] = useState('');
  const [recordingError, setRecordingError] = useState('');
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const recordingUrlRef = useRef('');

  const evaluation = evaluatePracticeAnswers([previewQuestion], { [previewQuestion.id]: answer });

  useEffect(() => {
    if (!isRecording) return undefined;
    const timer = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const speakQuestion = () => {
    if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
      setSpeechMessage(heroT.voiceUnavailable);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(previewQuestion.question);
    utterance.lang = currentLang.code;
    utterance.onstart = () => {
      setIsSpeaking(true);
      setSpeechMessage(heroT.speaking);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeechMessage(heroT.promptComplete);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeechMessage(heroT.voiceUnavailable);
    };
    window.speechSynthesis.speak(utterance);
  };

  const stopQuestionAudio = () => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
    setSpeechMessage(heroT.promptStopped);
  };

  const startRecording = async () => {
    setRecordingError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder !== 'function') {
      setRecordingError(heroT.recordUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new window.MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => setRecordingError(heroT.recordError);
      recorder.onstop = () => {
        const recording = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const nextUrl = URL.createObjectURL(recording);
        if (recordingUrlRef.current) URL.revokeObjectURL(recordingUrlRef.current);
        recordingUrlRef.current = nextUrl;
        setRecordingUrl(nextUrl);
        setIsRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
      };
      setRecordingSeconds(0);
      setRecordingUrl('');
      recorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Could not start local answer recording:', error);
      setRecordingError(
        error.name === 'NotAllowedError' ? heroT.recordPermissionDenied : heroT.recordError
      );
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const showNextQuestion = () => {
    if (sampleQuestions.length < 1) return;
    setSampleSelection({
      key: selectionKey,
      index: (sampleIndex + 1) % sampleQuestions.length
    });
  };

  const questionCountLabel = heroT.questionTag
    .replace('{current}', String(sampleIndex + 1))
    .replace('{total}', String(sampleQuestions.length || 1));
  const formattedRecordingTime =
    `${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(recordingSeconds % 60).padStart(2, '0')}`;

  return (
    <section className="hero-section" id="home">
      <div className="hero-radial-glow"></div>
      <div className="hero-layout-grid">
        <div className="hero-content-col">
          <div className="hero-top-badges">
            <span className="hero-pill-badge">
              <span className="pill-dot"></span>
              {heroT.offlineBadge}
            </span>
            <div className={`status-indicator-badge ${isOnline ? 'online' : 'offline'}`}>
              <span className="status-dot"></span>
              <span className="status-label">{isOnline ? heroT.statusOnline : heroT.statusOffline}</span>
            </div>
          </div>

          <h1 className="hero-heading">
            {heroT.headingStart}
            <span className="gradient-text">{heroT.headingHighlight}</span>
          </h1>
          <p className="hero-subtext">{heroT.subtext}</p>

          <div className="hero-actions-row">
            <button type="button" className="btn btn-hero-primary" onClick={onStartClick}>
              <span>🚀</span> {heroT.btnStart}
            </button>
            <button type="button" className="btn btn-hero-secondary" onClick={onExploreFeatures}>
              <span>✨</span> {heroT.btnExplore}
            </button>
          </div>

          <div className="hero-feature-pills">
            <div className="hero-feature-pill"><span className="feature-pill-icon">🏛️</span><span>{heroT.pillTracks}</span></div>
            <div className="hero-feature-pill"><span className="feature-pill-icon">🗣️</span><span>{heroT.pillLangs}</span></div>
            <div className="hero-feature-pill"><span className="feature-pill-icon">📶</span><span>{heroT.pillBandwidth}</span></div>
          </div>
        </div>

        <div className="hero-visual-col">
          <div className="interview-visual-card">
            <div className="visual-card-topbar">
              <div className="window-dots" aria-hidden="true">
                <span className="dot red"></span><span className="dot yellow"></span><span className="dot green"></span>
              </div>
              <div className="visual-session-info">
                <span className="visual-live-dot"></span>
                <span>{heroT.visualTitle} • {currentLang.nativeName}</span>
              </div>
              <span className="visual-offline-tag">{isOnline ? heroT.visualOnline : heroT.visualOffline}</span>
            </div>

            <div className="visual-interviewer-box">
              <div className="interviewer-avatar-row">
                <div className="interviewer-avatar"><span>🏛️</span></div>
                <div className="interviewer-meta">
                  <span className="interviewer-name">{heroT.interviewerTitle}</span>
                  <span className="interviewer-role">{currentCategory.name} • {currentDifficulty.level}</span>
                </div>
                <span className="question-tag">{questionCountLabel}</span>
              </div>
              <p className="interviewer-quote">&ldquo;{previewQuestion.question}&rdquo;</p>
              <div className="hero-demo-actions">
                <button type="button" className="btn btn-sm btn-outline" onClick={speakQuestion}>
                  🔊 {heroT.speakQuestion}
                </button>
                <button type="button" className="btn btn-sm btn-outline" onClick={showNextQuestion}>
                  ↻ {heroT.nextQuestion}
                </button>
              </div>
            </div>

            <div className={`visual-audio-wave-box ${isSpeaking || isRecording ? 'is-active' : ''}`}>
              <div className="audio-wave-bars" aria-hidden="true">
                <span className="wave-bar h1"></span><span className="wave-bar h2"></span>
                <span className="wave-bar h4"></span><span className="wave-bar h3"></span>
                <span className="wave-bar h5"></span><span className="wave-bar h2"></span>
                <span className="wave-bar h4"></span><span className="wave-bar h1"></span>
                <span className="wave-bar h3"></span>
              </div>
              <span className="audio-status-label" role="status" aria-live="polite">
                {speechMessage || heroT.voiceReady}
              </span>
              {isSpeaking && (
                <button type="button" className="btn btn-sm btn-outline" onClick={stopQuestionAudio}>
                  {heroT.stopPrompt}
                </button>
              )}
            </div>

            <div className="visual-candidate-box">
              <div className="candidate-header">
                <span className="candidate-badge">{heroT.candidateSpeaking} ({currentLang.name})</span>
                <span className="candidate-timer">{isRecording ? formattedRecordingTime : heroT.recordLocalOnly}</span>
              </div>
              <div className="hero-demo-actions">
                {isRecording ? (
                  <button type="button" className="btn btn-sm btn-danger" onClick={stopRecording}>
                    ⏹ {heroT.stopRecording}
                  </button>
                ) : (
                  <button type="button" className="btn btn-sm btn-outline" onClick={startRecording}>
                    🎙️ {heroT.recordAnswer}
                  </button>
                )}
              </div>
              {recordingError && <p className="form-error-banner" role="alert">{recordingError}</p>}
              {recordingUrl && <audio className="hero-recording-player" controls src={recordingUrl}>{heroT.audioUnsupported}</audio>}
              <p className="visual-demo-notice">{heroT.localRecordingNote}</p>

              <label className="option-label" htmlFor="hero-answer">{heroT.answerLabel}</label>
              <textarea
                id="hero-answer"
                className="form-input hero-answer-input"
                value={answer}
                onChange={(event) => setAnswerState({ questionId: previewQuestion.id, value: event.target.value })}
                placeholder={heroT.answerPlaceholder}
                rows={3}
              />
              <div className="hero-local-feedback" aria-live="polite">
                <strong>{heroT.localFeedbackLabel}: {evaluation.score}/100</strong>
                <span>{heroT.localFeedbackNote}</span>
              </div>
              {previewQuestion.explanation && (
                <details className="hero-model-guidance">
                  <summary>{heroT.modelGuidanceLabel}</summary>
                  <p>{previewQuestion.explanation}</p>
                </details>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
