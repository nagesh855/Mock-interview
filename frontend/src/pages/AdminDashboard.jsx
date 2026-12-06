import { Link } from 'react-router-dom';
import { useLanguage } from '../context/useLanguage';
import useTheme from '../hooks/useTheme';

export default function AdminDashboard() {
  useTheme('navy');

  const { t } = useLanguage();
  const adminT = t.adminPage;
  const capabilities = [
    { icon: '▦', title: adminT.localQuestions, value: adminT.localQuestionsValue, status: 'available' },
    { icon: '◎', title: adminT.localRubric, value: adminT.localRubricValue, status: 'available' },
    { icon: '✧', title: adminT.ai, value: adminT.aiValue, status: 'unavailable' },
    { icon: '◷', title: adminT.news, value: adminT.newsValue, status: 'unavailable' },
    { icon: '⚙', title: adminT.management, value: adminT.managementValue, status: 'unavailable' }
  ];

  return (
    <main className="dashboard-page admin-dashboard">
      <aside className="dashboard-sidebar admin-sidebar" aria-label="Admin dashboard navigation">
        <Link className="dashboard-brand" to="/">MI<span>·</span>Admin</Link>
        <span className="dashboard-side-label">{adminT.eyebrow}</span>
        <a className="dashboard-side-link active" href="#admin-overview">◈ {adminT.overview}</a>
        <a className="dashboard-side-link" href="#admin-capabilities">▦ {adminT.practice}</a>
        <Link className="dashboard-back-link" to="/">← {adminT.home}</Link>
      </aside>

      <section className="dashboard-main" id="admin-overview">
        <header className="dashboard-topbar">
          <div>
            <p className="dashboard-eyebrow">{adminT.eyebrow}</p>
            <h1>{adminT.title}</h1>
            <p>{adminT.subtitle}</p>
          </div>
          <span className="admin-role-badge">ADMIN ACCESS</span>
        </header>

        <div className="admin-welcome-panel">
          <div className="admin-welcome-mark">⌘</div>
          <div>
            <span className="dashboard-eyebrow">{adminT.overview}</span>
            <h2>{adminT.title}</h2>
            <p>{adminT.notice}</p>
          </div>
        </div>

        <section className="dashboard-panel admin-capabilities-panel" id="admin-capabilities">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">{adminT.practice}</p>
              <h2>{adminT.overview}</h2>
            </div>
            <Link className="btn btn-sm btn-primary" to="/#categories">{adminT.practice}</Link>
          </div>

          <div className="admin-capability-grid">
            {capabilities.map((capability) => (
              <article className={`admin-capability-card ${capability.status}`} key={capability.title}>
                <span className="admin-capability-icon" aria-hidden="true">{capability.icon}</span>
                <h3>{capability.title}</h3>
                <p>{capability.value}</p>
                <span className="admin-capability-status">
                  <span className="admin-status-dot"></span>
                  {capability.status === 'available' ? adminT.availableStatus : adminT.unavailableStatus}
                </span>
              </article>
            ))}
          </div>
        </section>

        <footer className="admin-dashboard-footer">
          <span>Mock Interview · Admin workspace</span>
          <Link to="/">{adminT.home}</Link>
        </footer>
      </section>
    </main>
  );
}
