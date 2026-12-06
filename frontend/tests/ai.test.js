import assert from 'node:assert/strict';
import test from 'node:test';
import { requestGeminiFeedback } from '../src/services/ai.js';

test('Gemini feedback uses the backend proxy and returns its feedback', async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ feedback: 'Use a clearer example.' })
    };
  };

  try {
    const feedback = await requestGeminiFeedback({
      question: 'How would you serve the public?',
      answer: 'I would listen and act fairly.',
      category: 'upsc',
      difficulty: 'easy',
      language: 'en'
    });

    assert.equal(feedback, 'Use a clearer example.');
    assert.equal(request.url, '/api/v1/ai/feedback');
    assert.deepEqual(JSON.parse(request.options.body), {
      question: 'How would you serve the public?',
      answer: 'I would listen and act fairly.',
      category: 'upsc',
      difficulty: 'easy',
      language: 'en'
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Gemini feedback surfaces backend configuration errors', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    json: async () => ({ detail: 'Gemini is not configured.' })
  });

  try {
    await assert.rejects(
      requestGeminiFeedback({
        question: 'Question',
        answer: 'Answer',
        category: 'upsc',
        difficulty: 'easy',
        language: 'en'
      }),
      /Gemini is not configured/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
