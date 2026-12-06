import { useLanguage } from '../context/useLanguage';
import { QUESTION_BANK } from '../data/initialQuestions';

export default function PracticeCategories({
  selectedCategory,
  onSelectCategory,
  selectedDifficulty,
  selectedDuration,
  selectedQuestionCount,
  questionBankReady,
  onRetryQuestionBank,
  onLaunchSession
}) {
  const { language, languages, categories, difficulties, durations, questionCounts, t } = useLanguage();
  const catT = t.categoriesSection;
  const currentDifficulty = difficulties.find((item) => item.id === selectedDifficulty) || difficulties[0];
  const currentDuration = durations.find((item) => item.id === selectedDuration) || durations[1];
  const currentQuestionCount = questionCounts.find((item) => item.id === selectedQuestionCount) || questionCounts[1];
  const currentLanguage = languages.find((item) => item.id === language) || languages[0];

  const startCategoryPractice = (category) => {
    onLaunchSession({
      category,
      difficulty: currentDifficulty,
      language: currentLanguage,
      duration: currentDuration,
      questionCount: currentQuestionCount,
      timestamp: new Date().toISOString()
    });
  };

  return (
    <section className="categories-section" id="categories">
      <div className="section-header">
        <span className="section-eyebrow">{catT.eyebrow}</span>
        <h2 className="section-heading">{catT.title}</h2>
        <p className="section-subtext">{catT.subtitle}</p>
      </div>

      <div className="practice-categories-grid">
        {categories.map((category) => {
          const isSelected = category.id === selectedCategory;
          const sampleQuestion = QUESTION_BANK.find(
            (question) =>
              question.category === category.id &&
              question.language === language &&
              question.difficulty === currentDifficulty.id
          );
          const detailsId = `practice-category-details-${category.id}`;

          return (
            <article key={category.id} className={`practice-cat-card ${isSelected ? 'is-selected' : ''}`}>
              <button
                type="button"
                className="practice-cat-card-trigger"
                aria-expanded={isSelected}
                onClick={() => onSelectCategory(category.id)}
              >
                <span className="cat-card-header">
                  <span className="cat-card-icon">{category.icon}</span>
                  <span className="cat-card-badge">{category.badge}</span>
                </span>
                <span className="cat-card-title">{category.name}</span>
                <span className="cat-card-subtitle">{category.fullName}</span>
                <span className="cat-card-description">{category.description}</span>
                <span className="cat-topics-list">
                  <span className="topics-heading">{catT.keyFocus}</span>
                  <span className="topic-tags-row">
                    {category.sampleTopics.map((topic) => (
                      <span key={topic} className="topic-chip">{topic}</span>
                    ))}
                  </span>
                </span>
                <span className="cat-card-open-hint">
                  {isSelected ? catT.openSelected : catT.openTrack}
                </span>
              </button>

              {isSelected && (
                <div className="practice-card-details" id={detailsId}>
                  <p className="practice-setup-summary">
                    {currentDifficulty.level} · {currentLanguage.nativeName} · {currentDuration.label} · {currentQuestionCount.label}
                  </p>
                  <div className="practice-card-sample">
                    <strong>{catT.sampleQuestion}</strong>
                    <p>{sampleQuestion?.question || catT.questionUnavailable}</p>
                    {sampleQuestion?.explanation && <small>{sampleQuestion.explanation}</small>}
                  </div>
                  {!questionBankReady ? (
                    <div className="practice-card-bank-notice" role="status">
                      <span>{catT.bankLoading}</span>
                      {onRetryQuestionBank && (
                        <button type="button" className="btn btn-sm btn-outline" onClick={onRetryQuestionBank}>
                          {catT.retry}
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary full-width"
                      onClick={() => startCategoryPractice(category)}
                    >
                      🚀 {catT.startPractice} {category.name}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
