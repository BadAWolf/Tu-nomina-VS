# cuántas líneas ocupa cada rótulo y cuánto sobra; busca el tamaño mayor que cabe en tres
from foto import *
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);pg=br.new_page(viewport={'width':1080,'height':1920});pg.goto(O+'/video4/comp.html');pg.wait_for_timeout(600)
    r=pg.evaluate("""async()=>{await document.fonts.load('84px "Archivo Black"');const c=document.querySelector('#cap div'),o=[];for(const l of LINEAS){const mide=f=>{c.innerHTML='';c.style.fontSize=f+'px';l.x.split(' ').forEach(w=>{const s=document.createElement('span');let g=0;if(w[0]==='|'){g=62;w=w.slice(1)}s.textContent=w.replace(/\\*/g,'');if(g)s.style.fontSize=g+'px';c.append(s)});return new Set([...c.children].map(e=>Math.round(e.offsetTop/12))).size};let f=l.fs,n=mide(f),m=f;while(m>56&&mide(m)>3)m-=2;o.push([l.id,f,n,m])}return o}""")
    for x in r:
        if x[2]>3:print(x)
    br.close()
