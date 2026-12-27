"""Entrar con Google en el Safari de un iPhone simulado, con toques de dedo (XCUITest) y un Google inventado."""
import base64, glob, http.server, json, os, re, subprocess, sys, threading, time, urllib.parse, urllib.request, urllib.error

APARATO, COMMIT = sys.argv[1], sys.argv[2]
BASE = 'http://localhost:8101/'
RAIZ = '/tmp/web'
T0 = time.time()
def run(*a, **k): return subprocess.run(a, capture_output=True, text=True, **k)
def di(*a): print(*a, flush=True)
os.makedirs(RAIZ, exist_ok=True)
subprocess.run(f'git archive {COMMIT} | tar -x -C {RAIZ}', shell=True, check=True)

TESTIGO = r"""
(() => {
  const id = Math.random().toString(36).slice(2, 6), $ = i => document.getElementById(i), manda = o => fetch('/dato', {method: 'POST', keepalive: true, body: JSON.stringify({pag: id, ...o})}).catch(() => {});
  let antes = '';
  const mira = () => {
    const A = window.VigilanteAuth, d = $('auth-dialog'), b = document.querySelector('#account-guest [data-auth-open=signin]'), r = b && b.getBoundingClientRect(), w = d && d.open && d.getBoundingClientRect();
    const o = {paga: document.documentElement.classList.contains('vista-paga'), neto: ($('xr-neto') || {}).textContent, resultado: (r => r && r.height ? [Math.round(r.top), Math.round(r.bottom)] : null)($('resultado-paga') && $('resultado-paga').getBoundingClientRect()), tit: d && d.open ? $('auth-title').textContent : '', listo: !!A, dentro: !!(A && A.member), ventana: w ? [Math.round(w.top), Math.round(w.height)] : null, ve: document.visibilityState, y: Math.round(scrollY), horas: ($('hTTotal') || {}).value, ruta: location.pathname + location.search + (location.hash ? '#...' : ''), entrar: r && r.height ? [Math.round(r.top), Math.round(r.bottom)] : null, alto: innerHeight, dice: (($('auth-status') || {}).textContent || '') + (($('account-toast') || {}).textContent || '')};
    const s = JSON.stringify(o); if (s !== antes) { antes = s; manda(o); }
  };
  addEventListener('error', e => manda({error: String(e.message)}));
  document.addEventListener('visibilitychange', mira); addEventListener('pagehide', () => manda({se_va: 1})); setInterval(mira, 200);
  addEventListener('DOMContentLoaded', () => { const h = $('hTTotal'), c = $('cookie-banner'); if (h && !h.value) h.value = '171'; const f = $('x-inicio'); if (f && !f.value) f.value = '2026-05-29'; if (c) c.hidden = true; });
})();
"""
b = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
exp = int(time.time()) + 3600
USER = {'id': '11111111-1111-4111-8111-111111111111', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'prueba@ejemplo.com', 'email_confirmed_at': '2026-01-01T00:00:00Z', 'is_anonymous': False, 'app_metadata': {'provider': 'google'}, 'user_metadata': {}, 'identities': [], 'created_at': '2026-01-01T00:00:00Z'}
TOKEN = b({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b({'sub': USER['id'], 'exp': exp, 'role': 'authenticated'}) + '.ZmlybWE'
pedidos = []; datos = []; fin = threading.Event(); condiciones = ['2026-12-27']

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
            if 'legal_acceptances' in p:
                if self.command == 'POST':
                    d = json.loads(self.rfile.read(int(self.headers['Content-Length'] or 0)) or b'{}'); condiciones.append(d.get('version')); di('ACEPTA', d.get('version')); return self.manda('', estado=201)
                return self.manda({'version': condiciones[0]} if uno else [{'version': v} for v in condiciones])
            if 'marketing_preferences' in p:
                m = {'email_at_consent': USER['email'], 'own_news': False, 'partner_offers': False, 'personalize': False}; return self.manda(m if uno else [m])
            return self.manda([])
        if p == '/cambia': condiciones[:] = ['2026-09-15']; di('CONDICIONES', condiciones); return self.manda('ok', 'text/plain')
        if p == '/dato':
            d = json.loads(self.rfile.read(int(self.headers['Content-Length'] or 0)) or b'{}'); d['t'] = round(time.time() - T0, 1); datos.append(d); di('DATO', json.dumps(d, ensure_ascii=False))
            return self.manda('', estado=204)
        if p == '/foto':
            global n; n += 1; f = f'/tmp/t{n}.jpg'; open(f, 'wb').write(self.rfile.read(int(self.headers['Content-Length'] or 0)))
            run('sips', '-Z', '560', '-s', 'formatOptions', '35', f); di('IMAGEN', f"toques_{n}_{q.get('n', 'x')}", base64.b64encode(open(f, 'rb').read()).decode()); return self.manda('ok', 'text/plain')
        if p == '/google':
            v = q['vuelve'] + f'#access_token={TOKEN}&expires_at={exp}&expires_in=3600&provider_token=x&refresh_token=r1&token_type=bearer'
            return self.manda(f'<!doctype html><meta name=viewport content="width=device-width"><title>Google</title><body style="font:22px Arial;padding:60px 24px">Elige una cuenta<p><a id=ok href="{v}">prueba@ejemplo.com</a>', 'text/html', extra={'Cross-Origin-Opener-Policy': 'same-origin'})
        f = self.translate_path(self.path)
        if not os.path.isfile(f): return self.manda('', estado=404)
        if f.endswith('.html'):
            h = open(f, encoding='utf-8').read(); h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', h); h = re.sub(r'\s+integrity="[^"]*"', '', h)
            h = h.replace('</head>', '<script>' + TESTIGO + '</script></head>', 1)
            return self.manda(h, 'text/html')
        if f.endswith('auth-config.js'):
            return self.manda("window.VIGILANTE_AUTH_CONFIG=Object.freeze({googleEnabled:true,captcha:Object.freeze({enabled:false,siteKey:''}),url:location.origin+'/sb',publishableKey:'x',redirectTo:location.origin+'/',windowRedirect:location.origin+'/'});", 'text/javascript')
        super().do_GET()
    do_GET = do_POST = do_PUT = do_PATCH = atiende
threading.Thread(target=http.server.ThreadingHTTPServer(('', 8101), Servidor).serve_forever, daemon=True).start()

n = 0
def foto(t):
    global n; n += 1; f = f'/tmp/g{n}'
    run('xcrun', 'simctl', 'io', UDID, 'screenshot', f + '.png'); run('sips', '-Z', '560', '-s', 'format', 'jpeg', '-s', 'formatOptions', '35', f + '.png', '--out', f + '.jpg')
    if os.path.exists(f + '.jpg'): di('IMAGEN', f'toques_{n}_{t}', base64.b64encode(open(f + '.jpg', 'rb').read()).decode())
d = json.loads(run('xcrun', 'simctl', 'list', 'devices', 'available', '-j').stdout)['devices']
todo = sorted(([int(x) for x in rt.split('iOS-')[1].split('-')[:2]], s['name'], s['udid']) for rt, l in d.items() if 'iOS-' in rt and rt.split('iOS-')[1].count('-') == 1 for s in l if s['name'].startswith(APARATO))
ver, nombre, UDID = todo[-1]; di('APARATO', nombre, ver)

P = '/tmp/toques'; os.makedirs(P + '/App', exist_ok=True); os.makedirs(P + '/Toques', exist_ok=True)
open(P + '/App/App.swift', 'w').write('import SwiftUI\n@main struct Vacia: App { var body: some Scene { WindowGroup { Text("prueba") } } }\n')
open(P + '/Toques/Toques.swift', 'w').write(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Toques.swift')).read())
open(P + '/project.yml', 'w').write("""name: Prueba
options: {bundleIdPrefix: es.prueba, deploymentTarget: {iOS: '17.0'}}
settings: {base: {GENERATE_INFOPLIST_FILE: 'YES', CODE_SIGN_IDENTITY: '-', CODE_SIGNING_REQUIRED: 'NO', SWIFT_VERSION: '5.0'}}
targets:
  Vacia: {type: application, platform: iOS, sources: [App], settings: {base: {PRODUCT_BUNDLE_IDENTIFIER: es.prueba.vacia}}}
  Toques: {type: bundle.ui-testing, platform: iOS, sources: [Toques], dependencies: [{target: Vacia}], settings: {base: {PRODUCT_BUNDLE_IDENTIFIER: es.prueba.toques, TEST_TARGET_NAME: Vacia}}}
schemes:
  Toques: {build: {targets: {Vacia: all, Toques: [test]}}, test: {targets: [Toques]}}
""")
r = run('xcodegen', 'generate', cwd=P); di('PROYECTO', r.returncode, r.stdout[-200:], r.stderr[-300:])
run('xcrun', 'simctl', 'boot', UDID); run('xcrun', 'simctl', 'bootstatus', UDID, '-b')
base = ['xcodebuild', '-project', P + '/Prueba.xcodeproj', '-scheme', 'Toques', '-destination', 'id=' + UDID, '-derivedDataPath', '/tmp/dd']
r = subprocess.run(base + ['build-for-testing'], capture_output=True, text=True); di('COMPILA', r.returncode, '\n'.join(l for l in r.stdout.split('\n') if 'error:' in l)[-1500:])
run('xcrun', 'simctl', 'openurl', UDID, BASE + 'nada'); time.sleep(12)
for intento in range(1, 6):
    run('xcrun', 'simctl', 'terminate', UDID, 'com.apple.mobilesafari'); time.sleep(3); r = run('xcrun', 'simctl', 'openurl', UDID, BASE); fin_ = time.time() + 45
    while time.time() < fin_ and not any(x.get('listo') for x in datos): time.sleep(.5)
    di('ABRE', intento, r.returncode, any(x.get('listo') for x in datos), r.stderr[-200:])
    if any(x.get('listo') for x in datos): break
time.sleep(3); foto('abierta')
p = subprocess.Popen(base + ['test-without-building'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
threading.Timer(1100, p.kill).start()
for l in p.stdout:
    if re.search(r'TOQUE|error:|Test Case|TEST |failed|\bTap ', l): di('TOQUES', re.sub(r'^.*?TOQUE', 'TOQUE', l.strip())[:400])
di('SALIDA', p.wait()); foto('final')

# La página de siempre es la primera que se abrió; si se recarga, cambia su clave.
mia = next((x['pag'] for x in reversed(datos) if x.get('dentro')), None) or next((x['pag'] for x in datos if x.get('listo')), None); V = [x for x in datos if x.get('pag') == mia and 'dentro' in x]
otras = {x['pag'] for x in datos if x.get('pag') != mia}
entra = [i for i in range(1, len(V)) if V[i]['dentro'] and not V[i - 1]['dentro']]; sale = [i for i in range(1, len(V)) if not V[i]['dentro'] and V[i - 1]['dentro']]
mal = 0
def prueba(t, ok, *extra):
    global mal; mal += not ok; di('BIEN' if ok else 'MAL ', t, *extra)
prueba('entra con Google dos veces sin recargar la página', len(entra) >= 2, len(entra), 'otras páginas:', len(otras))
prueba('lo escrito sigue ahí', bool(V) and V[-1]['horas'] == '171')
prueba('la página nunca se fue', not any(x.get('se_va') and x['pag'] == mia for x in datos))
prueba('sale la cuenta y la ventana se cierra', any(x['dentro'] and not x['ventana'] and x['ve'] == 'visible' for x in V))
for k, i in enumerate(sale, 1):
    s = next((x for x in V[i:] if x['entrar']), V[i]); prueba(f'al salir ({k}), la página no se mueve y los botones se ven', V[i - 1]['y'] == V[min(i + 1, len(V) - 1)]['y'] and s['entrar'] and 60 < s['entrar'][0] and s['entrar'][1] < s['alto'], V[i - 1]['y'], json.dumps(s, ensure_ascii=False))
prueba('la paga extra se abre desde el menú', any(x.get('paga') and not x['ventana'] for x in V))
prueba('al calcular sin cuenta pide el registro y, al entrar, sigue', any(x.get('paga') and x.get('tit') == 'Crea tu cuenta gratis' for x in V) and any(x.get('paga') and x['dentro'] and not x['ventana'] for x in V))
prueba('la paga sale calculada y a la vista', any(x.get('neto') == '704,72 €' and x.get('resultado') and 40 < x['resultado'][0] < x['alto'] - 200 for x in V), [x.get('resultado') for x in V if x.get('resultado')][:4])
prueba('sale el aviso de las condiciones y se aceptan con un toque', any(x.get('tit') == 'Hemos actualizado las condiciones' for x in V) and '2026-12-27' in condiciones and bool(V) and not V[-1]['ventana'], condiciones)
prueba('sin errores', not any('error' in x for x in datos), [x['error'] for x in datos if 'error' in x][:3])
di('RESULTADO', 'TODO BIEN' if not mal else f'{mal} fallos'); os._exit(1 if mal else 0)
