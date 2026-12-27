const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom');
const C=require('../calculator-engine.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const base={categoria:'sin_arma',conductor:false,jornada:'completa',responsable:false,residencia:false,inicio:'2025-01-01',fin:'2026-12-31',diasVac:10,prorrateadas:{},motivo:'improcedente',irpf:10,ultimoMes:true};
const cent=n=>Math.round(n*100)/100;
function web(){
 const w=new JSDOM(read('index.html'),{url:'https://calculadoravigilante.com/',runScripts:'outside-only'}).window,d=w.document;
 w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});
 require('./load-calculator.cjs')(w);w.cargarJsPDF=()=>{};
 const set=(id,v)=>{const e=d.getElementById(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set,txt:id=>d.getElementById(id).textContent};
}
test('Finiquito: la media de noches y festivos sube cada día de vacaciones y la indemnización, y nada más',()=>{
 const sin=C.calcularFiniquito(base),con=C.calcularFiniquito({...base,mediaVariables:75.6});
 assert.equal(sin.valorDiaVac,46.3);assert.equal(con.valorDiaVac,48.74);
 assert.equal(con.vacaciones,487.44);
 assert.equal(con.salarioAnual,cent(sin.salarioAnual+75.6*12));
 assert.equal(con.indem,cent(con.salarioAnual/365*66));assert.ok(con.indem>sin.indem);
 for(const campo of ['julio','navidad','marzo','basePaga','sueldo','ssSueldo'])assert.equal(con[campo],sin[campo],campo);
 assert.ok(con.ssVac>sin.ssVac,'las vacaciones cotizan por lo que se cobra');
 assert.deepEqual(C.calcularFiniquito({...base,mediaVariables:0}),sin);
});
test('Finiquito a jornada parcial: mismos días, cada uno según las horas, y la media tal como se cobró',()=>{
 const parcial={...base,jornada:'parcial',horasContrato:120};
 assert.deepEqual(C.vacacionesGeneradas('2026-01-01','2026-12-31').dias,31);
 assert.equal(C.calcularFiniquito(parcial).valorDiaVac,34.3);
 assert.equal(C.calcularFiniquito({...parcial,mediaVariables:62}).valorDiaVac,36.3);
 assert.equal(C.calcularFiniquito({...parcial,mediaVariables:62}).salarioAnual,cent(C.calcularFiniquito(parcial).salarioAnual+744));
});
test('Finiquito de auxiliar: la media sube la indemnización, pero no las vacaciones (art. 29.4)',()=>{
 const aux={...base,categoria:'auxiliar'},sin=C.calcularFiniquito(aux),con=C.calcularFiniquito({...aux,mediaVariables:50});
 assert.equal(con.vacaciones,sin.vacaciones);assert.equal(con.salarioAnual,cent(sin.salarioAnual+600));assert.ok(con.indem>sin.indem);
});
test('Finiquito: medio céntimo exacto se redondea hacia arriba también en el sueldo del último mes',()=>{
 const r=C.calcularFiniquito({...base,categoria:'tr_explo',conductor:true,residencia:true,inicio:'2013-12-11',fin:'2027-02-05',prorrateadas:{julio:true},motivo:'sustitucion'});
 assert.equal(r.sueldo,422.19,'5/30 de 2.383,935 € más la doceava de la paga de julio: 422,185 €');
});
test('Finiquito: una media imposible se rechaza',()=>{
 for(const mediaVariables of [-1,'x',3001,Infinity])assert.throws(()=>C.calcularFiniquito({...base,mediaVariables}),/media al mes/);
});
test('Finiquito en pantalla: la casilla de los pluses es opcional, pide la media y deja de contar al apagarla',()=>{
 const {w,d,set,txt}=web();try{
  set('f-inicio','2020-01-01');set('f-fin','2026-12-27');set('f-vacas','6.5');set('f-tipodespido','improcedente');
  const campo=d.getElementById('f-media-field'),casilla=d.getElementById('switchMediaF');
  assert.equal(casilla.checked,false);assert.equal(campo.style.display,'none');
  w.calcFiniquitoRegistrado();const antes=[txt('fr-vacas'),txt('fr-indem'),txt('fr-total-neto')];
  assert.match(txt('f-notas-calculo'),/Va sin la media de noches, festivos y otros pluses: si los cobras, suben las vacaciones y la indemnización\./);
  assert.equal(w.ctxPDF.finiquito['Media de pluses'],undefined);
  casilla.click();assert.equal(campo.style.display,'block');
  w.calcFiniquitoRegistrado();assert.match(txt('f-errorBox'),/Escribe la media al mes/);assert.equal(d.getElementById('resultado-finiquito').style.display,'none');
  set('f-media','75.6');w.calcFiniquitoRegistrado();
  assert.equal(txt('flbl-vacas'),'Vacaciones no disfrutadas (6,5 días × 50,22 €)');assert.notEqual(txt('fr-indem'),antes[1]);
  assert.match(txt('f-notas-calculo'),/Las vacaciones y la indemnización llevan 75,60 € al mes de media de tus pluses\./);
  assert.equal(w.ctxPDF.finiquito['Media de pluses'],'75,60 € al mes');
  set('f-tipodespido','voluntaria');w.calcFiniquitoRegistrado();assert.match(txt('f-notas-calculo'),/Las vacaciones llevan 75,60 €/);
  set('f-vacas','0');w.calcFiniquitoRegistrado();assert.match(txt('f-notas-calculo'),/no cambia este cálculo/);
  set('f-vacas','6.5');set('f-tipodespido','improcedente');casilla.click();assert.equal(campo.style.display,'none');
  w.calcFiniquitoRegistrado();assert.deepEqual([txt('fr-vacas'),txt('fr-indem'),txt('fr-total-neto')],antes);
  d.getElementById('fbtn-auxiliar').click();assert.equal(txt('f-media-sub'),'Sube la indemnización');assert.match(txt('f-media-porque'),/auxiliares/);
  casilla.click();w.calcFiniquitoRegistrado();assert.match(txt('f-notas-calculo'),/La indemnización lleva 75,60 €/);
  d.getElementById('fbtn-jefe_seguridad').click();w.calcFiniquitoRegistrado();assert.match(txt('f-notas-calculo'),/Las vacaciones y la indemnización llevan 75,60 €/);
 }finally{w.close();}
});
test('Finiquito en pantalla: a jornada parcial el texto de las vacaciones cambia con las horas',()=>{
 const {w,d,set,txt}=web();try{
  assert.equal(txt('f-vacas-pista'),'Generas unos 2,58 días por mes trabajado.');
  d.getElementById('fjorn-parcial').click();assert.match(txt('f-vacas-pista'),/mismos días, unos 2,58 por mes\. Cada uno se paga según tus horas\./);
  set('fhPactadas','120');assert.match(txt('f-vacas-pista'),/según tus 120 h\./);
  set('f-inicio','2020-01-01');set('f-fin','2026-12-31');d.getElementById('switchVacAuto').click();assert.equal(d.getElementById('f-vacas').value,'31');
  w.calcFiniquitoRegistrado();assert.match(txt('flbl-vacas'),/\(31 días × 35,40 €\) \(120 h\/mes\)/);
  d.getElementById('fjorn-completa').click();assert.equal(txt('f-vacas-pista'),'Generas unos 2,58 días por mes trabajado.');
 }finally{w.close();}
});
test('Las guías no dicen que a jornada parcial haya menos días de vacaciones',()=>{
 for(const f of ['convenio-2026.html','derechos-vigilante.html']){const t=read(f).replace(/<[^>]+>/g,'');assert.doesNotMatch(t,/31 días naturales al año en jornada completa/,f);assert.match(t,/31 días naturales al año, también a jornada parcial/,f);}
});
