// Runs before the page draws, so a dark-mode visitor never sees a white flash. Same key as src/App.jsx.
(function () {
  var c = null;
  try { c = localStorage.getItem('govmed_theme'); } catch (e) {}
  var dark = c === 'dark' || (c !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0B1324' : '#F5F8FC');
})();
