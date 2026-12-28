(function(){
const $=s=>document.querySelector(s),L=window.LINEAS,X=window.ESC,{v,e,q,T,nodo}=X,FIN=window.FIN;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,out=k=>1-Math.pow(1-k,3);
const back=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2);};
const p=(t,a,d)=>cl((t-a)/d),E=1.8718,sfx=(...x)=>window.SFX.push(...x);
const VE='#21634f',AZ='#27335c',AM='#f6cf5c',NO='#0e1830',cla=['#fff','#f9dc6b'],osc=['#143d31','#21634f'];
/* fondo de cada escena */
const F=[[0,AM,...osc],...[['cuenta',VE],['google',AZ],['avatar',AM],['puesto',VE],['pluses',AZ],['otro',VE],['horas',AZ],['noche',NO],['modoc',VE],['otrahora',AZ],['undia',VE],['vacas',AZ],['parcial',VE],['menos',AZ],['completa',VE],['pagas',AZ],['irpf',VE],['pdf',AM],['arriba',AZ],['ultimo',VE],['media',AZ],['baja',VE],['paga',AM],['guias',VE],['oscuro',NO],['t27',AZ],['menu',VE],['nadie',AZ],['cierre',AM]].map(([i,c])=>[T(i),c,...(c===AM?osc:cla)])];
function tramo(t){let i=0;while(i+1<F.length&&t>=F[i+1][0])i++;return i;}
function rayas(el,c){el.style.background=c;if(!el.dataset.k){el.dataset.k=1;for(let i=0;i<3;i++){const r=document.createElement('div');r.className='raya';r.style.top=(260+i*620)+'px';el.append(r);}}}
/* capítulos de la barra de arriba */
const CAP=[['Tu cuenta','cuenta'],['Puesto y pluses','puesto'],['Tus horas','horas'],['Jornada y pagas','parcial'],['Tu nómina','irpf'],['Finiquito y baja','arriba'],['Paga extra','paga'],['Guías y más','guias'],['Comunidad','menu']].map(([n,i],k,a)=>({n,a:T(i),b:T(k+1<a.length?a[k+1][1]:'cierre')}));
$('#barra div').innerHTML=CAP.map(c=>`<i style="flex:${(c.b-c.a).toFixed(2)}"><b></b></i>`).join('');
let W,D,hechos=0,ev=[];const {toques,mov,acc,luz,mant,hojas}=X;
const centro=n=>{const r=n.getBoundingClientRect();return [20+(r.left+r.width/2)*E,20+(r.top+r.height/2)*E];};
const eur=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d),)/g,'.')+' €';
/* tarjetas: id, entra, sale */
const tarj=[['#tArma',e('sueltas')+.12,T('otro')+.05],['#tNoche',q('noche',1)+.28,T('modoc')+.02],['#tJorn',v('menos')-.12,T('completa')+.05],['#netoN',q('ves',2)+.12,T('pdf')+.02],['#cuad',v('solos')+.28,v('solos')+2.0],['#tMedia',q('media',1)+.05,T('baja')],['#neto',q('cual',2)+.75,T('guias')],['#goog',X.gA,X.gB],['#t27',v('t27')+1.45,T('menu')-.02]];
/* etiquetas sueltas: texto, x, y, entra, sale, giro */
const PIN=[['¿Y mis noches?',80,1330,v('gancho')+.55,v('paso')-.12],['¿Y los festivos?',520,1450,v('gancho')+.95,v('paso')-.12],['¿Y el plus de arma?',210,1575,v('gancho')+1.4,v('paso')-.12],
 ...[['Nómina',70,1300],['Cuadrante',395,1285],['Pluses',780,1305],['Finiquito',90,1430],['Baja',465,1420],['Paga extra',705,1435],['Guías',60,1560],['Modo oscuro',290,1550],['Comunidad',680,1565]].map(([a,x,y],i)=>[a,x,y,v('paso')+.35+i*.17,T('cuenta')+.02]),
 ['Ocho puestos, también auxiliar',150,1735,v('puesto')+.3,v('puesto')+1.35],
 ['MES',300,1450,q('baja',1)+.95,T('paga')],['Por ley, la de dos meses antes',130,1590,q('baja',1)+1.7,T('paga')]];
sfx([.95,'paso'],...F.slice(1).map(f=>[f[0],'paso']),...PIN.map(x=>[x[3],'pop']));
sfx([e('acepta')+.15,'neto'],[X.gA+.9,'neto'],[e('avatar')+.55,'neto'],[tarj[0][1]+.02,'pop'],[tarj[0][1]+.35,'neto'],[tarj[1][1]+.05,'pop'],[q('noche',2)+.3,'neto'],[v('menos')-.08,'pop'],[v('menos')+1.0,'pop'],[q('menos',1)+1.05,'neto'],[tarj[3][1]+.05,'neto'],[T('pdf')+.1,'papel'],[v('solos')+.32,'papel'],[v('solos')+2.0,'neto'],[tarj[5][1],'pop'],[q('media',1)+1.5,'neto'],[tarj[6][1]+.05,'neto'],[T('t27')+.75,'papel'],[tarj[8][1]+.05,'pop'],[tarj[8][1]+.4,'neto'],[v('grupo')+.8,'pop'],[v('grupo')+1.9,'pop'],[v('cierre')+.2,'pop'],[e('cierre')+.35,'neto']);
for(let i=0;i<6;i++)sfx([v('ofertas')+.45+i*.17,'pop'],[v('nadie')+.1+i*.17,'pop']);
for(let i=0;i<24;i++)sfx([v('cierre')+.95+i*1.7/24,'tecla']);

const preparaEv=()=>{ev=[...toques.map(x=>({t:x.t,q:x.f})),...acc,...mov.map(m=>({t:m.t,q:()=>{m.a=W.scrollY;m.b=m.y();m.on=1;}}))].map((x,i)=>({...x,i})).sort((a,b)=>a.t-b.t||a.i-b.i);toques.sort((a,b)=>a.t-b.t);};
$('#pines').innerHTML=PIN.map(x=>`<div class="pin" style="left:${x[1]}px;top:${x[2]}px">${x[0]}</div>`).join('');

window.preparar=async function(frag){
  const B='/tu-nomina-vs/',pg={'#web':'index.html'+frag,'#g1':'permisos-vigilante.html','#g2':'baja-medica-vigilante.html','#g3':'finiquito-vigilante.html','#g4':'subrogacion-vigilante.html','#g5':'convenio-2026.html','#g6':'derechos-vigilante.html','#g7':'comunidad.html'},hij=Object.keys(pg).slice(1);
  await Promise.all(Object.entries(pg).map(([s,u])=>new Promise(r=>{const f=$(s);f.onload=r;f.src=B+u;})));
  W=$('#web').contentWindow;D=$('#web').contentDocument;window.W=W;X.conecta(W,D);
  for(let i=0;i<80&&!(W.VigilanteAuth&&W.VigilanteAuth.member);i++)await new Promise(r=>setTimeout(r,100));
  if(!W.VigilanteAuth||!W.VigilanteAuth.member)throw Error('sin cuenta');
  await new Promise(r=>setTimeout(r,900));
  const css='*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important;caret-color:transparent!important}html{scrollbar-width:none}::-webkit-scrollbar{display:none}:focus,:focus-visible{outline:none!important}#auth-captcha,#cookie-banner,#inst-banner,.auth-toast{display:none!important}#auth-dialog,#avatar-dialog{opacity:1!important}html.sin-avatar .topbar-avatar{display:none!important}';
  for(const s of Object.keys(pg)){const d=$(s).contentDocument,n=d.createElement('style');n.textContent=css;d.head.append(n);d.defaultView.Element.prototype.scrollIntoView=function(){};}
  for(const s of hij){const d=$(s).contentDocument;d.documentElement.classList.remove('guide-gated','nv-oscuro');d.documentElement.classList.add('nv-signed-in','nv-member');const g=d.querySelector('#guide-gate');if(g)g.hidden=true;}
  D.documentElement.classList.add('sin-avatar');const tm=D.querySelector('.topbar-member');if(tm)tm.classList.remove('has-avatar');
  W.CUAD=Object.create(null);W.guardarOCompartir=()=>{};
  /* cifras de las tarjetas, sacadas de la propia calculadora */
  const C=W.VigilanteCalc,o={categoria:'sin_arma',conductor:false,jornada:'completa',responsable:false,residencia:false,inicio:'2020-03-01',fin:'2026-12-20',diasVac:10,prorrateadas:{},motivo:'improcedente',irpf:0};
  const a=C.calcularFiniquito(o),b=C.calcularFiniquito({...o,mediaVariables:75.6});
  $('#v0').textContent=eur(a.valorDiaVac);$('#v1').textContent=eur(b.valorDiaVac);$('#i0').textContent=eur(a.indem);$('#i1').textContent=eur(b.indem);
  window.CIFRAS={v0:a.valorDiaVac,v1:b.valorDiaVac,i0:a.indem,i1:b.indem};
  document.querySelectorAll('.cara').forEach(c=>{c.innerHTML=W.VigilanteAvatar.svg(c.dataset.c);});
  let s='';for(let i=0;i<70;i++){const x=(i*397)%1080,y=(i*i*53+i*211)%1250,r=1.6+(i%4)*.9;s+=`<circle class="es" cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;}
  $('#cielo').innerHTML=s+'<path id="luna" d="M196 432a80 80 0 1 0 64 127 64 64 0 0 1-64-127Z" fill="#f9dc6b"/>';
  $('#port .pr').innerHTML=[210,820,1430].map(y=>`<div class="raya" style="top:${y}px;transform:rotate(-24deg)"></div>`).join('');
  /* la mascota de la portada es una copia fija */
  const co=$('#mono').cloneNode(true);co.removeAttribute('id');co.style.cssText='position:absolute;left:0;top:0;width:840px;height:900px;transform-origin:0 0;transform:translate(628px,1010px) scale(.6) rotate(-3deg)';co.querySelector('#bD').setAttribute('transform','rotate(-95 50 31)');co.querySelector('#bo').style.opacity=0;co.querySelector('#pup').setAttribute('transform','translate(-1.6 .8)');$('#port').append(co);
  preparaEv();
  await document.fonts.ready;for(const f of ['84px "Archivo Black"','700 40px Poppins','600 40px Poppins','500 40px Poppins'])await document.fonts.load(f);
};
/* rótulos */
const cap=$('#cap div');let capI=-1,pal=[];
function palabras(i){cap.innerHTML='';cap.style.fontSize=(L[i].fs||90)+'px';pal=[];const l=L[i],ws=l.x.split(' '),lar=w=>w.replace(/[*|]/g,'').length+1.5,ti=[];let k=0;
  (l.p||l.z.map(z=>[z[0],z[2]-z[1],z[3]])).forEach(([o,d,n])=>{const g=ws.slice(k,k+n),tt=g.reduce((a,w)=>a+lar(w),0);let c=0;g.forEach(w=>{ti.push(o+d*c/tt-.04);c+=lar(w);});k+=n;});
  if(k!==ws.length)throw Error('palabras: '+l.x);
  ws.forEach((w,j)=>{let gr=0;if(w[0]==='|'){gr=62;w=w.slice(1);}const fu=/\*/.test(w);w=w.replace(/\*/g,'');const s=document.createElement('span');s.textContent=w;if(gr)s.style.fontSize=gr+'px';cap.append(s);pal.push({s,t:ti[j],fu:fu||!!gr});});}
function hablando(t){for(const l of L)for(const z of l.z){const u=t-z[0];if(u>=0&&u<=z[2]-z[1])return Math.min(1,parseInt(ENV[Math.round((z[1]+u)*30)]||'0',36)/24);}return 0;}
/* la mascota */
const fiesta=[[tarj[0][1]+.3,T('otro')],[q('noche',2)+.2,T('modoc')],[e('acepta')+.2,T('google')],[tarj[3][1]+.1,T('pdf')],[tarj[5][1]+1.3,T('baja')],[tarj[6][1]+.1,T('guias')]];
function mono(t){
  const m=$('#mono'),A=T('cuenta'),B=T('t27'),C=T('menu'),N=T('nadie'),Z=T('cierre');let x,y,s,rot=0,bi=0,bd=0,sent=0,z=14,feliz=0;
  if(t<A){const k=back(p(t,1.02,.5));x=165;y=lerp(1900,560,k)+p(t,A-.25,.3)*1500;s=.88;rot=Math.sin(t*2.4)*2;
    if(t<v('paso')){bd=-58-Math.sin(t*5)*9;bi=58+Math.sin(t*5)*9;}else{bd=-60+Math.sin(t*6)*10;bi=40+Math.sin(t*9)*12;}}
  else if(t<B||(t>=C&&t<N)){const a=t<B?A:C,c=out(p(t,a+.1,.55));x=672;y=lerp(1720,322,c)-Math.sin(p(t,a+.6,.3)*Math.PI)*24;s=.44;sent=1;rot=Math.sin(t*2)*1.6;
    const l=L.findLast(k=>t>=k.t),u=t-l.t;bi=u<.5?-50*Math.sin(u/.5*Math.PI):0;bd=Math.sin(t*3)*5;
    if(fiesta.some(([a,b])=>t>a&&t<b)){feliz=1;bi=70+Math.sin(t*16)*12;bd=-70-Math.sin(t*16)*12;y-=Math.abs(Math.sin(t*7))*24;}
    const f=t<B?B:N;if(t>f-.3)x+=p(t,f-.3,.3)*600;}
  else if(t<C){const c=back(p(t,B+.15,.5));x=742;y=lerp(1950,890,c)+p(t,C-.3,.3)*1300;s=.52;bi=20;bd=-60+Math.sin(t*5)*14;rot=Math.sin(t*2.4)*2;if(t>B+1&&t<B+2.1)y-=Math.abs(Math.sin((t-B-1)*5.7))*40;}
  else if(t<Z){const c=back(p(t,N+.05,.5));x=246;y=lerp(1950,752,c)+p(t,Z-.25,.3)*1300;s=.7;bi=62+Math.sin(t*5)*10;bd=-62-Math.sin(t*5)*10;feliz=1;rot=Math.sin(t*2.4)*2.4;y-=Math.abs(Math.sin(t*3.4))*12;}
  else{const c=back(p(t,Z+.25,.55));x=165;y=lerp(1950,760,c);s=.88;bd=-95+Math.sin(t*9)*18;rot=Math.sin(t*2.4)*2;y-=Math.abs(Math.sin(t*3.2))*14;}
  if(t>=T('pdf')&&t<T('arriba'))z=18;
  m.style.zIndex=z;m.style.transform=`translate(${x}px,${y}px) scale(${s})`;
  $('#cuerpo').setAttribute('transform',`rotate(${rot} 32 55) translate(0 ${Math.sin(t*4)*.6})`);
  $('#bI').setAttribute('transform',`rotate(${bi} 14 31)`);$('#bD').setAttribute('transform',`rotate(${bd} 50 31)`);
  const pat=sent?Math.sin(t*4)*9:0;$('#pI').setAttribute('transform',`rotate(${pat} 26 50)`);$('#pD').setAttribute('transform',`rotate(${-pat} 38 50)`);
  const pe=t%2.9,bl=pe>2.75?Math.abs(1-(pe-2.75)/.075):1;$('#ojos').setAttribute('transform',`translate(0 ${26*(1-Math.max(.08,bl))}) scale(1 ${Math.max(.08,bl)})`);
  const duda=t<v('paso')-.1&&t>1.6;$('#pup').setAttribute('transform',`translate(${sent?-1:duda?Math.sin(t*2.2)*1.6:0} ${sent?2:duda?-1.6:0})`);
  const h=hablando(t);$('#bo').setAttribute('ry',(.6+h*3.6).toFixed(2));$('#bo').style.opacity=h>.12?1:0;$('#so').style.opacity=h>.12?0:1;
  $('#cI').setAttribute('transform',`rotate(${duda?-14:-4} 24 18) translate(0 ${-h*.8-feliz*1.4-(duda?1.4:0)})`);$('#cD').setAttribute('transform',`rotate(4 40 18) translate(0 ${-h*.8-feliz*1.4})`);
}
let PAGA=0,NETO=0,avaK='',avaT=-9;
const num=s=>parseFloat(s.replace(/[^\d,]/g,'').replace(',','.'));
window.seek=function(t){
  while(hechos<ev.length&&ev[hechos].t<=t+1e-6){ev[hechos].q();hechos++;}
  for(const m of mov)if(m.on){const k=p(t,m.t,m.d);W.scrollTo(0,lerp(m.a,m.b,io(k)));if(k>=1)m.on=0;}
  /* fondo */
  const i=tramo(t),a=$('#fondoA'),b=$('#fondoB');rayas(b,F[i][1]);rayas(a,F[Math.max(0,i-1)][1]);
  const k=i?io(p(t,F[i][0],.32)):1;b.style.clipPath=`polygon(0 0,${k*150}% 0,${k*150-50}% 100%,0 100%)`;
  document.querySelectorAll('.bg .raya').forEach((r,n)=>{r.style.transform=`translateX(${((t*40+n*130)%400)-200}px) rotate(-24deg)`;});
  /* barra de capítulos */
  const ba=$('#barra'),ci=CAP.findLastIndex(c=>t>=c.a);
  if(ci>=0&&t<T('cierre')){ba.style.display='block';ba.style.opacity=p(t,CAP[0].a+.1,.3);const c=CAP[ci],pp=$('#barra p');pp.textContent=c.n;pp.style.color=F[i][2];pp.style.opacity=.55+.45*(1-p(t,c.a+1.6,.4));
    ba.querySelectorAll('i').forEach((x,n)=>{x.style.background=F[i][1]===AM?'#143d312e':'#ffffff38';const y=x.firstChild;y.style.background=F[i][3];y.style.width=100*p(t,CAP[n].a,CAP[n].b-CAP[n].a)+'%';});}
  else ba.style.display='none';
  /* noche */
  const cie=$('#cielo'),NB=T('noche'),OS=T('oscuro'),no=Math.max(p(t,OS+.1,.5)*(1-p(t,T('t27')-.25,.25)),.85*p(t,NB+.15,.5)*(1-p(t,T('modoc')-.25,.25)));cie.style.display=no?'block':'none';if(no){cie.style.opacity=no;cie.querySelectorAll('.es').forEach((x,n)=>{x.style.opacity=.35+.65*Math.abs(Math.sin(t*1.7+n));});$('#luna').style.opacity=t>=OS?1:0;$('#luna').setAttribute('transform',`translate(0 ${(1-out(p(t,OS+.2,.7)))*300})`);}
  /* rótulo */
  const li=L.findLastIndex(x=>t>=x.t);if(li>=0){if(li!==capI){capI=li;palabras(li);}
  pal.forEach(w=>{const u=p(t,w.t,.16);w.s.style.opacity=u?1:0;w.s.style.transform=`scale(${u?lerp(.6,1,back(u)):.6})`;w.s.style.color=w.fu?F[i][3]:F[i][2];});
  cap.style.opacity=li===L.length-1?1:1-p(t,L[li].f-.12,.12);}
  /* móvil */
  const mv=$('#movil'),A=T('cuenta'),PD=T('pdf'),AR=T('arriba'),B=T('t27'),C=T('menu'),N=T('nadie');let my=2000;
  if(t>=A)my=lerp(1400,0,out(p(t,A+.05,.55)));if(t>=PD)my=lerp(0,250,io(p(t,PD,.4)));if(t>=AR)my=lerp(250,0,io(p(t,AR,.4)));if(t>=B)my=lerp(0,1500,io(p(t,B,.45)));if(t>=C)my=lerp(1400,0,out(p(t,C+.05,.55)));if(t>=N)my=lerp(0,1500,io(p(t,N,.45)));
  mv.style.transform=`translateY(${my}px)`;mv.style.display=t<A||(t>B+.5&&t<C)||t>N+.5?'none':'block';
  hojas.forEach(([s,h,z],n)=>{const f=$(s),u=t>=h&&t<z?io(p(t,h,.26)):0;f.style.display=u?'block':'none';f.style.zIndex=n+2;f.style.transform=`translateX(${(1-u)*730}px) scale(${E})`;if(u){const w=f.contentWindow,d=f.contentDocument;let y=lerp(0,55,io(p(t,h+.25,.5)));
    if(s==='#g5')y=lerp(0,d.querySelector('table').getBoundingClientRect().top+w.scrollY-190,io(p(t,h+.5,.5)));
    if(s==='#g6')y=lerp(0,200,io(p(t,h+.3,.5)));
    if(s==='#g7'){const o=[...d.querySelectorAll('h3')][0].getBoundingClientRect().top+w.scrollY-110;y=lerp(lerp(0,60,io(p(t,h+.3,.4))),o,io(p(t,v('grupo')+.15,.6)));}
    w.scrollTo(0,y);}});
  /* luces */
  for(const l of luz){const on=t>=l.a&&t<l.b;if(on!==!!l.on){l.on=on;if(on){const n=nodo(l.sel);l.e=n;l.v=n.getAttribute('style')||'';n.style.setProperty('background',n.matches('input,.cat-btn,.jorn-btn,.paga-btn')?'#fff6d2':'#fbe58d','important');if(l.r)n.style.setProperty('box-shadow',`0 0 0 ${l.r}px #fbe58d`,'important');else n.style.setProperty('box-shadow','inset 0 0 0 3px #f0b429','important');if(n.matches('.menu-link'))n.style.setProperty('color','#143d31','important');}else if(l.e)l.e.setAttribute('style',l.v);}}
  /* dedo */
  const d=$('#dedo'),o=$('#onda'),cg=$('#carga');let act=null,sig=null;for(const x of toques){if(t>=x.t)act=x;else{sig=x;break;}}
  let op=0,pos=null,esc=1;
  if(sig&&sig.t-t<.36&&sig.el()){const c=centro(sig.el()),u=1-(sig.t-t)/.36;if(act&&act.pos&&t-act.t<.36&&sig.rap){const w=cl((t-act.t)/(sig.t-act.t));pos=[lerp(act.pos[0],c[0],io(w)),lerp(act.pos[1],c[1],io(w))];op=1;}else{pos=[c[0]+90*(1-out(u)),c[1]+140*(1-out(u))];op=u;}if(sig.t-t<.05)sig.pos=c;}
  else if(act&&act.pos&&t-act.t<.4){pos=act.pos;op=1-p(t,act.t+.2,.2);}
  if(act&&t-act.t<.13)esc=.78;
  const M=mant.find(x=>t>=x.t-.35&&t<x.t+x.d+.22);cg.style.display='none';
  if(M){if(t<M.t+M.d)M.pos=centro(M.el());const u=p(t,M.t-.35,.35);pos=[M.pos[0]+90*(1-out(u)),M.pos[1]+140*(1-out(u))];op=t<M.t+M.d?u:1-p(t,M.t+M.d,.2);esc=t>=M.t?.8:1;if(t>=M.t){cg.style.display='block';cg.style.left=pos[0]+'px';cg.style.top=pos[1]+'px';cg.style.opacity=op;$('#arco').style.strokeDashoffset=1-p(t,M.t,M.d);}}
  if(pos){d.style.left=pos[0]+'px';d.style.top=pos[1]+'px';}d.style.opacity=op*.95;d.style.transform=`scale(${esc})`;
  if(act&&t-act.t<.38&&act.pos&&!M){const u=(t-act.t)/.38;o.style.left=act.pos[0]+'px';o.style.top=act.pos[1]+'px';o.style.opacity=1-u;o.style.transform=`scale(${1+u*(act.rap?.9:2)})`;}else o.style.opacity=0;
  /* tarjetas */
  if(t>=tarj[4][1]-.1&&!window.CUADHECHO){window.CUADHECHO=1;const c=(window.GUARDA||{})['2026-12']||{},le=x=>{const h=+x.i.slice(0,2);return h>=20?'N':h>=13?'T':'M';};
    $('#cuad .g').innerHTML=['L','M','X','J','V','S','D'].map(x=>'<em>'+x+'</em>').join('')+'<span></span>'+Array.from({length:20},(_,n)=>{const r=c[n+1],y=r&&r.tramos&&r.tramos[0]?le(r.tramos[0]):'';return `<i class="${y}">${n+1}<b>${y}</b></i>`;}).join('');}
  for(const [s,x,z] of tarj){const n=$(s);if(t<x||t>z){n.style.display='none';continue;}n.style.display='block';let u=back(p(t,x,.35))*(1-p(t,z-.18,.18)),ex='';
    if(s==='#cuad'){const w=io(p(t,z-.36,.35));u=back(p(t,x,.35));ex=`translateY(${w*160}px) scale(${1-w*.75})`;n.style.opacity=1-p(t,z-.13,.13);}
    n.style.transform=`${ex} scale(${Math.max(0,u)}) rotate(${Math.sin(t*1.6)*.5}deg)`;}
  const en=(n,m=0)=>t>tarj[n][1]-.1&&t<tarj[n][2]+.1;
  if(en(0))$('#tArma .gr').textContent=eur(66.6*out(p(t,tarj[0][1]+.2,.6)));
  const sale=(id,x)=>{$(id).style.transform=`scale(${Math.max(0,back(p(t,x,.3)))})`;$(id).style.display='inline-block';};
  if(en(1)){sale('#nb',q('noche',1)+.45);sale('#nv',q('noche',2)+.35);}
  if(en(2)){const m=v('menos'),n=q('menos',1);$('#b1').style.width=100/1.5*io(p(t,m+.1,.7))+'%';$('#b2').style.width=80*io(p(t,n+.1,.6))+'%';$('#b3').style.width=130/1.5*io(p(t,n+.1,1.0))+'%';sale('#j1',m+.95);sale('#j2',n+1.0);}
  if(en(3)){if(!NETO){NETO=num(X.nodo('#r-neto').textContent);window.NETO=NETO;}$('#netoN b').textContent=eur(NETO*out(p(t,tarj[3][1]+.1,.7)));}
  if(en(5)){sale('#v1',q('media',1)+.75);sale('#i1',q('media',1)+1.5);}
  if(en(6)){if(!PAGA){PAGA=num(X.nodo('#xr-neto').textContent);window.PAGA=PAGA;}$('#neto b').textContent=eur(PAGA*out(p(t,tarj[6][1]+.1,.7)));}
  if(en(7)){$('#gira').style.strokeDashoffset=1-io(p(t,X.gA+.12,.65));$('#bien').style.strokeDashoffset=1-p(t,X.gA+.8,.18);}
  /* sobre de «correo confirmado» */
  const so=$('#sobre'),s0=q('acepta',1)+.22;if(t>=s0&&t<T('google')+.02){so.style.display='block';so.style.transform=`scale(${Math.max(0,back(p(t,s0,.35))*(1-p(t,T('google')-.16,.18)))}) rotate(${Math.sin(t*3)*1.5}deg)`;$('#ok').style.transform=`scale(${Math.max(0,back(p(t,e('acepta')+.1,.3)))})`;}else so.style.display='none';
  /* avatar grande */
  const av=$('#ava'),a0=q('avatar',1)+.12;if(t>=a0&&t<T('puesto')+.05){const h=D.querySelector('#avatar-preview').innerHTML;if(h!==avaK){avaK=h;av.innerHTML=h;avaT=t;}av.style.display='block';av.style.transform=`scale(${Math.max(0,back(p(t,a0,.35))*(1-p(t,T('puesto')-.14,.18)))*(1+.09*Math.sin(p(t,avaT,.3)*Math.PI))})`;}else av.style.display='none';
  /* pdf */
  const pd=$('#pdf');if(t>=PD&&t<AR+.3){const u=back(p(t,PD+.05,.6)),z=io(p(t,AR-.08,.3));pd.style.display='block';pd.style.transform=`translate(${z*1200}px,${lerp(1500,0,u)}px) rotate(${lerp(10,-3,u)+Math.sin(t*1.5)*.5}deg)`;}else pd.style.display='none';
  /* conversación, provincias y compañeros */
  [['#c1',v('grupo')+.8],['#c2',v('grupo')+1.9]].forEach(([s,x])=>{const n=$(s),z=T('ofertas');if(t<x||t>z+.05){n.style.display='none';return;}n.style.display='block';n.style.transform=`scale(${Math.max(0,back(p(t,x,.32))*(1-p(t,z-.14,.18)))})`;});
  document.querySelectorAll('.sitio').forEach((n,j)=>{const x=v('ofertas')+.45+j*.17,z=N;if(t<x||t>z+.05){n.style.display='none';return;}n.style.display='flex';n.style.transform=`translateY(${Math.sin(t*3+j)*5}px) scale(${Math.max(0,back(p(t,x,.3))*(1-p(t,z-.14,.18)))})`;});
  document.querySelectorAll('.cara').forEach((n,j)=>{const x=v('nadie')+.1+j*.17,z=T('cierre');if(t<x||t>z+.05){n.style.display='none';return;}n.style.display='block';n.style.transform=`translateY(${Math.sin(t*2.6+j*1.3)*9}px) scale(${Math.max(0,back(p(t,x,.35))*(1-p(t,z-.14,.18)))})`;});
  /* hoja del calendario */
  const ho=$('#hoja');if(t>=B+.05&&t<C+.05){ho.style.display='block';const u=back(p(t,B+.12,.45)),z=p(t,C-.27,.25);ho.style.transform=`translate(0,${lerp(-1400,0,u)-z*1500}px) rotate(${Math.sin(t*1.7)*1.2-2}deg)`;const w=io(p(t,B+.75,.5));$('#h0').style.transform=`rotateX(${w*-120}deg)`;$('#h0').style.transformOrigin='50% 0';$('#h0').style.opacity=w>.8?1-(w-.8)*5:1;}else ho.style.display='none';
  /* etiquetas */
  $('#marco').style.outline=t>=OS&&t<B||t>=NB&&t<T('modoc')?'3px solid #ffffff26':'none';
  document.querySelectorAll('.pin').forEach((n,j)=>{const [x,,,a1,z]=PIN[j];if(t<a1||t>z){n.style.display='none';return;}if(x==='MES'&&!n.dataset.ok){n.dataset.ok=1;const m=X.nodo('label[for="b-baseManual"]').textContent.match(/de (\w+) de (\d{4})/);const w=m[1];n.textContent=w[0].toUpperCase()+w.slice(1)+' de '+m[2];}n.style.display='block';n.style.background=j<3||x==='MES'?'#f9dc6b':'#fff';if(j<3)n.style.background='#fff';n.style.transform=`translateY(${Math.sin(t*3+j)*6}px) scale(${Math.max(0,back(p(t,a1,.3))*(1-p(t,z-.18,.18)))})`;});
  /* final */
  const bu=$('#busca'),u=$('#url'),Z=v('cierre');if(t>=Z-.1){bu.style.display='flex';bu.style.transform=`scale(${Math.max(0,back(p(t,Z+.2,.35)))})`;const tx='calculadoravigilante.com',c=Math.floor(p(t,Z+.95,1.7)*tx.length);$('#busca span').textContent=tx.slice(0,c);$('#busca i').style.opacity=(t*2%1)<.6?1:0;u.style.display='block';u.style.transform=`scale(${Math.max(0,back(p(t,e('cierre')+.35,.4)))})`;}else{bu.style.display='none';u.style.display='none';}
  /* portada */
  const po=$('#port');if(t<1.3){po.style.display='block';const w=io(p(t,.9,.36));po.style.clipPath=w?`polygon(${w*150}% 0,100% 0,100% 100%,${w*150-50}% 100%)`:'none';}else po.style.display='none';
  mono(t);
};
})();
