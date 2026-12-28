# La web publicada en Chrome, Edge y Firefox de Windows. No entra en ninguna cuenta ni envía nada.
import json, os, time, traceback
CASOS = [x for n in ('casos.json', 'casos_finiquito.json', 'casos_pluses.json') for x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), n)))]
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
        # Ocho puestos y pluses de servicio: arma, radioscopia y aeropuerto.
        prueba('ocho puestos en las cuatro calculadoras', js("return ['btn','fbtn','bbtn','xbtn'].map(p=>[...document.querySelectorAll('.cat-btn')].filter(b=>b.id.startsWith(p+'-')).length).join()") == '8,8,8,8', js("return document.getElementById('btn-sin_arma').textContent.trim()"))
        r = js("""const $=i=>document.getElementById(i),x=i=>$(i).textContent.replace(/(\\d)\\.(\\d{3},)/g,'$1$2'),toca=(...a)=>a.forEach(i=>$(i).click()),pon=(i,v)=>{$(i).value=v;$(i).dispatchEvent(new Event('input',{bubbles:true}));$(i).dispatchEvent(new Event('change',{bubbles:true}))},s=[],calc=()=>$('btnCalc').click();
            pon('hTTotal','162');s.push($('puesto-campos').hidden);toca('switchPuesto','p-arma-si');calc();s.push(x('r-bruto'));toca('p-arma-sueltas');calc();s.push(x('errorBox'));pon('p-arma-horas','60');calc();s.push(x('lbl-pelig'),x('r-pelig'),x('r-bruto'));
            s.push($('p-radioaero').hidden);toca('p-aero-si','p-radioaero-si');s.push($('p-radioaero').hidden);calc();s.push(x('lbl-p-aero'),x('r-p-aero'),x('r-p-radioaero'),x('r-bruto'));
            toca('btn-escolta');s.push($('card-puesto').hidden);calc();s.push(x('r-bruto'));toca('btn-sin_arma','p-radioaero-si','p-aero-si','p-arma-todo','p-arma-si','switchPuesto');calc();s.push(x('r-bruto'));return s""")
        prueba('pluses de servicio', r == [True, '1591,27 €', 'Escribe las horas con arma o elige «Todo el mes».', 'Plus peligrosidad — 60 h con arma × 1,11 €', '+66,60 €', '1477,97 €', True, False, 'Plus aeropuerto — 162 h × 0,82 €', '+132,84 €', '+236,52 €', '1847,33 €', True, '1904,90 €', '1435,45 €'], r)
        # Finiquito: arma a ratos y lo que falta por cobrar del último mes, con el cuadrante.
        r = js("""const $=i=>document.getElementById(i),x=i=>$(i).textContent.replace(/(\\d)\\.(\\d{3},)/g,'$1$2'),toca=(...a)=>a.forEach(i=>$(i).click()),pon=(i,v)=>{$(i).value=v;$(i).dispatchEvent(new Event('input',{bubbles:true}));$(i).dispatchEvent(new Event('change',{bubbles:true}))},s=[],antes=window.CUAD;
            window.CUAD={'2026-12':{1:{tramos:[{i:'22:00',f:'06:00'}]},5:{tramos:[{i:'08:00',f:'16:00'}]},28:{tramos:[{i:'22:00',f:'06:00'}]}}};pon('f-inicio','2026-01-01');pon('f-fin','2026-12-20');toca('switchUltimoMes');s.push($('f-um-noche').value,$('f-um-festivo').value,x('f-um-nota').includes('tu cuadrante de diciembre'));
            pon('f-um-noche','40');pon('f-um-festivo','16');pon('f-um-extra','8');calcFiniquitoRegistrado();s.push(x('fr-sueldo'),x('fr-um-noche'),x('fr-um-festivo'),x('flbl-um-extra'),x('fr-um-extra'));toca('f-arma-si','f-arma-sueltas');pon('f-arma-horas','60');calcFiniquitoRegistrado();s.push(x('fr-sueldo'));
            toca('f-arma-todo','f-arma-si','switchUltimoMes');window.CUAD=antes;return s""")
        prueba('finiquito: último mes y arma a ratos', r == ['8', '8', True, '+956,97 €', '+50,40 €', '+16,32 €', 'Horas extra — 8 h × 9,98 €', '+79,84 €', '+985,31 €'], r)
        # Finiquito: media de noches y festivos, y texto de las vacaciones a jornada parcial (el resultado se pinta sin entrar en ninguna cuenta).
        r = js("""const $=i=>document.getElementById(i),pon=(i,v)=>{$(i).value=v;$(i).dispatchEvent(new Event('input',{bubbles:true}));$(i).dispatchEvent(new Event('change',{bubbles:true}))},s=[];
            s.push($('f-media-field').style.display,$('f-vacas-pista').textContent);$('switchMediaF').click();s.push($('f-media-field').style.display);
            pon('f-inicio','2020-01-01');pon('f-fin','2026-12-27');pon('f-vacas','6.5');pon('f-tipodespido','improcedente');pon('f-media','75.6');calcFiniquitoRegistrado();s.push($('flbl-vacas').textContent,$('fr-vacas').textContent,$('fr-indem').textContent,$('f-notas-calculo').textContent);
            $('fjorn-parcial').click();pon('fhPactadas','120');s.push($('f-vacas-pista').textContent);calcFiniquitoRegistrado();s.push($('flbl-vacas').textContent);
            $('fjorn-completa').click();$('switchMediaF').click();return s""")
        prueba('finiquito: la casilla de los pluses empieza apagada y se abre', r[0] == 'none' and r[2] == 'block' and r[1] == 'Generas unos 2,58 días por mes trabajado.', r[:3])
        prueba('finiquito: la media entra en vacaciones e indemnización', r[3] == 'Vacaciones no disfrutadas (6,5 días × 50,22 €)' and r[4] == '+326,45 €' and r[5] == '+12.262,30 €' and '75,60 € al mes de media' in r[6], r[3:7])
        prueba('finiquito a jornada parcial: mismos días, según las horas', 'mismos días, unos 2,58 por mes' in r[7] and 'tus 120 h' in r[7] and '(120 h/mes)' in r[8], r[7:])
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
d = None
try:
    o = webdriver.ChromeOptions(); o.add_experimental_option('mobileEmulation', {'deviceMetrics': {'width': 390, 'height': 700, 'pixelRatio': 2, 'touch': True}, 'userAgent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'})
    d = webdriver.Chrome(options=o); js = d.execute_script; print('===== chrome como móvil', flush=True); d.get(URL); hasta(lambda: js('return !!window.VigilanteInstall'), 20); time.sleep(1.5)
    js("document.getElementById('cookie-banner').hidden=true;const h=document.getElementById('hTTotal');h.value='162';h.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('btnCalc').click()"); time.sleep(3.5)
    caja = "const f=e=>{const q=e.getBoundingClientRect();return q.height?[Math.round(q.top),Math.round(q.bottom)]:null};return {neto:f(document.getElementById('r-neto').closest('.neto-box')),res:f(document.getElementById('resultado')),aviso:f(document.getElementById('inst-banner')),alto:innerHeight}"
    r = js(caja); prueba('móvil: con el neto a la vista no sale el aviso', r['neto'] and 0 < r['neto'][0] and r['neto'][1] <= r['alto'] and not r['aviso'], r)
    js("window.scrollBy(0,460)"); time.sleep(2.6); r = js(caja); prueba('móvil: al bajar sale sin tapar el resultado', r['aviso'] and r['res'][1] <= r['aviso'][0] and abs(r['aviso'][1] - r['alto']) < 3, r)
except Exception: fallos += 1; traceback.print_exc()
finally:
    if d: d.quit()
print('RESULTADO', 'TODO BIEN' if not fallos else f'{fallos} fallos'); raise SystemExit(1 if fallos else 0)
