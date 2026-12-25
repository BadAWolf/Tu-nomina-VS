// Cuenta inventada: simula las respuestas del servidor para poder entrar y salir en la prueba.
(() => {
  const b = o => btoa(JSON.stringify(o)).replace(/=+$/, ''), exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'prueba@ejemplo.com', email_confirmed_at: '2026-01-01T00:00:00Z', app_metadata: {provider: 'google'}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z'};
  const sesion = {access_token: `${b({alg: 'HS256', typ: 'JWT'})}.${b({sub: user.id, exp, role: 'authenticated'})}.x`, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: exp, user};
  localStorage.setItem('sb-qhqbrtxzbfokqdlhstuo-auth-token', JSON.stringify(sesion));
  const real = window.fetch;
  window.fetch = async (u, o = {}) => {
    const url = String(u.url || u); if (!url.includes('supabase.co')) return real(u, o);
    await new Promise(r => setTimeout(r, 90));
    const uno = JSON.stringify([...new Headers(o.headers || u.headers || {})]).includes('vnd.pgrst.object');
    const da = (x, s = 200) => new Response(s === 204 ? null : JSON.stringify(x), {status: s, headers: {'Content-Type': 'application/json'}});
    if (url.includes('/logout')) return da(null, 204);
    if (url.includes('/user')) return da(user);
    if (url.includes('/token')) return da(sesion);
    if (url.includes('legal_acceptances')) return da(uno ? {version: '2026-09-15'} : [{version: '2026-09-15'}]);
    if (url.includes('marketing_preferences')) { const m = {email_at_consent: user.email, own_news: false, partner_offers: false, personalize: false}; return da(uno ? m : [m]); }
    return da([]);
  };
})();
