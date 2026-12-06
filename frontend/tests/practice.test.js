import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES_DATA } from '../src/data/interviewData.js';
import { QUESTION_BANK } from '../src/data/initialQuestions.js';
import { createCertificateDownload } from '../src/services/certificates.js';
import {
  applyPracticeCompletionToProgress,
  evaluatePracticeAnswers,
  selectQuestionsForSession
} from '../src/services/practice.js';

test('offline bank covers every exam, language, and difficulty with distinct questions', () => {
  const ids = new Set(QUESTION_BANK.map((question) => question.id));
  assert.equal(ids.size, QUESTION_BANK.length);

  for (const [language, categories] of Object.entries(CATEGORIES_DATA)) {
    for (const category of categories) {
      for (const difficulty of ['easy', 'medium', 'hard']) {
        const questions = QUESTION_BANK.filter(
          (question) =>
            question.category === category.id &&
            question.language === language &&
            question.difficulty === difficulty
        );
        assert.ok(questions.length >= 20, `${category.id}/${language}/${difficulty} has too few questions`);
      }
    }
  }
});

test('session question selection stays within its exam, language, and requested level', () => {
  const session = {
    category: 'upsc',
    language: 'en',
    difficulty: 'hard',
    questionCount: '8'
  };
  const questions = selectQuestionsForSession(QUESTION_BANK, session, () => 0.5);

  assert.equal(questions.length, 8);
  assert.ok(questions.every(
    (question) =>
      question.category === session.category &&
      question.language === session.language &&
      question.difficulty === session.difficulty
  ));
});

test('medium and hard sessions can select their own questions for every exam', () => {
  for (const category of CATEGORIES_DATA.en) {
    for (const difficulty of ['medium', 'hard']) {
      const session = {
        category: category.id,
        language: 'en',
        difficulty,
        questionCount: '5'
      };
      const questions = selectQuestionsForSession(QUESTION_BANK, session, () => 0.5);

      assert.equal(questions.length, 5, `${category.id}/${difficulty} should have selectable questions`);
      assert.ok(questions.every(
        (question) =>
          question.category === session.category &&
          question.language === session.language &&
          question.difficulty === session.difficulty
      ));
    }
  }
});

test('session question selection recovers the saved question order', () => {
  const original = selectQuestionsForSession(QUESTION_BANK, {
    category: 'banking',
    language: 'te',
    difficulty: 'medium',
    questionCount: '3'
  });
  const recovered = selectQuestionsForSession(QUESTION_BANK, {
    category: 'banking',
    language: 'te',
    difficulty: 'medium',
    questionCount: '3',
    questionIds: original.map((question) => question.id)
  });

  assert.deepEqual(recovered.map((question) => question.id), original.map((question) => question.id));
});

test('all levels stay available while passing is tracked separately', () => {
  const questions = Array.from({ length: 5 }, (_, index) => ({ id: `q-${index}` }));
  const passingAnswers = Object.fromEntries(
    questions.map((question) => [
      question.id,
      'Introduction: I would assess facts first. For example, I would consult citizens and use evidence. In conclusion, I would review the result fairly while reporting measurable outcomes to everyone affected.'
    ])
  );
  const passingEvaluation = evaluatePracticeAnswers(questions, passingAnswers);
  const failingEvaluation = evaluatePracticeAnswers(questions, {});
  const session = { category: 'upsc', difficulty: 'easy' };

  assert.equal(passingEvaluation.score, 100);
  assert.equal(failingEvaluation.score, 0);
  const passingProgress = applyPracticeCompletionToProgress(null, session, passingEvaluation);
  const failingProgress = applyPracticeCompletionToProgress(null, session, failingEvaluation);
  assert.deepEqual(passingProgress.unlockedLevels, ['easy', 'medium', 'hard']);
  assert.deepEqual(failingProgress.unlockedLevels, ['easy', 'medium', 'hard']);
  assert.deepEqual(passingProgress.passedLevels, ['easy']);
  assert.deepEqual(failingProgress.passedLevels, []);
});

test('passing score threshold is applied at the actual score boundary', () => {
  const questions = Array.from({ length: 10 }, (_, index) => ({ id: `q-${index}`, language: 'en' }));
  const substantiveAnswer = Array(25).fill('response').join(' ');
  const answersBelow = Object.fromEntries(questions.map((question) => [question.id, 'short']));
  const answersBelowPassing = Object.fromEntries(
    questions.map((question, index) => [question.id, index < 3 ? substantiveAnswer : 'short'])
  );
  const answersPassing = Object.fromEntries(
    questions.map((question, index) => [question.id, index < 4 ? substantiveAnswer : 'short'])
  );

  assert.equal(evaluatePracticeAnswers(questions, answersBelow).score, 50);
  assert.equal(evaluatePracticeAnswers(questions, answersBelowPassing).score, 59);
  assert.equal(evaluatePracticeAnswers(questions, answersPassing).score, 62);
  assert.equal(
    applyPracticeCompletionToProgress(null, { category: 'upsc', difficulty: 'easy' },
      evaluatePracticeAnswers(questions, answersBelowPassing)).passedLevels.includes('easy'),
    false
  );
  assert.equal(
    applyPracticeCompletionToProgress(null, { category: 'upsc', difficulty: 'easy' },
      evaluatePracticeAnswers(questions, answersPassing)).passedLevels.includes('easy'),
    true
  );
});

test('certificate download safely includes the candidate name and practice disclaimer', () => {
  const download = createCertificateDownload({
    candidateName: '<Aspirant & Candidate>',
    category: 'upsc',
    difficulty: 'easy',
    score: 80,
    issuedAt: '2026-01-01T00:00:00.000Z',
    id: 'certificate-test'
  });
  const svg = decodeURIComponent(download.href.split(',')[1]);

  assert.equal(download.fileName, 'Aspirant-Candidate-upsc-easy-certificate.svg');
  assert.match(svg, /&lt;Aspirant &amp; Candidate&gt;/);
  assert.match(svg, /not an official examination credential/);
  assert.doesNotMatch(svg, /<Aspirant & Candidate>/);
});
