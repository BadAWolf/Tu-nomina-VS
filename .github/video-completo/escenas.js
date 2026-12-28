/* Escenas del vídeo completo. Todos los momentos salen de la voz: v(id) empieza la frase, e(id) acaba, q(id,k) empieza su trozo k. */
(function(){
const $=s=>document.querySelector(s);window.SFX=[];
let W,D;const $$=s=>D.querySelector(s);
const V=window.V,v=i=>V[i].v,e=i=>V[i].e,q=(i,k)=>V[i].p[k],T=i=>V[i].v-.18;
const io=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,lerp=(a,b,k)=>a+(b-a)*k;
const E=1.8718,top=x=>x.getBoundingClientRect().top+W.scrollY;
const toques=[],mov=[],acc=[],luz=[],mant=[],hojas=[],sfx=(...x)=>window.SFX.push(...x);
const nodo=s=>typeof s==='string'?$$(s):s();
const suelta=()=>D.activeElement&&D.activeElement.blur();
const pulsa=s=>{nodo(s).click();suelta();};
/* con el dedo: dónde y qué pasa */
function toque(t,el,f,s){toques.push({t,el:()=>nodo(el),f:f||(()=>pulsa(el))});sfx([t,s||'toque']);}
const haz=(t,f)=>acc.push({t,q:f});
const llega=(t,el,off,d=.5)=>mov.push({t,d,y:()=>Math.max(0,top(nodo(el))-off)});
const ya=(t,el,off)=>haz(t,()=>W.scrollTo(0,Math.max(0,top(nodo(el))-off)));
const pon=(sel,x)=>{const n=nodo(sel);n.value=x;n.dispatchEvent(new W.Event('input',{bubbles:true}));n.dispatchEvent(new W.Event('change',{bubbles:true}));};
const escribe=(t,d,sel,txt)=>{for(let i=1;i<=txt.length;i++){haz(t+d*i/txt.length,()=>{const n=$$(sel);n.value=txt.slice(0,i);n.dispatchEvent(new W.Event('input',{bubbles:true}));});sfx([t+d*i/txt.length,'tecla']);}haz(t+d+.01,()=>$$(sel).dispatchEvent(new W.Event('change',{bubbles:true})));};
const ilumina=(a,b,sel,r)=>luz.push({a,b,sel,r:r===undefined?8:r});
const enc=s=>()=>$$(s).closest('.switch');
const fila=s=>()=>$$(s).closest('.res-row');
const caja=s=>()=>$$(s).closest('.field');
const turno=n=>()=>[...D.querySelectorAll('.shift-choice')].find(b=>b.dataset.shiftId===n);
const herr=n=>()=>$$('[data-shift-tool="'+n+'"]');
const cel=d=>()=>$$('.cal-cell[data-dia="'+d+'"]');
const pinta=(t,dt,ds)=>ds.forEach((d,i)=>{toques.push({t:t+i*dt,el:()=>nodo(cel(d)),rap:1,f:()=>nodo(cel(d)).click()});sfx([t+i*dt,'nota',i]);});
const manten=(t,d,el,f)=>{mant.push({t,d,el:()=>nodo(el)});haz(t+d,f);sfx([t,'toque'],[t+d,'calc']);};
/* desplazar algo que no es la página: una ventana o el menú */
const rueda=(t,d,caja,sel,off)=>{let a,b;const n=Math.round(d*30);for(let i=0;i<=n;i++)haz(t+i/30,()=>{const l=nodo(caja);if(!i){a=l.scrollTop;b=Math.min(l.scrollHeight-l.clientHeight,a+nodo(sel).getBoundingClientRect().top-l.getBoundingClientRect().top-off);}l.scrollTop=lerp(a,b,io(i/n));});};
const crear=()=>[...D.querySelectorAll('#auth-dialog button')].find(b=>/^Crear cuenta$/.test(b.textContent.trim()));
const raiz=()=>D.documentElement.classList;
const salir=()=>raiz().remove('nv-signed-in','nv-member'),entrar=()=>raiz().add('nv-signed-in','nv-member');
let t0;

/* 1 · la cuenta */
t0=v('cuenta');haz(T('cuenta')-.1,()=>{salir();W.scrollTo(0,0);});
toque(t0+.4,'.topbar-login');
toque(t0+1.0,crear);
ilumina(q('cuenta',1)+.15,q('cuenta',1)+.72,'#auth-google',0);
escribe(q('cuenta',1)+.8,.45,'#auth-email','tu@correo.com');escribe(q('cuenta',1)+1.3,.35,'#auth-password','************');
t0=v('casillas');rueda(t0-.1,.5,'#auth-dialog .auth-body','#signup-fields',24);
toque(t0+1.7,'#signup-own',()=>pulsa('#signup-own'),'pop');toque(t0+2.25,'#signup-partners',()=>pulsa('#signup-partners'),'pop');
rueda(q('casillas',1)-.25,.35,'#auth-dialog .auth-body','#signup-fields .marketing-note',240);
ilumina(q('casillas',1)+.05,e('casillas')+.35,'#signup-fields .marketing-note',8);
t0=v('acepta');rueda(t0-.12,.45,'#auth-dialog .auth-body','#auth-terms',210);
toque(t0+.8,'#auth-terms',()=>pulsa('#auth-terms'),'pop');
toque(q('acepta',1)+.05,'#auth-submit',()=>{},'calc');
/* 2 · con Google no se pierde nada */
t0=v('google');haz(T('google'),()=>{$$('#auth-dialog').close();suelta();pon('#hTTotal','162');pon('#hNoc','40');pon('#hFest','32');W.scrollTo(0,top($$('#hTTotal'))-230);});
toque(t0+.3,'.topbar-login');toque(q('google',1)+.15,'#auth-google',()=>{},'calc');
const gA=q('google',1)+.35,gB=gA+1.4;
haz(gB,()=>{$$('#auth-dialog').close();entrar();suelta();});
ilumina(gB+.12,T('avatar'),'#hTTotal',8);ilumina(gB+.12,T('avatar'),'#hNoc',8);
/* 3 · el avatar */
const rad=(k,x)=>()=>$$(`#avatar-dialog input[name="avatar-${k}"][value="${x}"]`),marca=(k,x)=>()=>nodo(rad(k,x)).closest('label');
t0=v('avatar');haz(T('avatar'),()=>{W.scrollTo(0,0);W.VigilanteAvatar.open();for(const [k,x] of [['personaje','h'],['piel','1'],['pelo','2'],['uniforme','1'],['fondo','2']])nodo(rad(k,x)).click();suelta();$$('#avatar-dialog .auth-body').scrollTop=0;});
toque(q('avatar',1)+.5,marca('personaje','m'),()=>{nodo(rad('personaje','m')).click();suelta();},'pop');
rueda(q('avatar',1)+.68,.42,'#avatar-dialog .auth-body','#avatar-save',60);
toque(q('avatar',2)+.42,marca('uniforme','2'),()=>{nodo(rad('uniforme','2')).click();suelta();},'pop');
toque(q('avatar',3)+.32,marca('fondo','3'),()=>{nodo(rad('fondo','3')).click();suelta();},'pop');
toque(e('avatar')+.42,'#avatar-save',()=>{},'calc');
/* 4 · puesto y años */
t0=v('puesto');haz(T('puesto'),()=>{$$('#avatar-dialog').close();raiz().remove('sin-avatar');const l=$$('.topbar-member');if(l)l.classList.add('has-avatar');suelta();W.scrollTo(0,top($$('#view-nomina .cat-grid'))-150);});
['sin_arma','escolta','explosivos','fondos','tr_explo','jefe_seguridad','inspector','auxiliar'].forEach((b,i)=>ilumina(t0+.02+i*.1,t0+.16+i*.1,'#btn-'+b,0));
toque(t0+1.05,'#btn-sin_arma');
llega(t0+1.2,'#aniosAntiguedad',480,.45);escribe(t0+1.85,.1,'#aniosAntiguedad','6');
ilumina(t0+2.05,T('pluses'),'#hint-antiguedad',8);
/* 5 · pluses de servicio */
t0=v('pluses');llega(T('pluses'),'#card-puesto',190,.4);
toque(t0+.1,enc('#switchPuesto'),()=>pulsa('#switchPuesto'));
ilumina(t0+.35,t0+1.1,'#p-arma');ilumina(t0+1.1,t0+2.2,'#p-radio');ilumina(t0+2.35,t0+3.5,'#p-aero');
toque(q('pluses',1)+.22,enc('#p-arma-si'),()=>pulsa('#p-arma-si'));
t0=v('sueltas');llega(T('sueltas')-.1,'#card-puesto',150,.4);
ilumina(t0+.15,t0+1.0,'#p-arma-todo',0);
toque(q('sueltas',1)+.62,'#p-arma-sueltas');escribe(q('sueltas',1)+1.25,.25,'#p-arma-horas','60');
t0=v('otro');llega(T('otro'),'#switchPlus',420,.5);
ilumina(t0+.45,t0+1.5,()=>$$('#switchPlus').closest('.card'),0);
toque(q('otro',1)+.3,enc('#switchPlus'),()=>pulsa('#switchPlus'));escribe(q('otro',1)+.62,.3,'#plusServicio','120');
/* 6 · las horas */
haz(T('horas')-.01,()=>['#hTTotal','#hNoc','#hFest'].forEach(s=>pon(s,'')));
llega(T('horas'),'#modo-manual',230,.5);
ilumina(q('horas',1)+.02,q('horas',1)+.42,'#modo-manual',0);ilumina(q('horas',1)+.42,q('horas',1)+.95,'#modo-cuadrante',0);
llega(v('modoh')-.05,'#hTTotal',250,.5);
toque(q('modoh',1)-.05,'#hTTotal',()=>{});escribe(q('modoh',1)+.08,.4,'#hTTotal','162');
toque(q('modoh',2)-.05,'#hNoc',()=>{});escribe(q('modoh',2)+.1,.35,'#hNoc','40');
llega(q('modoh',2)+.6,'#hFest',330,.42);
toque(q('modoh',3)+.4,'#hFest',()=>{});escribe(q('modoh',3)+.55,.35,'#hFest','32');
/* 7 · Nochebuena y Nochevieja */
llega(T('noche')-.12,'#n-especial-card',105,.5);
toque(q('noche',1)+.16,enc('#n-especial-24'),()=>pulsa('#n-especial-24'));
toque(q('noche',2)+.08,enc('#n-especial-31'),()=>pulsa('#n-especial-31'));
/* 8 · cuadrante */
ya(T('modoc'),'#modo-manual',230);
toque(v('modoc')+.4,'#modo-cuadrante');
llega(v('modoc')+.62,'#shift-edit-toggle',150,.42);
toque(q('modoc',1)+.2,turno('morning'));
llega(q('modoc',1)+.38,'#cal-grid',152,.4);
pinta(q('modoc',1)+.95,.14,[1,2,3,4]);
haz(q('modoc',1)+1.52,()=>nodo(turno('night')).click());pinta(q('modoc',1)+1.62,.14,[5,6,9,10,11]);
llega(T('otrahora'),'#shift-edit-toggle',150,.4);
manten(q('otrahora',1)+.1,.95,turno('morning'),()=>{nodo(turno('morning')).click();pulsa('#shift-edit-toggle');});
llega(q('otrahora',1)+1.15,'#shift-template',190,.42);
toque(q('otrahora',2)+.06,'#shift-editor-tramos .t-ini',()=>pon('#shift-editor-tramos .t-ini','07:00'),'pop');
toque(q('otrahora',2)+.55,'#shift-editor-tramos .t-fin',()=>pon('#shift-editor-tramos .t-fin','15:00'),'pop');
toque(q('otrahora',3)+.25,'#shift-save',()=>pulsa('#shift-save'),'calc');
haz(e('otrahora')+.05,()=>nodo(turno('morning')).click());llega(e('otrahora')+.06,'#cal-grid',152,.34);
pinta(e('otrahora')+.46,.12,[14,15,16,17,18]);
manten(q('undia',1)+.08,.95,cel(18),()=>{W.abrirDialogo(18);suelta();});
toque(q('undia',2)+.05,()=>$$('.dlg .t-fin'),()=>pon(()=>$$('.dlg .t-fin'),'19:00'),'pop');
toque(q('undia',2)+.75,'#dlg-guardar',()=>pulsa('#dlg-guardar'),'calc');
llega(T('vacas'),'#shift-edit-toggle',150,.4);
toque(v('vacas')+.85,herr('vac'));llega(v('vacas')+1.0,'#cal-grid',152,.35);
pinta(v('vacas')+1.42,.13,[21,22,23]);
haz(v('vacas')+1.95,()=>nodo(herr('fest')).click());toque(v('vacas')+2.3,cel(17),()=>nodo(cel(17)).click(),'calc');
/* 9 · jornada */
llega(T('parcial')-.1,'#jorn-completa',330,.55);
toque(q('parcial',1)+.15,'#jorn-parcial');
toque(v('contrato')+.7,'#hPactadas',()=>{});escribe(q('contrato',1)+.5,.3,'#hPactadas','120');
toque(v('completa')+.45,'#jorn-completa');
ilumina(q('completa',1)+.05,e('completa')+.2,'#hint-jornada',8);
/* 10 · pagas prorrateadas */
llega(T('pagas')-.05,'#paga-julio',330,.55);
toque(q('pagas',1)+.48,'#paga-julio');toque(q('pagas',1)+.88,'#paga-dic');toque(q('pagas',1)+1.25,'#paga-mar');
/* 11 · resultado */
llega(T('irpf'),'#irpf',330,.5);toque(v('irpf')+.62,'#irpf',()=>{});escribe(v('irpf')+.72,.1,'#irpf','8');
toque(q('irpf',1)+.45,'#btnCalc',()=>pulsa('#btnCalc'),'calc');
llega(q('irpf',1)+.75,'#resultado',110,.5);
const sube=['#r-pelig','#r-noc','#r-fest','#r-plusserv','#r-antig'];sube.forEach((s,i)=>ilumina(v('ves')+.02+i*.12,q('ves',1)-.12,fila(s),2));
llega(q('ves',1)-.12,'#r-neto',420,.55);
ilumina(q('ves',1)+.3,q('ves',2)+.05,fila('#r-ss'),2);ilumina(q('ves',1)+.45,q('ves',2)+.05,fila('#r-irpf'),2);
/* 12 · finiquito y baja */
haz(T('arriba'),()=>W.scrollTo(0,Math.max(0,top($$('#tab-nomina'))-120)));
toque(v('arriba')+1.32,'#tab-finiquito');toque(q('arriba',1)+.12,'#tab-baja');
haz(T('ultimo')-.1,()=>pulsa('#tab-finiquito'));
haz(T('ultimo'),()=>{window.GUARDA=W.CUAD;W.CUAD={};pon('#f-inicio','2020-03-01');pon('#f-fin','2026-12-20');pon('#f-vacas','10');W.scrollTo(0,Math.max(0,top($$('#switchUltimoMes'))-400));});
llega(T('ultimo')+.02,'#switchUltimoMes',250,.5);
toque(v('ultimo')+.65,enc('#switchUltimoMes'),()=>pulsa('#switchUltimoMes'));
llega(v('ultimo')+.9,'#switchUltimoMes',170,.4);
t0=q('ultimo',1);ilumina(t0+.32,t0+1.0,caja('#f-um-noche'),8);ilumina(t0+1.0,t0+1.68,caja('#f-um-festivo'),8);ilumina(t0+1.68,e('ultimo')+.2,caja('#f-um-extra'),8);
escribe(t0+2.1,.1,'#f-um-extra','8');
haz(v('solos')+1.92,()=>{W.CUAD=window.GUARDA;W.ponerUltimoMes();});
ilumina(v('solos')+1.95,T('media'),'#f-um-noche',8);ilumina(v('solos')+1.95,T('media'),'#f-um-festivo',8);
llega(T('media'),'#switchMediaF',240,.55);
toque(v('media')+.7,enc('#switchMediaF'),()=>pulsa('#switchMediaF'));escribe(v('media')+1.1,.35,'#f-media','75.6');
haz(T('baja'),()=>W.scrollTo(0,Math.max(0,top($$('#tab-nomina'))-120)));
toque(v('baja')+.3,'#tab-baja');llega(v('baja')+.62,'label[for="b-baseManual"]',330,.55);
ilumina(q('baja',1)+.35,T('paga'),'label[for="b-baseManual"]',10);
/* 13 · paga extra */
haz(T('paga'),()=>W.scrollTo(0,0));
toque(v('paga')+.4,'#menu-btn');
const lp='.menu-link[href="index.html#paga-extra"]';ilumina(q('paga',1)-.1,e('paga')+.05,lp,4);toque(e('paga')+.05,lp);
llega(T('cual')+.02,'#x-pagas',300,.45);
toque(v('cual')+.4,'#x-pagas [data-paga="marzo"]');
llega(v('cual')+.66,'#x-inicio',330,.4);
toque(q('cual',1)+.5,'#x-inicio',()=>{pon('#x-inicio','2021-03-01');pon('#x-irpf','8');},'pop');
llega(q('cual',1)+.8,'#btnCalcPaga',430,.45);
toque(q('cual',2)+.02,'#btnCalcPaga',()=>pulsa('#btnCalcPaga'),'calc');
llega(q('cual',2)+.16,'#resultado-paga',130,.45);
/* 14 · guías y modo oscuro */
haz(T('guias')-.02,()=>{pulsa('.menu-link[href="index.html"]');W.scrollTo(0,0);});
toque(v('guias')+.12,'#menu-btn');
const G4=['permisos-vigilante.html','baja-medica-vigilante.html','finiquito-vigilante.html','subrogacion-vigilante.html'];
rueda(v('guias')+.35,.4,'.menu-lista',`.menu-link[href="${G4[0]}"]`,170);
G4.forEach(g=>ilumina(v('guias')+.78,q('guias',1)+.2,`.menu-link[href="${g}"]`,4));
t0=q('guias',1);hojas.push(['#g1',t0+.05,T('oscuro')],['#g2',t0+.85,T('oscuro')],['#g3',t0+1.45,T('oscuro')],['#g4',t0+2.25,T('oscuro')]);
haz(T('oscuro')-.04,()=>{const l=$$('.menu-lista');l.scrollTop=l.scrollHeight;});
ilumina(v('oscuro')+.55,q('oscuro',1)+.3,'#menu-tema',4);
toque(q('oscuro',1)+.42,'#menu-tema',()=>pulsa('#menu-tema'),'calc');
toque(e('oscuro')+.12,'#menu-cerrar');llega(e('oscuro')+.35,'#view-nomina .cat-grid',150,.75);
/* 15 · convenio, derechos y comunidad */
haz(T('menu')-.05,()=>{pulsa('#menu-tema');W.scrollTo(0,0);});
toque(v('menu')+.12,'#menu-btn',()=>{pulsa('#menu-btn');$$('.menu-lista').scrollTop=0;});
ilumina(v('menu')+.45,v('menu')+1.1,'.menu-link[href="convenio-2026.html"]',4);ilumina(v('menu')+.62,v('menu')+1.1,'.menu-link[href="derechos-vigilante.html"]',4);
hojas.push(['#g5',v('menu')+1.0,T('nadie')+.6],['#g6',v('menu')+2.3,T('nadie')+.6],['#g7',q('menu',1)+.02,T('nadie')+.6]);
const h3=x=>()=>[...$('#g7').contentDocument.querySelectorAll('h3')].find(h=>h.textContent.trim()===x);
ilumina(v('ofertas')+.1,T('nadie'),h3('Ofertas de empleo'),8);

hojas.forEach(h=>sfx([h[1],'papel']));
window.ESC={toques,mov,acc,luz,mant,hojas,gA,gB,v,e,q,T,conecta(w,d){W=w;D=d;},nodo,entrar,salir};
})();
