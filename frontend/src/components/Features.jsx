import { useMemo, useState } from 'react';
import { useLanguage } from '../context/useLanguage';
import { QUESTION_BANK } from '../data/initialQuestions';
import { evaluatePracticeAnswers, PASSING_SCORE } from '../services/practice';

export default function Features({ onStartClick }) {
  const { language, features, t } = useLanguage();
  const featT = t.featuresSection;
  const [expandedFeature, setExpandedFeature] = useState(null);
  const [previewAnswer, setPreviewAnswer] = useState('');
  const previewQuestion = useMemo(
    () => QUESTION_BANK.find(
      (question) =>
        question.category === 'upsc' &&
        question.language === language &&
        question.difficulty === 'easy'
    ) || QUESTION_BANK[0],
    [language]
  );
  const previewEvaluation = evaluatePracticeAnswers(
    [previewQuestion],
    { [previewQuestion.id]: previewAnswer }
  );
  const featureStatuses = {
    offline: featT.readyBadge,
    questions: featT.readyBadge,
    evaluation: featT.localBadge,
    tracking: featT.localBadge,
    feedback: featT.localBadge,
    multilingual: featT.readyBadge
  };

  return (
    <section className="features-section" id="features">
      <div className="section-header">
        <span className="section-eyebrow">{featT.eyebrow}</span>
        <h2 className="section-heading">{featT.title}</h2>
        <p className="section-subtext">{featT.subtitle}</p>
      </div>

      <div className="features-grid">
        {features.map((feature) => {
          const isExpanded = expandedFeature === feature.id;
          const detailsId = `feature-details-${feature.id}`;

          return (
            <article key={feature.id} className={`feature-card ${isExpanded ? 'is-expanded' : ''}`}>
              <button
                type="button"
                className="feature-card-toggle"
                aria-expanded={isExpanded}
                aria-controls={detailsId}
                onClick={() => setExpandedFeature(isExpanded ? null : feature.id)}
              >
                <span className="feature-card-top">
                  <span className="feature-icon-wrapper"><span className="feature-icon">{feature.icon}</span></span>
                  <span className={`feature-status-pill ${feature.id === 'evaluation' ? 'pill-demo' : 'pill-active'}`}>
                    {featureStatuses[feature.id] || featT.localBadge}
                  </span>
                </span>
                <span className="feature-title">{feature.title}</span>
                <span className="feature-desc">{feature.description}</span>
                <span className="feature-expand-hint">{isExpanded ? featT.closeCard : featT.openCard}</span>
              </button>

              {isExpanded && (
                <div className="feature-card-details" id={detailsId}>
                  <p>{featT.cardDetails[feature.id]}</p>
                  {feature.id === 'offline' && (
                    <span className="feature-fact">
                      {QUESTION_BANK.length.toLocaleString()} {featT.localQuestions}
                    </span>
                  )}
                  {feature.id === 'questions' && (
                    <>
                      <p className="feature-sample-question">
                        <strong>{featT.samplePrompt}</strong>
                        <span>{previewQuestion.question}</span>
                      </p>
                      <button type="button" className="btn btn-sm btn-primary" onClick={onStartClick}>
                        {featT.startPractice}
                      </button>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      <section className="evaluation-demo-card" aria-labelledby="evaluation-preview-title">
        <div className="evaluation-demo-header">
          <div>
            <div className="demo-tag-row">
              <span className="badge-demo-highlight">{featT.localBadge}</span>
              <span className="badge-roadmap">{featT.noAiBadge}</span>
            </div>
            <h3 className="evaluation-demo-title" id="evaluation-preview-title">{featT.evalTitle}</h3>
            <p className="evaluation-demo-subtext">{featT.evalSubtext}</p>
          </div>
          <div className="overall-score-box" role="status" aria-live="polite">
            <span className="overall-score-number">{previewEvaluation.score}</span>
            <span className="overall-score-max">/100</span>
            <span className="overall-score-label">{featT.localScore}</span>
          </div>
        </div>

        <div className="evaluation-preview-prompt">
          <strong>{featT.samplePrompt}</strong>
          <p>{previewQuestion.question}</p>
        </div>
        <label className="option-label" htmlFor="evaluation-preview-answer">{featT.answerLabel}</label>
        <textarea
          id="evaluation-preview-answer"
          className="form-input evaluation-preview-input"
          rows={5}
          value={previewAnswer}
          onChange={(event) => setPreviewAnswer(event.target.value)}
          placeholder={featT.answerPlaceholder}
        />
        <div className="evaluation-metrics-grid">
          <div className="eval-metric-card">
            <div className="metric-header">
              <span className="metric-name">{featT.completionMetric}</span>
              <span className="metric-value">{previewEvaluation.completenessScore}/50</span>
            </div>
            <div className="metric-progress-bar">
              <div className="metric-progress-fill" style={{ width: `${previewEvaluation.completenessScore * 2}%` }}></div>
            </div>
          </div>
          <div className="eval-metric-card">
            <div className="metric-header">
              <span className="metric-name">{featT.depthMetric}</span>
              <span className="metric-value">{previewEvaluation.depthScore}/30</span>
            </div>
            <div className="metric-progress-bar">
              <div className="metric-progress-fill" style={{ width: `${Math.round((previewEvaluation.depthScore / 30) * 100)}%` }}></div>
            </div>
          </div>
          <div className="eval-metric-card">
            <div className="metric-header">
              <span className="metric-name">{featT.structureMetric}</span>
              <span className="metric-value">{previewEvaluation.structureScore}/20</span>
            </div>
            <div className="metric-progress-bar">
              <div className="metric-progress-fill" style={{ width: `${previewEvaluation.structureScore * 5}%` }}></div>
            </div>
          </div>
        </div>
        <div className="evaluation-disclaimer-bar" role="note">
          <span className="disclaimer-icon">ℹ️</span>
          <span>
            {previewEvaluation.score >= PASSING_SCORE && previewAnswer.trim()
              ? featT.previewPass
              : featT.previewNote}
          </span>
        </div>
      </section>
    </section>
  );
}
