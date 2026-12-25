"""Prueba la ventana de la cuenta en el simulador de iPad o iPhone: Safari, un WKWebView con barra propia o Chromium."""
import base64, http.server, json, os, re, subprocess, sys, threading, time, urllib.parse, urllib.request, glob

APARATO, MODO = sys.argv[1], sys.argv[2]
VERSIONES = dict(p.split('=') for p in os.environ['VERSIONES'].split())
fin = threading.Event(); UDID = None; fotos = 0

def run(*a, **k): return subprocess.run(a, capture_output=True, text=True, **k)
def di(*a): print(*a, flush=True)

class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def translate_path(self, ruta):
        return '/tmp/versiones' + urllib.parse.unquote(urllib.parse.urlsplit(ruta).path)
    def do_GET(self):
        ruta = urllib.parse.urlsplit(self.path).path
        if ruta.endswith('.html'):
            h = open(self.translate_path(self.path), encoding='utf-8').read()
            h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', '', h).replace('<head>', '<head><script>' + open('.github/safari/sesion.js', encoding='utf-8').read() + '</script>', 1).replace('</body>', '<script>' + open('.github/safari/guion.js', encoding='utf-8').read() + '</script></body>')
            c = h.encode(); self.send_response(200); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(c))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(c); return
        if not os.path.exists(self.translate_path(self.path)): di('FALTA', ruta)
        super().do_GET()
    def do_POST(self):
        global fotos
        d = json.loads(self.rfile.read(int(self.headers['Content-Length'] or 0)) or b'{}')
        if self.path == '/foto': foto(d['nombre'])
        else: di('DATO', json.dumps(d, ensure_ascii=False))
        self.send_response(204); self.end_headers()
        if self.path == '/fin': fin.set()

def foto(n):
    n = re.sub(r'\W+', '_', n); f = f'/tmp/{n}.png'
    run('xcrun', 'simctl', 'io', UDID, 'screenshot', f); run('sips', '-Z', '560', '-s', 'format', 'jpeg', '-s', 'formatOptions', '35', f, '--out', f'/tmp/{n}.jpg')
    if os.path.exists(f'/tmp/{n}.jpg'): di('IMAGEN', n, base64.b64encode(open(f'/tmp/{n}.jpg', 'rb').read()).decode())

for n, commit in VERSIONES.items():
    os.makedirs(f'/tmp/versiones/{n}', exist_ok=True)
    subprocess.run(f'git archive {commit} | tar -x -C /tmp/versiones/{n}', shell=True, check=True)
threading.Thread(target=http.server.ThreadingHTTPServer(('', 8101), Servidor).serve_forever, daemon=True).start()

d = json.loads(run('xcrun', 'simctl', 'list', 'devices', 'available', '-j').stdout)['devices']
todo = sorted(([int(x) for x in rt.split('iOS-')[1].split('-')], s['name'], s['udid']) for rt, l in d.items() if 'iOS-' in rt for s in l if s['name'].startswith(APARATO))
ver, nombre, UDID = todo[-1]; di('APARATO', nombre, ver)
run('xcrun', 'simctl', 'boot', UDID); run('xcrun', 'simctl', 'bootstatus', UDID, '-b'); run('xcrun', 'simctl', 'openurl', UDID, 'http://localhost:8101/nada') if MODO == 'safari' else None; time.sleep(25)

def abre(url):
    if MODO == 'safari': r = run('xcrun', 'simctl', 'openurl', UDID, url)
    else:
        run('xcrun', 'simctl', 'terminate', UDID, 'prueba.navegador')
        r = run('xcrun', 'simctl', 'launch', UDID, 'prueba.navegador', env={**os.environ, 'SIMCTL_CHILD_BASE': url, 'SIMCTL_CHILD_MODO': MODO})
    di('ABRE', url[:150], r.returncode, r.stderr[-300:])

if MODO != 'safari':
    app = '/tmp/Navegador.app'; os.makedirs(app, exist_ok=True)
    r = run('xcrun', '-sdk', 'iphonesimulator', 'swiftc', '-parse-as-library' if False else '-O', '-target', 'arm64-apple-ios17.0-simulator', '.github/safari/app/main.swift', '-o', f'{app}/Navegador'); di('COMPILA', r.returncode, r.stderr[-1500:])
    run('cp', '.github/safari/app/Info.plist', app); r = run('codesign', '-f', '-s', '-', app); r = run('xcrun', 'simctl', 'install', UDID, app); di('INSTALA', r.returncode, r.stderr[-300:])

VARIANTES = json.loads(os.environ.get('VARIANTES', '{"": ""}'))
for n in VERSIONES:
    for v, css in (VARIANTES.items() if n == 'rota' else [('', '')]):
        fin.clear(); abre(f'http://localhost:8101/{n}/index.html?' + urllib.parse.urlencode({'n': f'{MODO}-{n}{v}', 'css': css}))
        if not fin.wait(240): di('SIN RESPUESTA', n, v); foto(f'sin_respuesta_{MODO}_{n}')
