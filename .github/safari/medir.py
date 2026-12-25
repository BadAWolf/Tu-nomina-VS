"""Abre la web en el Safari de un simulador, toca los botones de entrar y mide dónde sale la ventana."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

SALIDA = sys.argv[1]
VERSIONES = [('rota', '68d9e47'), ('buena', '8a7fdb6')]

def run(*a, **k):
    return subprocess.run(a, capture_output=True, text=True, **k)

def wd(metodo, ruta, cuerpo=None, puerto=4444, espera=120):
    datos = None if cuerpo is None else json.dumps(cuerpo).encode()
    r = urllib.request.Request(f'http://localhost:{puerto}{ruta}', data=datos, method=metodo, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=espera) as f:
            return json.loads(f.read() or b'{}').get('value')
    except urllib.error.HTTPError as e:
        texto = e.read().decode()[:600]
        raise RuntimeError(f'{metodo} {ruta} {e.code} {texto}')

def simuladores():
    d = json.loads(run('xcrun', 'simctl', 'list', 'devices', 'available', '-j').stdout)['devices']
    todo = [(rt.split('.')[-1], x['name'], x['udid']) for rt, l in d.items() if 'iOS' in rt for x in l]
    todo.sort(key=lambda x: [int(n) for n in x[0].replace('iOS-', '').split('-')], reverse=True)
    elegidos = []
    for clave in ('iPad Pro 13', 'iPhone 17 Pro', 'iPhone 17', 'iPhone 16'):
        for rt, nombre, udid in todo:
            if nombre.startswith(clave):
                if not any(e[1].split()[0] == nombre.split()[0] for e in elegidos):
                    elegidos.append((rt, nombre, udid))
                break
    return elegidos

MEDIR = """
const d=document.getElementById('auth-dialog'),r=d.getBoundingClientRect(),v=window.visualViewport,b=d.querySelector('.auth-body'),t=document.getElementById('auth-title').getBoundingClientRect(),s=document.getElementById('auth-submit').getBoundingClientRect();
return {abierta:d.open,modal:d.matches(':modal'),caja:[r.left,r.top,r.width,r.height].map(Math.round),titulo:Math.round(t.top),boton:Math.round(s.top),pagina:Math.round(scrollY),inner:[innerWidth,innerHeight],client:[document.documentElement.clientWidth,document.documentElement.clientHeight],
visual:[v.width,v.height,v.offsetTop,v.pageTop,v.scale].map(x=>Math.round(x*100)/100),dentro:Math.round(b.scrollTop),puede:b.scrollHeight-b.clientHeight,posicion:getComputedStyle(d).position,opacidad:getComputedStyle(d).opacity,foco:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),
toque:matchMedia('(hover: none) and (pointer: coarse)').matches,teclado:d.style.getPropertyValue('--auth-keyboard'),captcha:document.getElementById('auth-captcha').offsetHeight,alto:document.documentElement.scrollHeight}
"""

def main():
    raiz = os.getcwd()
    puertos = {}
    for i, (nombre, commit) in enumerate(VERSIONES):
        carpeta = f'/tmp/{nombre}'
        run('git', 'worktree', 'add', '-f', carpeta, commit)
        puertos[nombre] = 8101 + i
        # Safari pasa a https también lo local; aquí se sirve sin https.
        for f in os.listdir(carpeta):
            if f.endswith('.html'):
                h = open(f'{carpeta}/{f}', encoding='utf-8').read().replace('upgrade-insecure-requests', '')
                open(f'{carpeta}/{f}', 'w', encoding='utf-8').write(h)
        subprocess.Popen([sys.executable, '-m', 'http.server', str(puertos[nombre])], cwd=carpeta, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    drv = subprocess.Popen(['safaridriver', '-p', '4444', '--diagnose'], stdout=open(f'{SALIDA}/safaridriver.log', 'w'), stderr=subprocess.STDOUT)
    time.sleep(2)
    for rt, nombre, udid in simuladores():
        print(f'\n######## {nombre} · {rt} · {udid}', flush=True)
        run('xcrun', 'simctl', 'boot', udid)
        print(run('xcrun', 'simctl', 'bootstatus', udid, '-b').stdout[-300:])
        for dom in ('com.apple.mobilesafari', 'com.apple.Safari'):
            run('xcrun', 'simctl', 'spawn', udid, 'defaults', 'write', dom, 'AllowRemoteAutomation', '-bool', 'YES')
        caps = {'browserName': 'safari', 'platformName': 'iOS', 'safari:useSimulator': True, 'safari:deviceUDID': udid}
        sesion = None
        for intento in range(3):
            try:
                v = wd('POST', '/session', {'capabilities': {'alwaysMatch': caps}}, espera=240)
                sesion = v['sessionId']; print('sesión', json.dumps(v.get('capabilities', {}))[:400]); break
            except Exception as e:
                print('sin sesión:', e); time.sleep(8)
        if not sesion:
            run('xcrun', 'simctl', 'io', udid, 'screenshot', f'{SALIDA}/{nombre.replace(" ", "_")}_sin_sesion.png'); continue
        S = f'/session/{sesion}'
        def js(codigo, *args): return wd('POST', S + '/execute/sync', {'script': codigo, 'args': list(args)})
        def toca(selector):
            el = wd('POST', S + '/element', {'using': 'css selector', 'value': selector}); el = list(el.values())[0]
            wd('POST', S + f'/element/{el}/click', {})
        def foto(n):
            f = f'{SALIDA}/{nombre.split()[0]}_{n}.png'
            run('xcrun', 'simctl', 'io', udid, 'screenshot', f); run('sips', '-Z', '1100', '-s', 'format', 'jpeg', '-s', 'formatOptions', '55', f, '--out', f[:-4] + '.jpg'); os.path.exists(f) and os.remove(f)
        for version, puerto in puertos.items():
            print(f'=== {version}', flush=True)
            for caso, preparar, boton in (
                ('arriba', 'scrollTo(0,0)', '.topbar-login'),
                ('tarjeta-registro', "document.querySelector('#account-guest [data-auth-open=signup]').scrollIntoView({block:'center'})", '#account-guest [data-auth-open=signup]'),
                ('tarjeta-entrar', "document.querySelector('#account-guest [data-auth-open=signin]').scrollIntoView({block:'center'})", '#account-guest [data-auth-open=signin]'),
            ):
                try:
                    wd('POST', S + '/url', {'url': f'http://localhost:{puerto}/index.html?{caso}'}); time.sleep(2.5)
                    print('   hay ventana', js("return !!document.getElementById('auth-dialog')&&!!window.VigilanteAuth"))
                    js("const b=document.getElementById('cookie-banner');if(b)b.hidden=true;" + preparar); time.sleep(.8)
                    antes = js('return [Math.round(scrollY),innerHeight]')
                    toca(boton); time.sleep(1.2); m = js(MEDIR); print(caso, 'antes', antes, json.dumps(m), flush=True); foto(f'{version}_{caso}')
                    toca('#auth-email'); time.sleep(1.8); m = js(MEDIR); print('   con correo tocado', json.dumps(m), flush=True); foto(f'{version}_{caso}_teclado')
                except Exception as e:
                    print(caso, 'ERROR', e, flush=True); foto(f'{version}_{caso}_error')
        try: wd('DELETE', S)
        except Exception: pass
        run('xcrun', 'simctl', 'shutdown', udid)
    drv.terminate()

main()
