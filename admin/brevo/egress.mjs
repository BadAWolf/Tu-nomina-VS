// Server-only HTTPS CONNECT transport. No TLS interception, retries or direct fallback.
// The operator must supply a trusted proxy with a reserved public egress IP.
const invalid = () => { throw new Error('INVALID_BREVO_EGRESS_CONFIGURATION'); };
const secret = value => typeof value === 'string' && value.length > 0 && value.length <= 512
  && !/[\s:]/u.test(value);

export function createBrevoEgress({ mode = 'direct', proxyUrl = '', username = '', password = '' } = {},
  { fetchImpl = globalThis.fetch, createHttpClient } = {}) {
  if (typeof fetchImpl !== 'function' || !['direct', 'proxy'].includes(mode)) invalid();
  let client;
  if (mode === 'direct') {
    // A partially configured proxy must never silently become a direct connection.
    if (proxyUrl || username || password) invalid();
  } else {
    let proxy;
    try { proxy = new URL(proxyUrl); } catch { invalid(); }
    if (proxy.protocol !== 'https:' || proxy.username || proxy.password || proxy.pathname !== '/'
      || proxy.search || proxy.hash || !secret(username) || !secret(password)
      || typeof createHttpClient !== 'function') invalid();
    try {
      client = createHttpClient({ proxy: { url: proxy.origin, basicAuth: { username, password } } });
    } catch { invalid(); } // Never surface a runtime error containing the proxy credentials.
    if (!client) invalid();
  }
  return async (input, options = {}) => {
    let target;
    try { target = new URL(input); } catch { invalid(); }
    const method = options.method ?? 'GET';
    // This dedicated transport cannot carry Supabase credentials or send campaigns.
    if (target.origin !== 'https://api.brevo.com' || target.username || target.password || target.hash
      || !((method === 'POST' && target.pathname === '/v3/contacts' && !target.search)
        || (['GET', 'PUT'].includes(method) && /^\/v3\/contacts\/[^/]+$/u.test(target.pathname)
          && ['?identifierType=email_id', '?identifierType=contact_id'].includes(target.search)))) invalid();
    try {
      return await fetchImpl(target.href, { ...options, redirect: 'error', credentials: 'omit',
        ...(client ? { client } : {}) });
    } catch {
      // Preserve the caller's AbortSignal. Adapter/worker decides retry versus hold.
      // No direct retry: failure of the proxy must not bypass IP protection.
      throw new Error('BREVO_TRANSPORT_UNAVAILABLE');
    }
  };
}
