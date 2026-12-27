/* Expected amounts independently calculated from BOE-A-2026-9577 and
   BOE-A-2024-6406 arts. 27–29, 47, 50, plus ordinary statutory IT. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const c=require('../calculator-engine.js');
const base={categoria:'auxiliar',anio:2026,jornada:'completa',horas:162,horasNoche:0,horasFestivo:0,diasVac:0,pagas:0,irpf:10};
const nomina=o=>c.calcularNomina({...base,...o});
test('Auxiliar: revised salary, two extras, independent SS and IRPF',()=>{
 const r=nomina({});assert.equal(r.base,1235.35);assert.equal(r.basePaga,1235.35);assert.equal(r.baseCotizacion,1441.24);
 assert.equal(r.ss,93.68);assert.equal(r.irpf,123.54);assert.equal(r.neto,1018.13);
 assert.equal(nomina({pagas:2}).bruto,1441.24);assert.equal(nomina({pagas:1}).prorrata,102.95);
 assert.throws(()=>nomina({pagas:3}),/pagas/);assert.throws(()=>nomina({anio:2027}),/todavía no ha publicado la tabla de 2027/);assert.throws(()=>nomina({anio:2025}),/2026/);
});
test('Auxiliar never inherits quinquenios, danger, transport, clothing or residence',()=>{
 const r=nomina({anios:35,conductor:true,residencia:true});
 for(const key of ['pelig','trans','vest','act','escolta','residencia','antig'])assert.equal(r[key],0,key);
 assert.equal(c.calcAntig(20,'auxiliar',false),0);assert.equal(c.numeroPagas('auxiliar'),2);
 const personal=nomina({complementoPersonal:100,pagas:2});assert.equal(personal.antig,100);assert.equal(personal.basePaga,1335.35);
});
test('Auxiliar: fixed responsibility, required languages and eligible airport effective hours',()=>{
 const r=nomina({responsable:true,idiomas:2,horasAeropuerto:30});
 assert.equal(r.responsable,74.48);assert.equal(r.idiomas,110.34);assert.equal(r.aeropuerto,23.1);assert.equal(r.basePaga,1235.35);
 assert.equal(r.bruto,1443.27);assert.throws(()=>nomina({idiomas:1.5}),/entero/);
 assert.throws(()=>nomina({horasAeropuerto:163}),/superar/);
});
test('Auxiliar: night and weekend tariffs, contractual exclusion, ordinary-night cap',()=>{
 const r=nomina({horasNoche:60,horasFestivo:40});assert.equal(r.noche,46.2);assert.equal(r.fest,8.8);
 assert.equal(nomina({horasFestivo:40,soloFestivos:true}).fest,0);
 assert.equal(nomina({horas:180,horasNoche:180}).noche,124.74);
 assert.throws(()=>nomina({horasNoche:163}),/superar/);
});
test('Auxiliar: 14 salaries for overtime, annual allocation, complementary contribution',()=>{
 const r=nomina({horas:170});assert.equal(r.valorHora,9.71);assert.equal(r.extra,77.68);assert.equal(r.cuotas.overtime,3.65);
 assert.equal(nomina({horas:170,horasReferencia:180}).horasExtra,0);
 assert.equal(nomina({horas:170,horasReferencia:160}).extra,97.1);
 const part=nomina({jornada:'parcial',horasContrato:81,horas:90});assert.equal(part.base,617.68);assert.equal(part.extra,87.39);assert.equal(part.cuotas.overtime,0);
 assert.equal(nomina({jornada:'parcial',horasContrato:81,horas:40}).base,617.68,'Month of contracted salary');
 assert.equal(nomina({horas:170,tarifaAdicional:12}).extra,96);
 assert.throws(()=>nomina({plusServicio:5000}),/solidaridad/);
});
test('Auxiliar: actual twelve-month holiday average replaces duty-linked fixed amounts',()=>{
 const r=nomina({horas:0,diasVac:31,responsable:true,idiomas:1,mediaPlusVac:200});
 assert.equal(r.base,1235.35);assert.equal(r.responsable,0);assert.equal(r.idiomas,0);assert.equal(r.vacPlus,200);
 assert.equal(nomina({diasVac:10,horas:100,horasNoche:30,mediaPlusVac:310}).vacPlus,100);
 // Sin media, como en seguridad privada: noches y festivos del mes por día no de vacaciones, y el plus fijo se mantiene.
 assert.equal(nomina({diasVac:10,horas:100,horasNoche:30}).vacPlus,11.55);
 const fijo=nomina({diasVac:10,horas:100,responsable:true});assert.equal(Math.round((fijo.responsable+fijo.vacPlus)*100),7448);
 assert.equal(nomina({diasVac:31,horas:0,horasNoche:0}).vacPlus,0);
});
test('Auxiliar: Christmas and New Year amounts, part-time and unsupported years',()=>{
 const n={anio:2026,dia:24};assert.equal(nomina({nochesNavidad:[n]}).navidad,55.17);
 assert.equal(nomina({nochesNavidad:[n,{anio:2026,dia:31}]}).navidad,110.34);
 assert.equal(nomina({jornada:'parcial',horasContrato:81,horas:81,nochesNavidad:[n]}).navidad,27.59);
 assert.throws(()=>nomina({nochesNavidad:[n,n]}),/una vez/);assert.throws(()=>c.importeNocheEspecial(2027,'auxiliar'),/verificado/);
});
const fin={categoria:'auxiliar',anio:2026,jornada:'completa',inicio:'2025-01-01',fin:'2026-12-31',diasVac:31,prorrateadas:{julio:true,navidad:true,marzo:false},motivo:'objetivo',irpf:0};
test('Auxiliar settlement: holidays /31, no March payment, annual statutory severance',()=>{
 const r=c.calcularFiniquito(fin);assert.equal(r.vacaciones,1235.35);assert.equal(r.valorDiaVac,39.85);
 assert.equal(r.marzo,0);assert.equal(r.salarioAnual,17294.87);assert.equal(r.indem,1895.33);assert.equal(r.total,3050.38);
 const x=c.calcularFiniquito({...fin,complementoPersonal:100,responsable:true,idiomas:1,complementoPuesto:50,mediaVariables:25});
 assert.equal(x.vacaciones,1335.35);assert.equal(x.salarioAnual,21150.67);
 assert.throws(()=>c.calcularFiniquito({...fin,fin:'2027-01-01'}),/2027/);
});
test('Auxiliar settlement: accrual of July and Christmas retains paid-in-period assumption',()=>{
 const r=c.calcularFiniquito({...fin,inicio:'2026-01-01',fin:'2026-06-30',diasVac:0,prorrateadas:{julio:false,navidad:false}});
 assert.equal(r.julio,612.6);assert.equal(r.navidad,612.6);assert.equal(r.marzo,0);
});
const baja={categoria:'auxiliar',anio:2026,tipo:'comun',baseMensual:1800,diasCotizados:30,dias:30,irpf:10};
test('Auxiliar IT: statutory 0/60/75, hospitalization does not add security-company guarantees',()=>{
 const r=c.calcularBaja(baja);assert.deepEqual(r.tramos.map(t=>t.pct),[0,.6,.75]);assert.equal(r.bruto,1062);assert.equal(r.ss,117);assert.equal(r.neto,838.8);
 for(const nbaja of [1,2,3])assert.equal(c.calcularBaja({...baja,tipo:'hospitalizacion',nbaja}).bruto,1062);
 assert.throws(()=>c.calcularBaja({...baja,baseMensual:0}),/base real/);
});
test('Auxiliar IT: accident 90% of table or higher statutory benefit; professional illness only 75%',()=>{
 const r=c.calcularBaja({...baja,tipo:'laboral',baseMensual:1441.24,baseReguladoraDiaria:48.04133333,dias:2});
 assert.equal(r.tramos[0].nota,'nomina');assert.equal(r.bruto,37.06);
 assert.equal(c.calcularBaja({...baja,tipo:'laboral',baseReguladoraDiaria:60,dias:2}).bruto,45);
 assert.equal(c.calcularBaja({...baja,tipo:'profesional',baseReguladoraDiaria:60}).bruto,1305);
 assert.throws(()=>c.calcularBaja({...baja,tipo:'laboral'}),/mutua/);
});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=m=>{throw Error(m);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{d.getElementById(id).value=val;d.getElementById(id).dispatchEvent(new w.Event('input',{bubbles:true}));d.getElementById(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set};
}
test('Auxiliar UI: all three centered selectors; conditional fields restore when changing category',()=>{
 const {w,d,set}=ui();try{
  for(const [p,btn]of [['n','btn'],['f','fbtn'],['b','bbtn']]){
   const aux=d.getElementById(btn+'-auxiliar');assert.equal(aux.parentElement.lastElementChild,aux);assert.ok(aux.classList.contains('cat-btn-auxiliar'));aux.click();
   assert.equal(d.getElementById(p+'-residencia-card').hidden,true);assert.equal(d.getElementById(p+'-auxiliar-convenio').hidden,false);
   d.getElementById(btn+'-sin_arma').click();assert.equal(d.getElementById(p+'-residencia-card').hidden,false);
  }
  d.getElementById('paga-mar').click();d.getElementById('btn-auxiliar').click();assert.equal(d.getElementById('paga-mar').hidden,true);assert.equal(d.getElementById('paga-mar').classList.contains('active'),false);
  set('hTTotal',162);w.calcNominaRegistrado();assert.equal(d.getElementById('r-neto').textContent,'1.141,67 €');
  assert.equal(d.getElementById('aniosAntiguedad').closest('.card').hidden,true);assert.equal(w.ctxPDF.nomina.Convenio,'Servicios auxiliares');
  d.getElementById('btn-sin_arma').click();assert.equal(d.getElementById('paga-mar').hidden,false);assert.equal(w.ctxPDF.nomina,null);
 }finally{w.close();}
});
test('Auxiliar calendar counts actual night hours, not the private-security four-hour extension',()=>{
 const {w,d}=ui();try{
  w.CUAD={'2026-12':{2:{tramos:[{i:'02:00',f:'10:00'}]}}};w.calAnio=2026;w.calMes=11;
  assert.equal(w.totalesMes(2026,11).noct,8);d.getElementById('btn-auxiliar').click();assert.equal(w.totalesMes(2026,11).noct,4);
  d.getElementById('modo-cuadrante').click();w.calcNominaRegistrado();assert.equal(d.getElementById('r-noc').textContent,'+3,08 €');
  assert.ok(w.ctxPDF.cuadrante);assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});
test('Auxiliar calendar: special night must cross midnight; end/start exactly at midnight excluded',()=>{
 const {w,d}=ui();try{
  d.getElementById('btn-auxiliar').click();w.calAnio=2026;w.calMes=11;
  for(const [i,f,count]of [['22:00','06:00',1],['22:00','00:00',0],['00:00','06:00',0],['02:00','10:00',0],['23:59','00:01',1]]){
   w.CUAD={'2026-12':{24:{tramos:[{i,f}]}}};assert.equal(w.detalleNochesEspeciales(2026,11).filter(n=>n.completa).length,count,i+'–'+f);
  }
  w.CUAD={'2026-12':{31:{tramos:[{i:'22:00',f:'06:00'}]}}};assert.equal(w.detalleNochesEspeciales(2027,0).length,0);assert.equal(w.detalleNochesEspeciales(2026,11)[0].completa,true);
 }finally{w.close();}
});
test('Auxiliar UI: only what everybody knows; other pluses go in one field and holidays are estimated',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('btn-auxiliar').click();assert.equal(d.querySelector('[id^="n-aux-"],[id^="f-aux-"],#n-auxiliar-card,#f-auxiliar-card'),null);
  assert.equal(d.getElementById('n-anio-field').hidden,true);
  set('hTTotal',162);d.getElementById('switchPlus').checked=true;set('plusServicio',70.57);
  w.calcNominaRegistrado();assert.equal(d.getElementById('r-plusserv').textContent,'+70,57 €');assert.match(d.getElementById('plusServicio').closest('.card').textContent,/Idiomas, aeropuerto/);
  w.actualizarAccesoVacaciones(true);d.getElementById('switchVac').checked=true;set('diasVac',10);set('hTTotal',100);set('hNoc',30);
  assert.equal(d.getElementById('vac-plus-field').hidden,false);w.calcNominaRegistrado();assert.equal(d.getElementById('r-vacplus').textContent,'+11,55 €');
  d.getElementById('btn-sin_arma').click();assert.equal(d.getElementById('n-anio-field').hidden,false);
 }finally{w.close();}
});
test('Auxiliar UI: months, settlements and sick leave of 2027 explain that there is no table yet',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('btn-auxiliar').click();w.CUAD={'2027-01':{4:{tramos:[{i:'08:00',f:'16:00'}]}}};w.calAnio=2027;w.calMes=0;
  d.getElementById('modo-cuadrante').click();w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);assert.match(d.getElementById('errorBox').textContent,/tabla de 2027/);
  d.getElementById('fbtn-auxiliar').click();set('f-inicio','2025-01-01');set('f-fin','2027-01-15');w.calcFiniquitoRegistrado();assert.equal(w.ctxPDF.finiquito,null);assert.match(d.getElementById('f-errorBox').textContent,/tabla de 2027/);
  d.getElementById('bbtn-auxiliar').click();set('b-inicio','2027-01-15');set('b-dias',10);set('b-baseManual',1800);w.calcBajaRegistrado();assert.equal(w.ctxPDF.baja,null);assert.match(d.getElementById('b-errorBox').textContent,/tabla de 2027/);
 }finally{w.close();}
});
test('Auxiliar UI settlement and IT preserve category and correct convenio in generated PDFs',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('fbtn-auxiliar').click();set('f-inicio','2025-01-01');set('f-fin','2026-12-31');set('f-tipodespido','objetivo');w.calcFiniquitoRegistrado();
  assert.equal(d.getElementById('fr-indem').textContent,'+1.895,33 €');assert.equal(w.ctxPDF.finiquito.Convenio,'Servicios auxiliares');
  for(const tipo of ['finiquito'])assert.ok(w.construirPDF(tipo).output('arraybuffer').byteLength>5000);
  d.getElementById('bbtn-auxiliar').click();set('b-dias',30);w.calcBajaRegistrado();assert.equal(w.ctxPDF.baja,null);
  set('b-baseManual',1800);set('b-irpf',10);w.calcBajaRegistrado();assert.equal(d.getElementById('br-neto').textContent,'838,80 €');assert.equal(d.getElementById('b-field-nbaja').style.display,'none');
  assert.equal(w.ctxPDF.baja.Convenio,'Servicios auxiliares');assert.ok(w.construirPDF('baja').output('arraybuffer').byteLength>5000);
  set('b-tipo','laboral');set('b-br-diaria',48.04133333);set('b-dias',2);w.calcBajaRegistrado();assert.match(d.querySelector('.b-tramo:last-of-type')?.textContent||d.getElementById('b-res-top').textContent,/90%/);
 }finally{w.close();}
});
