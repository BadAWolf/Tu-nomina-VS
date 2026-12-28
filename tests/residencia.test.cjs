/* Art. 43.i, BOE-A-2026-8569: residencia para todos los niveles funcionales,
   25 % de la base, doce mensualidades, sin repercusión en las tres pagas. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const c=require('../calculator-engine.js');
const base={categoria:'sin_arma',anio:2026,conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:0,horasFestivo:0,diasVac:0,mediaPlusVac:0,pagas:0,irpf:10};
const nomina=o=>c.calcularNomina({...base,...o});

test('Residencia: importes BOE de todas las categorías y variantes de conductor',()=>{
 for(const [categoria,conductor,importe] of [
  ['sin_arma',false,290.32],['con_arma',false,290.32],['escolta',false,290.32],['explosivos',false,290.32],
  ['fondos',false,306.94],['tr_explo',false,306.94],['fondos',true,321.39],['tr_explo',true,321.39],['jefe_seguridad',false,455.96],['inspector',false,379.03]
 ]){
  const normal=nomina({categoria,conductor}),r=nomina({categoria,conductor,residencia:true});
  assert.equal(r.residencia,importe,categoria+' '+conductor);
  assert.equal(Math.round((r.bruto-normal.bruto)*100)/100,importe);
  assert.equal(r.basePaga,normal.basePaga);
  assert.equal(nomina({categoria,conductor,residencia:false}).residencia,0);
  assert.equal(nomina({categoria,conductor,residencia:true,anios:10}).residencia,importe,'No se aplica 25 % a la antigüedad');
  assert.equal(nomina({categoria,conductor,residencia:true,horas:0,diasVac:31}).residencia,importe,'Vacaciones conserva residencia');
 }
});

test('Nómina de vigilante: residencia cotiza, tributa y no se vuelve a sumar a pagas',()=>{
 const r=nomina({residencia:true}),normal=nomina({});
 assert.equal(r.bruto,1725.77);assert.equal(r.baseCotizacion,2022.11);
 assert.equal(r.irpf,172.58);assert.ok(r.ss>normal.ss);
 assert.ok(r.neto-normal.neto<290.32);
 for(const pagas of [1,2,3]){
  const con=nomina({residencia:true,pagas}),sin=nomina({pagas});
  assert.equal(con.prorrata,sin.prorrata);assert.equal(con.basePaga,1185.36);
  assert.equal(Math.round((con.bruto-sin.bruto)*100)/100,290.32);
 }
});

test('Residencia proporcional a jornada y periodo, sin absorber otros complementos',()=>{
 assert.equal(nomina({residencia:true,jornada:'parcial',horasContrato:81,horas:81}).residencia,145.16);
 assert.equal(nomina({residencia:true,jornada:'parcial',horasContrato:81,horas:40.5}).residencia,72.58);
 const r=nomina({residencia:true,responsable:true,plusServicio:100});
 assert.equal(r.residencia,290.32);assert.equal(r.responsable,116.13);assert.equal(r.plusServicio,100);
});

test('Horas adicionales: residencia anual sin pagas y redondeo al final de la tarifa',()=>{
 const r=nomina({residencia:true,horas:170});
 assert.equal(r.valorHora,11.93);assert.equal(r.extra,95.44);
 assert.equal(nomina({categoria:'con_arma',residencia:true,horas:170}).valorHora,13.24);
 assert.equal(nomina({residencia:true,responsable:true,horas:170}).valorHora,12.65);
 assert.equal(nomina({residencia:true,jornada:'parcial',horasContrato:81,horas:89}).valorHora,11.93);
});

const fin={categoria:'sin_arma',conductor:false,jornada:'completa',inicio:'2025-01-01',fin:'2026-12-31',diasVac:30,prorrateadas:{julio:false,navidad:false,marzo:false},motivo:'objetivo',irpf:0};
test('Finiquito: residencia en vacaciones e indemnización, nunca en devengo de pagas',()=>{
 const normal=c.calcularFiniquito(fin),r=c.calcularFiniquito({...fin,residencia:true});
 assert.equal(r.vacaciones,1670.10);
 assert.equal(r.salarioAnual,21264.24); // (1.161,28 + 24,08) x 15 + 290,32 x 12
 assert.equal(Math.round((r.salarioAnual-normal.salarioAnual)*100)/100,3483.84);
 assert.equal(r.indem,2330.33); // 40 días x 21.264,24 / 365
 for(const k of ['basePaga','julio','navidad','marzo'])assert.equal(r[k],normal[k],k);
 const parcial=c.calcularFiniquito({...fin,residencia:true,jornada:'parcial',horasContrato:81});
 assert.equal(parcial.vacaciones,835.05);assert.equal(parcial.salarioAnual,10632.12);
});

const baja={categoria:'sin_arma',conductor:false,anios:0,tipo:'comun',nbaja:1,dias:30,irpf:10,baseMensual:0};
test('IT: estimación incorpora residencia una vez y una base real se mantiene intacta',()=>{
 assert.equal(c.calcularBaja({...baja,residencia:true}).baseMensual,2022.11);
 const normal=c.calcularBaja({...baja,baseMensual:2300});
 const r=c.calcularBaja({...baja,baseMensual:2300,residencia:true});
 assert.equal(r.baseMensual,2300);assert.equal(r.bruto,normal.bruto);assert.equal(r.neto,normal.neto);
 const profesional=c.calcularBaja({...baja,tipo:'laboral',dias:2,baseMensual:1800,residencia:true});
 assert.equal(profesional.baseMensual,1800);assert.equal(profesional.bruto,57.53);
 assert.equal(profesional.tramos[0].nota,'nomina');
 const jefe=c.calcularBaja({...baja,categoria:'jefe_seguridad',tipo:'laboral',dias:2,baseMensual:2417.60,diasCotizados:30,baseReguladoraDiaria:80,residencia:true});
 assert.equal(jefe.baseMensual,2417.60);assert.equal(jefe.bruto,80.59);
});

function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=m=>{throw Error(m);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{const e=d.getElementById(id);if(e.type==='checkbox')e.checked=val;else e.value=val;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set};
}
test('UI: residencia es accesible para todas las categorías en las tres calculadoras',()=>{
 const {w,d}=ui();try{
  for(const [p,btn]of [['n','btn'],['f','fbtn'],['b','bbtn']])for(const categoria of Object.keys(c.CATS).filter(categoria=>!c.esAuxiliar(categoria)&&categoria!=='con_arma')){
   d.getElementById(btn+'-'+categoria).click();
   const e=d.getElementById(p+'-residencia');assert.equal(e.checked,false);assert.equal(e.disabled,false);
   assert.equal(e.closest('[hidden]'),null);assert.equal(e.closest('.card').id,p+'-residencia-card');
  }
 }finally{w.close();}
});

test('UI y PDF: manual y cuadrante coinciden; cambiar residencia invalida resultado y PDF',()=>{
 const {w,d,set}=ui();try{
  set('hTTotal',162);set('n-residencia',true);w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-residencia').textContent,'+290,32 €');
  assert.equal(d.getElementById('r-bruto').textContent,'1.725,77 €');
  assert.match(w.ctxPDF.nomina['Residencia Ceuta / Melilla'],/25 %/);
  assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
  set('n-residencia',false);assert.equal(w.ctxPDF.nomina,null);assert.equal(d.getElementById('resultado').style.display,'none');
  w.CUAD={'2026-12':{1:{tramos:[{i:'08:00',f:'16:00'}]}}};w.calAnio=2026;w.calMes=11;
  d.getElementById('modo-cuadrante').click();set('n-residencia',true);w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-bruto').textContent,'1.725,77 €');assert.ok(w.ctxPDF.cuadrante);
  assert.match(w.ctxPDF.nomina['Residencia Ceuta / Melilla'],/sin pagas extra/);
  assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});

test('UI y PDF: finiquito y baja exportan residencia y no heredan la elección entre formularios',()=>{
 const {w,d,set}=ui();try{
  set('n-residencia',true);assert.equal(d.getElementById('f-residencia').checked,false);assert.equal(d.getElementById('b-residencia').checked,false);
  set('f-inicio','2025-01-01');set('f-fin','2026-12-31');set('f-tipodespido','objetivo');set('f-residencia',true);
  w.calcFiniquitoRegistrado();assert.equal(d.getElementById('fr-indem').textContent,'+2.330,33 €');
  assert.match(w.ctxPDF.finiquito['Residencia Ceuta / Melilla'],/25 %/);
  assert.ok(w.construirPDF('finiquito').output('arraybuffer').byteLength>5000);
  set('f-residencia',false);assert.equal(w.ctxPDF.finiquito,null);
  set('b-dias',30);set('b-baseManual',2300);set('b-residencia',true);w.calcBajaRegistrado();
  assert.equal(w.ctxPDF.baja['Base de cotización'],'2.300,00 € (de mayo de 2026)');
  assert.match(w.ctxPDF.baja['Residencia Ceuta / Melilla'],/25 %/);
  assert.ok(w.construirPDF('baja').output('arraybuffer').byteLength>5000);
  set('b-residencia',false);assert.equal(w.ctxPDF.baja,null);w.calcBajaRegistrado();
  assert.equal(Object.hasOwn(w.ctxPDF.baja,'Residencia Ceuta / Melilla'),false);
 }finally{w.close();}
});
