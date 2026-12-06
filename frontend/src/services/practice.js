export const PASSING_SCORE = 60;
export const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'];

const STRUCTURE_MARKERS = {
  en: [
    /\b(introduction|firstly|to begin|my approach|in my view)\b/i,
    /\b(for example|for instance|because|evidence|therefore)\b/i,
    /\b(in conclusion|to conclude|finally|overall)\b/i
  ],
  te: [
    /(పరిచయం|మొదట|నా దృష్టిలో|నా విధానం)/,
    /(ఉదాహరణ|ఎందుకంటే|కాబట్టి|ఆధారంగా)/,
    /(ముగింపులో|చివరిగా|మొత్తంగా|సారాంశంగా)/
  ],
  hi: [
    /(परिचय|सबसे पहले|मेरे विचार में|मेरा दृष्टिकोण)/,
    /(उदाहरण|क्योंकि|इसलिए|साक्ष्य)/,
    /(निष्कर्ष|अंत में|कुल मिलाकर|अंततः)/
  ]
};

export function evaluatePracticeAnswers(questions, answers = {}) {
  const responses = questions.map((question) => ({
    question,
    text: (answers[question.id] || '').trim()
  }));
  const answeredCount = responses.filter(({ text }) => Boolean(text)).length;
  const substantiveCount = responses.filter(({ text }) => text.split(/\s+/).length >= 25).length;
  const structuredCount = responses.filter(({ question, text }) => {
    const markers = STRUCTURE_MARKERS[question.language || 'en'];
    return Boolean(text) && markers?.every((marker) => marker.test(text));
  }).length;
  const completenessScore = questions.length
    ? Math.round((answeredCount / questions.length) * 50)
    : 0;
  const depthScore = questions.length
    ? Math.round((substantiveCount / questions.length) * 30)
    : 0;
  const structureScore = questions.length
    ? Math.round((structuredCount / questions.length) * 20)
    : 0;

  return {
    answeredCount,
    completenessScore,
    depthScore,
    structureScore,
    score: Math.min(100, completenessScore + depthScore + structureScore)
  };
}

export function getNextDifficulty(difficulty) {
  const index = DIFFICULTY_LEVELS.indexOf(difficulty);
  return index >= 0 ? DIFFICULTY_LEVELS[index + 1] || null : null;
}

export function applyPracticeCompletionToProgress(progress, session, evaluation) {
  const current = progress || {
    id: session.category,
    category: session.category,
    completedSessions: 0,
    totalQuestions: 0,
    passedLevels: [],
    unlockedLevels: ['easy'],
    lastPracticedAt: null
  };
  const passedLevels = new Set(current.passedLevels || []);
  const unlockedLevels = new Set(current.unlockedLevels || ['easy']);
  const passed = evaluation.score >= PASSING_SCORE;

  if (passed) {
    passedLevels.add(session.difficulty);
    const nextLevel = getNextDifficulty(session.difficulty);
    if (nextLevel) unlockedLevels.add(nextLevel);
  }

  return {
    ...current,
    completedSessions: (current.completedSessions || 0) + 1,
    totalQuestions: (current.totalQuestions || 0) + evaluation.answeredCount,
    passedLevels: Array.from(passedLevels),
    unlockedLevels: Array.from(unlockedLevels),
    lastPracticedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function selectQuestionsForSession(questions, session, random = Math.random) {
  const available = questions.filter(
    (question) =>
      question.category === session.category &&
      question.language === session.language &&
      question.difficulty === session.difficulty
  );
  const requestedIds = session.questionIds || [];

  if (requestedIds.length) {
    const questionsById = new Map(available.map((question) => [question.id, question]));
    const savedSelection = requestedIds.map((id) => questionsById.get(id));
    if (savedSelection.every(Boolean)) return savedSelection;
  }

  const shuffled = [...available];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  const questionCount = Number.parseInt(session.questionCount, 10) || 5;
  return shuffled.slice(0, questionCount);
}

export function createCertificateRecord({ session, score, candidateName }) {
  const id = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return {
    id: `certificate-${id}`,
    sessionId: session.id,
    candidateName: candidateName?.trim() || 'Practice Candidate',
    category: session.category,
    difficulty: session.difficulty,
    language: session.language,
    score,
    issuedAt: new Date().toISOString()
  };
}
