// The site's screens. Any other path that isn't a file answers 404 (with the app's not-found page).
// Same list as src/pages.js; src/__tests__/routes.test.js fails if they differ.
export const APP_ROUTES = /^\/(|governance|cases|medicine-check|results|review|methodology|datasets|limitations|about|your-data)\/?$/;
