const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.TZ='Europe/Madrid';
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const C=require('../calculator-engine.js');
const base={categoria:'sin_arma',conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:16,horasFestivo:8,diasVac:0,mediaPlusVac:0,pagas:0,irpf:10};
const night=(dia,anio=2026)=>({anio,dia});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=message=>{throw Error(message);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{if(d.getElementById(id).type==='checkbox')d.getElementById(id).checked=val;else d.getElementById(id).value=val;d.getElementById(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
 const calendar=(data,a=2026,m=11)=>{w.CUAD=data;w.calAnio=a;w.calMes=m;w.MODO_HORAS='cuadrante';w.pintarCalendario();};
 return {w,d,set,calendar};
}
test('BOE: cada noche se paga entera, cotiza y tributa, con el importe de su año',()=>{
 const a=C.calcularNomina({...base,nochesNavidad:[]}),b=C.calcularNomina({...base,nochesNavidad:[night(24),night(31)]});
 assert.equal(b.navidad,166.96);assert.equal(C.calcularNomina({...base,anio:2027,nochesNavidad:[night(24,2027)]}).navidad,86.40);
 assert.equal(Math.round((b.bruto-a.bruto)*100),16696);assert.equal(Math.round((b.baseCotizacion-a.baseCotizacion)*100),16696);
 assert.equal(b.ss>a.ss,true);assert.equal(b.irpf>a.irpf,true);assert.equal(b.noche,a.noche);assert.equal(b.fest,a.fest);
 assert.equal(C.calcularNomina({...base,jornada:'parcial',horasContrato:80,horas:8,horasNoche:8,horasFestivo:0,nochesNavidad:[night(24)]}).navidad,83.48);
 assert.throws(()=>C.calcularNomina({...base,nochesNavidad:[night(24),night(24)]}),/una vez/);
 assert.throws(()=>C.calcularNomina({...base,nochesNavidad:[night(30)]}),/una vez/);
 assert.equal(C.importeNocheEspecial(2026),83.48);assert.throws(()=>C.importeNocheEspecial(2025),/verificado/);
});
const partes=n=>JSON.parse(JSON.stringify(n));
test('Se suma si el turno pasa de la noche a la madrugada; con solo una parte se avisa; Halloween no cuenta',()=>{
 const {w,d,calendar}=ui();try{
  for(const [dia,i,f,suma,aviso]of [[24,'14:00','22:00',0,0],[24,'22:00','06:00',1,0],[24,'19:00','07:00',1,0],[24,'15:00','23:00',0,1],[24,'22:00','00:00',0,1],[25,'00:00','06:00',0,1],[25,'06:00','14:00',0,0],[24,'00:00','06:00',0,0],[31,'23:00','07:00',1,0],[31,'21:59','22:01',0,1]]){
   calendar({'2026-12':{[dia]:{tramos:[{i,f}]}}});const caso=[dia,i,f].join(' ');
   assert.equal(w.nochesNavidadFormulario().length,suma,caso);assert.equal(w.detalleNochesEspeciales(2026,11).filter(n=>!n.completa).length,aviso,caso);
   assert.equal(/Pregunta en tu empresa/.test(d.getElementById('n-especial-calendario').textContent),aviso===1,caso);
  }
  calendar({'2026-12':{25:{tramos:[{i:'00:00',f:'06:00'}]}}});assert.match(d.getElementById('n-especial-calendario').textContent,/no sumada.*Entraste ya de madrugada/);
  calendar({'2026-10':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},2026,9);assert.equal(w.nochesNavidadFormulario().length,0);assert.equal(d.getElementById('n-especial-card').hidden,true);
  w.calMes=10;assert.equal(w.nochesNavidadFormulario().length,0);assert.equal(w.totalesMes(2026,10).plus,6);
 }finally{w.close();}
});
test('Cambio de año: un turno continuo o dividido se cobra una vez, en diciembre',()=>{
 const {w,d,calendar}=ui();try{
  for(const data of [{'2026-12':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},{'2026-12':{31:{tramos:[{i:'22:00',f:'00:00'}]}},'2027-01':{1:{tramos:[{i:'00:00',f:'06:00'}]}}}]){
   calendar(data);assert.deepEqual(partes(w.nochesNavidadFormulario()),[{anio:2026,dia:31}]);
   calendar(data,2027,0);assert.equal(w.nochesNavidadFormulario().length,0);assert.equal(d.getElementById('n-especial-card').hidden,true);
  }
  const madrugada={'2027-01':{1:{tramos:[{i:'00:00',f:'06:00'}]}}};
  calendar(madrugada);assert.equal(w.detalleNochesEspeciales(2026,11).length,0);
  calendar(madrugada,2027,0);assert.equal(w.nochesNavidadFormulario().length,0);assert.equal(d.getElementById('n-especial-card').hidden,false);
  assert.match(d.getElementById('n-especial-calendario').textContent,/Nochevieja 2026 · no sumada/);
 }finally{w.close();}
});
test('Diferentes tramos de la misma noche no multiplican el plus',()=>{
 const {w,d,calendar}=ui();try{
  calendar({'2026-12':{24:{tramos:[{i:'22:00',f:'23:00'},{i:'23:30',f:'00:00'}]},25:{tramos:[{i:'01:00',f:'06:00'}]},31:{tramos:[{i:'22:00',f:'06:00'}]}}});
  assert.equal(w.nochesNavidadFormulario().length,2);w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochebuena').textContent,'+83,48 €');assert.equal(d.getElementById('r-nochevieja').textContent,'+83,48 €');
  assert.match(w.ctxPDF.nomina['Noches especiales'],/Nochebuena 2026: 83,48/);assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});
test('Manual: solo dos interruptores, sin descanso ni madrugada, con el importe del año elegido',()=>{
 const {w,d,set}=ui();try{
  for(const id of ['n-especial-anio','n-especial-descanso-24','n-especial-descanso-31','n-especial-opciones-31'])assert.equal(d.getElementById(id),null,id);
  assert.doesNotMatch(d.getElementById('n-especial-card').textContent,/descanso|Madrugada/);assert.equal(d.querySelectorAll('#n-especial-card input').length,2);
  set('hTTotal',162);set('n-especial-24',true);w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);assert.match(d.getElementById('errorBox').textContent,/horas nocturnas/);
  set('hNoc',8);set('n-especial-31',true);w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-nochebuena').textContent,'+83,48 €');assert.equal(d.getElementById('r-nochevieja').textContent,'+83,48 €');
  set('n-anio',2027);assert.equal(w.ctxPDF.nomina,null);assert.match(d.getElementById('n-especial-manual').textContent,/diciembre de 2027 · 86,40/);
  w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochebuena').textContent,'+86,40 €');assert.match(d.getElementById('lbl-nochevieja').textContent,/2027/);
  set('n-especial-24',false);set('n-especial-31',false);w.calcNominaRegistrado();assert.equal(d.getElementById('row-nochebuena').style.display,'none');
 }finally{w.close();}
});
test('Pasar de cuadrante a manual conserva las noches y el año; octubre no arrastra nada',()=>{
 const {w,d,calendar}=ui();try{
  calendar({'2027-12':{24:{tramos:[{i:'22:00',f:'06:00'}]}}},2027,11);d.getElementById('modo-manual').click();
  assert.equal(d.getElementById('n-anio').value,'2027');assert.equal(d.getElementById('n-especial-24').checked,true);assert.equal(d.getElementById('n-especial-31').checked,false);
  calendar({'2026-10':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},2026,9);d.getElementById('modo-manual').click();
  assert.equal(d.getElementById('n-anio').value,'2026');assert.equal(w.nochesNavidadFormulario().length,0);
 }finally{w.close();}
});

test('Escribiendo las horas, el bloque solo sale en diciembre y enero, o al repasar una nómina de otro año',()=>{
 const {w,d,set}=ui(),junio=new Date(2027,5,15);
 set('n-anio',2027);assert.equal(w.epocaNochesEspeciales(junio),false);
 for(const [mes,sale]of [[0,true],[1,false],[10,false],[11,true]])assert.equal(w.epocaNochesEspeciales(new Date(2027,mes,1)),sale,String(mes));
 set('n-anio',2026);assert.equal(w.epocaNochesEspeciales(junio),true);
 // Lo que ya está marcado nunca se esconde.
 set('n-anio',2027);set('n-especial-24',true);assert.equal(w.epocaNochesEspeciales(junio),true);set('n-especial-24',false);
 w.epocaNochesEspeciales=()=>false;w.actualizarNochesEspeciales();assert.equal(d.getElementById('n-especial-card').hidden,true);w.close();
});
