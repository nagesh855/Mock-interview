const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function readGeminiResponse(response) {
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
    const error = new Error(detail || `AI request failed (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return result;
}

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

  return readGeminiResponse(response);
}

async function postGeminiFormRequest(path, formData, token) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/ai/${path}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData
    });
  } catch {
    throw new Error('Unable to connect to the AI service. Check your connection and retry.');
  }
  return readGeminiResponse(response);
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

export async function requestGeminiVoice({ audioBlob, history, language, durationSeconds, token }) {
  if (!token) throw new Error('Please sign in again to use the AI Interview Mentor.');
  const formData = new FormData();
  formData.append('audio', audioBlob, 'voice-message');
  formData.append('history', JSON.stringify(history));
  formData.append('language', language);
  formData.append('duration_seconds', String(durationSeconds));

  const result = await postGeminiFormRequest('voice', formData, token);
  if (
    typeof result.transcript !== 'string' ||
    !result.transcript.trim() ||
    typeof result.reply !== 'string' ||
    !result.reply.trim()
  ) {
    throw new Error('Gemini returned an invalid voice response.');
  }
  return { transcript: result.transcript.trim(), reply: result.reply.trim() };
}
