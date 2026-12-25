// Se inyecta en la copia de prueba: toca los botones, mide y pide fotos al servidor.
(async () => {
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const q = new URLSearchParams(location.search), nombre = q.get('n') || '';
  const manda = (ruta, dato) => fetch(ruta, {method: 'POST', body: JSON.stringify(dato)}).catch(() => {});
  const errores = []; addEventListener('error', e => errores.push(String(e.message)));
  for (let i = 0; i < 80 && !window.VigilanteAuth; i++) await espera(100);
  await espera(1200);
  const d = document.getElementById('auth-dialog'), b = document.getElementById('cookie-banner'); if (b) b.hidden = true;
  if (!d) return manda('/dato', {nombre, error: 'sin ventana', errores});
  if (q.get('css')) { const s = document.createElement('style'); s.textContent = q.get('css'); document.head.append(s); }
  const mide = () => {
    const r = d.getBoundingClientRect(), v = visualViewport, c = d.querySelector('.auth-body');
    return {caja: [r.left, r.top, r.width, r.height].map(Math.round), y: Math.round(scrollY), dentro: Math.round(c.scrollTop), op: +(+getComputedStyle(d).opacity).toFixed(2), vv: [v.width, v.height, v.offsetTop, v.pageTop, v.scale].map(x => Math.round(x * 10) / 10), foco: document.activeElement.id || document.activeElement.tagName};
  };
  await manda('/dato', {nombre, ua: navigator.userAgent, inner: [innerWidth, innerHeight], cliente: [document.documentElement.clientWidth, document.documentElement.clientHeight], toque: matchMedia('(hover: none) and (pointer: coarse)').matches, alto: document.documentElement.scrollHeight});
  const sel = m => document.querySelector(`#account-guest [data-auth-open=${m}]`);
  for (const [caso, prepara, boton] of [
    ['arriba', () => scrollTo(0, 0), () => document.querySelector('.topbar-login')],
    ['registro abajo', () => sel('signup').scrollIntoView({block: 'center'}), () => sel('signup')],
    ['entrar abajo', () => sel('signin').scrollIntoView({block: 'center'}), () => sel('signin')],
    ['a media página', () => scrollTo(0, 900), () => document.querySelector('.topbar-login')],
  ]) {
    prepara(); await espera(700);
    const antes = mide(); boton().click(); const a = mide(); await espera(80); const c = mide(); await espera(900); const f = mide();
    await manda('/dato', {nombre, caso, antesY: antes.y, vv: antes.vv, al: a, a80: c, final: f});
    await manda('/foto', {nombre: `${nombre}_${caso.replace(/\s/g, '-')}`});
    document.getElementById('auth-close').click(); await espera(500);
  }
  await manda('/fin', {nombre, errores});
})();
