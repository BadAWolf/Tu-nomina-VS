/* Inspector: BOE-A-2026-8569, art. 31.e, anexos I (2026) y II. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const C=require('../calculator-engine.js');
const base={categoria:'inspector',anio:2026,conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:0,horasFestivo:0,diasVac:0,mediaPlusVac:0,pagas:0,irpf:10};
const nomina=o=>C.calcularNomina({...base,...o});

test('Inspector: salario, actividad, transporte, extras y quinquenios de su fila BOE',()=>{
 const r=nomina({});assert.equal(r.base,1516.11);assert.equal(r.act,29.79);assert.equal(r.trans,137.81);
 assert.equal(r.bruto,1683.71);assert.equal(r.basePaga,1545.90);
 assert.equal(Math.round((r.bruto*12+r.basePaga*3)*100)/100,24842.22);
 assert.equal(nomina({pagas:3}).bruto,2070.19);assert.equal(nomina({anios:5}).antig,57.84);assert.equal(nomina({anios:10}).antig,115.68);
 assert.equal(nomina({anios:5}).basePaga,1603.74);
 assert.throws(()=>nomina({anios:30}),/antigüedad/);assert.equal(nomina({anios:30,antiguedadReconocida:350}).antig,350);
 assert.throws(()=>nomina({anio:2027}),/2026/);
});
test('Inspector: cotización y retención sobre los conceptos que le corresponden',()=>{
 const r=nomina({});assert.equal(r.baseCotizacion,2070.19);assert.equal(r.ss,134.57);assert.equal(r.irpf,168.37);assert.equal(r.neto,1380.77);
 assert.equal(nomina({contrato:'temporal'}).cuotas.unemployment,33.12);
});
test('Inspector: nocturnidad 1,44 €/h sin pedir tarifa, sin pluses propios de vigilantes',()=>{
 const r=nomina({horasNoche:10,horasFestivo:100,responsable:true,conductor:true,tarifaNocturna:99});
 assert.equal(r.nocheTarifa,1.44);assert.equal(r.noche,14.40);assert.equal(r.bruto,1698.11);
 for(const k of ['pelig','vest','escolta','responsable','fest'])assert.equal(r[k],0,k);
 assert.equal(r.festAplicable,false);
 assert.equal(nomina({horas:170}).valorHora,13.01);assert.equal(nomina({horas:170}).extra,104.08);
});
test('Inspector: residencia y noches especiales se añaden sin inflar pagas',()=>{
 const r=nomina({residencia:true,horas:170,nochesNavidad:[{anio:2026,dia:24,descanso:false},{anio:2026,dia:31,descanso:true}]});
 assert.equal(r.residencia,379.03);assert.equal(r.valorHora,15.57);assert.equal(r.basePaga,1545.90);assert.equal(r.navidad,83.48);
});
test('Inspector: parcial, vacaciones y mejoras conservan los datos necesarios',()=>{
 const r=nomina({jornada:'parcial',horasContrato:81,horas:40,grupoCotizacion:'3'});
 assert.equal(r.base,758.06);assert.equal(r.act,14.90);assert.equal(r.trans,68.91);assert.equal(r.factor,1);
 assert.throws(()=>nomina({jornada:'parcial',horasContrato:81,horas:90,grupoCotizacion:'3'}),/hora adicional/);
 assert.equal(nomina({jornada:'parcial',horasContrato:81,horas:90,grupoCotizacion:'3',tarifaAdicional:15}).extra,135);
 assert.equal(nomina({horas:0,diasVac:31,mediaPlusVac:144}).vacPlus,144);
 assert.throws(()=>nomina({plusServicio:100}),/paga extra/);
 assert.equal(nomina({plusServicio:100,pagaReconocida:1645.9,pagas:3}).basePaga,1645.9);
});
const fin={categoria:'inspector',anio:2026,conductor:false,jornada:'completa',inicio:'2025-01-01',fin:'2026-12-31',diasVac:30,prorrateadas:{julio:true,navidad:true,marzo:true},motivo:'objetivo',irpf:0};
test('Inspector: finiquito incluye actividad y excluye transporte de indemnización',()=>{
 const r=C.calcularFiniquito(fin);assert.equal(r.basePaga,1545.9);assert.equal(r.salarioAnual,23188.5);assert.equal(r.indem,2541.21);assert.equal(r.vacaciones,1683.71);
 assert.equal(C.calcularFiniquito({...fin,residencia:true}).salarioAnual,27736.83);
 assert.equal(C.calcularFiniquito({...fin,residencia:true}).vacaciones,2062.74);
 assert.equal(C.calcularFiniquito({...fin,responsable:true}).indem,r.indem);
});
const baja={categoria:'inspector',anio:2026,anios:0,tipo:'comun',nbaja:1,dias:30,irpf:10,baseMensual:2070.19,diasCotizados:30};
test('Inspector: baja con base real y complemento de accidente con su salario propio',()=>{
 const r=C.calcularBaja(baja);assert.equal(r.bruto,1732.06);assert.equal(r.ss,134.57);assert.equal(r.neto,1424.28);
 assert.throws(()=>C.calcularBaja({...baja,baseMensual:0}),/base real/);
 assert.equal(C.calcularBaja({...baja,residencia:true}).bruto,r.bruto);
 assert.equal(C.calcularBaja({...baja,tipo:'laboral',baseReguladoraDiaria:69,dias:2}).bruto,56.12);
 assert.equal(C.calcularBaja({...baja,tipo:'profesional',baseReguladoraDiaria:69,dias:2}).bruto,103.50);
});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=m=>{throw Error(m);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{const e=d.getElementById(id);if(e.type==='checkbox')e.checked=val;else e.value=val;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set};
}
test('UI: inspector en las tres vistas, sin bloque descriptivo ni herencia de responsable',()=>{
 const {w,d,set}=ui();try{
  assert.equal(d.body.textContent.includes('Datos de tu puesto'),false);assert.equal(d.querySelectorAll('[id*=tabla-jefe],[id*=tabla-mando]').length,0);
  set('switchResponsable',true);set('hFest',100);d.getElementById('btn-inspector').click();
  assert.equal(d.getElementById('switchResponsable').disabled,true);assert.equal(d.getElementById('switchResponsable').checked,false);
  set('hTTotal',162);set('hNoc',10);set('irpf',10);w.calcNominaRegistrado();assert.equal(d.getElementById('r-noc').textContent,'+14,40 €');
  assert.equal(d.getElementById('n-tarifa-noche-field').hidden,true);assert.equal(d.getElementById('n-pluses-mando').hidden,true);
  assert.equal(d.getElementById('badge-noc').textContent,'+1,44 €/h');assert.equal(d.getElementById('r-bruto').textContent,'1698,11 €');
  assert.match(w.ctxPDF.nomina['Categoría'],/Inspector/);assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
  d.getElementById('btn-jefe_seguridad').click();assert.equal(d.getElementById('n-tarifa-noche-field').hidden,false);
  d.getElementById('btn-sin_arma').click();assert.equal(d.getElementById('switchResponsable').disabled,false);assert.equal(d.getElementById('hFest').disabled,false);
  d.getElementById('fbtn-inspector').click();assert.equal(d.getElementById('f-mando-card').hidden,true);
  set('f-inicio','1990-01-01');set('f-fin','2026-12-31');assert.equal(d.getElementById('f-mando-card').hidden,false);
  d.getElementById('bbtn-inspector').click();assert.equal(d.getElementById('b-baseManual').required,true);
 }finally{w.close();}
});
test('Cuadrante de inspector: nocturnidad y noches especiales automáticas en PDF',()=>{
 const {w,d}=ui();try{
  d.getElementById('btn-inspector').click();w.CUAD={'2026-12':{24:{tramos:[{i:'22:00',f:'06:00'}]},31:{tramos:[{i:'22:00',f:'06:00'}]}}};w.calAnio=2026;w.calMes=11;
  d.getElementById('modo-cuadrante').click();w.calcNominaRegistrado();
  // Del turno del 31, solo 22:00–24:00 pertenece al mes de diciembre.
  assert.equal(d.getElementById('r-noc').textContent,'+14,40 €');assert.equal(d.getElementById('r-bruto').textContent,'1865,07 €');
  assert.equal(d.getElementById('row-fest').style.display,'none');assert.ok(w.ctxPDF.cuadrante);
  assert.match(w.ctxPDF.nomina['Noches especiales'],/Nochebuena 2026: 83,48/);
  const pdf=w.construirPDF('nomina');assert.ok(pdf.output('arraybuffer').byteLength>5000);assert.equal(pdf.getNumberOfPages(),1,'Horario, neto y nota breve caben juntos');
 }finally{w.close();}
});
test('UI: finiquito y baja de inspector conservan cálculos y PDF',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('fbtn-inspector').click();set('f-inicio','2025-01-01');set('f-fin','2026-12-31');set('f-tipodespido','objetivo');w.calcFiniquitoRegistrado();
  assert.equal(d.getElementById('fr-indem').textContent,'+2541,21 €');assert.match(w.ctxPDF.finiquito['Categoría'],/Inspector/);
  assert.equal(Object.hasOwn(w.ctxPDF.finiquito,'Responsable de equipo'),false);assert.ok(w.construirPDF('finiquito').output('arraybuffer').byteLength>5000);
  d.getElementById('bbtn-inspector').click();set('b-dias',30);set('b-baseManual',2070.19);set('b-irpf',10);w.calcBajaRegistrado();
  assert.equal(d.getElementById('br-total-bruto').textContent,'1732,06 €');assert.equal(d.getElementById('br-neto').textContent,'1424,28 €');
  assert.match(w.ctxPDF.baja['Categoría'],/Inspector/);assert.ok(w.construirPDF('baja').output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});
