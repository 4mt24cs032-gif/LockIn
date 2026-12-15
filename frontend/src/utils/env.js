/**
 * Centralised backend URL resolution for local development and deployment.
 *
 * Local development falls back to the Express server on port 5000.
 * In production, same-origin URLs are used by default so the app works behind
 * a reverse proxy. Set VITE_API_URL and VITE_SOCKET_URL in Vercel to point at
 * a separately hosted backend (for example Render or Railway).
 */

const DEV_API_URL = 'http://localhost:5000/api';
const DEV_SOCKET_URL = 'http://localhost:5000';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? DEV_API_URL : '/api');

// An empty string tells Socket.IO to connect to the current origin.
export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL === '/'
    ? ''
    : import.meta.env.VITE_SOCKET_URL ||
      (import.meta.env.DEV ? DEV_SOCKET_URL : '');

// Base URL for files served from the backend's /uploads directory.
export const ASSET_BASE_URL =
  SOCKET_URL || API_BASE_URL.replace(/\/api\/?$/, '');
