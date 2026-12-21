import '@fontsource-variable/ibm-plex-sans';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import { pageOf } from './pages.js';
import './styles.css';

// A built page arrives prerendered (scripts/prerender.mjs): React adopts that markup instead of drawing it again. A
// different screen's copy (the offline fallback, or vite preview's) is drawn over instead.
const root = document.getElementById('root');
const app = <StrictMode><App /></StrictMode>;
if (root.firstElementChild && root.dataset.page === (pageOf(window.location.pathname) ?? '')) hydrateRoot(root, app);
else createRoot(root).render(app);

// Offline support (public/sw.js). Not in dev, where files change on every save.
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
