"""Entrar con Google en el Safari de un iPhone simulado, con toques de verdad (WebDriver) y un Google inventado."""
import base64, glob, http.server, json, os, re, subprocess, sys, threading, time, urllib.parse, urllib.request, urllib.error

APARATO, COMMIT = sys.argv[1], sys.argv[2]
BASE = 'http://localhost:8101/'
RAIZ = '/tmp/web'
def run(*a, **k): return subprocess.run(a, capture_output=True, text=True, **k)
def di(*a): print(*a, flush=True)
os.makedirs(RAIZ, exist_ok=True)
subprocess.run(f'git archive {COMMIT} | tar -x -C {RAIZ}', shell=True, check=True)

b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 3600
USER = {'id': '11111111-1111-4111-8111-111111111111', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'prueba@ejemplo.com', 'email_confirmed_at': '2026-01-01T00:00:00Z', 'is_anonymous': False, 'app_metadata': {'provider': 'google'}, 'user_metadata': {}, 'identities': [], 'created_at': '2026-01-01T00:00:00Z'}
TOKEN = b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': USER['id'], 'exp': exp, 'role': 'authenticated'}) + '.ZmlybWE'
pedidos = []; datos = []; fin = threading.Event()

class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, ruta): return RAIZ + (urllib.parse.unquote(urllib.parse.urlsplit(ruta).path).rstrip('/') or '/index.html')
    def manda(self, cuerpo, tipo='application/json', estado=200, extra={}):
        c = cuerpo.encode() if isinstance(cuerpo, str) else json.dumps(cuerpo).encode()
        self.send_response(estado); self.send_header('Content-Type', tipo + '; charset=utf-8'); self.send_header('Content-Length', str(len(c))); self.send_header('Cache-Control', 'no-store')
        for k, v in extra.items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(c)
    def atiende(self):
        u = urllib.parse.urlsplit(self.path); p = u.path; q = dict(urllib.parse.parse_qsl(u.query))
        if p.startswith('/sb/'):
            pedidos.append(self.command + ' ' + p); time.sleep(.09)
            uno = 'vnd.pgrst.object' in (self.headers.get('Accept') or '')
            if p.endswith('/authorize'): return self.manda('', estado=302, extra={'Location': '/google?vuelve=' + urllib.parse.quote(q['redirect_to'], safe='')})
            if p.endswith('/logout'): return self.manda('', estado=204)
            if p.endswith('/user'): return self.manda(USER)
            if p.endswith('/token'): return self.manda({'access_token': TOKEN, 'refresh_token': 'r1', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': exp, 'user': USER})
            if 'legal_acceptances' in p: return self.manda({'version': '2026-09-15'} if uno else [{'version': '2026-09-15'}])
            if 'marketing_preferences' in p:
                m = {'email_at_consent': USER['email'], 'own_news': False, 'partner_offers': False, 'personalize': False}; return self.manda(m if uno else [m])
            return self.manda([])
        if p == '/dato':
            d = json.loads(self.rfile.read(int(self.headers['Content-Length'] or 0)) or b'{}'); datos.append(d); di('DATO', json.dumps(d, ensure_ascii=False))
            if d.get('foto'): foto(d['foto'])
            self.manda('', estado=204)
            if d.get('fin'): fin.set()
            return
        if p == '/google':
            v = q['vuelve'] + f'#access_token={TOKEN}&expires_at={exp}&expires_in=3600&provider_token=x&refresh_token=r1&token_type=bearer'
            return self.manda(f'<!doctype html><meta name=viewport content="width=device-width"><title>Google</title><body style="font:22px Arial;padding:60px 24px">Elige una cuenta<p><a id=ok href="{v}">prueba@ejemplo.com</a>' + ('<script>setTimeout(()=>document.getElementById("ok").click(),1500)</script>' if AUTO else ''), 'text/html', extra={'Cross-Origin-Opener-Policy': 'same-origin'})
        f = self.translate_path(self.path)
        if not os.path.isfile(f): return self.manda('', estado=404)
        if f.endswith('.html'):
            h = open(f, encoding='utf-8').read(); h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', h); h = re.sub(r'\s+integrity="[^"]*"', '', h)
            if AUTO: h = h.replace('</body>', '<script>' + GUION + '</script></body>')
            return self.manda(h, 'text/html')
        if f.endswith('auth-config.js'):
            return self.manda("window.VIGILANTE_AUTH_CONFIG=Object.freeze({googleEnabled:true,captcha:Object.freeze({enabled:false,siteKey:''}),url:location.origin+'/sb',publishableKey:'x',redirectTo:location.origin+'/',windowRedirect:location.origin+'/'});", 'text/javascript')
        super().do_GET()
    do_GET = do_POST = do_PUT = do_PATCH = atiende
threading.Thread(target=http.server.ThreadingHTTPServer(('', 8101), Servidor).serve_forever, daemon=True).start()

AUTO = False
GUION = r'''
(async () => {
  const espera = ms => new Promise(r => setTimeout(r, ms)), $ = i => document.getElementById(i), d = $('auth-dialog');
  const manda = o => fetch('/dato', {method: 'POST', body: JSON.stringify(o)}).catch(() => {});
  const hasta = async (f, s) => { const t = Date.now(); while (Date.now() - t < s * 1000) { if (f()) return +((Date.now() - t) / 1000).toFixed(2); await espera(50); } return null; };
  const errores = []; addEventListener('error', e => errores.push(String(e.message)));
  await hasta(() => window.VigilanteAuth, 10); await espera(700); const c = $('cookie-banner'); if (c) c.hidden = true; $('hTTotal').value = '171'; window.__marca = 7;
  await manda({ua: navigator.userAgent});
  let oculta = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) oculta++; });
  for (const vuelta of [1, 2]) {
    const boton = vuelta === 1 ? document.querySelector('.topbar-login') : document.querySelector('#account-guest [data-auth-open=signin]');
    if (vuelta === 2) { boton.scrollIntoView({block: 'center'}); await espera(500); }
    boton.click(); await espera(700); const r = d.getBoundingClientRect();
    await manda({caso: 'ventana ' + vuelta, caja: [Math.round(r.top), Math.round(r.height), innerHeight], foto: 'ventana' + vuelta});
    oculta = 0; $('auth-google').click(); const abre = await hasta(() => oculta, 6);
    const entra = await hasta(() => window.VigilanteAuth.member, 25); await espera(900);
    await manda({caso: 'google ' + vuelta, abre, entra, marca: window.__marca, horas: $('hTTotal').value, ventana: d.open, visible: document.visibilityState, foco: document.hasFocus(), boton: $('auth-google').textContent, url: location.href, foto: 'dentro' + vuelta});
    if (!entra) break;
    $('account-section').scrollIntoView({block: 'start'}); scrollBy(0, -90); await espera(500); const y0 = Math.round(scrollY); $('account-signout').click(); await espera(1100);
    const f = s => { const q = document.querySelector(s).getBoundingClientRect(); return [Math.round(q.top), Math.round(q.bottom)]; };
    await manda({caso: 'salir ' + vuelta, y0, y1: Math.round(scrollY), registro: f('#account-guest [data-auth-open=signup]'), entrar: f('#account-guest [data-auth-open=signin]'), alto: innerHeight, dentro: window.VigilanteAuth.member, foto: 'fuera' + vuelta});
  }
  await manda({fin: 1, errores});
})();
'''
d = json.loads(run('xcrun', 'simctl', 'list', 'devices', 'available', '-j').stdout)['devices']
todo = sorted(([int(x) for x in rt.split('iOS-')[1].split('-')], s['name'], s['udid']) for rt, l in d.items() if 'iOS-' in rt for s in l if s['name'].startswith(APARATO))
ver, nombre, UDID = todo[-1]; di('APARATO', nombre, ver)
run('xcrun', 'simctl', 'boot', UDID); run('xcrun', 'simctl', 'bootstatus', UDID, '-b'); time.sleep(20)
run('xcrun', 'simctl', 'openurl', UDID, BASE + 'nada'); time.sleep(12); run('xcrun', 'simctl', 'terminate', UDID, 'com.apple.mobilesafari')
caja = run('xcrun', 'simctl', 'get_app_container', UDID, 'com.apple.mobilesafari', 'data').stdout.strip(); di('CONTENEDOR', bool(caja))
for clave in ('AllowRemoteAutomation', 'RemoteAutomationEnabled', 'WebKitJavaScriptCanOpenWindowsAutomatically', 'JavaScriptCanOpenWindowsAutomatically'):
    for dom in ('com.apple.mobilesafari', 'com.apple.Safari'): run('xcrun', 'simctl', 'spawn', UDID, 'defaults', 'write', dom, clave, '-bool', 'YES')
    if caja: run('xcrun', 'simctl', 'spawn', UDID, 'defaults', 'write', caja + '/Library/Preferences/com.apple.mobilesafari', clave, '-bool', 'YES')
n = 0
def foto(t):
    global n; n += 1; f = f'/tmp/g{n}'
    run('xcrun', 'simctl', 'io', UDID, 'screenshot', f + '.png'); run('sips', '-Z', '560', '-s', 'format', 'jpeg', '-s', 'formatOptions', '35', f + '.png', '--out', f + '.jpg')
    if os.path.exists(f + '.jpg'): di('IMAGEN', f'google_{n}_{t}', base64.b64encode(open(f + '.jpg', 'rb').read()).decode())
run('sudo', 'safaridriver', '--enable')
drv = subprocess.Popen(['safaridriver', '-p', '4444'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(3)
def wd(metodo, ruta, cuerpo=None, espera=150):
    r = urllib.request.Request('http://localhost:4444' + ruta, data=None if cuerpo is None else json.dumps(cuerpo).encode(), method=metodo, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=espera) as f: return json.loads(f.read() or b'{}').get('value')
    except urllib.error.HTTPError as e: raise RuntimeError(f'{metodo} {ruta} {e.code} {e.read().decode()[:400]}')
ses = None; v = '.'.join(map(str, ver[:2]))
for extra in ({'safari:useSimulator': True, 'safari:deviceUDID': UDID}, {'safari:useSimulator': True, 'safari:deviceType': 'iPhone', 'safari:platformVersion': v}, {'safari:useSimulator': True}):
    try: ses = wd('POST', '/session', {'capabilities': {'alwaysMatch': {'browserName': 'safari', 'platformName': 'iOS', **extra}}}, 300); break
    except Exception as e: di('sin sesión', list(extra), str(e)[:200]); time.sleep(4)
if not ses:
    AUTO = True; di('MODO automático: la página se prueba sola y Safari deja abrir pestañas sin toque')
    drv.terminate(); run('xcrun', 'simctl', 'terminate', UDID, 'com.apple.mobilesafari'); time.sleep(2); r = run('xcrun', 'simctl', 'openurl', UDID, BASE); di('ABRE', r.returncode, r.stderr[-200:])
    llega = fin.wait(150); 
    if not llega: foto('sin_respuesta')
    D = {d['caso']: d for d in datos if 'caso' in d}; ok = llega
    for k in (1, 2):
        g, s = D.get(f'google {k}'), D.get(f'salir {k}')
        a = bool(g and g['entra'] and g['marca'] == 7 and g['horas'] == '171' and not g['ventana'] and g['visible'] == 'visible'); b2 = bool(s and s['entrar'][0] > 60 and s['entrar'][1] < s['alto'] and s['y0'] == s['y1'])
        di('BIEN' if a else 'MAL ', f'vuelta {k}: entra con Google en otra pestaña, sin recargar, y vuelve a la de siempre'); di('BIEN' if b2 else 'MAL ', f'vuelta {k}: al salir, la página no se mueve y los botones siguen a la vista'); ok = ok and a and b2
    di('RESULTADO', 'TODO BIEN' if ok else 'fallos'); sys.exit(0 if ok else 1)
S = '/session/' + ses['sessionId']
def js(c, *a): return wd('POST', S + '/execute/sync', {'script': c, 'args': list(a)})
def toca(sel): e = list(wd('POST', S + '/element', {'using': 'css selector', 'value': sel}).values())[0]; wd('POST', S + f'/element/{e}/click', {})
def ventanas(): return wd('GET', S + '/window/handles')
def cambia(h): wd('POST', S + '/window', {'handle': h})
def hasta(f, s=12):
    t = time.time()
    while time.time() - t < s:
        try:
            if f(): return round(time.time() - t, 2)
        except Exception: pass
        time.sleep(.1)
    return None
mal = 0
def prueba(t, ok, *extra):
    global mal; mal += not ok; di('BIEN' if ok else 'MAL ', t, *extra)
wd('POST', S + '/url', {'url': BASE}); prueba('la página carga', hasta(lambda: js('return !!window.VigilanteAuth')) is not None); di('UA', js('return navigator.userAgent'))
js("window.__marca=7;const c=document.getElementById('cookie-banner');if(c)c.hidden=true;document.getElementById('hTTotal').value='171'")
for vuelta in (1, 2):
    yo = ventanas(); yo = yo[0]
    abierta = lambda: js("return document.getElementById('auth-dialog').open")
    if vuelta == 1:
        for toque in range(1, 5):
            toca('.topbar-login')
            if hasta(abierta, 2) is not None: break
            foto(f'toque{toque}')
        di('DATO', 'toques hasta abrir', toque)
    else:
        js("document.querySelector('#account-guest [data-auth-open=signin]').scrollIntoView({block:'center'})"); time.sleep(.6); y0 = js('return Math.round(scrollY)'); toca('#account-guest [data-auth-open=signin]')
    time.sleep(.7); foto(f'ventana{vuelta}')
    r = js("const r=document.getElementById('auth-dialog').getBoundingClientRect(),v=visualViewport;return [Math.round(r.top),Math.round(r.height),Math.round(v.height),Math.round(v.offsetTop)]"); prueba('la ventana está a la vista', r[1] > 100 and 0 <= r[0] < r[2] / 2, r)
    toca('#auth-google'); s = hasta(lambda: len(ventanas()) == 2); prueba('Google se abre en otra pestaña', s is not None, s)
    otra = [h for h in ventanas() if h != yo]
    if not otra: di(js("return location.href")); break
    cambia(otra[0]); prueba('sale la página de Google', hasta(lambda: js("return !!document.getElementById('ok')")) is not None); foto(f'google{vuelta}')
    t0 = time.time(); toca('#ok'); s = hasta(lambda: len(ventanas()) == 1, 8); prueba('la pestaña de Google se cierra sola', s is not None, s, len(ventanas()))
    cambia(yo); prueba('la página de siempre queda dentro', hasta(lambda: js('return window.VigilanteAuth.member')) is not None, round(time.time() - t0, 2)); time.sleep(.7); foto(f'dentro{vuelta}')
    e = js("return {marca:window.__marca,horas:document.getElementById('hTTotal').value,ventana:document.getElementById('auth-dialog').open,visible:document.visibilityState,url:location.href,barra:document.querySelector('.topbar-member').textContent.trim(),aviso:document.getElementById('account-toast').textContent}"); prueba('sin recargar y con lo escrito', e['marca'] == 7 and e['horas'] == '171' and not e['ventana'], json.dumps(e, ensure_ascii=False))
    js("document.getElementById('account-section').scrollIntoView({block:'start'});scrollBy(0,-90)"); time.sleep(.6); y1 = js('return Math.round(scrollY)'); toca('#account-signout'); time.sleep(1.2)
    m = js("const f=s=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]};return {y:Math.round(scrollY),registro:f('#account-guest [data-auth-open=signup]'),entrar:f('#account-guest [data-auth-open=signin]'),alto:innerHeight,dentro:window.VigilanteAuth.member}")
    prueba('al salir, los botones de entrar siguen a la vista', not m['dentro'] and m['entrar'][0] > 60 and m['entrar'][1] < m['alto'], y1, json.dumps(m)); foto(f'fuera{vuelta}')
di('PEDIDOS', len(pedidos)); di('RESULTADO', 'TODO BIEN' if not mal else f'{mal} fallos'); drv.terminate(); sys.exit(1 if mal else 0)
