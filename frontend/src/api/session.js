export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  const cookie = document.cookie
    .split('; ')
    .find(item => item.startsWith('XSRF-TOKEN='));

  if (cookie && options.method) {
    headers.set(
      'X-XSRF-TOKEN',
      decodeURIComponent(cookie.slice('XSRF-TOKEN='.length))
    );
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  if (response.status === 401 || response.status === 419) {
    window.dispatchEvent(new Event('gym-session-expired'));
  }

  return response;
}