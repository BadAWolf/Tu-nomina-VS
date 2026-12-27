# Abre la web publicada y mira lo último que se ha subido. No crea cuentas ni envía nada.
import os, time
from selenium import webdriver
W=os.environ['WEB']
o=webdriver.ChromeOptions();o.add_argument('--headless=new');o.add_argument('--window-size=430,1000')
d=webdriver.Chrome(options=o);mal=0
def ver(n,ok,x=''):
    global mal;mal+=not ok;print(('BIEN ' if ok else 'MAL  ')+n,x)
d.get(W);time.sleep(5)
v=d.execute_script("return [...document.scripts].map(s=>s.src).filter(s=>/calculator\\.js/.test(s))[0]");ver('versión','2026122702' in v,v)
m=d.execute_script("return [...document.querySelectorAll('a[href$=\"-vigilante.html\"]')].map(a=>a.getAttribute('href')+'='+a.textContent.trim())")
ver('menú',all(any(g in x for x in m) for g in ['permisos-','baja-medica-','finiquito-','subrogacion-']),m)
r=d.execute_script("""window.VigilanteAuth={require:f=>f()};const s=(i,v)=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
mostrarVista('finiquito');s('f-inicio','2022-03-01');s('f-fin','2026-12-20');s('f-vacas','8');s('f-irpf','5');document.getElementById('switchUltimoMes').click();document.getElementById('btnCalcFiniquito').click();return document.getElementById('frow-sueldo').textContent.trim()""")
ver('finiquito, último mes','956,97' in r,r)
r=d.execute_script("""const s=(i,v)=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
mostrarVista('baja');s('b-inicio','2027-01-15');s('b-dias','30');document.getElementById('btnCalcBaja').click();return document.getElementById('b-info-base').textContent.trim()""")
ver('baja, mes de la base','noviembre de 2026' in r,r)
for p in ['permisos','baja-medica','finiquito','subrogacion']:
    d.get(W+p+'-vigilante.html');time.sleep(2)
    r=d.execute_script("return [document.title,document.querySelectorAll('h2').length,document.documentElement.scrollWidth-innerWidth]")
    ver('guía '+p,r[1]>4 and r[2]<=0,r)
g=[x for x in d.get_log('browser') if x['level']=='SEVERE'];print('errores de consola',[x['message'][:200] for x in g])
d.quit();raise SystemExit(mal)
