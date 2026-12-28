const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.TZ='Europe/Madrid';
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const C=require('../calculator-engine.js');
const base={categoria:'sin_arma',conductor:false,jornada:'completa',horasContrato:0,inicio:'2020-03-10',irpf:0,plus:0},paga=o=>C.calcularPaga({...base,...o});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=message=>{throw Error(message);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{const e=d.getElementById(id);if(e.type==='checkbox')e.checked=val;else e.value=val;e.dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set,text:id=>d.getElementById(id).textContent};
}
test('Cada paga usa su periodo y su tabla: marzo, la del año en que se genera; julio y Navidad, la del cobro',()=>{
 for(const [p,cobro,desde,hasta,tablas,completa]of [
  ['julio',2026,'2025-07-01','2026-06-30',2026,1231.22],['navidad',2026,'2026-01-01','2026-12-31',2026,1231.22],
  ['marzo',2027,'2026-01-01','2026-12-31',2026,1231.22],['julio',2027,'2026-07-01','2027-06-30',2027,1274.32],
  ['navidad',2027,'2027-01-01','2027-12-31',2027,1274.32],['marzo',2028,'2027-01-01','2027-12-31',2027,1274.32]]){
  const r=paga({paga:p,cobro});assert.deepEqual([r.desde,r.hasta,r.tablas,r.completa,r.bruto],[desde,hasta,tablas,completa,completa],p+cobro);
 }
});
test('Lleva base, peligrosidad, actividad y antigüedad, y coincide con la paga del finiquito',()=>{
 for(const categoria of ['sin_arma','con_arma','escolta','explosivos','fondos','tr_explo','jefe_seguridad','inspector'])for(const conductor of [false,true])for(const [jornada,horasContrato]of [['completa',0],['parcial',81]]){
  const r=paga({categoria,conductor,jornada,horasContrato,paga:'navidad',cobro:2026}),f=C.calcularFiniquito({...base,categoria,conductor,jornada,horasContrato,responsable:false,fin:'2026-12-31',diasVac:0,prorrateadas:{},motivo:'voluntaria'});
  assert.ok(Math.abs(r.completa-f.basePaga)<.015,categoria+jornada);assert.equal(Math.round((r.base+r.pelig+r.act+r.antig)*100),Math.round(r.completa*100));
 }
 assert.equal(paga({paga:'navidad',cobro:2026,inicio:'2026-01-01'}).completa,1185.36);assert.equal(paga({paga:'navidad',cobro:2026,plus:50}).completa,1281.22);
});
test('Quien entró a mitad del periodo cobra los días trabajados; quien entró después, nada',()=>{
 const r=paga({paga:'navidad',cobro:2026,inicio:'2026-05-29',irpf:12});
 assert.deepEqual([r.dias,r.diasPeriodo,r.bruto,r.irpf,r.neto],[217,365,704.72,84.57,620.15]);
 assert.throws(()=>paga({paga:'navidad',cobro:2026,inicio:'2027-01-02'}),/hasta el 31\/12\/2026.*no te corresponde/);
 assert.throws(()=>paga({paga:'navidad',cobro:2026,inicio:''}),/fecha en que empezaste/);
});
test('La paga de julio enseña también la cuenta repartida entre las tablas de los dos años',()=>{
 const r=paga({paga:'julio',cobro:2027,inicio:'2026-02-01'});
 assert.equal(r.bruto,1226.85);assert.equal(r.repartida,Math.round((1185.36*184+1226.85*181)/365*100)/100);
 assert.equal(paga({paga:'julio',cobro:2027,inicio:'2027-02-01'}).repartida,undefined);assert.equal(paga({paga:'julio',cobro:2026}).repartida,undefined);
});
test('Sin tabla publicada se explica, y los auxiliares tienen dos pagas',()=>{
 assert.throws(()=>paga({paga:'marzo',cobro:2026}),/tabla de 2025/);
 assert.throws(()=>paga({categoria:'auxiliar',paga:'marzo',cobro:2027}),/dos pagas/);assert.throws(()=>paga({categoria:'auxiliar',paga:'julio',cobro:2027}),/aún no la ha publicado/);
 assert.equal(paga({categoria:'auxiliar',paga:'navidad',cobro:2026}).bruto,1235.35);
 assert.throws(()=>paga({categoria:'jefe_seguridad',inicio:'1990-01-01',paga:'navidad',cobro:2026}),/antigüedad/);
 assert.equal(paga({categoria:'jefe_seguridad',inicio:'1990-01-01',antiguedadReconocida:600,paga:'navidad',cobro:2026}).completa,2423.83);
});
test('A la vista quedan la última paga cobrada y las dos siguientes, y se elige la que toca',()=>{
 const {w}=ui(),P=w.VigilantePaga,ver=(cat,dia)=>{const hoy=new Date(dia+'T12:00:00'),l=P.aLaVista(cat,hoy),e=P.porDefecto(l,hoy);return [Array.from(l,p=>p.paga+p.cobro).join(' '),e.paga+e.cobro];};
 assert.deepEqual(ver('sin_arma','2026-12-27'),['navidad2026 marzo2027 julio2027','navidad2026']);
 assert.deepEqual(ver('sin_arma','2027-02-10'),['navidad2026 marzo2027 julio2027','marzo2027']);
 assert.deepEqual(ver('sin_arma','2027-06-01'),['marzo2027 julio2027 navidad2027','julio2027']);
 assert.deepEqual(ver('sin_arma','2027-12-20'),['julio2027 navidad2027 marzo2028','navidad2027']);
 assert.deepEqual(ver('auxiliar','2027-02-10'),['julio2026 navidad2026','navidad2026']);w.close();
});
test('Pantalla: calcula, explica y prepara el PDF',()=>{
 const {w,d,set,text}=ui();w.VigilantePaga.pintar(new Date(2026,11,27));
 assert.match(text('x-periodo'),/del 13 al 15 de diciembre de 2026.*del 1 de enero al 31 de diciembre de 2026/);assert.match(text('xbtn-sin_arma'),/1\.185,36 € brutos/);
 w.VigilantePaga.calcular();assert.match(text('x-errorBox'),/fecha en que empezaste/);
 set('x-inicio','2026-05-29');set('x-irpf',12);w.VigilantePaga.calcular();
 assert.equal(text('xr-neto'),'620,15 €');assert.equal(text('xlbl-bruto'),'Tu parte: 217 de 365 días');assert.equal(d.getElementById('xrow-antig').style.display,'none');
 assert.ok(w.ctxPDF.paga);assert.ok(w.construirPDF('paga').output('arraybuffer').byteLength>4000);
 d.querySelector('#x-pagas [data-paga="julio"]').click();assert.equal(w.ctxPDF.paga,null);assert.equal(d.getElementById('resultado-paga').style.display,'none');
 w.VigilantePaga.calcular();assert.equal(text('xr-neto'),'1.079,63 €');assert.match(text('x-notas'),/reparten entre las tablas de 2026 y 2027: serían 1\.205,93 € brutos/);
 d.getElementById('xbtn-auxiliar').click();assert.equal(d.querySelectorAll('#x-pagas .paga-btn').length,2);w.close();
});
test('Si falta la fecha se dice antes de pedir la cuenta; con todo puesto, la pide una vez',()=>{
 const {w,d,set,text}=ui();let pedidas=0;w.VigilanteAuth={require:accion=>{pedidas++;accion();}};
 d.getElementById('btnCalcPaga').click();assert.equal(pedidas,0);assert.match(text('x-errorBox'),/fecha en que empezaste/);
 set('x-inicio','2026-05-29');d.getElementById('btnCalcPaga').click();assert.equal(pedidas,1);assert.equal(d.getElementById('x-errorBox').style.display,'none');assert.equal(text('xr-neto'),'704,72 €');w.close();
});
test('Solo está en el menú: la página principal sigue con sus tres pestañas',()=>{
 const {w,d}=ui(),clase=d.documentElement.classList;w.scrollTo=()=>{};
 assert.deepEqual([...d.querySelectorAll('.tab-selector .tab-btn')].map(b=>b.id),['tab-nomina','tab-finiquito','tab-baja']);assert.equal(clase.contains('vista-paga'),false);
 const menu=[...d.querySelectorAll('#menu-panel a[href^="index.html"]')],activo=()=>menu.filter(a=>a.classList.contains('activo')&&a.getAttribute('aria-current')==='page').map(a=>a.textContent);
 assert.deepEqual(menu.map(a=>a.textContent),['Calculadora','Paga extra']);assert.deepEqual(activo(),['Calculadora']);
 d.getElementById('irpf').value='7';menu[1].click();
 assert.equal(clase.contains('vista-paga'),true);assert.equal(w.location.hash,'#paga-extra');assert.deepEqual(activo(),['Paga extra']);assert.equal(d.activeElement.id,'titulo-paga');
 menu[0].click();assert.equal(clase.contains('vista-paga'),false);assert.equal(w.location.hash,'');assert.deepEqual(activo(),['Calculadora']);assert.equal(d.getElementById('irpf').value,'7','lo escrito en la nómina sigue ahí');
 menu[1].click();d.getElementById('tab-finiquito').click();assert.equal(clase.contains('vista-paga'),false,'los atajos de «Mi cuenta» salen de la paga extra');
 menu[1].click();const vuelta=new Promise(listo=>w.addEventListener('popstate',listo,{once:true}));w.history.back();
 return vuelta.then(()=>{assert.equal(clase.contains('vista-paga'),false,'«atrás» vuelve a la calculadora');w.close();});
});
test('El menú de todas las páginas lleva a la paga extra',()=>{
 for(const file of fs.readdirSync(path.join(__dirname,'..')).filter(f=>f.endsWith('.html')))assert.match(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),/<a href="index\.html#paga-extra" class="menu-link">/,file);
});
test('El finiquito valora la paga de marzo ya generada igual que la paga extra: con la tabla de su año',()=>{
 const f=o=>C.calcularFiniquito({...base,responsable:false,diasVac:0,prorrateadas:{},motivo:'voluntaria',...o});
 const r=f({fin:'2027-02-10'}),entera=paga({paga:'marzo',cobro:2027});
 assert.equal(entera.bruto,1231.22);assert.equal(r.marzo,1374.36,'1.231,22 € de 2026 y 41 días de 2027');assert.equal(r.marzoTablas,2026);
 const medio=f({inicio:'2026-07-01',fin:'2027-01-31'});assert.equal(medio.marzo,701.75);assert.equal(paga({inicio:'2026-07-01',paga:'marzo',cobro:2027}).bruto,597.55);
 const cobrada=f({fin:'2027-03-15'});assert.equal(cobrada.marzoTablas,2027);assert.equal(cobrada.marzo,Math.round(cobrada.basePaga*74/365*100)/100);
 const sinTabla=f({fin:'2026-02-10'});assert.equal(sinTabla.marzoTablas,2026,'De 2025 no hay tablas');assert.equal(sinTabla.marzo,Math.round(sinTabla.basePaga*(1+41/365)*100)/100);
 assert.equal(f({inicio:'2027-01-05',fin:'2027-02-10'}).marzoTablas,2027);
 assert.equal(f({inicio:'2022-01-20',fin:'2027-02-10'}).marzo,Math.round((1274.32*41/365+1185.36)*100)/100,'El quinquenio de enero de 2027 no cuenta para lo generado en 2026');
 assert.equal(f({categoria:'jefe_seguridad',fin:'2027-02-10'}).marzoTablas,2026);
});
