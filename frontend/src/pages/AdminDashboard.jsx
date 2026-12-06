import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/useLanguage';
import useTheme from '../hooks/useTheme';
import { adminRequest } from '../services/admin';

const DATA_REQUESTS = {
  users: [['users', '/admin/users']],
  practice: [['categories', '/admin/categories'], ['questions', '/admin/questions']],
  interviews: [['interviews', '/admin/interviews']],
  games: [['games', '/admin/games'], ['categories', '/admin/categories']],
  site: [['faqs', '/faqs/all'], ['testimonials', '/testimonials/all'], ['messages', '/contact/']]
};

const TABS = [
  ['overview', 'Overview'],
  ['users', 'Users'],
  ['practice', 'Practice content'],
  ['interviews', 'Interviews'],
  ['games', 'Games'],
  ['site', 'Site content']
];

const emptyCategory = () => ({ name: '', slug: '', description: '', icon: '', is_active: true });
const emptyQuestion = () => ({
  category_id: '',
  level: 'easy',
  text: '',
  expected_points: '',
  sample_answer: '',
  order_num: 1
});
const emptyGame = () => ({
  title: '',
  game_type: 'quiz',
  category_id: '',
  config_json: '{"questions":[]}',
  xp_reward: 50,
  is_active: true
});
const emptyFaq = () => ({
  question: '',
  answer: '',
  category: 'General',
  order_num: 1,
  is_active: true
});

export default function AdminDashboard() {
  useTheme('navy');

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const adminT = t.adminPage;
  const [section, setSection] = useState('overview');
  const [stats, setStats] = useState(null);
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [questionForm, setQuestionForm] = useState(emptyQuestion);
  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [gameForm, setGameForm] = useState(emptyGame);
  const [editingGameId, setEditingGameId] = useState(null);
  const [faqForm, setFaqForm] = useState(emptyFaq);
  const [editingFaqId, setEditingFaqId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const requests = section === 'overview'
      ? [['stats', '/admin/stats']]
      : (DATA_REQUESTS[section] || []);

    Promise.all(requests.map(async ([key, path]) => [
      key,
      await adminRequest(user?.token || '', path, { signal: controller.signal })
    ]))
      .then((entries) => {
        if (!controller.signal.aborted) {
          const result = Object.fromEntries(entries);
          if (result.stats) setStats(result.stats);
          setData((current) => ({ ...current, ...result }));
          setError('');
        }
      })
      .catch((loadError) => {
        if (loadError.name !== 'AbortError' && !controller.signal.aborted) {
          console.error('Could not load admin control-panel data:', loadError);
          setError(loadError.message || 'Could not load this admin section.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [section, refreshKey, user?.token]);

  const navigateTo = (nextSection) => {
    setSection(nextSection);
    setLoading(true);
    setError('');
    setNotice('');
  };

  const refresh = () => {
    setLoading(true);
    setError('');
    setNotice('');
    setRefreshKey((key) => key + 1);
  };

  const mutate = async (path, method, body, successMessage) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminRequest(user?.token || '', path, { method, body });
      setNotice(successMessage);
      setRefreshKey((key) => key + 1);
      return true;
    } catch (saveError) {
      console.error('Admin change failed:', saveError);
      setError(saveError.message || 'The change could not be saved.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const categories = data.categories || [];
  const categoryName = (categoryId) =>
    categories.find((category) => category.id === categoryId)?.name || 'Unknown category';

  const saveCategory = async (event) => {
    event.preventDefault();
    const method = editingCategoryId ? 'PUT' : 'POST';
    const path = editingCategoryId
      ? `/admin/categories/${editingCategoryId}`
      : '/admin/categories';
    const saved = await mutate(path, method, categoryForm, 'Category saved.');
    if (saved) {
      setCategoryForm(emptyCategory());
      setEditingCategoryId(null);
    }
  };

  const saveQuestion = async (event) => {
    event.preventDefault();
    const payload = { ...questionForm, category_id: Number(questionForm.category_id) };
    const method = editingQuestionId ? 'PUT' : 'POST';
    const path = editingQuestionId ? `/admin/questions/${editingQuestionId}` : '/admin/questions';
    const saved = await mutate(path, method, payload, 'Question saved.');
    if (saved) {
      setQuestionForm(emptyQuestion());
      setEditingQuestionId(null);
    }
  };

  const saveGame = async (event) => {
    event.preventDefault();
    let config;
    try {
      config = JSON.parse(gameForm.config_json);
    } catch {
      setError('Game configuration must be valid JSON.');
      return;
    }
    const payload = {
      ...gameForm,
      category_id: gameForm.category_id ? Number(gameForm.category_id) : null,
      config_json: JSON.stringify(config),
      xp_reward: Number(gameForm.xp_reward)
    };
    const method = editingGameId ? 'PUT' : 'POST';
    const path = editingGameId ? `/admin/games/${editingGameId}` : '/admin/games';
    const saved = await mutate(path, method, payload, 'Game saved.');
    if (saved) {
      setGameForm(emptyGame());
      setEditingGameId(null);
    }
  };

  const saveFaq = async (event) => {
    event.preventDefault();
    const payload = { ...faqForm, order_num: Number(faqForm.order_num) };
    const method = editingFaqId ? 'PUT' : 'POST';
    const path = editingFaqId ? `/faqs/${editingFaqId}` : '/faqs/';
    const saved = await mutate(path, method, payload, 'FAQ saved.');
    if (saved) {
      setFaqForm(emptyFaq());
      setEditingFaqId(null);
    }
  };

  const statCards = stats ? [
    { label: 'Users', value: stats.total_users },
    { label: 'Students', value: stats.students_count },
    { label: 'Categories', value: stats.total_categories },
    { label: 'Questions', value: stats.total_questions },
    { label: 'Interviews', value: stats.total_interviews },
    { label: 'Completed interviews', value: stats.completed_interviews },
    { label: 'Certificates', value: stats.total_certificates_issued },
    { label: 'Pass rate', value: `${stats.pass_rate_percentage}%` }
  ] : [];

  return (
    <main className="dashboard-page admin-dashboard">
      <aside className="dashboard-sidebar admin-sidebar" aria-label="Admin dashboard navigation">
        <Link className="dashboard-brand" to="/" aria-label="MockMate AI home">
          <img src="/mockmate-ai-logo.jpg" alt="" />
        </Link>
        <span className="dashboard-side-label">{adminT.eyebrow}</span>
        {TABS.map(([id, label]) => (
          <button
            type="button"
            className={`dashboard-side-link ${section === id ? 'active' : ''}`}
            key={id}
            onClick={() => navigateTo(id)}
          >
            {label}
          </button>
        ))}
        <Link className="dashboard-back-link" to="/">← {adminT.home}</Link>
      </aside>

      <section className="dashboard-main" id="admin-overview">
        <header className="dashboard-topbar">
          <div>
            <p className="dashboard-eyebrow">{adminT.eyebrow}</p>
            <h1>{adminT.title}</h1>
            <p>{adminT.subtitle}</p>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-role-badge">ADMIN ACCESS</span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                logout();
                navigate('/admin/login', { replace: true });
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        {notice && <div className="admin-notice" role="status">{notice}</div>}
        {error && <div className="dashboard-error" role="alert">{error}</div>}

        <section className="dashboard-panel admin-workspace">
          <div className="dashboard-panel-heading">
            <div>
              <p className="dashboard-eyebrow">{adminT.overview}</p>
              <h2>{TABS.find(([id]) => id === section)?.[1]}</h2>
            </div>
            <button type="button" className="btn btn-sm btn-outline" onClick={refresh} disabled={loading || saving}>
              {loading ? 'Loading…' : 'Refresh'}
            </button>
          </div>

          {loading ? (
            <p className="dashboard-state" role="status">Loading admin data…</p>
          ) : section === 'overview' ? (
            <>
              <p className="admin-section-note">{adminT.notice}</p>
              <div className="dashboard-stat-grid">
                {statCards.map(({ label, value }) => (
                  <article className="dashboard-stat-card" key={label}>
                    <span className="dashboard-stat-icon" aria-hidden="true">◈</span>
                    <span className="dashboard-stat-value">{value}</span>
                    <span className="dashboard-stat-label">{label}</span>
                  </article>
                ))}
              </div>
              <div className="admin-quick-links">
                {TABS.filter(([id]) => id !== 'overview').map(([id, label]) => (
                  <button type="button" className="btn btn-outline" key={id} onClick={() => navigateTo(id)}>
                    Manage {label}
                  </button>
                ))}
              </div>
            </>
          ) : section === 'users' ? (
            <section aria-label="User accounts">
              <p className="admin-section-note">Promote or demote users and disable or restore account access. Your own admin account is protected.</p>
              <div className="admin-record-list">
                {(data.users || []).map((account) => (
                  <article className="admin-record" key={account.id}>
                    <div className="admin-record-main">
                      <strong>{account.full_name}</strong>
                      <span>{account.email}</span>
                      <small>{account.role} · {account.is_active ? 'Active' : 'Inactive'} · XP {account.xp}</small>
                    </div>
                    <div className="admin-record-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        disabled={saving || account.id === user?.id}
                        onClick={() => mutate(
                          `/admin/users/${account.id}`,
                          'PUT',
                          { role: account.role === 'admin' ? 'student' : 'admin' },
                          `${account.full_name}'s role updated.`
                        )}
                      >
                        {account.role === 'admin' ? 'Make student' : 'Make admin'}
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${account.is_active ? 'btn-outline' : 'btn-primary'}`}
                        disabled={saving || account.id === user?.id}
                        onClick={() => mutate(
                          `/admin/users/${account.id}`,
                          'PUT',
                          { is_active: !account.is_active },
                          `${account.full_name}'s access updated.`
                        )}
                      >
                        {account.is_active ? 'Deactivate' : 'Reactivate'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : section === 'practice' ? (
            <div className="admin-manager-grid">
              <section className="admin-manager-panel">
                <h3>{editingCategoryId ? 'Edit category' : 'Add category'}</h3>
                <form className="admin-form" onSubmit={saveCategory}>
                  <label>Name<input required value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} /></label>
                  <label>Slug<input required disabled={Boolean(editingCategoryId)} value={categoryForm.slug} onChange={(event) => setCategoryForm({ ...categoryForm, slug: event.target.value })} /></label>
                  <label>Description<textarea value={categoryForm.description || ''} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} /></label>
                  <label>Icon<input value={categoryForm.icon || ''} onChange={(event) => setCategoryForm({ ...categoryForm, icon: event.target.value })} /></label>
                  <label className="admin-checkbox"><input type="checkbox" checked={categoryForm.is_active} onChange={(event) => setCategoryForm({ ...categoryForm, is_active: event.target.checked })} /> Active</label>
                  <div className="admin-form-actions">
                    <button className="btn btn-primary" disabled={saving}>{editingCategoryId ? 'Save category' : 'Add category'}</button>
                    {editingCategoryId && <button type="button" className="btn btn-outline" onClick={() => { setEditingCategoryId(null); setCategoryForm(emptyCategory()); }}>Cancel</button>}
                  </div>
                </form>
                <div className="admin-record-list">
                  {categories.map((category) => (
                    <article className="admin-record" key={category.id}>
                      <div className="admin-record-main">
                        <strong>{category.icon} {category.name}</strong>
                        <span>{category.slug} · {category.is_active ? 'Active' : 'Inactive'}</span>
                      </div>
                      <div className="admin-record-actions">
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => { setEditingCategoryId(category.id); setCategoryForm({ ...category }); }}>Edit</button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={saving}
                          onClick={() => mutate(`/admin/categories/${category.id}`, category.is_active ? 'DELETE' : 'PUT', category.is_active ? undefined : { is_active: true }, 'Category status updated.')}
                        >
                          {category.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="admin-manager-panel">
                <h3>{editingQuestionId ? 'Edit question' : 'Add interview question'}</h3>
                <p className="admin-section-note">These questions are stored in the backend catalog. The offline browser question bank remains locally seeded.</p>
                <form className="admin-form" onSubmit={saveQuestion}>
                  <label>Category<select required value={questionForm.category_id} onChange={(event) => setQuestionForm({ ...questionForm, category_id: event.target.value })}><option value="">Select category</option>{categories.filter((category) => category.is_active).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                  <label>Level<select value={questionForm.level} onChange={(event) => setQuestionForm({ ...questionForm, level: event.target.value })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
                  <label>Question<textarea required value={questionForm.text} onChange={(event) => setQuestionForm({ ...questionForm, text: event.target.value })} /></label>
                  <label>Expected points<textarea value={questionForm.expected_points || ''} onChange={(event) => setQuestionForm({ ...questionForm, expected_points: event.target.value })} /></label>
                  <label>Sample answer<textarea value={questionForm.sample_answer || ''} onChange={(event) => setQuestionForm({ ...questionForm, sample_answer: event.target.value })} /></label>
                  <label>Order<input type="number" min="1" value={questionForm.order_num} onChange={(event) => setQuestionForm({ ...questionForm, order_num: Number(event.target.value) })} /></label>
                  <div className="admin-form-actions">
                    <button className="btn btn-primary" disabled={saving || categories.length === 0}>{editingQuestionId ? 'Save question' : 'Add question'}</button>
                    {editingQuestionId && <button type="button" className="btn btn-outline" onClick={() => { setEditingQuestionId(null); setQuestionForm(emptyQuestion()); }}>Cancel</button>}
                  </div>
                </form>
                <div className="admin-record-list">
                  {(data.questions || []).map((question) => (
                    <article className="admin-record" key={question.id}>
                      <div className="admin-record-main">
                        <strong>{question.text}</strong>
                        <span>{categoryName(question.category_id)} · {question.level} · order {question.order_num}</span>
                      </div>
                      <div className="admin-record-actions">
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => { setEditingQuestionId(question.id); setQuestionForm({ ...question, category_id: String(question.category_id) }); }}>Edit</button>
                        <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => { if (window.confirm('Delete this question? Existing answer records will be retained.')) mutate(`/admin/questions/${question.id}`, 'DELETE', undefined, 'Question deleted.'); }}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          ) : section === 'interviews' ? (
            <section aria-label="Interview sessions">
              <p className="admin-section-note">Read-only session history and scores. Student answers are not displayed in this overview.</p>
              <div className="admin-record-list">
                {(data.interviews || []).map((session) => (
                  <article className="admin-record" key={session.id}>
                    <div className="admin-record-main">
                      <strong>{session.user_name} · {session.category_name || 'Uncategorized'}</strong>
                      <span>{session.user_email} · {session.level} · {session.interview_type}</span>
                      <small>{new Date(session.started_at).toLocaleString()} · {session.status}</small>
                    </div>
                    <span className="admin-score">{session.score === null ? 'No score' : `${session.score}/100`}</span>
                  </article>
                ))}
                {data.interviews?.length === 0 && <p className="dashboard-state">No interview sessions yet.</p>}
              </div>
            </section>
          ) : section === 'games' ? (
            <div className="admin-manager-grid">
              <section className="admin-manager-panel">
                <h3>{editingGameId ? 'Edit game' : 'Add game'}</h3>
                <form className="admin-form" onSubmit={saveGame}>
                  <label>Title<input required minLength="3" value={gameForm.title} onChange={(event) => setGameForm({ ...gameForm, title: event.target.value })} /></label>
                  <label>Type<select value={gameForm.game_type} onChange={(event) => setGameForm({ ...gameForm, game_type: event.target.value })}><option value="quiz">Quiz</option><option value="puzzle">Puzzle</option><option value="chess">Chess</option></select></label>
                  <label>Category<select value={gameForm.category_id} onChange={(event) => setGameForm({ ...gameForm, category_id: event.target.value })}><option value="">All categories</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                  <label>XP reward<input type="number" min="10" max="500" value={gameForm.xp_reward} onChange={(event) => setGameForm({ ...gameForm, xp_reward: Number(event.target.value) })} /></label>
                  <label>Configuration JSON<textarea required value={gameForm.config_json} onChange={(event) => setGameForm({ ...gameForm, config_json: event.target.value })} /></label>
                  <label className="admin-checkbox"><input type="checkbox" checked={gameForm.is_active} onChange={(event) => setGameForm({ ...gameForm, is_active: event.target.checked })} /> Active</label>
                  <div className="admin-form-actions">
                    <button className="btn btn-primary" disabled={saving}>{editingGameId ? 'Save game' : 'Add game'}</button>
                    {editingGameId && <button type="button" className="btn btn-outline" onClick={() => { setEditingGameId(null); setGameForm(emptyGame()); }}>Cancel</button>}
                  </div>
                </form>
              </section>
              <section className="admin-manager-panel">
                <h3>Games and challenges</h3>
                <div className="admin-record-list">
                  {(data.games || []).map((game) => (
                    <article className="admin-record" key={game.id}>
                      <div className="admin-record-main">
                        <strong>{game.title}</strong>
                        <span>{game.game_type} · {game.xp_reward} XP · {game.is_active ? 'Active' : 'Inactive'}</span>
                      </div>
                      <div className="admin-record-actions">
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => { setEditingGameId(game.id); setGameForm({ ...game, category_id: game.category_id ? String(game.category_id) : '', config_json: JSON.stringify(JSON.parse(game.config_json), null, 2) }); }}>Edit</button>
                        <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => mutate(`/admin/games/${game.id}`, 'PUT', { is_active: !game.is_active }, 'Game status updated.')}>{game.is_active ? 'Deactivate' : 'Reactivate'}</button>
                      </div>
                    </article>
                  ))}
                  {data.games?.length === 0 && <p className="dashboard-state">No games configured yet.</p>}
                </div>
              </section>
            </div>
          ) : (
            <div className="admin-manager-grid">
              <section className="admin-manager-panel">
                <h3>{editingFaqId ? 'Edit FAQ' : 'Add FAQ'}</h3>
                <form className="admin-form" onSubmit={saveFaq}>
                  <label>Question<input required value={faqForm.question} onChange={(event) => setFaqForm({ ...faqForm, question: event.target.value })} /></label>
                  <label>Answer<textarea required value={faqForm.answer} onChange={(event) => setFaqForm({ ...faqForm, answer: event.target.value })} /></label>
                  <label>Category<input value={faqForm.category} onChange={(event) => setFaqForm({ ...faqForm, category: event.target.value })} /></label>
                  <label>Order<input type="number" min="1" value={faqForm.order_num} onChange={(event) => setFaqForm({ ...faqForm, order_num: Number(event.target.value) })} /></label>
                  <label className="admin-checkbox"><input type="checkbox" checked={faqForm.is_active} onChange={(event) => setFaqForm({ ...faqForm, is_active: event.target.checked })} /> Active</label>
                  <div className="admin-form-actions">
                    <button className="btn btn-primary" disabled={saving}>{editingFaqId ? 'Save FAQ' : 'Add FAQ'}</button>
                    {editingFaqId && <button type="button" className="btn btn-outline" onClick={() => { setEditingFaqId(null); setFaqForm(emptyFaq()); }}>Cancel</button>}
                  </div>
                </form>
                <h3>FAQs</h3>
                <div className="admin-record-list">
                  {(data.faqs || []).map((faq) => (
                    <article className="admin-record" key={faq.id}>
                      <div className="admin-record-main">
                        <strong>{faq.question}</strong>
                        <span>{faq.category} · {faq.is_active ? 'Published' : 'Hidden'}</span>
                      </div>
                      <div className="admin-record-actions">
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => { setEditingFaqId(faq.id); setFaqForm({ ...faq }); }}>Edit</button>
                        <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => mutate(`/faqs/${faq.id}`, 'PUT', { is_active: !faq.is_active }, 'FAQ visibility updated.')}>{faq.is_active ? 'Hide' : 'Publish'}</button>
                        <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => { if (window.confirm('Delete this FAQ?')) mutate(`/faqs/${faq.id}`, 'DELETE', undefined, 'FAQ deleted.'); }}>Delete</button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="admin-manager-panel">
                <h3>Testimonials</h3>
                <div className="admin-record-list">
                  {(data.testimonials || []).map((testimonial) => (
                    <article className="admin-record" key={testimonial.id}>
                      <div className="admin-record-main">
                        <strong>{testimonial.user_name} · {testimonial.rating}/5</strong>
                        <span>{testimonial.exam_cleared || 'Candidate'}</span>
                        <p>{testimonial.content}</p>
                        <small>{testimonial.is_approved ? 'Published' : 'Awaiting approval'}</small>
                      </div>
                      <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => mutate(`/testimonials/${testimonial.id}/approve?approve=${!testimonial.is_approved}`, 'PUT', undefined, 'Testimonial approval updated.')}>{testimonial.is_approved ? 'Unpublish' : 'Approve'}</button>
                    </article>
                  ))}
                  {data.testimonials?.length === 0 && <p className="dashboard-state">No testimonials submitted.</p>}
                </div>
                <h3>Contact messages</h3>
                <div className="admin-record-list">
                  {(data.messages || []).map((message) => (
                    <article className="admin-record" key={message.id}>
                      <div className="admin-record-main">
                        <strong>{message.subject} · {message.is_read ? 'Read' : 'Unread'}</strong>
                        <span>{message.name} · {message.email}</span>
                        <p>{message.message}</p>
                      </div>
                      {!message.is_read && <button type="button" className="btn btn-sm btn-outline" disabled={saving} onClick={() => mutate(`/contact/${message.id}/read`, 'PUT', undefined, 'Message marked as read.')}>Mark read</button>}
                    </article>
                  ))}
                  {data.messages?.length === 0 && <p className="dashboard-state">No contact messages.</p>}
                </div>
              </section>
            </div>
          )}
        </section>

        <footer className="admin-dashboard-footer">
          <span>Mock Interview · Admin workspace</span>
          <Link to="/">Back to public site</Link>
        </footer>
      </section>
    </main>
  );
}
