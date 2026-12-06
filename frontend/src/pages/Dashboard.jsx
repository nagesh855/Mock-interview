import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/useLanguage';
import useTheme from '../hooks/useTheme';
import { getInterviewHistory } from '../services/db';
import { createCertificateDownload } from '../services/certificates';

export default function Dashboard() {
  useTheme('navy');

  const { user } = useAuth();
  const { t } = useLanguage();
  const dashboardT = t.dashboardPage;
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await getInterviewHistory(50));
      setError('');
    } catch (loadError) {
      console.error('Could not load aspirant dashboard history:', loadError);
      setError(dashboardT.error);
    } finally {
      setLoading(false);
    }
  }, [dashboardT.error]);

  useEffect(() => {
    let active = true;
    getInterviewHistory(50)
      .then((records) => {
        if (active) {
          setHistory(records);
          setError('');
        }
      })
      .catch((loadError) => {
        console.error('Could not load aspirant dashboard history:', loadError);
        if (active) setError(dashboardT.error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dashboardT.error]);

  const stats = useMemo(() => ({
    completed: history.filter((session) => session.status === 'completed').length,
    passed: history.filter((session) => session.status === 'completed' && session.passed).length,
    certificates: history.filter((session) => Boolean(session.certificate)).length
  }), [history]);

  return (
    <main className="dashboard-page aspirant-dashboard">
      <aside className="dashboard-sidebar" aria-label="Aspirant dashboard navigation">
        <Link className="dashboard-brand" to="/" aria-label="MockMate AI home">
          <img src="/mockmate-ai-logo.jpg" alt="" />
        </Link>
        <span className="dashboard-side-label">{dashboardT.eyebrow}</span>
        <a className="dashboard-side-link active" href="#aspirant-overview">◈ {dashboardT.title}</a>
        <a className="dashboard-side-link" href="#aspirant-history">◷ {dashboardT.recent}</a>
        <Link className="dashboard-side-link" to="/ai-assistant">✦ {dashboardT.mentorNav}</Link>
        <Link className="dashboard-side-link" to="/#categories">＋ {dashboardT.start}</Link>
        <Link className="dashboard-back-link" to="/">← {t.nav.home}</Link>
      </aside>

      <section className="dashboard-main" id="aspirant-overview">
        <header className="dashboard-topbar">
          <div>
            <p className="dashboard-eyebrow">{dashboardT.eyebrow}</p>
            <h1>{dashboardT.title}</h1>
            <p>{dashboardT.subtitle}</p>
          </div>
          <div className="dashboard-user-chip" aria-label={user?.full_name || user?.name || 'Aspirant'}>
            <span className="dashboard-user-avatar">{(user?.full_name || user?.name || 'A').charAt(0).toUpperCase()}</span>
            <span>{user?.full_name || user?.name || 'Aspirant'}</span>
          </div>
        </header>

        <div className="dashboard-local-notice" role="note">ⓘ {dashboardT.localNote}</div>

        <Link className="dashboard-ai-assistant-card" to="/ai-assistant">
          <span className="dashboard-ai-assistant-icon" aria-hidden="true">✦</span>
          <span className="dashboard-ai-assistant-copy">
            <span className="dashboard-eyebrow">{dashboardT.mentorNav}</span>
            <strong>{dashboardT.mentorTitle}</strong>
            <span>{dashboardT.mentorDescription}</span>
          </span>
          <span className="dashboard-ai-assistant-arrow" aria-hidden="true">→</span>
        </Link>

        {error && (
          <div className="dashboard-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setLoading(true);
                loadHistory();
              }}
            >
              {dashboardT.retry}
            </button>
          </div>
        )}

        <section className="dashboard-stat-grid" aria-label={dashboardT.title}>
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon">◷</span>
            <span className="dashboard-stat-value">{stats.completed}</span>
            <span className="dashboard-stat-label">{dashboardT.completed}</span>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon">✦</span>
            <span className="dashboard-stat-value">{stats.passed}</span>
            <span className="dashboard-stat-label">{dashboardT.passed}</span>
          </article>
          <article className="dashboard-stat-card">
            <span className="dashboard-stat-icon">▤</span>
            <span className="dashboard-stat-value">{stats.certificates}</span>
            <span className="dashboard-stat-label">{dashboardT.certificates}</span>
          </article>
        </section>

        <section className="dashboard-panel" id="aspirant-history">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">{dashboardT.localNote}</p>
              <h2>{dashboardT.recent}</h2>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              onClick={() => {
                setLoading(true);
                loadHistory();
              }}
              disabled={loading}
            >
              {dashboardT.refresh}
            </button>
          </div>

          {loading ? (
            <p className="dashboard-state">{dashboardT.loading}</p>
          ) : history.length === 0 ? (
            <div className="dashboard-empty-state">
              <span aria-hidden="true">📝</span>
              <h3>{dashboardT.empty}</h3>
              <p>{dashboardT.emptyHint}</p>
              <Link className="btn btn-primary" to="/#categories">{dashboardT.start}</Link>
            </div>
          ) : (
            <div className="dashboard-history-list">
              {history.map((session) => {
                const certificate = session.certificate
                  ? createCertificateDownload(session.certificate)
                  : null;
                const status = session.status === 'completed'
                  ? (session.passed ? dashboardT.passedStatus : dashboardT.completedStatus)
                  : dashboardT.inProgressStatus;

                return (
                  <article className="dashboard-history-row" key={session.id}>
                    <span className={`dashboard-history-mark ${session.passed ? 'is-passed' : ''}`} aria-hidden="true">
                      {session.passed ? '✓' : '◷'}
                    </span>
                    <div className="dashboard-history-info">
                      <strong>{session.category?.toUpperCase() || 'Practice'}</strong>
                      <span>
                        {session.difficulty || '—'} · {session.startedAt
                          ? new Date(session.startedAt).toLocaleDateString()
                          : '—'}
                      </span>
                    </div>
                    <span className={`dashboard-status-pill ${session.status === 'completed' ? 'is-completed' : ''}`}>
                      {status}
                    </span>
                    {typeof session.score === 'number' && (
                      <span className="dashboard-history-score">{dashboardT.score}: {session.score}/100</span>
                    )}
                    {certificate && (
                      <a className="btn btn-sm btn-outline" href={certificate.href} download={certificate.fileName}>
                        {dashboardT.certificate}
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
