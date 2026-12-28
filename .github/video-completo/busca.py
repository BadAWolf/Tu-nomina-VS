# python3 busca.py palabra|otra   recorre el vídeo y dice cuándo se ve ese texto, en el vídeo o en las pantallas de la web
import sys
from foto import *
JS="""re=>{re=new RegExp(re,'i');const out=[];const vis=(el,w)=>{for(let x=el;x&&x.nodeType===1;x=x.parentElement){const s=w.getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;}const r=el.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<w.innerHeight&&r.right>0&&r.left<w.innerWidth;};
const mira=(d,w,q)=>{const it=d.createTreeWalker(d.body,4);let n;while(n=it.nextNode())if(re.test(n.nodeValue)&&vis(n.parentElement,w))out.push(q+': '+n.nodeValue.trim().slice(0,70));};
mira(document,window,'vídeo');if(document.querySelector('#movil').style.display!=='none')for(const f of document.querySelectorAll('#pant iframe'))if(getComputedStyle(f).display!=='none')mira(f.contentDocument,f.contentWindow,f.id);return out;}"""
with sync_playwright() as p:
    br,pg=abrir(p);v={};fin=pg.evaluate('FIN');N=int(fin*30)
    for n in range(N):
        t=n/30;pg.evaluate('t=>seek(t)',t)
        if n%3==0:
            for x in pg.evaluate(JS,sys.argv[1]):v.setdefault(x,[t,t])[1]=t
    for k,(a,b) in v.items():print('%6.1f a %6.1f  %s'%(a,b,k))
    print('nada' if not v else '%d textos'%len(v),'· revisados %d momentos'%(N//3));br.close()
