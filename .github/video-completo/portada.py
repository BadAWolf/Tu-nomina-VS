# pantalla con el resultado para la portada
from foto import *
with sync_playwright() as p:
    br,pg=abrir(p);n=0;fin=pg.evaluate("V.ves.p[2]+.07")
    while n/30<fin:pg.evaluate('t=>seek(t)',n/30);n+=1
    pg.evaluate("()=>{for(const s of ['#netoN','#dedo','#onda','#mono'])document.querySelector(s).style.display='none'}");pg.locator('#pant').screenshot(path='portada-movil.png');br.close()
