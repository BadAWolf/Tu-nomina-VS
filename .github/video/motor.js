(function(){
const $=s=>document.querySelector(s),L=window.LINEAS;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,out=k=>1-Math.pow(1-k,3);
const back=k=>{const c=1.9;return 1+(c+1)*Math.pow(k-1,3)+c*Math.pow(k-1,2);};
const p=(t,a,d)=>cl((t-a)/d);
const VE='#21634f',AZ='#27335c',AM='#f6cf5c',NO='#0e1830';
/* fondos por tramo: desde, color, texto, destacado */
const F=[[0,AM,'#143d31','#21634f'],[5,VE,'#fff','#f9dc6b'],[18,AZ,'#fff','#f9dc6b'],[23.5,AM,'#143d31','#21634f'],[32.5,VE,'#fff','#f9dc6b'],[42.5,AZ,'#fff','#f9dc6b'],[48.5,VE,'#fff','#f9dc6b'],[53,AZ,'#fff','#f9dc6b'],[58,AM,'#143d31','#21634f'],[63.5,NO,'#fff','#f9dc6b'],[68,VE,'#fff','#f9dc6b'],[73,AZ,'#fff','#f9dc6b'],[78,AM,'#143d31','#21634f']];
function tramo(t){let i=0;while(i+1<F.length&&t>=F[i+1][0])i++;return i;}
function rayas(el,c){el.style.background=c;if(!el.dataset.k){el.dataset.k=1;for(let i=0;i<3;i++){const r=document.createElement('div');r.className='raya';r.style.top=(260+i*620)+'px';el.append(r);}}}
let W,D,hechos=0,ev=[];
const E=1.8718,$$=s=>D.querySelector(s);
const top=e=>e.getBoundingClientRect().top+W.scrollY;
const centro=e=>{const r=e.getBoundingClientRect();return [20+(r.left+r.width/2)*E,20+(r.top+r.height/2)*E];};
const toques=[],mov=[],acc=[],luz=[];window.SFX=[];
const nodo=s=>typeof s==='string'?$$(s):s();
/* con el dedo: el=a dónde va; f=qué pasa */
function toque(t,el,f,s){toques.push({t,el:()=>nodo(el),f:f||(()=>nodo(el).click())});window.SFX.push([t,s||'toque']);}
const haz=(t,f)=>acc.push({t,q:f});
const llega=(t,el,off,d=.5)=>mov.push({t,d,y:()=>Math.max(0,top(nodo(el))-off)});
const pon=(sel,v)=>{const e=nodo(sel);e.value=v;e.dispatchEvent(new W.Event('input',{bubbles:true}));e.dispatchEvent(new W.Event('change',{bubbles:true}));};
const escribe=(t,d,sel,txt)=>{for(let i=1;i<=txt.length;i++){haz(t+d*i/txt.length,()=>{const e=$$(sel);e.value=txt.slice(0,i);e.dispatchEvent(new W.Event('input',{bubbles:true}));});window.SFX.push([t+d*i/txt.length,'tecla']);}haz(t+d+.01,()=>$$(sel).dispatchEvent(new W.Event('change',{bubbles:true})));};
const suelta=()=>D.activeElement&&D.activeElement.blur();
/* resalta en amarillo un elemento de la web entre dos momentos */
const ilumina=(a,b,sel,r)=>luz.push({a,b,sel,r:r===undefined?8:r});
const enc=(sel)=>()=>$$(sel).closest('.switch');

/* 2 · pluses */
haz(5,()=>W.scrollTo(0,0));
llega(5.35,'#view-nomina .cat-grid',150,.6);ilumina(5.95,6.75,'#btn-sin_arma',12);
llega(6.2,'#card-puesto',190,.5);
toque(6.95,enc('#switchPuesto'),()=>$$('#switchPuesto').click());
ilumina(7.35,8.1,'#p-arma');ilumina(8.1,9.25,'#p-radio');ilumina(9.35,10.5,'#p-aero');
toque(11.0,enc('#p-arma-si'),()=>$$('#p-arma-si').click());
/* 3 · todo el mes u horas sueltas */
llega(11.5,'#card-puesto',150,.4);
ilumina(12.4,13.25,'#p-arma-todo',12);
toque(13.95,'#p-arma-sueltas',()=>{$$('#p-arma-sueltas').click();suelta();});
escribe(14.65,.25,'#p-arma-horas','60');
/* 4 · otro plus */
llega(18.1,'#switchPlus',420,.6);
ilumina(18.9,19.85,()=>$$('#switchPlus').closest('.card'),0);
toque(20.45,enc('#switchPlus'),()=>$$('#switchPlus').click());
escribe(20.85,.3,'#plusServicio','120');
haz(21.35,()=>{pon('#hTTotal','162');$$('#btnCalc').click();suelta();});
llega(21.4,'#resultado',130,.45);window.SFX.push([21.45,'calc']);
ilumina(22.0,23.45,()=>$$('#r-pelig').closest('.res-row'),4);ilumina(22.45,23.45,'#row-plusserv',4);
/* 5 · paga extra, en el menú */
haz(23.5,()=>W.scrollTo(0,0));
toque(24.9,'#menu-btn',()=>{$$('#menu-btn').click();suelta();});
ilumina(25.6,26.6,'.menu-link[href="index.html#paga-extra"]',4);
toque(26.6,'.menu-link[href="index.html#paga-extra"]',()=>{$$('.menu-link[href="index.html#paga-extra"]').click();suelta();});
/* 6 · cuál, cuándo y cuánto */
llega(26.95,'#x-pagas',300,.45);
toque(27.6,()=>D.querySelector('#x-pagas [data-paga="marzo"]'),()=>{D.querySelector('#x-pagas [data-paga="marzo"]').click();suelta();});
llega(27.95,'#x-inicio',330,.4);
toque(28.75,'#x-inicio',()=>{pon('#x-inicio','2021-03-01');pon('#x-irpf','8');},'pop');
llega(29.0,'#btnCalcPaga',430,.5);
toque(30.0,'#btnCalcPaga',()=>{$$('#btnCalcPaga').click();suelta();},'calc');
llega(30.15,'#resultado-paga',130,.5);
/* 7 · finiquito */
haz(32.5,()=>{$$('.menu-link[href="index.html"]').click();suelta();const y=top($$('#tab-nomina'))-120;W.scrollTo(0,Math.max(0,y));});
toque(33.7,'#tab-finiquito');
haz(33.95,()=>{pon('#f-inicio','2020-03-01');pon('#f-fin','2026-12-20');pon('#f-vacas','10');});
llega(34.0,'#switchUltimoMes',250,.6);
toque(35.2,enc('#switchUltimoMes'),()=>$$('#switchUltimoMes').click());
llega(35.45,'#switchUltimoMes',170,.4);
const caja=s=>()=>$$(s).closest('.field');
ilumina(36.35,37.05,caja('#f-um-noche'),8);ilumina(37.05,37.7,caja('#f-um-festivo'),8);ilumina(37.7,38.8,caja('#f-um-extra'),8);
escribe(38.15,.1,'#f-um-extra','8');
haz(41.0,()=>{W.CUAD={'2026-12':window.CUAD12};W.ponerUltimoMes();});
ilumina(41.05,42.45,'#f-um-noche',8);ilumina(41.05,42.45,'#f-um-festivo',8);
/* 8 · media de los pluses */
llega(42.5,'#switchMediaF',240,.6);
toque(43.4,enc('#switchMediaF'),()=>$$('#switchMediaF').click());
escribe(43.85,.35,'#f-media','75.6');
/* 9 · baja */
haz(48.5,()=>{const y=top($$('#tab-nomina'))-120;W.scrollTo(0,Math.max(0,y));});
toque(48.95,'#tab-baja');
llega(49.35,'label[for="b-baseManual"]',330,.6);
ilumina(50.35,52.9,'label[for="b-baseManual"]',10);
/* 10 · Nochebuena y Nochevieja */
haz(53,()=>{$$('#tab-nomina').click();const y=top($$('#n-especial-24').closest('.card'))-105;W.scrollTo(0,y);});
toque(55.4,enc('#n-especial-24'),()=>$$('#n-especial-24').click());
toque(56.05,enc('#n-especial-31'),()=>$$('#n-especial-31').click());
/* 11 · guías */
haz(58,()=>{W.scrollTo(0,0);});
toque(58.45,'#menu-btn',()=>{$$('#menu-btn').click();suelta();});
const lista=(t,d,sel,off)=>{let a,b;for(let i=0;i<=Math.round(d*30);i++)haz(t+i/30,()=>{const l=$$('.menu-lista');if(!i){a=l.scrollTop;b=a+nodo(sel).getBoundingClientRect().top-l.getBoundingClientRect().top-off;}l.scrollTop=lerp(a,b,io(i/Math.round(d*30)));});};
lista(58.75,.5,'.menu-link[href="permisos-vigilante.html"]',170);
ilumina(59.5,60.05,'.menu-link[href="permisos-vigilante.html"]',4);ilumina(59.5,60.05,'.menu-link[href="baja-medica-vigilante.html"]',4);ilumina(59.5,60.05,'.menu-link[href="finiquito-vigilante.html"]',4);ilumina(59.5,60.05,'.menu-link[href="subrogacion-vigilante.html"]',4);
/* 12 · modo oscuro */
haz(63.45,()=>{const l=$$('.menu-lista');l.scrollTop=l.scrollHeight;});
ilumina(64.3,65.3,'#menu-tema',4);
toque(65.4,'#menu-tema',()=>{$$('#menu-tema').click();suelta();},'calc');
toque(66.3,'#menu-cerrar',()=>{$$('#menu-cerrar').click();suelta();});
llega(66.55,'#view-nomina .cat-grid',150,.8);
/* 13 · Google */
haz(67.98,()=>{D.documentElement.classList.remove('nv-oscuro','nv-signed-in','nv-member');try{W.localStorage.removeItem('nv-tema')}catch(e){}pon('#hTTotal','162');pon('#hNoc','40');pon('#hFest','32');$$('#resultado').style.display='none';W.scrollTo(0,top($$('#hTTotal'))-230);});
toque(68.45,'.topbar-login',()=>{$$('.topbar-login').click();suelta();});
toque(69.25,'#auth-google',()=>{},'calc');
haz(70.85,()=>{$$('#auth-dialog').close();D.documentElement.classList.add('nv-signed-in','nv-member');suelta();});
ilumina(71.0,72.9,'#hTTotal',8);ilumina(71.0,72.9,'#hNoc',8);

/* guías que entran por la derecha */
const hojas=[['#g1',60.0],['#g2',60.75],['#g3',61.35],['#g4',62.15]];
/* tarjetas: id, entra, sale */
const tarj=[['#tArma',15.15,17.85],['#neto',30.75,32.35],['#cuad',39.35,41.05],['#tMedia',45.0,48.3],['#tNoche',55.5,57.85],['#goog',69.45,70.85],['#t27',75.7,77.85]];
const PIN=[['Pluses',70,1330,3.0],['Paga extra',390,1290,3.15],['Finiquito',740,1345,3.3],['Guías',110,1465,3.45],['Modo oscuro',400,1430,3.6],['2027',800,1480,3.75],
 ['Nueva',650,1010,24.3,24.95],['Octubre de 2026',330,1330,51.2,52.85]];
window.SFX.push([55.55,'pop'],[56.25,'neto'],[.9,'paso'],...F.slice(1).map(f=>[f[0],'paso']),...hojas.map(h=>[h[1],'papel']),...PIN.map(q=>[q[3],'pop']),[15.2,'pop'],[15.5,'neto'],[30.8,'neto'],[39.4,'papel'],[41.05,'neto'],[45.05,'pop'],[45.9,'neto'],[70.35,'neto'],[74.05,'papel'],[75.75,'pop'],[76.1,'neto'],[78.4,'pop'],[81.3,'neto'],[7.45,'pop'],[8.15,'pop'],[9.4,'pop'],[12.45,'pop'],[36.4,'pop'],[37.1,'pop'],[37.75,'pop']);
for(let i=0;i<24;i++)window.SFX.push([79.1+i*1.7/24,'tecla']);

ev=[...toques.map(x=>({t:x.t,q:x.f})),...acc,...mov.map(m=>({t:m.t,q:()=>{m.a=W.scrollY;m.b=m.y();m.on=1;}}))].map((e,i)=>({...e,i})).sort((a,b)=>a.t-b.t||a.i-b.i);
toques.sort((a,b)=>a.t-b.t);
$('#pines').innerHTML=PIN.map(q=>`<div class="pin" style="left:${q[1]}px;top:${q[2]}px">${q[0]}</div>`).join('');

window.preparar=async function(frag,fijos){
  const carga=(s,u)=>new Promise(r=>{const f=$(s);f.onload=r;f.src=u;});
  const B='/tu-nomina-vs/';
  await Promise.all([carga('#web',B+'index.html'+frag),carga('#g1',B+'permisos-vigilante.html'),carga('#g2',B+'baja-medica-vigilante.html'),carga('#g3',B+'finiquito-vigilante.html'),carga('#g4',B+'subrogacion-vigilante.html')]);
  W=$('#web').contentWindow;D=$('#web').contentDocument;window.W=W;
  for(let i=0;i<80&&!(W.VigilanteAuth&&W.VigilanteAuth.member);i++)await new Promise(r=>setTimeout(r,100));
  if(!W.VigilanteAuth||!W.VigilanteAuth.member)throw Error('sin cuenta');
  await new Promise(r=>setTimeout(r,900));
  const css='*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important;caret-color:transparent!important}html{scrollbar-width:none}::-webkit-scrollbar{display:none}:focus,:focus-visible{outline:none!important}#auth-captcha,#cookie-banner,#inst-banner{display:none!important}';
  for(const s of ['#web','#g1','#g2','#g3','#g4']){const d=$(s).contentDocument,e=d.createElement('style');e.textContent=css;d.head.append(e);d.defaultView.Element.prototype.scrollIntoView=function(){};}
  for(const s of ['#g1','#g2','#g3','#g4']){const d=$(s).contentDocument;d.documentElement.classList.remove('guide-gated');d.documentElement.classList.add('nv-signed-in','nv-member');const g=d.querySelector('#guide-gate');if(g)g.hidden=true;}
  W.CUAD=Object.create(null);
  /* cifras de las tarjetas, sacadas de la propia calculadora */
  const C=W.VigilanteCalc,o={categoria:'sin_arma',conductor:false,jornada:'completa',responsable:false,residencia:false,inicio:'2020-03-01',fin:'2026-12-20',diasVac:10,prorrateadas:{},motivo:'improcedente',irpf:0};
  const a=C.calcularFiniquito(o),b=C.calcularFiniquito({...o,mediaVariables:75.6}),eu=n=>eur(n);
  $('#v0').textContent=eu(a.valorDiaVac);$('#v1').textContent=eu(b.valorDiaVac);$('#i0').textContent=eu(a.indem);$('#i1').textContent=eu(b.indem);
  window.CIFRAS={v0:a.valorDiaVac,v1:b.valorDiaVac,i0:a.indem,i1:b.indem};
  /* cuadrante de ejemplo */
  const T={N:{i:'22:00',f:'06:00'},M:{i:'06:00',f:'14:00'},T:{i:'14:00',f:'22:00'}},q={1:'N',2:'N',3:'N',5:'M',6:'M',8:'T',9:'T',10:'T',14:'N',15:'N',16:'N',18:'M',19:'M',20:'M'};
  window.CUAD12={};for(const d in q)CUAD12[d]={tramos:[T[q[d]]]};
  $('#cuad .g').innerHTML=['L','M','X','J','V','S','D'].map(x=>'<em>'+x+'</em>').join('')+'<span></span>'+Array.from({length:20},(_,i)=>`<i class="${q[i+1]||''}">${i+1}<b>${q[i+1]||''}</b></i>`).join('');
  /* estrellas */
  let s='';for(let i=0;i<70;i++){const x=(i*397)%1080,y=(i*i*53+i*211)%1250,r=1.6+(i%4)*.9;s+=`<circle class="es" cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;}
  $('#cielo').innerHTML=s+'<path id="luna" d="M196 432a80 80 0 1 0 64 127 64 64 0 0 1-64-127Z" fill="#f9dc6b"/>';
  $('#port .pr').innerHTML=[210,820,1430].map(y=>`<div class="raya" style="top:${y}px;transform:rotate(-24deg)"></div>`).join('');
  /* la mascota de la portada es una copia fija */
  const co=$('#mono').cloneNode(true);co.removeAttribute('id');co.style.cssText='position:absolute;left:0;top:0;width:840px;height:900px;transform-origin:0 0;transform:translate(618px,1000px) scale(.6) rotate(-3deg)';co.querySelector('#bD').setAttribute('transform','rotate(-95 50 31)');co.querySelector('#bo').style.opacity=0;co.querySelector('#pup').setAttribute('transform','translate(-1.6 .8)');$('#port').append(co);
  await document.fonts.ready;for(const f of ['84px "Archivo Black"','700 40px Poppins','600 40px Poppins','500 40px Poppins'])await document.fonts.load(f);
};
/* rótulos */
const cap=$('#cap div');let capI=-1,pal=[];
function palabras(i){cap.innerHTML='';cap.style.fontSize=(L[i].fs||90)+'px';pal=[];const l=L[i],ws=l.x.split(' '),lar=w=>w.replace(/[*|]/g,'').length+1.5,ti=[];let q=0;
  (l.p||l.z.map(z=>[z[0],z[2]-z[1],z[3]])).forEach(([o,d,n])=>{const g=ws.slice(q,q+n),tt=g.reduce((a,w)=>a+lar(w),0);let c=0;g.forEach(w=>{ti.push(o+d*c/tt-.04);c+=lar(w);});q+=n;});
  if(q!==ws.length)throw Error('palabras: '+l.x);
  ws.forEach((w,k)=>{let gr=0;if(w[0]==='|'){gr=62;w=w.slice(1);}const fu=/\*/.test(w);w=w.replace(/\*/g,'');const s=document.createElement('span');s.textContent=w;if(gr)s.style.fontSize=gr+'px';cap.append(s);pal.push({s,t:ti[k],fu:fu||!!gr});});}
function hablando(t){for(const l of L)for(const z of l.z){const u=t-z[0];if(u>=0&&u<=z[2]-z[1])return Math.min(1,parseInt(ENV[Math.round((z[1]+u)*30)]||'0',36)/24);}return 0;}
const eur=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+(?!\d),)/g,'.')+' €';
/* la mascota */
function mono(t){
  const m=$('#mono');let x,y,s,rot=0,bi=0,bd=0,sent=0,z=14,feliz=0;
  if(t<5){const e=back(p(t,1.05,.5));x=165;y=lerp(1900,560,e)+p(t,4.75,.3)*1500;s=.88;bd=-60+Math.sin(t*6)*10;bi=t>3?40+Math.sin(t*9)*12:0;rot=Math.sin(t*2.4)*2;}
  else if(t<73){const c=out(p(t,5.1,.55));x=672;y=lerp(1720,322,c)-Math.sin(p(t,5.6,.3)*Math.PI)*24;s=.44;sent=1;rot=Math.sin(t*2)*1.6;
    const l=L.findLast(q=>t>=q.t),u=t-l.t;bi=u<.5?-50*Math.sin(u/.5*Math.PI):0;bd=Math.sin(t*3)*5;
    if([[15.5,17.6],[30.9,32.3],[41.1,42.2],[45.9,47.6],[56.1,57.8]].some(([a,b])=>t>a&&t<b)){feliz=1;bi=70+Math.sin(t*16)*12;bd=-70-Math.sin(t*16)*12;y-=Math.abs(Math.sin(t*7))*24;}
    if(t>72.7)x+=p(t,72.7,.3)*600;}
  else if(t<78){const c=back(p(t,73.15,.5));x=742;y=lerp(1950,890,c)+p(t,77.7,.3)*1300;s=.52;bi=20;bd=-60+Math.sin(t*5)*14;rot=Math.sin(t*2.4)*2;if(t>74.1&&t<75.2)y-=Math.abs(Math.sin((t-74.1)*5.7))*40;}
  else{const c=back(p(t,78.25,.55));x=165;y=lerp(1950,760,c);s=.88;bd=-95+Math.sin(t*9)*18;rot=Math.sin(t*2.4)*2;y-=Math.abs(Math.sin(t*3.2))*14;}
  m.style.zIndex=z;m.style.transform=`translate(${x}px,${y}px) scale(${s})`;
  $('#cuerpo').setAttribute('transform',`rotate(${rot} 32 55) translate(0 ${Math.sin(t*4)*.6})`);
  $('#bI').setAttribute('transform',`rotate(${bi} 14 31)`);$('#bD').setAttribute('transform',`rotate(${bd} 50 31)`);
  const pat=sent?Math.sin(t*4)*9:0;$('#pI').setAttribute('transform',`rotate(${pat} 26 50)`);$('#pD').setAttribute('transform',`rotate(${-pat} 38 50)`);
  const pe=t%2.9,bl=pe>2.75?Math.abs(1-(pe-2.75)/.075):1;$('#ojos').setAttribute('transform',`translate(0 ${26*(1-Math.max(.08,bl))}) scale(1 ${Math.max(.08,bl)})`);
  $('#pup').setAttribute('transform',`translate(${sent?-1:0} ${sent?2:0})`);
  const h=hablando(t);$('#bo').setAttribute('ry',(.6+h*3.6).toFixed(2));$('#bo').style.opacity=h>.12?1:0;$('#so').style.opacity=h>.12?0:1;
  $('#cI').setAttribute('transform',`rotate(-4 24 18) translate(0 ${-h*.8-feliz*1.4})`);$('#cD').setAttribute('transform',`rotate(4 40 18) translate(0 ${-h*.8-feliz*1.4})`);
}
let PAGA=0;
window.seek=function(t){
  while(hechos<ev.length&&ev[hechos].t<=t+1e-6){ev[hechos].q();hechos++;}
  for(const m of mov)if(m.on){const k=p(t,m.t,m.d);W.scrollTo(0,lerp(m.a,m.b,io(k)));if(k>=1)m.on=0;}
  /* fondo */
  const i=tramo(t),a=$('#fondoA'),b=$('#fondoB');rayas(b,F[i][1]);rayas(a,F[Math.max(0,i-1)][1]);
  const k=i?io(p(t,F[i][0],.32)):1;b.style.clipPath=`polygon(0 0,${k*150}% 0,${k*150-50}% 100%,0 100%)`;
  document.querySelectorAll('.bg .raya').forEach((r,n)=>{r.style.transform=`translateX(${((t*40+n*130)%400)-200}px) rotate(-24deg)`;});
  /* noche */
  const ci=$('#cielo'),no=Math.max(p(t,63.6,.5)*(1-p(t,67.7,.3)),.75*p(t,53.2,.5)*(1-p(t,57.7,.3)));ci.style.display=no?'block':'none';if(no){ci.style.opacity=no;ci.querySelectorAll('.es').forEach((e,n)=>{e.style.opacity=.35+.65*Math.abs(Math.sin(t*1.7+n));});$('#luna').style.opacity=t>60?1:0;$('#luna').setAttribute('transform',`translate(0 ${(1-out(p(t,63.7,.7)))*300})`);}
  /* rótulo */
  const li=L.findLastIndex(x=>t>=x.t);if(li>=0){if(li!==capI){capI=li;palabras(li);}
  pal.forEach(w=>{const q=p(t,w.t,.16);w.s.style.opacity=q?1:0;w.s.style.transform=`scale(${q?lerp(.6,1,back(q)):.6})`;w.s.style.color=w.fu?F[i][3]:F[i][2];});
  cap.style.opacity=li===L.length-1?1:1-p(t,L[li].f-.12,.12);}
  /* móvil */
  const mv=$('#movil');let my=2000;if(t>=5)my=lerp(1400,0,out(p(t,5.05,.55)));if(t>=73)my=lerp(0,1500,io(p(t,73,.45)));
  mv.style.transform=`translateY(${my}px)`;mv.style.display=t<5||t>73.5?'none':'block';
  hojas.forEach(([s,h],n)=>{const f=$(s),q=t>=h&&t<63.5?io(p(t,h,.26)):0;f.style.display=q?'block':'none';f.style.zIndex=n+2;f.style.transform=`translateX(${(1-q)*730}px) scale(${E})`;if(q)f.contentWindow.scrollTo(0,lerp(0,55,io(p(t,h+.25,.5))));});
  /* luces */
  for(const l of luz){const on=t>=l.a&&t<l.b;if(on!==!!l.on){const e=nodo(l.sel);l.on=on;if(on){l.e=e;l.v=e.getAttribute('style')||'';const r=getComputedStyle(e).borderRadius;e.style.setProperty('background',e.matches('input,.cat-btn,.jorn-btn')?'#fff6d2':'#fbe58d','important');e.style.setProperty('box-shadow',`0 0 0 ${l.r}px #fbe58d`,'important');if(e.matches('.menu-link'))e.style.setProperty('color','#143d31','important');}else if(l.e)l.e.setAttribute('style',l.v);}}
  /* dedo */
  const d=$('#dedo'),o=$('#onda');let act=null,sig=null;for(const q of toques){if(t>=q.t)act=q;else{sig=q;break;}}
  let op=0,pos=null,esc=1;
  if(sig&&sig.t-t<.38&&sig.el()){const c=centro(sig.el()),u=1-(sig.t-t)/.38;pos=[c[0]+90*(1-out(u)),c[1]+140*(1-out(u))];op=u;if(sig.t-t<.05)sig.pos=c;}
  else if(act&&act.pos&&t-act.t<.4){pos=act.pos;op=1-p(t,act.t+.2,.2);}
  if(act&&t-act.t<.13)esc=.78;
  if(pos){d.style.left=pos[0]+'px';d.style.top=pos[1]+'px';}d.style.opacity=op*.95;d.style.transform=`scale(${esc})`;
  if(act&&t-act.t<.38&&act.pos){const u=(t-act.t)/.38;o.style.left=act.pos[0]+'px';o.style.top=act.pos[1]+'px';o.style.opacity=1-u;o.style.transform=`scale(${1+u*2})`;}else o.style.opacity=0;
  /* tarjetas */
  for(const [s,x,z] of tarj){const e=$(s);if(t<x||t>z){e.style.display='none';continue;}e.style.display='block';let q=back(p(t,x,.35))*(1-p(t,z-.18,.18)),ex='';
    if(s==='#cuad'){const v=io(p(t,40.7,.35));q=back(p(t,x,.35));ex=`translateY(${v*160}px) scale(${1-v*.75})`;e.style.opacity=1-p(t,40.92,.13);}
    e.style.transform=`${ex} scale(${Math.max(0,q)}) rotate(${Math.sin(t*1.6)*.5}deg)`;}
  if(t>15&&t<18)$('#tArma .gr').textContent=eur(66.6*out(p(t,15.35,.6)));
  if(t>30.5&&t<32.5){if(!PAGA)PAGA=parseFloat($$('#xr-neto').textContent.replace(/[^\d,]/g,'').replace(',','.'));window.PAGA=PAGA;$('#neto b').textContent=eur(PAGA*out(p(t,30.85,.7)));}
  if(t>44.9&&t<48.5){for(const [id,x] of [['#v1',45.75],['#i1',46.45]])$(id).style.cssText=`display:inline-block;transform:scale(${Math.max(0,back(p(t,x,.3)))})`;}
  if(t>55.4&&t<58)for(const [id,x] of [['#nb',55.7],['#nv',56.3]])$(id).style.cssText=`display:inline-block;transform:scale(${Math.max(0,back(p(t,x,.3)))})`;
  if(t>69.4&&t<71){$('#gira').style.strokeDashoffset=1-io(p(t,69.6,.65));$('#bien').style.strokeDashoffset=1-p(t,70.25,.18);}
  /* hoja del calendario */
  const ho=$('#hoja');if(t>=73.1&&t<78.05){ho.style.display='block';const q=back(p(t,73.2,.45)),z=p(t,77.75,.25);ho.style.transform=`translate(0,${lerp(-1400,0,q)-z*1500}px) rotate(${Math.sin(t*1.7)*1.2-2}deg)`;const v=io(p(t,74.0,.5));$('#h0').style.transform=`rotateX(${v*-120}deg)`;$('#h0').style.transformOrigin='50% 0';$('#h0').style.opacity=v>.8?1-(v-.8)*5:1;}else ho.style.display='none';
  /* etiquetas */
  $('#marco').style.outline=t>=63.5&&t<68?'3px solid #ffffff26':'none';
  document.querySelectorAll('.pin').forEach((e,j)=>{const a=PIN[j][3],z=PIN[j][4]||4.85;if(t<a||t>z){e.style.display='none';return;}e.style.display='block';e.style.background=/€/.test(PIN[j][0])||PIN[j][0]==='Nueva'?'#f9dc6b':'#fff';e.style.transform=`translateY(${Math.sin(t*3+j)*6}px) rotate(${PIN[j][0]==='Nueva'?-6:0}deg) scale(${Math.max(0,back(p(t,a,.3))*(1-p(t,z-.18,.18)))})`;});
  /* final */
  const bu=$('#busca'),u=$('#url');if(t>=78){bu.style.display='flex';bu.style.transform=`scale(${Math.max(0,back(p(t,78.4,.35)))})`;const tx='calculadoravigilante.com',c=Math.floor(p(t,79.1,1.7)*tx.length);$('#busca span').textContent=tx.slice(0,c);$('#busca i').style.opacity=(t*2%1)<.6?1:0;u.style.display='block';u.style.transform=`scale(${Math.max(0,back(p(t,81.3,.4)))})`;}else{bu.style.display='none';u.style.display='none';}
  /* portada */
  const po=$('#port');if(t<1.35){po.style.display='block';const v=io(p(t,.95,.36));po.style.clipPath=v?`polygon(${v*150}% 0,100% 0,100% 100%,${v*150-50}% 100%)`:'none';}else po.style.display='none';
  mono(t);
};
})();
