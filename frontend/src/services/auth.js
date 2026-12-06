const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function postAuthRequest(endpoint, payload) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1/auth/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error('Unable to connect to the authentication service. Please try again when online.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The authentication service returned an invalid response.');
  }

  if (!response.ok) {
    const detail = Array.isArray(result.detail)
      ? result.detail.map((item) => item.msg).join(', ')
      : result.detail;
    throw new Error(detail || 'Authentication failed. Please try again.');
  }

  return result;
}

export function registerUser({ email, password, fullName }) {
  return postAuthRequest('register', {
    email,
    password,
    full_name: fullName
  });
}

export function loginUser({ email, password }) {
  return postAuthRequest('login', { email, password });
}

const TOKEN_KEY = 'mock_interview_access_token';
const USER_KEY = 'mock_interview_user';

export function saveStoredAuth(auth, rememberMe) {
  const targetStorage = rememberMe ? localStorage : sessionStorage;
  const otherStorage = rememberMe ? sessionStorage : localStorage;
  targetStorage.setItem(TOKEN_KEY, auth.access_token);
  targetStorage.setItem(USER_KEY, JSON.stringify(auth.user));
  otherStorage.removeItem(TOKEN_KEY);
  otherStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    const serializedUser = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return serializedUser ? JSON.parse(serializedUser) : null;
  } catch {
    return null;
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}
