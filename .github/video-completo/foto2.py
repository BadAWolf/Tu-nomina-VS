# python3 foto2.py 1.2,3.4 [prefijo]   saca fotogramas sueltos; avisa de cualquier error de la página
import sys
from foto import *
ts=[float(x) for x in sys.argv[1].split(',')];pre=sys.argv[2] if len(sys.argv)>2 else 'k'
with sync_playwright() as p:
    br,pg=abrir(p);n=0;i=0
    while i<len(ts):
        t=n/30
        try:pg.evaluate('t=>seek(t)',t)
        except Exception as x:print('FALLO en %.2f'%t,str(x)[:260]);break
        if t>=ts[i]-1e-6:pg.screenshot(path=f'{pre}{i:02d}.jpg',type='jpeg',quality=86);i+=1
        n+=1
    print('CIFRAS',pg.evaluate('JSON.stringify([window.CIFRAS,window.NETO,window.PAGA])'));br.close()
