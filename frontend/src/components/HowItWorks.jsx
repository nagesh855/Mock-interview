import { useState } from 'react';
import { useLanguage } from '../context/useLanguage';

export default function HowItWorks({ onStartClick, onOpenHistory }) {
  const { howItWorks, t } = useLanguage();
  const hiwT = t.howItWorks;
  const [expandedStep, setExpandedStep] = useState(0);
  const stepDetails = [hiwT.cardDetail1, hiwT.cardDetail2, hiwT.cardDetail3];

  return (
    <section className="how-it-works-section" id="how-it-works">
      <div className="section-header">
        <span className="section-eyebrow">{hiwT.eyebrow}</span>
        <h2 className="section-heading">{hiwT.title}</h2>
        <p className="section-subtext">{hiwT.subtitle}</p>
      </div>

      <div className="steps-workflow-grid">
        {howItWorks.map((stepItem, index) => {
          const isExpanded = expandedStep === index;
          const detailsId = `workflow-step-details-${index}`;
          return (
            <article key={stepItem.step} className={`step-workflow-card ${isExpanded ? 'is-expanded' : ''}`}>
              <button
                type="button"
                className="step-card-toggle"
                aria-expanded={isExpanded}
                aria-controls={detailsId}
                onClick={() => setExpandedStep(isExpanded ? -1 : index)}
              >
                <span className="step-card-topbar">
                  <span className="step-num-badge">{stepItem.step}</span>
                  <span className="step-icon-wrap">{stepItem.icon}</span>
                </span>
                <span className="step-card-title">{stepItem.title}</span>
                <span className="step-card-desc">{stepItem.desc}</span>
                <span className="step-card-expand-hint">{isExpanded ? hiwT.closeStep : hiwT.openStep}</span>
              </button>
              {isExpanded && (
                <div className="step-card-details" id={detailsId}>
                  <p>{stepDetails[index]}</p>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={index === 2 ? onOpenHistory : onStartClick}
                  >
                    {index === 2 ? hiwT.reviewHistory : hiwT.openPractice}
                  </button>
                </div>
              )}
              <div className="step-indicator-line"></div>
            </article>
          );
        })}
      </div>

      <div className="workflow-cta-strip">
        <div className="cta-strip-text">
          <h3>{hiwT.ctaTitle}</h3>
          <p>{hiwT.ctaSubtext}</p>
        </div>
        <button type="button" className="btn btn-primary btn-large" onClick={onStartClick}>
          🚀 {hiwT.ctaBtn}
        </button>
      </div>
    </section>
  );
}
