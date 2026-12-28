import sys,os,json,base64,time
from playwright.sync_api import sync_playwright
O='http://127.0.0.1:8771';CORS={'access-control-allow-origin':O,'access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-allow-credentials':'true'}
b=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
EXP=int(time.time())+7200;UID='11111111-1111-4111-8111-111111111111'
USER={'id':UID,'aud':'authenticated','role':'authenticated','email':'tu@correo.com','email_confirmed_at':'2026-01-01T00:00:00Z','confirmed_at':'2026-01-01T00:00:00Z','is_anonymous':False,'app_metadata':{'provider':'email','providers':['email']},'user_metadata':{'nv_avatar':'m1223'},'identities':[],'created_at':'2026-01-01T00:00:00Z'}
TOKEN=b({'alg':'HS256','typ':'JWT'})+'.'+b({'sub':UID,'exp':EXP,'role':'authenticated','aud':'authenticated','email':USER['email'],'is_anonymous':False})+'.ZmlybWE'
FRAG=f'#access_token={TOKEN}&expires_at={EXP}&expires_in=7200&refresh_token=r1&token_type=bearer'
def abrir(p):
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--lang=es-ES'],env={**os.environ,'LANG':'es_ES.UTF-8','LC_ALL':'es_ES.UTF-8','LANGUAGE':'es'})
    c=br.new_context(viewport={'width':1080,'height':1920},locale='es-ES')
    c.add_init_script("try{localStorage.setItem('vigilante_cookie_preferences_v1',JSON.stringify({version:1,analytics:false,savedAt:Date.now()}))}catch(e){}")
    def rt(r):
        u=r.request.url
        if u.startswith(O): return r.abort() if 'frame-protection.js' in u else r.continue_()
        if 'supabase.co' in u:
            if r.request.method=='OPTIONS': return r.fulfill(status=204,headers=CORS)
            uno='object' in r.request.headers.get('accept','')
            if '/auth/v1/user' in u: d=USER
            elif '/auth/v1/token' in u: d={'access_token':TOKEN,'refresh_token':'r1','token_type':'bearer','expires_in':7200,'expires_at':EXP,'user':USER}
            elif 'legal_acceptances' in u: d={'version':'2026-12-27'} if uno else [{'version':'2026-12-27'}]
            elif 'marketing_preferences' in u: x={'email_at_consent':USER['email'],'own_news':False,'partner_offers':False,'personalize':False};d=x if uno else [x]
            else: d=[]
            return r.fulfill(status=200,headers=CORS,content_type='application/json',body=json.dumps(d))
        return r.abort()
    c.route('**/*',rt);pg=c.new_page();pg.on('pageerror',lambda e:print('ERR',str(e)[:300],flush=True));pg.on('dialog',lambda d:(print('DLG',d.message),d.dismiss()))
    pg.goto(O+'/video4/comp.html');pg.evaluate('f=>preparar(f)',FRAG);return br,pg
if __name__=='__main__':
    port=sys.argv[1]=='portada';ts=[15.0] if port else [float(x) for x in sys.argv[1].split(',')]
    with sync_playwright() as p:
        br,pg=abrir(p);n=0;i=0
        while i<len(ts):
            t=n/30;pg.evaluate('t=>seek(t)',t)
            if t>=ts[i]-1e-6:
                if port: pg.locator('#pant').screenshot(path='portada-movil.png')
                else: pg.screenshot(path=f'k{i:02d}.jpg',type='jpeg',quality=88)
                i+=1
            n+=1
        print('CIFRAS',pg.evaluate('JSON.stringify([window.CIFRAS,window.PAGA])'));br.close()
