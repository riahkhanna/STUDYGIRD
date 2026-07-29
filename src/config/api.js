// Centralized API Configuration for StudyGrid Frontend
// Automatically uses VITE_API_URL if defined (e.g. production Netlify environment),
// or defaults to empty string for local development Vite proxy.

const rawBaseUrl = import.meta.env.VITE_API_URL || '';
export const API_BASE = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;
