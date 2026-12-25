# Abre la web publicada y pulsa «Continuar con Google», sin entrar en ninguna cuenta.
import time, traceback
from selenium import webdriver
import subprocess,sys,os
URL=os.environ.get('WEB') or 'http://localhost:4173/'
if 'localhost' in URL:
    subprocess.Popen([sys.executable,'-m','http.server','4173'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(5)
def chrome():
    o=webdriver.ChromeOptions();o.set_capability('goog:loggingPrefs',{'browser':'ALL'});o.add_argument('--window-size=1366,768');return webdriver.Chrome(options=o)
def edge():
    o=webdriver.EdgeOptions();o.set_capability('ms:loggingPrefs',{'browser':'ALL'});o.add_argument('--window-size=1366,768');return webdriver.Edge(options=o)
def firefox():
    d=webdriver.Firefox();d.set_window_size(1366,768);return d
VER="return {auth:!!window.VigilanteAuth,dlg:document.getElementById('auth-dialog').open,g:document.getElementById('auth-google').textContent,dis:document.getElementById('auth-google').disabled,st:document.getElementById('auth-status').textContent,not:(document.getElementById('account-notice')||{}).textContent,cls:document.documentElement.className}"
for nombre,abrir in (('chrome',chrome),('edge',edge),('firefox',firefox)):
    d=None
    try:
        d=abrir();print('=====',nombre,d.capabilities.get('browserVersion'))
        d.get(URL);time.sleep(4)
        print('version',d.execute_script("return [...document.scripts].map(s=>s.src).filter(s=>/supabase|auth\\.js/.test(s)).join(' ')"))
        print('antes',d.execute_script(VER))
        for b in d.find_elements('css selector','[data-auth-open="signin"]'):
            if b.is_displayed():b.click();break
        time.sleep(1.5);print('abierta',d.execute_script(VER))
        g=d.find_element('id','auth-google')
        try:g.click()
        except Exception as e:print('CLIC',str(e)[:300])
        time.sleep(.3)
        try:print('tras clic',d.execute_script(VER))
        except Exception as e:print('ya no esta la pagina')
        time.sleep(5);print('direccion',d.current_url[:110],'|',d.title[:80])
        try:
            for l in d.get_log('browser'):'Tracking Prevention' in l['message'] or l['level'] in('SEVERE',) and print('LOG',l['level'],l['message'][:300])
        except Exception:pass
    except Exception:traceback.print_exc()
    finally:
        if d:d.quit()
