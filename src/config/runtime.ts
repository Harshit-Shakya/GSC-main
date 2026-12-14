export const DEV_MODE = import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_BYPASS === 'true';
const configured = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const local = 'http://localhost:3001/api';
export const API_BASE_URL = import.meta.env.DEV
  ? configured || local
  : configured && (/^https:\/\//i.test(configured) || /^\/(?!\/)/.test(configured)) ? configured : '/api';
