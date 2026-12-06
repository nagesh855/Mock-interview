import { useState } from 'react';
import { useLanguage } from '../context/useLanguage';
import { saveSessionCertificate } from '../services/db';
import { createCertificateDownload } from '../services/certificates';
import { evaluatePracticeAnswers, PASSING_SCORE } from '../services/practice';

export default function InterviewResultsModal({ session, questions, answers, onClose, onOpenHistory, onStartNew }) {
  const { t } = useLanguage();
  const [certificateName, setCertificateName] = useState(session?.certificate?.candidateName || '');
  const [certificateError, setCertificateError] = useState('');
  const resT = t.resultsModal || {
    title: 'Interview Performance & Practice Summary',
    subtitle: 'Transparent Local Practice Evaluation — Not AI Assessment',
    examTrack: 'Exam Track',
    difficulty: 'Difficulty',
    language: 'Language',
    durationTaken: 'Duration Taken',
    questionsAttempted: 'Questions Attempted',
    completionRate: 'Completion Rate',
    localEvaluationBanner: 'Notice on Practice Evaluation: The scores and metrics below are calculated locally in your browser using structured response analysis (response length, topic coverage, and Star method completeness). They do not represent AI-based automated scoring.',
    metricsTitle: 'Local Practice Rubric Metrics',
    metricCompleteness: 'Completeness & Length',
    metricCompletenessDesc: 'Percentage of questions answered with substantive elaboration (>30 words).',
    metricStructure: 'Structural Formulation',
    metricStructureDesc: 'Presence of structural indicators (intro, reason, evidence, conclusion).',
    metricDiscipline: 'Pacing & Discipline',
    metricDisciplineDesc: 'Ratio of allotted time utilized effectively per question.',
    overallScore: 'Practice Composite Score',
    passLabel: 'Level passed — next level unlocked.',
    failLabel: 'Level not passed. Try again to unlock the next level.',
    passingScoreText: 'Pass mark: {score}/100',
    certificateNameLabel: 'Name on certificate',
    btnDownloadCertificate: 'Download Certificate',
    certificateError: 'Could not save your certificate. Please try again.',
    reviewTitle: 'Question-by-Question Review',
    yourResponse: 'Your Response:',
    notAnswered: 'No answer was recorded for this question.',
    syllabusGuidance: 'Practice Guidance & Key Evaluation Points:',
    btnHome: 'Return to Home',
    btnHistory: 'View Interview History',
    btnNew: 'Start Another Interview'
  };

  const totalQuestions = questions?.length || 0;
  const evaluation = evaluatePracticeAnswers(questions || [], answers || {});
  const answeredCount = evaluation.answeredCount;
  const completionPercentage = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const completenessScore = evaluation.completenessScore;
  const structureScore = evaluation.structureScore;
  const compositeScore = session?.score ?? evaluation.score;
  const passed = session?.passed ?? compositeScore >= PASSING_SCORE;
  const certificate = session?.certificate
    ? { ...session.certificate, candidateName: certificateName.trim() || 'Practice Candidate' }
    : null;
  const certificateDownload = certificate ? createCertificateDownload(certificate) : null;

  const handleDownloadCertificate = () => {
    if (!certificate) return;
    setCertificateError('');
    saveSessionCertificate(session, certificate).catch((error) => {
      console.error('Could not save practice certificate details:', error);
      setCertificateError(resT.certificateError);
    });
  };

  const durationSec = session?.durationTakenSeconds || 0;
  const durationMin = Math.floor(durationSec / 60);
  const durationRemainingSec = durationSec % 60;
  const formattedDuration = `${durationMin}m ${durationRemainingSec}s`;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card results-modal-card">
        {/* Header */}
        <div className="modal-header">
          <div className="modal-header-title">
            <span className="modal-icon">🏆</span>
            <div>
              <h3>{resT.title}</h3>
              <p className="modal-subtitle">{resT.subtitle}</p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close dialog">
            ✕
          </button>
        </div>

        <div className="results-modal-body">
          {/* Transparent Local Notice */}
          <div className="local-evaluation-notice">
            <span className="notice-icon">ℹ️</span>
            <p>{resT.localEvaluationBanner}</p>
          </div>

          {/* Overview Grid */}
          <div className="results-overview-grid">
            <div className="overview-item">
              <span className="overview-label">{resT.examTrack}</span>
              <span className="overview-value highlight">🏛️ {session?.category?.toUpperCase()}</span>
            </div>
            <div className="overview-item">
              <span className="overview-label">{resT.difficulty}</span>
              <span className="overview-value">● {session?.difficulty}</span>
            </div>
            <div className="overview-item">
              <span className="overview-label">{resT.durationTaken}</span>
              <span className="overview-value">⏱️ {formattedDuration}</span>
            </div>
            <div className="overview-item">
              <span className="overview-label">{resT.questionsAttempted}</span>
              <span className="overview-value">
                ✓ {answeredCount} / {totalQuestions} ({completionPercentage}%)
              </span>
            </div>
          </div>

          <div className={`offline-notice-box ${passed ? 'practice-passed-notice' : 'practice-failed-notice'}`} role="status">
            <strong>{passed ? resT.passLabel : resT.failLabel}</strong>
            <p>{resT.passingScoreText.replace('{score}', PASSING_SCORE)}</p>
          </div>

          {/* Practice Scores & Rubric */}
          <div className="results-rubric-card">
            <div className="rubric-header">
              <div>
                <h4>{resT.metricsTitle}</h4>
                <p className="rubric-subtext">Deterministic evaluation of practice responsiveness</p>
              </div>
              <div className="composite-score-badge">
                <span className="score-num">{compositeScore}</span>
                <span className="score-denom">/100</span>
                <span className="score-title">{resT.overallScore}</span>
              </div>
            </div>

            {session?.certificate && (
              <div className="results-rubric-card certificate-download-card">
                <label className="option-label" htmlFor="certificate-name">
                  {resT.certificateNameLabel}
                </label>
                <input
                  id="certificate-name"
                  className="form-input"
                  value={certificateName}
                  onChange={(event) => setCertificateName(event.target.value)}
                  maxLength={100}
                />
                <p>{resT.certificateFileNote}</p>
                {certificateError && <p className="form-error-banner" role="alert">{certificateError}</p>}
                <a
                  className="btn btn-primary"
                  href={certificateDownload.href}
                  download={certificateDownload.fileName}
                  onClick={handleDownloadCertificate}
                >
                  🏅 {resT.btnDownloadCertificate}
                </a>
              </div>
            )}

            <div className="rubric-bars-grid">
              <div className="rubric-bar-item">
                <div className="bar-label-row">
                  <span>{resT.metricCompleteness}</span>
                  <span className="bar-val">{Math.round((completenessScore / 50) * 100)}%</span>
                </div>
                <div className="metric-progress-bar">
                  <div className="metric-progress-fill" style={{ width: `${Math.round((completenessScore / 50) * 100)}%` }}></div>
                </div>
                <span className="bar-sub">{resT.metricCompletenessDesc}</span>
              </div>

              <div className="rubric-bar-item">
                <div className="bar-label-row">
                  <span>{resT.metricStructure}</span>
                  <span className="bar-val">{Math.round((structureScore / 20) * 100)}%</span>
                </div>
                <div className="metric-progress-bar">
                  <div className="metric-progress-fill" style={{ width: `${Math.round((structureScore / 20) * 100)}%` }}></div>
                </div>
                <span className="bar-sub">{resT.metricStructureDesc}</span>
              </div>
            </div>
          </div>

          {/* Question-by-Question Review */}
          <div className="results-questions-review">
            <h4>{resT.reviewTitle}</h4>
            <div className="review-items-list">
              {questions?.map((q, idx) => {
                const ans = answers && answers[q.id] ? answers[q.id].trim() : '';
                return (
                  <div key={q.id} className="review-card">
                    <div className="review-card-header">
                      <span className="review-q-num">Q{idx + 1}</span>
                      <span className="review-q-tier">● {q.difficulty}</span>
                      <span className={`review-status-tag ${ans ? 'status-answered' : 'status-empty'}`}>
                        {ans ? '✓ Answered' : '○ Not Answered'}
                      </span>
                    </div>

                    <p className="review-question-text">{q.question}</p>

                    <div className="review-response-box">
                      <span className="box-tag">{resT.yourResponse}</span>
                      {ans ? (
                        <p className="response-content">{ans}</p>
                      ) : (
                        <p className="response-empty">{resT.notAnswered}</p>
                      )}
                    </div>

                    {q.explanation && (
                      <div className="review-guidance-box">
                        <span className="box-tag guidance-tag">{resT.syllabusGuidance}</span>
                        <p className="guidance-content">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="modal-footer results-footer">
          <button type="button" className="btn btn-outline" onClick={onOpenHistory}>
            📜 {resT.btnHistory}
          </button>
          <div className="footer-right-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {resT.btnHome}
            </button>
            <button type="button" className="btn btn-primary" onClick={onStartNew}>
              {resT.btnNew}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
