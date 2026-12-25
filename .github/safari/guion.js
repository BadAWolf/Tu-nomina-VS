// Se inyecta en la copia de prueba: entra como cuenta, cierra sesión y abre la ventana desde cada botón. Mide y pide fotos.
(async () => {
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const q = new URLSearchParams(location.search), nombre = q.get('n') || '';
  const manda = (ruta, dato) => fetch(ruta, {method: 'POST', body: JSON.stringify(dato)}).catch(() => {});
  const errores = []; addEventListener('error', e => errores.push(String(e.message)));
  for (let i = 0; i < 100 && !window.VigilanteAuth?.member; i++) await espera(100);
  await espera(800);
  const $ = i => document.getElementById(i), d = $('auth-dialog'); $('cookie-banner').hidden = true;
  const caja = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const mide = () => { const v = visualViewport; return {abierta: d.open, caja: caja(d), y: Math.round(scrollY), tarjeta: caja($('account-section')), barra: caja(document.querySelector('.topbar')), dentro: Math.round(d.querySelector('.auth-body').scrollTop), op: +(+getComputedStyle(d).opacity).toFixed(2), vv: [v.width, v.height, v.offsetTop, v.pageTop, v.scale].map(x => Math.round(x * 10) / 10), inner: innerHeight, alto: document.documentElement.scrollHeight, foco: document.activeElement.id || document.activeElement.tagName}; };
  let n = 0; const paso = async (caso, foto = true) => { await manda('/dato', {nombre, caso, ...mide()}); if (foto) await manda('/foto', {nombre: `${nombre}_${++n}_${caso.replace(/\W+/g, '-')}`}); };
  await manda('/dato', {nombre, ua: navigator.userAgent, cuenta: window.VigilanteAuth?.member});
  document.querySelector('.topbar-member').click(); await espera(1200); await paso('mi cuenta');
  $('account-signout').click(); await espera(900); await paso('cerrada la sesion');
  document.querySelector('#account-guest [data-auth-open=signup]').click(); await espera(900); await paso('registro'); $('auth-close').click(); await espera(500);
  document.querySelector('#account-guest [data-auth-open=signin]').click(); await espera(900); await paso('entrar'); $('auth-close').click(); await espera(500);
  document.querySelector('.topbar-login').click(); await espera(900); await paso('entrar desde la barra'); $('auth-close').click(); await espera(500);
  scrollTo(0, 0); await espera(600); document.querySelector('.topbar-login').click(); await espera(900); await paso('entrar arriba'); $('auth-close').click(); await espera(500);
  await manda('/fin', {nombre, errores});
})();
