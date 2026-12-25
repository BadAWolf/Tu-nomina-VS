/* Decides before the first paint whether someone comes back signed in, so the
   page is not drawn as a visitor and then redrawn. auth.js checks it afterwards:
   this only chooses what the top bar and the account card show meanwhile. */
(function () {
  'use strict';
  var root = document.documentElement;
  var returning = /[#&]access_token=/.test(location.hash), stored = false;
  try { stored = Boolean(localStorage.getItem('sb-qhqbrtxzbfokqdlhstuo-auth-token')); } catch (_) {}
  if (!returning && !stored) return;
  root.classList.add('nv-session-pending');
  if (returning) root.classList.add('nv-session-returning');
  // Open the connection now: the check that follows starts a little sooner.
  var link = document.createElement('link');
  link.rel = 'preconnect'; link.href = 'https://qhqbrtxzbfokqdlhstuo.supabase.co'; link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
  // If the account code never answers, the usual buttons come back.
  setTimeout(function () { root.classList.remove('nv-session-pending', 'nv-session-returning'); }, 10000);
})();
