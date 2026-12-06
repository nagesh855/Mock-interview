import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/useLanguage';
import { requestGeminiChat } from '../services/ai';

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

export default function AIAssistant() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const mentorT = t.aiAssistant;
  const storageKey = `mock-interview-ai-chat-${user?.id || 'student'}`;
  const [messages, setMessages] = useState(() => readHistory(storageKey));
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [retryRequest, setRetryRequest] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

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

  const requestReply = async (message, history, visibleMessages) => {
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
    } catch (requestError) {
      setError(requestError.message || mentorT.genericError);
      setRetryRequest({ message, history, visibleMessages });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const message = input.trim();
    if (!message || isLoading || retryRequest) return;

    const history = getConversationContext(messages);
    const nextMessages = [
      ...messages,
      { id: makeMessageId(), role: 'user', content: message }
    ].slice(-HISTORY_LIMIT);
    setMessages(nextMessages);
    persistHistory(nextMessages);
    setInput('');
    void requestReply(message, history, nextMessages);
  };

  const handleReset = () => {
    if (isLoading || !window.confirm(mentorT.resetConfirm)) return;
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
            disabled={isLoading || messages.length === 0}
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
                    onClick={() => void requestReply(
                      retryRequest.message,
                      retryRequest.history,
                      retryRequest.visibleMessages
                    )}
                  >
                    {mentorT.retry}
                  </button>
                )}
              </div>
            )}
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
                disabled={isLoading || Boolean(retryRequest)}
              />
              <div className="ai-chat-composer-footer">
                <span>{mentorT.privacyNote}</span>
                <div>
                  <span className="ai-chat-char-count">{input.length}/4000</span>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isLoading || Boolean(retryRequest) || !input.trim()}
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
