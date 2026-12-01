const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.TZ='Europe/Madrid';
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const C=require('../calculator-engine.js');
const base={categoria:'sin_arma',conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:16,horasFestivo:8,diasVac:0,mediaPlusVac:0,pagas:0,irpf:10};
const night=(dia,descanso=false,anio=2026)=>({anio,dia,descanso});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=message=>{throw Error(message);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{if(d.getElementById(id).type==='checkbox')d.getElementById(id).checked=val;else d.getElementById(id).value=val;d.getElementById(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
 const calendar=(data,a=2026,m=11)=>{w.CUAD=data;w.calAnio=a;w.calMes=m;w.MODO_HORAS='cuadrante';w.pintarCalendario();};
 return {w,d,set,calendar};
}
test('BOE: cada noche se paga entera, cotiza y tributa; descanso excluye dinero',()=>{
 const a=C.calcularNomina({...base,nochesNavidad:[]}),b=C.calcularNomina({...base,nochesNavidad:[night(24),night(31)]});
 assert.equal(b.navidad,166.96);assert.equal(C.calcularNomina({...base,nochesNavidad:[night(24,true),night(31)]}).navidad,83.48);
 assert.equal(Math.round((b.bruto-a.bruto)*100),16696);assert.equal(Math.round((b.baseCotizacion-a.baseCotizacion)*100),16696);
 assert.equal(b.ss>a.ss,true);assert.equal(b.irpf>a.irpf,true);assert.equal(b.noche,a.noche);assert.equal(b.fest,a.fest);
 assert.equal(C.calcularNomina({...base,jornada:'parcial',horasContrato:80,horas:8,horasNoche:8,horasFestivo:0,nochesNavidad:[night(24)]}).navidad,83.48);
 assert.throws(()=>C.calcularNomina({...base,nochesNavidad:[night(24),night(24)]}),/una vez/);
 assert.throws(()=>C.calcularNomina({...base,nochesNavidad:[night(30)]}),/una vez/);
 assert.equal(C.importeNocheEspecial(2025),81.05);assert.equal(C.importeNocheEspecial(2026),83.48);
});
test('La detección usa las noches correctas, con límites 22:00 y 06:00, no Halloween',()=>{
 const {w,calendar}=ui();try{
  for(const [dia,i,f,expected]of [[24,'14:00','22:00',0],[24,'22:00','00:00',1],[25,'00:00','06:00',1],[25,'06:00','14:00',0],[24,'00:00','06:00',0],[31,'23:00','07:00',1],[24,'21:59','22:01',1]]){
   calendar({'2026-12':{[dia]:{tramos:[{i,f}]}}});assert.equal(w.nochesNavidadFormulario().length,expected,[dia,i,f].join(' '));
  }
  calendar({'2026-10':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},2026,9);assert.equal(w.nochesNavidadFormulario().length,0);
  w.calMes=10;assert.equal(w.nochesNavidadFormulario().length,0);assert.equal(w.totalesMes(2026,10).plus,6);
 }finally{w.close();}
});
test('Cambio de año: un turno continuo o dividido solo genera una Nochevieja',()=>{
 const {w,calendar}=ui();try{
  for(const data of [{'2026-12':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},{'2026-12':{31:{tramos:[{i:'22:00',f:'00:00'}]}},'2027-01':{1:{tramos:[{i:'00:00',f:'06:00'}]}}}]){
   calendar(data);assert.equal(w.nochesNavidadFormulario().length,1);w.calAnio=2027;w.calMes=0;assert.equal(w.nochesNavidadFormulario().length,0);
  }
  calendar({'2027-01':{1:{tramos:[{i:'00:00',f:'06:00'}]}}});assert.equal(w.nochesNavidadFormulario().length,0);
  w.calAnio=2027;w.calMes=0;assert.equal(w.nochesNavidadFormulario().length,1);assert.equal(w.nochesNavidadFormulario()[0].anio,2026);
 }finally{w.close();}
});
test('Diferentes tramos de la misma noche no multiplican el plus',()=>{
 const {w,calendar}=ui();try{
  calendar({'2026-12':{24:{tramos:[{i:'22:00',f:'23:00'},{i:'23:30',f:'00:00'}]},25:{tramos:[{i:'01:00',f:'06:00'}]},31:{tramos:[{i:'22:00',f:'06:00'}]}}});
  assert.equal(w.nochesNavidadFormulario().length,2);w.calcNominaRegistrado();assert.equal(w.document.getElementById('r-nochebuena').textContent,'+83,48 €');assert.equal(w.document.getElementById('r-nochevieja').textContent,'+83,48 €');
 }finally{w.close();}
});
test('Manual: interruptores sin elegir mes; desactivar borra descanso y resultado',()=>{
 const {w,d,set}=ui();try{
  assert.equal(d.getElementById('n-mes-manual'),null);assert.equal(d.getElementById('n-especial-card').hidden,false);
  assert.equal(d.getElementById('n-especial-opciones-24').hidden,true);
  set('hTTotal',162);set('n-especial-24',true);w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);
  assert.equal(d.getElementById('n-especial-opciones-24').hidden,false);
  set('hNoc',8);w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochebuena').textContent,'+83,48 €');
  set('n-especial-descanso-24',true);w.calcNominaRegistrado();assert.equal(d.getElementById('row-nochebuena').style.display,'none');
  assert.match(w.ctxPDF.nomina['Noches especiales'],/descanso compensatorio/);
  set('n-especial-24',false);assert.equal(w.ctxPDF.nomina,null);assert.equal(d.getElementById('n-especial-opciones-24').hidden,true);
  assert.equal(d.getElementById('n-especial-descanso-24').checked,false);
  set('n-especial-24',true);w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochebuena').textContent,'+83,48 €');
 }finally{w.close();}
});

test('Manual: Año Nuevo de enero mantiene la tarifa de 2025 y no mezcla dos nóminas',()=>{
 const {w,d,set}=ui();try{
  set('hTTotal',162);set('hNoc',16);set('n-especial-31',true);set('n-especial-anio',2025);w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-nochevieja').textContent,'+81,05 €');assert.match(w.ctxPDF.nomina['Noches especiales'],/Nochevieja 2025/);
  assert.equal(Object.hasOwn(w.ctxPDF.nomina,'Mes'),false);
  set('n-especial-24',true);w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);assert.match(d.getElementById('errorBox').textContent,/misma nómina/);
  set('n-especial-anio',2026);w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochevieja').textContent,'+83,48 €');assert.equal(d.getElementById('r-nochebuena').textContent,'+83,48 €');
 }finally{w.close();}
});

test('Descanso en cuadrante se guarda, se respeta al editar el turno y aparece en PDF',()=>{
 const {w,d,calendar}=ui();try{
  calendar({'2026-12':{24:{tramos:[{i:'22:00',f:'06:00'}]},31:{tramos:[{i:'22:00',f:'06:00'}]}}});
  d.getElementById('n-descanso-2026-24').click();
  const saved=w.localStorage.getItem('cuadrante_vigilante');assert.equal(w.VigilanteSecurity.calendar(saved).data['2026-12'][24].descansoNavidad,true);
  w.abrirDialogo(24);d.getElementById('dlg-guardar').click();assert.equal(w.CUAD['2026-12'][24].descansoNavidad,true);
  w.calcNominaRegistrado();assert.equal(d.getElementById('row-nochebuena').style.display,'none');assert.equal(d.getElementById('r-nochevieja').textContent,'+83,48 €');
  assert.match(w.ctxPDF.nomina['Noches especiales'],/Nochebuena 2026: descanso compensatorio/);
  const texts=[];w.jspdf.jsPDF=function(opts){const doc=new jsPDF(opts),text=doc.text.bind(doc);doc.text=(value,...args)=>{texts.push([value].flat().join(' '));return text(value,...args);};return doc;};
  const pdf=w.construirPDF('nomina');assert.ok(texts.some(t=>t.includes('descanso compensatorio')));assert.ok(texts.some(t=>t.includes('Plus Nochevieja 2026')));assert.ok(pdf.output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});
test('Cambiar cuadrante a manual traslada las noches sin duplicarlas ni perder el descanso',()=>{
 const {w,d,calendar}=ui();try{
  calendar({'2026-12':{24:{tramos:[{i:'22:00',f:'06:00'}],descansoNavidad:true},31:{tramos:[{i:'22:00',f:'06:00'}]}}});
  d.getElementById('modo-manual').click();assert.equal(d.getElementById('n-especial-anio').value,'2026');
  assert.equal(d.getElementById('n-especial-24').checked,true);assert.equal(d.getElementById('n-especial-descanso-24').checked,true);assert.equal(d.getElementById('n-especial-31').checked,true);
  w.calcNominaRegistrado();assert.equal(d.getElementById('r-nochevieja').textContent,'+83,48 €');
 }finally{w.close();}
});

test('Pasar de cuadrante a manual conserva enero, y octubre no arrastra noches especiales',()=>{
 const {w,d,calendar}=ui();try{
  calendar({'2026-01':{1:{tramos:[{i:'00:00',f:'06:00'}]}}},2026,0);
  d.getElementById('modo-manual').click();assert.equal(d.getElementById('n-especial-31').checked,true);
  assert.equal(d.getElementById('n-especial-anio').value,'2025');w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-nochevieja').textContent,'+81,05 €');
  calendar({'2026-10':{31:{tramos:[{i:'22:00',f:'06:00'}]}}},2026,9);
  assert.equal(d.getElementById('n-especial-card').hidden,true);
  d.getElementById('modo-manual').click();assert.equal(w.nochesNavidadFormulario().length,0);
  assert.equal(d.getElementById('n-especial-31').checked,false);
 }finally{w.close();}
});
