# Busca rótulos de más de tres líneas o que pisen a la mascota, y textos fuera de la pantalla.
from foto import *
JS="""()=>{const v=[...document.querySelectorAll('#cap span')].map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>+e.style.opacity>0&&r.width);const L=[...new Set([...document.querySelectorAll('#cap span')].map(e=>Math.round(e.offsetTop/12)))].length;
const m=['#mono #gorra','#mono #bI circle','#mono #bD circle'].map(s=>document.querySelector(s).getBoundingClientRect());const c=v.filter(([e,r])=>m.some(q=>r.left<q.right-4&&r.right>q.left+4&&r.top+12<q.bottom&&r.bottom-14>q.top)).map(([e])=>e.textContent);
const f=v.filter(([e,r])=>r.left<20||r.right>1060).map(([e])=>e.textContent);return [L,c,f]}"""
with sync_playwright() as p:
    br,pg=abrir(p);vis={}
    for n in range(int(pg.evaluate('FIN')*30)):
        t=n/30;pg.evaluate('t=>seek(t)',t)
        if n%2==0 and t>=1.4:
            l,c,f=pg.evaluate(JS)
            if l>3 or c or f:
                k=(l if l>3 else 0,tuple(c),tuple(f));vis.setdefault(k,[t,t])[1]=t
    for k,(a,z) in vis.items():print(f'{a:.2f}-{z:.2f}',k)
    print('fin');br.close()
