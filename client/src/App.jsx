import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { DESCRIPTIONS, NAV, PATHS, pageOf, titleOf } from './pages.js';
import { Logo } from './Art.jsx';
import { Governance } from './Pipeline.jsx';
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

const never = () => () => {};
/** False while React adopts the prerendered page (scripts/prerender.mjs), true from the next render on. Anything read
 * from this browser (stored theme, offline, ?id=) waits for it, so the first render matches the prerendered HTML. */
export function useHydrated() {
  return useSyncExternalStore(never, () => true, () => false);
}

/** Light or dark follows the device unless you pick one; the choice is kept in this browser. */
export function applyTheme(choice) {
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B1324' : '#F5F8FC');
}

function ThemeToggle() {
  const [choice, setChoice] = useState(readTheme);
  const shown = useHydrated() ? choice : 'system';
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
    <div className="theme-switch" role="radiogroup" aria-label="Theme">
      {[['system', 'Auto', 'M12 3a9 9 0 1 0 0 18V3Z'], ['light', 'Light', 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4'],
        ['dark', 'Dark', 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z']].map(([c, label, d]) => (
        <button key={c} type="button" role="radio" aria-checked={shown === c} aria-label={label} title={label} onClick={() => setChoice(c)}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill={c === 'system' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {c === 'system' && <circle cx="12" cy="12" r="9" fill="none" />}<path d={d} />
          </svg>
        </button>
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
    <div className="prose">
      <p className="num muted">404</p>
      <h1>There's nothing on this page</h1>
      <ErrorText title="Page not found">The address may be mistyped, or the page has moved. This site has no admin pages. Invited clinician reviewers sign in on the Clinician review page.</ErrorText>
      <Link to="/" className="btn btn-primary">Go to the home page</Link>
    </div>
  );
}

function YourData() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null);
  const hydrated = useHydrated();
  const stored = hydrated ? STORED_KEYS.filter((k) => { try { return localStorage.getItem(k) != null; } catch { return false; } }) : [];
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
      <p>The public site has no accounts, no analytics and no tracking. Reading results, the Case explorer, the Medicine safety check and the help box all work inside your browser and send nothing you type to a server.</p>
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

const SCREENS = { overview: Overview, governance: Governance, medicine: MedicineCheck, cases: Cases, review: Review, results: Results, methodology: Methodology, datasets: Datasets, limitations: Limitations, about: About, data: YourData };

/** True while the browser says it has no connection. */
function useOffline() {
  const [off, setOff] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(!navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  return useHydrated() && off;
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
    document.documentElement.classList.add('navigated'); // page transitions only after the first screen
    if (to !== window.location.pathname) window.history.pushState(null, '', to);
    window.dispatchEvent(new Event('govmed:navigate'));
    const hash = to.split('#')[1];
    if (hash) setTimeout(() => document.getElementById(hash)?.scrollIntoView(), 0); else window.scrollTo(0, 0);
  };
  return <a href={to} onClick={go} {...rest}>{children}</a>;
}

/** A menu group that opens as a dropdown (a disclosure button and a list of links). */
function NavGroup({ group, page, path }) {
  const [openAt, setOpenAt] = useState(null); // closes when the address changes
  const open = openAt === path;
  const ref = useRef(null);
  const current = group.items.some(([k]) => k === page);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!ref.current?.contains(e.target)) setOpenAt(null); };
    const esc = (e) => { if (e.key === 'Escape') { setOpenAt(null); ref.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const id = `dd-${group.label.toLowerCase()}`;
  return (
    <div className={`dd${open ? ' open' : ''}`} ref={ref} onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget)) setOpenAt(null); }}>
      <button type="button" className={`nav-item${current ? ' current' : ''}`} aria-expanded={open} aria-controls={id} onClick={() => setOpenAt(open ? null : path)}>
        {group.label}
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <ul id={id} className="dd-panel">
        {group.items.map(([key, label, hash = '']) => (
          <li key={key}><Link to={PATHS[key] + hash} aria-current={page === key ? 'page' : undefined}>{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}

const FOOT = [
  ['Research', [['results', 'Benchmarks'], ['governance', 'Governance framework'], ['limitations', 'Limitations'], ['review', 'Clinician review']]],
  ['Platform', [['cases', 'Case explorer'], ['medicine', 'Medicine safety check'], ['about', 'Questions about this site']]],
  ['Transparency', [['methodology', 'Methodology'], ['datasets', 'Datasets and licences'], ['data', 'Your data']]],
];

/** Scroll reveals: marks [data-reveal] blocks as they enter the screen. Off with reduced motion or no IntersectionObserver. */
function useReveal(path) {
  useEffect(() => {
    const root = document.documentElement;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.remove('reveal'); return undefined; }
    root.classList.add('reveal');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('[data-reveal]:not(.in)').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);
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
  useEffect(() => document.getElementById('root')?.removeAttribute('inert'), []); // the prerendered page is inert until now
  useReveal(path);
  const offline = useOffline();
  const Screen = page ? SCREENS[page] : NotFound;
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <header className="top">
        <div className="pill">
          <Link to="/" className="brand"><Logo size={30} /><span>GovMed <b>AI</b></span></Link>
          <nav id="main-nav" aria-label="Main" className={`main${menu ? ' open' : ''}`}>
            {NAV.map((n) => (Array.isArray(n)
              ? <Link key={n[0]} to={PATHS[n[0]]} className="nav-item" aria-current={page === n[0] ? 'page' : undefined}>{n[1]}</Link>
              : <NavGroup key={n.label} group={n} page={page} path={path} />))}
            <Link to="/cases" className="btn btn-primary nav-cta">Explore Platform</Link>
          </nav>
          <ThemeToggle />
          <button type="button" className="menu-btn" aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenuAt(menu ? null : path)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={menu ? 'M6 6l12 12M18 6 6 18' : 'M4 7h16M4 12h16M4 17h16'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <span>{menu ? 'Close menu' : 'Open menu'}</span>
          </button>
        </div>
      </header>
      {offline && <p className="offline" role="status">You are offline. Everything on this site still works; the GitHub links need internet.</p>}
      <main id="content" className={page === 'overview' ? 'wide' : ''}><div className="page" key={path}><Screen /></div></main>
      <footer>
        <div className="foot">
          <div className="foot-brand">
            <Link to="/" className="brand"><Logo size={28} /><span>GovMed <b>AI</b></span></Link>
            <p>The GovBench-Clinical study: does adding governance checks to a multi-agent clinical language-model pipeline change its accuracy?</p>
            <p className="foot-note">Research results only. Not medical advice: nothing here diagnoses, treats or answers medical questions.</p>
          </div>
          {FOOT.map(([title, links]) => (
            <nav key={title} aria-label={`${title} links`} className="foot-col">
              <h2>{title}</h2>
              <ul>{links.map(([k, l]) => <li key={k}><Link to={PATHS[k]}>{l}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="foot-bar">
          Works offline after your first visit. Source and data: <a href={REPO}>GitHub</a>. MIT licence. Illustrations are original artwork drawn for this site.
        </div>
      </footer>
    </>
  );
}
