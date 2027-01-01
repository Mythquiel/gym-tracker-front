import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function redirectToLogin() {
  // AuthProvider checks the saved session on startup, including recovery pages.
  // Keep the reset link open even if that background session check fails, and do not reload the public pages.
  if (!['/login', '/register', '/forgot-password', '/reset-password'].includes(window.location.pathname.replace(/\/$/, ''))) {
    window.location.href = '/login';
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // A 401 from the login/register form means "wrong credentials", not "session expired": no refresh, no redirect
    // (the redirect reloads the page and would wipe the error message the form is about to show).
    const isCredentialCheck = /\/api\/auth\/(login|register)$/.test(originalRequest?.url ?? '');

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isCredentialCheck) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post(`${API_URL}/api/auth/refresh`, { refreshToken });
          localStorage.setItem('accessToken', data.accessToken);
          localStorage.setItem('refreshToken', data.refreshToken);
          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(originalRequest);
        } catch {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          redirectToLogin();
        }
      } else {
        redirectToLogin();
      }
    }

    return Promise.reject(error);
  }
);

export default api;
