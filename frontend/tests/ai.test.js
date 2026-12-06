import assert from 'node:assert/strict';
import test from 'node:test';
import { requestGeminiChat, requestGeminiFeedback } from '../src/services/ai.js';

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

test('Gemini chat sends conversation context and the student bearer token', async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ reply: 'A closure retains access to its lexical scope.' })
    };
  };

  try {
    const reply = await requestGeminiChat({
      message: 'Explain closures.',
      history: [{ role: 'user', content: 'I am learning JavaScript.' }],
      token: 'student-access-token'
    });

    assert.equal(reply, 'A closure retains access to its lexical scope.');
    assert.equal(request.url, '/api/v1/ai/chat');
    assert.equal(request.options.headers.Authorization, 'Bearer student-access-token');
    assert.deepEqual(JSON.parse(request.options.body), {
      message: 'Explain closures.',
      history: [{ role: 'user', content: 'I am learning JavaScript.' }]
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Gemini chat refuses to send without an authentication token', async () => {
  await assert.rejects(
    requestGeminiChat({ message: 'Hello', history: [], token: '' }),
    /Please sign in again/
  );
});
