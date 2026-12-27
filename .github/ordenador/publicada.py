# La web publicada en Chrome, Edge y Firefox de Windows. No entra en ninguna cuenta ni envía nada.
import json, os, time, traceback
CASOS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'casos.json')))
from selenium import webdriver
URL = os.environ.get('WEB') or 'https://calculadoravigilante.com/'
def chrome():
    o = webdriver.ChromeOptions(); o.set_capability('goog:loggingPrefs', {'browser': 'ALL'}); o.add_argument('--window-size=1366,768'); return webdriver.Chrome(options=o)
def edge():
    o = webdriver.EdgeOptions(); o.set_capability('ms:loggingPrefs', {'browser': 'ALL'}); o.add_argument('--window-size=1366,768'); return webdriver.Edge(options=o)
def firefox():
    d = webdriver.Firefox(); d.set_window_size(1366, 768); return d
PAGINAS = ['comunidad', 'contacto', 'condiciones', 'privacidad', 'convenio-2026', 'derechos-vigilante', 'guia-nomina-vigilante', 'permisos-vigilante', 'baja-medica-vigilante', 'finiquito-vigilante', 'subrogacion-vigilante', 'preguntas-frecuentes', 'sindicatos', 'formacion', 'material']
fallos = 0
def prueba(t, ok, *extra):
    global fallos; fallos += not ok; print('BIEN' if ok else 'MAL ', t, *extra, flush=True)
def hasta(f, s=12):
    t = time.time()
    while time.time() - t < s:
        try:
            r = f()
            if r: return r
        except Exception: pass
        time.sleep(.15)
    return None
for nombre, abrir in (('chrome', chrome), ('edge', edge), ('firefox', firefox)):
    d = None
    try:
        d = abrir(); print('=====', nombre, d.capabilities.get('browserVersion'), flush=True); d.get(URL); js = d.execute_script
        prueba('carga la cuenta', hasta(lambda: js('return !!window.VigilanteAuth'), 20), js("return document.querySelector('script[src^=\"auth.js\"]').getAttribute('src')")); time.sleep(1.5)
        js("window.__marca=7;const c=document.getElementById('cookie-banner');if(c)c.hidden=true")
        js("document.querySelector('.topbar-login').click()"); time.sleep(1); prueba('la ventana de entrar se abre', js("return document.getElementById('auth-dialog').open"), js("const r=document.getElementById('auth-dialog').getBoundingClientRect();return [r.top,r.height,innerHeight].map(Math.round)"))
        prueba('logo de Google', js("return getComputedStyle(document.getElementById('auth-google'),'::before').backgroundImage.includes('google.png')"))
        yo = d.current_window_handle; d.find_element('id', 'auth-google').click(); otra = hasta(lambda: [h for h in d.window_handles if h != yo], 12); prueba('Google se abre en otra ventana', otra)
        if otra:
            d.switch_to.window(otra[0]); prueba('es la página de Google', hasta(lambda: 'accounts.google.com' in d.current_url, 15), d.current_url[:60], '|', d.title[:60]); d.close(); d.switch_to.window(yo)
            prueba('al cerrar Google, el botón vuelve y la página no se ha recargado', hasta(lambda: js("const g=document.getElementById('auth-google');return window.__marca===7&&!g.disabled&&g.textContent.includes('Continuar')"), 12))
        js("document.getElementById('auth-dialog').close()"); js("const h=document.getElementById('hTTotal');h.value='171';h.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('btnCalc').click()"); time.sleep(1); prueba('calcula la nómina', js("return document.getElementById('r-neto').textContent") in ('1.407,01 €', '1407,01 €'), js("return document.getElementById('r-neto').textContent"))
        r = js("const C=window.VigilanteCalc;let mal=[],n={};for(const [f,o,r,k] of arguments[0]){n[f]=(n[f]||0)+1;let m;try{m=C[f](o)}catch(e){m={}}if(k.some((x,i)=>!(Math.abs(m[x]-Number(r[i]))<.004)))mal.push([f,k.map(x=>m[x]),r])}return [n,mal.length,mal.slice(0,3)]", CASOS)
        prueba('la web calcula igual que el programa aparte', r[1] == 0, r)
        # Paga extra: solo en el menú.
        prueba('la portada sigue con tres pestañas', js("return [...document.querySelectorAll('.tab-selector .tab-btn')].map(b=>b.id).join()") == 'tab-nomina,tab-finiquito,tab-baja')
        js("document.getElementById('menu-btn').click()"); time.sleep(.6); d.find_element('css selector', '#menu-panel a[href="index.html#paga-extra"]').click(); time.sleep(.8)
        ve = "return ['view-nomina','view-paga','cabecera-paga'].filter(i=>getComputedStyle(document.getElementById(i)).display!=='none').join()"
        prueba('la paga extra se abre desde el menú sin recargar', js(ve) == 'view-paga,cabecera-paga' and js('return window.__marca') == 7, js("return [location.href,document.querySelector('#x-pagas .active').textContent,document.querySelector('#xbtn-sin_arma .cat-salary').textContent]"))
        js("document.getElementById('btnCalcPaga').click()"); time.sleep(.6); prueba('sin fecha lo dice y no pide la cuenta', 'fecha en que empezaste' in js("return document.getElementById('x-errorBox').textContent") and not js("return document.getElementById('auth-dialog').open"))
        js("const f=document.getElementById('x-inicio');f.value='2026-05-29';f.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('btnCalcPaga').click()"); time.sleep(1); prueba('al calcular sin cuenta pide el registro', js("return document.getElementById('auth-dialog').open&&document.getElementById('auth-title').textContent") == 'Crea tu cuenta gratis'); js("document.getElementById('auth-dialog').close()")
        d.back(); time.sleep(.6); prueba('«atrás» vuelve a la calculadora', js(ve) == 'view-nomina', js("return document.getElementById('hTTotal').value"))
        d.get(URL + 'condiciones.html'); time.sleep(.8); prueba('condiciones del 27 de diciembre', '27 de diciembre de 2026' in js("return document.querySelector('main').textContent")); d.get(URL); hasta(lambda: js('return !!window.VigilanteAuth'), 20); time.sleep(1)
        tema = js("return !!document.getElementById('menu-tema')")
        if tema:
            js("document.getElementById('menu-btn').click()"); time.sleep(.5); js("document.getElementById('menu-tema').click()"); prueba('modo oscuro', js("return document.documentElement.classList.contains('nv-oscuro')"), js("return getComputedStyle(document.body).backgroundColor"))
            d.get(URL + 'convenio-2026.html'); time.sleep(1); prueba('se recuerda en otra página', js("return document.documentElement.classList.contains('nv-oscuro')")); js("document.getElementById('menu-tema').click()"); prueba('se apaga', not js("return document.documentElement.classList.contains('nv-oscuro')"))
        else: print('sin modo oscuro todavía')
        for p in PAGINAS:
            d.get(URL + p + '.html'); time.sleep(.5)
            if not js("return document.querySelectorAll('h1').length===1 && !!document.querySelector('.menu-lista')"): prueba('página ' + p, False)
        print('BIEN', len(PAGINAS), 'páginas')
        try:
            graves = [l['message'][:220] for l in d.get_log('browser') if l['level'] == 'SEVERE' and 'Tracking Prevention' not in l['message']]; prueba('sin errores graves', not graves, graves[:4])
        except Exception: pass
    except Exception: fallos += 1; traceback.print_exc()
    finally:
        if d: d.quit()
print('RESULTADO', 'TODO BIEN' if not fallos else f'{fallos} fallos'); raise SystemExit(1 if fallos else 0)
