export async function requestGeminiFeedback({ question, answer, category, difficulty, language }) {
  const response = await fetch('/api/v1/ai/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, answer, category, difficulty, language })
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.detail || `AI feedback request failed (HTTP ${response.status}).`);
  }
  if (typeof result.feedback !== 'string' || !result.feedback.trim()) {
    throw new Error('Gemini returned an invalid feedback response.');
  }

  return result.feedback;
}
