import { useEffect, useState } from 'react';
import { DESCRIPTIONS, NAV, PATHS, pageOf, titleOf } from './pages.js';
import { REPO } from './data.js';
import { Cases } from './Cases.jsx';
import { Review, ReviewerData } from './Review.jsx';
import { MedicineCheck } from './MedicineCheck.jsx';
import { About, Datasets, Limitations, Methodology, Overview, Results } from './Screens.jsx';

const THEME_KEY = 'govmed_theme'; // same key as public/theme.js
const STORED_KEYS = [THEME_KEY]; // everything this site writes to the browser (shown on /your-data)

function readTheme() {
  try { return localStorage.getItem(THEME_KEY) || 'system'; } catch { return 'system'; }
}

/** Light or dark follows the device unless you pick one; the choice is kept in this browser. */
export function applyTheme(choice) {
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111317' : '#F7F7F5');
}

function ThemeToggle() {
  const [choice, setChoice] = useState(readTheme);
  useEffect(() => {
    try { if (choice === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, choice); } catch { /* storage off: still apply */ }
    applyTheme(choice);
    if (choice !== 'system') return undefined;
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('system');
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [choice]);
  return (
    <div className="theme" role="radiogroup" aria-label="Theme">
      {[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([c, label]) => (
        <button key={c} type="button" role="radio" aria-checked={choice === c} onClick={() => setChoice(c)}>{label}</button>
      ))}
    </div>
  );
}

/** Every error shows a warning icon with its words, never colour alone. */
export function ErrorText({ title, children }) {
  return (
    <div role="alert" className="alert">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M12 3 2 21h20L12 3Z" strokeLinejoin="round" /><path d="M12 10v5M12 18v.01" strokeLinecap="round" />
      </svg>
      <div>{title && <strong>{title}. </strong>}{children}</div>
    </div>
  );
}

function NotFound() {
  return (
    <>
      <p className="num muted">404</p>
      <h1>There's nothing on this page</h1>
      <ErrorText title="Page not found">The address may be mistyped, or the page has moved. This site has no admin pages. Invited clinician reviewers sign in on the Clinician review page.</ErrorText>
      <Link to="/" className="btn btn-primary">Go to the overview</Link>
    </>
  );
}

function YourData() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const stored = STORED_KEYS.filter((k) => { try { return localStorage.getItem(k) != null; } catch { return false; } });
  const wipe = () => {
    if (!window.confirm('Delete everything this site keeps in this browser?')) return;
    try {
      STORED_KEYS.forEach((k) => localStorage.removeItem(k));
      applyTheme('system');
      setError(null);
      setStatus('Deleted. This site now keeps nothing in this browser; the theme follows your device again.');
    } catch {
      setStatus(null);
      setError('Your browser blocked access to its storage, so nothing could be deleted. Clear this site\'s data in your browser settings instead.');
    }
  };
  return (
    <div className="prose">
      <h1>Your data</h1>
      <p>The public site has no accounts, no analytics and no tracking. Reading results, Try a case, the Medicine check and the help box all work inside your browser and send nothing you type to a server.</p>
      <p>Your browser also keeps a copy of the site's own files (not your data) so it works offline; clearing this site's data in your browser settings removes it.</p>
      <p>The only thing it keeps about you is your theme choice (Light or Dark), in this browser's local storage under the name <code>{THEME_KEY}</code>. Choosing Auto removes it.</p>
      <p>Stored right now: <strong>{stored.length ? stored.join(', ') : 'nothing'}</strong>.</p>
      <button type="button" className="btn btn-danger" onClick={wipe}>Delete all GovBench data in this browser</button>
      {status && <p role="status" className="status">{status}</p>}
      {error && <ErrorText title="Could not delete">{error}</ErrorText>}
      <ReviewerData />
    </div>
  );
}

const SCREENS = { overview: Overview, medicine: MedicineCheck, cases: Cases, review: Review, results: Results, methodology: Methodology, datasets: Datasets, limitations: Limitations, about: About, data: YourData };

/** True while the browser says it has no connection. */
function useOffline() {
  const [off, setOff] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(!navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  return off;
}

function usePath() {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const on = () => setPath(window.location.pathname);
    window.addEventListener('popstate', on);
    window.addEventListener('govmed:navigate', on);
    return () => { window.removeEventListener('popstate', on); window.removeEventListener('govmed:navigate', on); };
  }, []);
  return path;
}

/** An in-site link: changes the address without reloading. */
export function Link({ to, children, ...rest }) {
  const go = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (to !== window.location.pathname) window.history.pushState(null, '', to);
    window.dispatchEvent(new Event('govmed:navigate'));
    const hash = to.split('#')[1];
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 0); else window.scrollTo(0, 0);
  };
  return <a href={to} onClick={go} {...rest}>{children}</a>;
}

export default function App() {
  const path = usePath();
  const page = pageOf(path);
  const [menuAt, setMenuAt] = useState(null); // the menu closes when the address changes
  const menu = menuAt === path;
  useEffect(() => {
    document.title = titleOf(path);
    document.querySelector('meta[name="description"]')?.setAttribute('content', DESCRIPTIONS[page] || 'This page does not exist on GovBench-Clinical.');
  }, [path, page]);
  const offline = useOffline();
  const Screen = page ? SCREENS[page] : NotFound;
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="top">
        <div className="bar">
          <Link to="/" className="brand"><img src="/favicon.svg" alt="" />GovBench-Clinical</Link>
          <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenuAt(menu ? null : path)}>{menu ? 'Close menu' : 'Open menu'}</button>
          <nav id="main-nav" aria-label="Main" className={`main${menu ? ' open' : ''}`}>
            {NAV.map(([key, label]) => (
              <Link key={key} to={PATHS[key]} aria-current={page === key ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      {offline && <p className="offline" role="status">You are offline. Everything on this site still works; the GitHub links need internet.</p>}
      <main id="content"><Screen /></main>
      <footer>
        <div className="bar">
          Research results only. Not medical advice: nothing here diagnoses, treats or answers medical questions.
          {' '}Works offline after your first visit. Source and data: <a href={REPO}>GitHub</a>. MIT licence.
        </div>
      </footer>
    </>
  );
}
