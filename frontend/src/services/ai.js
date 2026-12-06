const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function postGeminiRequest(path, payload, token) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/ai/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('Unable to connect to the AI service. Check your connection and retry.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The AI service returned an invalid response. Please retry.');
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your sign-in has expired. Sign out and sign in again.');
    }
    const detail = Array.isArray(result.detail)
      ? result.detail.map((item) => item.msg).join(', ')
      : result.detail;
    throw new Error(detail || `AI request failed (HTTP ${response.status}).`);
  }

  return result;
}

export async function requestGeminiFeedback({ question, answer, category, difficulty, language }) {
  const result = await postGeminiRequest('feedback', {
    question,
    answer,
    category,
    difficulty,
    language
  });
  if (typeof result.feedback !== 'string' || !result.feedback.trim()) {
    throw new Error('Gemini returned an invalid feedback response.');
  }
  return result.feedback;
}

export async function requestGeminiChat({ message, history, token }) {
  if (!token) throw new Error('Please sign in again to use the AI Interview Mentor.');
  const result = await postGeminiRequest('chat', { message, history }, token);
  if (typeof result.reply !== 'string' || !result.reply.trim()) {
    throw new Error('Gemini returned an invalid chat response.');
  }
  return result.reply;
}
