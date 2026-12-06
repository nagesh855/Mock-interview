import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/useLanguage';
import { requestGeminiChat, requestGeminiVoice } from '../services/ai';

const HISTORY_LIMIT = 40;
const CONTEXT_LIMIT = 10;

function makeMessageId() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readHistory(storageKey) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored
      .filter((message) =>
        message &&
        ['user', 'assistant'].includes(message.role) &&
        typeof message.content === 'string' &&
        message.content.trim()
      )
      .slice(-HISTORY_LIMIT)
      .map((message) => ({
        id: typeof message.id === 'string' ? message.id : makeMessageId(),
        role: message.role,
        content: message.content.slice(0, 4000)
      }));
  } catch {
    return [];
  }
}

function getConversationContext(messages) {
  const context = messages
    .slice(-CONTEXT_LIMIT)
    .map(({ role, content }) => ({ role, content }));

  while (context.length && context.reduce((size, item) => size + item.content.length, 0) > 12000) {
    context.shift();
  }
  if (context[0]?.role === 'assistant') context.shift();
  return context;
}

function stopMediaTracks(stream) {
  stream?.getTracks().forEach((track) => track.stop());
}

export default function AIAssistant() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const mentorT = t.aiAssistant;
  const storageKey = `mock-interview-ai-chat-${user?.id || 'student'}`;
  const [messages, setMessages] = useState(() => readHistory(storageKey));
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [error, setError] = useState('');
  const [retryRequest, setRetryRequest] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const voiceSessionRef = useRef(0);
  const voiceCancelledRef = useRef(false);
  const speechLocale = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[language] || 'en-IN';

  const persistHistory = (nextMessages) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextMessages.slice(-HISTORY_LIMIT)));
      setHistoryError('');
    } catch {
      setHistoryError(mentorT.historyError);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  useEffect(() => () => {
    voiceCancelledRef.current = true;
    voiceSessionRef.current += 1;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') recorder.stop();
      recorderRef.current = null;
    }
    stopMediaTracks(mediaStreamRef.current);
    mediaStreamRef.current = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const speakAssistantText = (text) => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof window.SpeechSynthesisUtterance !== 'function'
    ) {
      setVoiceError(mentorT.voiceOutputUnsupported);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale;
    utterance.onstart = () => {
      setVoiceError('');
      setVoiceStatus(mentorT.speaking);
    };
    utterance.onend = () => setVoiceStatus(mentorT.voiceFinished);
    utterance.onerror = (event) => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        setVoiceStatus('');
        setVoiceError(mentorT.voiceOutputError);
      }
    };

    const matchingVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang.toLowerCase().startsWith(speechLocale.toLowerCase()));
    if (matchingVoice) utterance.voice = matchingVoice;
    window.speechSynthesis.speak(utterance);
  };

  const requestReply = async (message, history, visibleMessages, speakReply = false) => {
    setIsLoading(true);
    setError('');
    try {
      const reply = await requestGeminiChat({
        message,
        history,
        token: user?.token
      });
      const nextMessages = [
        ...visibleMessages,
        { id: makeMessageId(), role: 'assistant', content: reply }
      ].slice(-HISTORY_LIMIT);
      setMessages(nextMessages);
      persistHistory(nextMessages);
      setRetryRequest(null);
      if (speakReply) speakAssistantText(reply);
    } catch (requestError) {
      setError(requestError.message || mentorT.genericError);
      setVoiceStatus('');
      setRetryRequest({ type: 'chat', message, history, visibleMessages, speakReply });
    } finally {
      setIsLoading(false);
    }
  };

  const requestVoiceReply = async (audioBlob, history, visibleMessages) => {
    setIsLoading(true);
    setError('');
    setVoiceError('');
    try {
      const { transcript, reply } = await requestGeminiVoice({
        audioBlob,
        history,
        language: speechLocale,
        token: user?.token
      });
      const nextMessages = [
        ...visibleMessages,
        { id: makeMessageId(), role: 'user', content: transcript },
        { id: makeMessageId(), role: 'assistant', content: reply }
      ].slice(-HISTORY_LIMIT);
      setMessages(nextMessages);
      persistHistory(nextMessages);
      setRetryRequest(null);
      speakAssistantText(reply);
    } catch (requestError) {
      setVoiceStatus('');
      if (requestError.status === 422) {
        setError('');
        setVoiceError(requestError.message || mentorT.voiceNoSpeech);
        setRetryRequest(null);
      } else {
        setError(requestError.message || mentorT.genericError);
        setRetryRequest({ type: 'voice', audioBlob, history, visibleMessages });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = (message, speakReply = false) => {
    if (!message || isLoading || retryRequest) return;

    const history = getConversationContext(messages);
    const nextMessages = [
      ...messages,
      { id: makeMessageId(), role: 'user', content: message }
    ].slice(-HISTORY_LIMIT);
    setMessages(nextMessages);
    persistHistory(nextMessages);
    setInput('');
    setError('');
    setVoiceError('');
    void requestReply(message, history, nextMessages, speakReply);
  };

  const startVoiceInput = async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof window.MediaRecorder !== 'function'
    ) {
      setVoiceError(mentorT.voiceUnsupported);
      return;
    }
    if (recorderRef.current || isLoading || retryRequest) return;

    setError('');
    setVoiceError('');
    setVoiceStatus('');
    setInput('');
    setIsListening(true);
    setVoiceStatus(mentorT.voicePermissionRequest);
    const sessionId = ++voiceSessionRef.current;
    voiceCancelledRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (sessionId !== voiceSessionRef.current || voiceCancelledRef.current) {
        stopMediaTracks(stream);
        return;
      }

      mediaStreamRef.current = stream;
      const MediaRecorder = window.MediaRecorder;
      const supportedType = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/ogg',
        'audio/mp4'
      ].find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(
        stream,
        supportedType ? { mimeType: supportedType } : undefined
      );
      recorderRef.current = recorder;
      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data?.size) audioChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        voiceCancelledRef.current = true;
        stopMediaTracks(stream);
        mediaStreamRef.current = null;
        recorderRef.current = null;
        setIsListening(false);
        setVoiceStatus('');
        setVoiceError(mentorT.voiceInputError);
      };
      recorder.onstop = () => {
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        recorderRef.current = null;
        stopMediaTracks(stream);
        mediaStreamRef.current = null;
        setIsListening(false);
        if (sessionId !== voiceSessionRef.current || voiceCancelledRef.current) return;

        const audioBlob = new Blob(chunks, {
          type: recorder.mimeType || chunks[0]?.type || 'audio/webm'
        });
        if (!audioBlob.size) {
          setVoiceStatus('');
          setVoiceError(mentorT.voiceNoSpeech);
          return;
        }

        setVoiceStatus(mentorT.voiceProcessing);
        void requestVoiceReply(audioBlob, getConversationContext(messages), messages);
      };
      recorder.start(250);
      setVoiceStatus(mentorT.voiceListening);
    } catch (captureError) {
      if (sessionId !== voiceSessionRef.current) return;
      stopMediaTracks(mediaStreamRef.current);
      mediaStreamRef.current = null;
      recorderRef.current = null;
      setIsListening(false);
      setVoiceStatus('');
      setVoiceError(
        ['NotAllowedError', 'PermissionDeniedError'].includes(captureError.name)
          ? mentorT.voicePermissionDenied
          : mentorT.voiceInputError
      );
    }
  };

  const stopVoiceInput = () => {
    const recorder = recorderRef.current;
    if (!recorder) {
      voiceCancelledRef.current = true;
      voiceSessionRef.current += 1;
      setIsListening(false);
      setVoiceStatus('');
      return;
    }
    setVoiceStatus(mentorT.voiceProcessing);
    if (recorder.state === 'recording') recorder.stop();
  };

  const handleVoiceButton = () => {
    if (isListening) {
      stopVoiceInput();
    } else {
      startVoiceInput();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input.trim());
  };

  const handleReset = () => {
    if (isLoading || isListening || !window.confirm(mentorT.resetConfirm)) return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsListening(false);
    setVoiceStatus('');
    setVoiceError('');
    try {
      localStorage.removeItem(storageKey);
      setHistoryError('');
    } catch {
      setHistoryError(mentorT.historyError);
    }
    setMessages([]);
    setError('');
    setRetryRequest(null);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <main className="dashboard-page ai-assistant-page">
      <aside className="dashboard-sidebar" aria-label={mentorT.navigation}>
        <Link className="dashboard-brand" to="/" aria-label="MockMate AI home">
          <img src="/mockmate-ai-logo.jpg" alt="" />
        </Link>
        <span className="dashboard-side-label">{mentorT.navigation}</span>
        <NavLink className="dashboard-side-link" to="/dashboard">
          ◈ {mentorT.dashboard}
        </NavLink>
        <NavLink className="dashboard-side-link active" to="/ai-assistant">
          ✦ {mentorT.title}
        </NavLink>
        <Link className="dashboard-back-link" to="/">{mentorT.home}</Link>
      </aside>

      <section className="dashboard-main ai-assistant-main">
        <header className="ai-assistant-header">
          <div>
            <p className="dashboard-eyebrow">{mentorT.eyebrow}</p>
            <h1>{mentorT.title}</h1>
            <p>{mentorT.subtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleReset}
            disabled={isLoading || isListening || messages.length === 0}
          >
            {mentorT.reset}
          </button>
        </header>

        <div className="ai-chat-layout">
          <section className="ai-chat-panel" aria-label={mentorT.conversation}>
            <div className="ai-chat-messages" aria-live="polite">
              {messages.length === 0 && (
                <div className="ai-chat-welcome">
                  <span className="ai-chat-orb" aria-hidden="true">✦</span>
                  <h2>{mentorT.welcomeTitle}</h2>
                  <p>{mentorT.welcomeDescription}</p>
                  <div className="ai-chat-starters">
                    {[mentorT.starterReact, mentorT.starterTelugu, mentorT.starterHint].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => {
                          setInput(prompt);
                          inputRef.current?.focus();
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((message) => (
                <article className={`ai-chat-message is-${message.role}`} key={message.id}>
                  <span className="ai-chat-avatar" aria-hidden="true">
                    {message.role === 'user' ? 'Y' : '✦'}
                  </span>
                  <div className="ai-chat-message-body">
                    <strong>{message.role === 'user' ? mentorT.you : mentorT.mentor}</strong>
                    <p>{message.content}</p>
                    {message.role === 'assistant' && (
                      <button
                        type="button"
                        className="ai-chat-speak-button"
                        onClick={() => speakAssistantText(message.content)}
                      >
                        {mentorT.speakReply}
                      </button>
                    )}
                  </div>
                </article>
              ))}

              {isLoading && (
                <div className="ai-chat-message is-assistant" role="status">
                  <span className="ai-chat-avatar" aria-hidden="true">✦</span>
                  <div className="ai-chat-message-body">
                    <strong>{mentorT.mentor}</strong>
                    <p className="ai-chat-thinking">{mentorT.thinking}</p>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {error && (
              <div className="ai-chat-error" role="alert">
                <span>{error}</span>
                {retryRequest && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    disabled={isLoading}
                    onClick={() => {
                      if (retryRequest.type === 'voice') {
                        void requestVoiceReply(
                          retryRequest.audioBlob,
                          retryRequest.history,
                          retryRequest.visibleMessages
                        );
                      } else {
                        void requestReply(
                          retryRequest.message,
                          retryRequest.history,
                          retryRequest.visibleMessages,
                          retryRequest.speakReply
                        );
                      }
                    }}
                  >
                    {mentorT.retry}
                  </button>
                )}
              </div>
            )}
            {voiceStatus && <p className="ai-chat-voice-status" role="status">{voiceStatus}</p>}
            {voiceError && <p className="ai-chat-voice-error" role="alert">{voiceError}</p>}
            {historyError && <p className="ai-chat-storage-note" role="status">{historyError}</p>}

            <form className="ai-chat-composer" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="ai-chat-input">{mentorT.inputLabel}</label>
              <textarea
                id="ai-chat-input"
                ref={inputRef}
                value={input}
                maxLength={4000}
                rows={2}
                placeholder={mentorT.placeholder}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={handleInputKeyDown}
                disabled={isLoading || isListening || Boolean(retryRequest)}
              />
              <div className="ai-chat-composer-footer">
                <span>{mentorT.privacyNote}</span>
                <div>
                  <span className="ai-chat-char-count">{input.length}/4000</span>
                  <button
                    type="button"
                    className={`btn btn-outline ai-chat-voice-button${isListening ? ' is-listening' : ''}`}
                    onClick={handleVoiceButton}
                    disabled={isLoading || Boolean(retryRequest)}
                    aria-label={isListening ? mentorT.stopVoice : mentorT.voiceButton}
                    aria-pressed={isListening}
                  >
                    <span aria-hidden="true">{isListening ? '⏹' : '🎙'}</span>
                    <span className="ai-chat-voice-label">
                      {isListening ? mentorT.stopVoice : mentorT.voiceButton}
                    </span>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isLoading || isListening || Boolean(retryRequest) || !input.trim()}
                  >
                    {isLoading ? mentorT.sending : mentorT.send}
                  </button>
                </div>
              </div>
            </form>
          </section>

          <aside className="ai-chat-guide">
            <p className="dashboard-eyebrow">{mentorT.topicsEyebrow}</p>
            <h2>{mentorT.topicsTitle}</h2>
            <div className="ai-chat-topic-list">
              {['JavaScript', 'React', 'Node.js', 'Express.js', 'MongoDB', 'HTML & CSS', 'MERN stack', 'DSA', 'Technical & HR'].map((topic) => (
                <span key={topic}>{topic}</span>
              ))}
            </div>
            <div className="ai-chat-guide-note">
              <strong>{mentorT.tipTitle}</strong>
              <p>{mentorT.tipDescription}</p>
            </div>
            <p className="ai-chat-local-note">{mentorT.historyNote}</p>
          </aside>
        </div>
      </section>
    </main>
  );
}
