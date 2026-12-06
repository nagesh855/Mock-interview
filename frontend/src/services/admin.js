export async function adminRequest(token, path, { method = 'GET', body, signal } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  const options = { method, headers, signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api/v1${path}`, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error(
      'Unable to connect to the admin API. Check that the backend is running.',
      { cause: error }
    );
  }

  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const detail = Array.isArray(result?.detail)
      ? result.detail.map((item) => item.msg).join(', ')
      : result?.detail;
    throw new Error(detail || `Admin request failed (${response.status}).`);
  }
  return result;
}
