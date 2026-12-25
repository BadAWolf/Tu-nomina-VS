/* First script of every page with accounts. It runs before anything is painted and
   settles three things, so that signing in never draws the page twice:
   1. This is the small window opened for Google: hand over the answer and close.
   2. This tab comes back signed in: keep the answer for auth.js and clean the address.
   3. There is a stored session: start as a member while auth.js checks it.
   It is not a security boundary: auth.js always asks the server. */
(function () {
  'use strict';
  var ANSWER = 'nv-entrada', OPENED = 'nv-ventana', root = document.documentElement;
  var data = new URLSearchParams(location.hash.slice(1));
  var token = data.get('access_token'), refresh = data.get('refresh_token'), error = data.get('error');
  var arrived = Boolean(token && refresh);
  function read(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function write(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (_) {} }

  // The page that opened the window leaves this mark and removes it if it goes away.
  // Email links carry their type, or say what is wrong with them: they always open a page of their own.
  var since = Date.now() - Number(read(OPENED));
  if (since > 600000 && read(OPENED)) write(OPENED, null);
  var email = data.get('type') || /otp|link/i.test(data.get('error_code') + ' ' + data.get('error_description'));
  if ((arrived || error) && !email && since >= 0 && since <= 600000) {
    var leaving = false;
    var leave = function () {
      if (leaving) return;
      leaving = true;
      window.close();
      // Still here: the browser did not allow it, so this tab carries on as a normal page.
      setTimeout(function () { location.replace(location.pathname); }, 1200);
    };
    history.replaceState(null, '', location.pathname);
    window.stop();
    write(OPENED, null);
    // The page behind takes the answer and deletes it: that is the signal to close.
    window.addEventListener('storage', function (event) { if (event.key === ANSWER && event.newValue === null) leave(); });
    write(ANSWER, JSON.stringify({access_token: token, refresh_token: refresh, error: error, at: Date.now()}));
    setTimeout(leave, 500);
    var screen = document.createElement('body'), text = document.createElement('p');
    screen.style.cssText = 'margin:0;min-height:100vh;display:grid;place-items:center;background:#fff;color:#21634f;font:700 18px/1.5 Arial,Helvetica,sans-serif';
    text.textContent = document.title = error ? 'Volviendo…' : 'Entrando…';
    screen.appendChild(text);
    if (document.body) document.body.replaceWith(screen); else root.appendChild(screen);
    return;
  }

  if (arrived) {
    window.NVEntrada = {access_token: token, refresh_token: refresh, type: data.get('type') || ''};
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  if (!arrived && !read('sb-qhqbrtxzbfokqdlhstuo-auth-token') && !read(ANSWER)) return;
  root.classList.add('nv-session-pending');
  if (arrived) root.classList.add('nv-session-returning');
  // Open the connection now: the check that follows starts a little sooner.
  var link = document.createElement('link');
  link.rel = 'preconnect'; link.href = 'https://qhqbrtxzbfokqdlhstuo.supabase.co'; link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
  // If the account code never answers, the usual buttons come back.
  setTimeout(function () { root.classList.remove('nv-session-pending', 'nv-session-returning'); }, 10000);
})();
