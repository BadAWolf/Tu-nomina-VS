/* Referencias independientes: BOE-A-2026-8569, anexos I (2026) y II. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const c=require('../calculator-engine.js');
const base={categoria:'jefe_seguridad',anio:2026,conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:0,horasFestivo:0,diasVac:0,mediaPlusVac:0,nochesEspeciales:0,pagas:0,irpf:10};
const nomina=o=>c.calcularNomina({...base,...o});
test('Jefe: tabla BOE, tres extras, cotización independiente y neto con IRPF indicado',()=>{
 const r=nomina({});
 assert.equal(r.base,1823.83);assert.equal(r.trans,137.81);assert.equal(r.bruto,1961.64);
 assert.equal(r.basePaga,1823.83);assert.equal(r.baseCotizacion,2417.60);assert.equal(r.ss,157.15);assert.equal(r.neto,1608.33);
 assert.equal(Math.round((r.bruto*12+r.basePaga*3)*100)/100,29011.17);
 assert.equal(nomina({pagas:3}).bruto,2417.60);
 assert.equal(nomina({anios:5}).antig,85.49);assert.equal(nomina({anios:10}).antig,170.98);
});
test('Director: no equivalencia automática ni cálculo con otro convenio o nivel inválido',()=>{
 for(const nivel of [undefined,'','otro','__proto__'])assert.throws(()=>nomina({categoria:'director_seguridad',convenioDireccion:'seguridad',nivelDireccion:nivel}),/Selecciona/);
 assert.throws(()=>nomina({categoria:'director_seguridad',convenioDireccion:'otro',nivelDireccion:'operaciones'}),/Confirma/);
});
test('Los once niveles contractuales conservan los importes exactos de los anexos',()=>{
 const rows=[['general',2265.77,107.75,2403.58,35640.27],['comercial',2044.81,96.62,2182.62,32325.87],['administrativo',2044.81,96.62,2182.62,32325.87],['operaciones',2044.81,96.62,2182.62,32325.87],['personal',2044.81,96.62,2182.62,32325.87],['jefe_personal',1823.83,85.49,1961.64,29011.17],['jefe_seguridad',1823.83,85.49,1961.64,29011.17],['master',1823.83,85.49,1961.64,29011.17],['grado',1602.80,74.36,1740.61,25695.72],['prevencion',1602.80,74.36,1740.61,25695.72],['delegado',1602.80,74.36,1740.61,25695.72]];
 for(const [nivel,salario,ant,total,anual]of rows){
  const r=nomina({categoria:'director_seguridad',convenioDireccion:'seguridad',nivelDireccion:nivel});
  assert.equal(r.base,salario,nivel);assert.equal(r.bruto,total,nivel);
  assert.equal(c.calcAntig(5,'director_seguridad',false,nivel),ant,nivel);
  assert.equal(Math.round((r.bruto*12+r.basePaga*3)*100)/100,anual,nivel);
 }
});
test('No se heredan peligrosidad, vestuario, responsable ni festivos de vigilancia',()=>{
 const a=nomina({}),b=nomina({responsable:true,conductor:true,horasFestivo:162});
 for(const k of ['responsable','pelig','vest','act','escolta','fest'])assert.equal(b[k],0,k);
 assert.equal(a.bruto,b.bruto);
 assert.equal(nomina({horas:170}).valorHora,15.35);
 assert.equal(nomina({horas:170,responsable:true}).extra,122.80);
});
test('Nocturnidad exige tarifa reconocida; cero explícito es distinto a desconocido',()=>{
 assert.throws(()=>nomina({horasNoche:10}),/nocturnidad/);
 assert.equal(nomina({horasNoche:10,tarifaNocturna:2}).noche,20);
 assert.equal(nomina({horasNoche:10,tarifaNocturna:0}).noche,0);
});
test('Residencia: 25% de la base, doce mensualidades, fuera de pagas extra',()=>{
 const r=nomina({residencia:true,horas:170});
 assert.equal(r.residencia,455.96);assert.equal(r.basePaga,1823.83);
 assert.equal(r.valorHora,18.42);assert.equal(r.extra,147.36);
});
test('Vacaciones: promedio real / 31 sin inventar historial con los turnos del mes',()=>{
 assert.equal(nomina({horas:0,diasVac:31,mediaPlusVac:310}).vacPlus,310);
 assert.equal(nomina({horas:110,diasVac:10,horasNoche:20,tarifaNocturna:2,mediaPlusVac:null}).vacPlus,0);
 assert.equal(nomina({horas:0,diasVac:31}).base,1823.83);
});
test('Parcial conserva sueldo contratado y exige grupo y valor de horas complementarias',()=>{
 assert.throws(()=>nomina({jornada:'parcial',horasContrato:81,horas:80}),/grupo/);
 const r=nomina({jornada:'parcial',horasContrato:81,horas:40,grupoCotizacion:'1'});
 assert.equal(r.base,911.92);assert.equal(r.trans,68.91);assert.equal(r.factor,1);
 assert.throws(()=>nomina({jornada:'parcial',horasContrato:81,horas:90,grupoCotizacion:'1'}),/hora adicional/);
 assert.equal(nomina({jornada:'parcial',horasContrato:81,horas:90,grupoCotizacion:'1',tarifaAdicional:16}).cuotas.overtime,0);
});
test('Mejora pactada exige paga completa y valor extra cuando procede; no se adivina',()=>{
 assert.throws(()=>nomina({plusServicio:100}),/paga extra/);
 assert.throws(()=>nomina({plusServicio:100,pagaReconocida:1800}),/mínimo/);
 const r=nomina({plusServicio:100,pagaReconocida:1923.83,pagas:3});assert.equal(r.basePaga,1923.83);assert.equal(r.prorrata,480.96);
 assert.throws(()=>nomina({plusServicio:100,pagaReconocida:1923.83,horas:170}),/hora adicional/);
 assert.throws(()=>nomina({plusServicio:4000,pagaReconocida:5823.83}),/solidaridad/);
});
test('No se extrapolan tablas a otros años ni se sustituyen trienios por quinquenios',()=>{
 assert.throws(()=>nomina({anio:2027}),/2026/);
 assert.throws(()=>nomina({anios:30}),/antigüedad/);
 assert.equal(nomina({anios:30,antiguedadReconocida:510}).antig,510);
});
const settlement={categoria:'jefe_seguridad',anio:2026,conductor:false,jornada:'completa',inicio:'2025-01-01',fin:'2026-12-31',diasVac:0,prorrateadas:{julio:true,navidad:true,marzo:true},motivo:'objetivo',irpf:0};
test('Finiquito usa sueldo salarial y extras, sin transporte ni responsable en indemnización',()=>{
 const r=c.calcularFiniquito({...settlement,responsable:true});
 assert.equal(r.salarioAnual,27357.45);assert.equal(r.basePaga,1823.83);assert.equal(r.indem,2998.08); // 40 días x 27.357,45 / 365
 assert.equal(c.calcularFiniquito({...settlement,residencia:true}).salarioAnual,32828.94);
 assert.throws(()=>c.calcularFiniquito({...settlement,fin:'2027-01-01'}),/2026/);
});
const illness={categoria:'jefe_seguridad',anio:2026,anios:0,tipo:'comun',nbaja:1,dias:30,irpf:10,baseMensual:2417.60,diasCotizados:30};
test('IT exige bases reales, no redondea diario antes de calcular y distingue enfermedad profesional',()=>{
 assert.throws(()=>c.calcularBaja({...illness,baseMensual:0}),/base real/);
 assert.equal(c.calcularBaja(illness).baseDiaria,2417.60/30);
 const r=c.calcularBaja({...illness,tipo:'laboral',baseReguladoraDiaria:80,dias:2});
 assert.equal(r.tramos[1].importe,65.39);
 const p=c.calcularBaja({...illness,tipo:'profesional',baseReguladoraDiaria:80,dias:2});assert.equal(p.bruto,120);
});
test('IT: hospitalización desde ingreso real y días 91–100 sujetos a procesos anteriores',()=>{
 const r=c.calcularBaja({...illness,tipo:'hospitalizacion',diaHospital:10,dias:55});
 assert.equal(r.tramos.find(t=>t.pct===1).desde,10);assert.equal(r.tramos.find(t=>t.pct===1).hasta,49);
 assert.equal(c.calcularBaja({...illness,dias:100,sinProcesosPrevios:false}).tramos.at(-1).pct,.75);
 assert.equal(c.calcularBaja({...illness,dias:100,sinProcesosPrevios:true}).tramos.at(-1).pct,.8);
});
function ui(){
 const w=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=m=>{throw Error(m);};w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));w.eval(fs.readFileSync(path.join(__dirname,'../pdf-layout.js'),'utf8'));w.guardarOCompartir=()=>{};
 const d=w.document,set=(id,val)=>{d.getElementById(id).value=val;d.getElementById(id).dispatchEvent(new w.Event('input',{bubbles:true}));d.getElementById(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
 return {w,d,set};
}
test('UI: cambiar de vigilante a jefe borra responsable, oculta festivos y vuelve sin heredar complementos',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('switchResponsable').checked=true;set('hFest',100);d.getElementById('btn-jefe_seguridad').click();
  assert.equal(d.getElementById('switchResponsable').checked,false);assert.equal(d.getElementById('switchResponsable').closest('.card').hidden,true);
  assert.equal(d.getElementById('hFest').disabled,true);set('hTTotal',162);w.calcNominaRegistrado();
  assert.ok(w.ctxPDF.nomina);assert.equal(d.getElementById('r-bruto').textContent,'1961,64 €');
  assert.equal(d.getElementById('r-pelig').closest('.res-row').style.display,'none');
  d.getElementById('btn-sin_arma').click();assert.equal(w.ctxPDF.nomina,null);assert.equal(d.getElementById('switchResponsable').disabled,false);
  assert.equal(d.getElementById('hFest').disabled,false);
 }finally{w.close();}
});
test('UI: director necesita ambas elecciones; cambiar el nivel invalida resultado y PDF',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('btn-director_seguridad').click();set('hTTotal',162);w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);
  set('n-convenio-direccion','seguridad');set('n-nivel-direccion','operaciones');w.calcNominaRegistrado();
  assert.equal(d.getElementById('r-bruto').textContent,'2182,62 €');assert.match(w.ctxPDF.nomina['Categoría'],/operaciones/);
  const doc=w.construirPDF('nomina');assert.ok(doc.output('arraybuffer').byteLength>5000);
  set('n-nivel-direccion','general');assert.equal(w.ctxPDF.nomina,null);
  set('n-convenio-direccion','otro');w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);
 }finally{w.close();}
});
test('Cuadrante de jefe usa la misma tabla, pide nocturnidad y conserva calendario y neto en PDF',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('btn-jefe_seguridad').click();w.CUAD={'2026-12':{1:{tramos:[{i:'22:00',f:'06:00'}]}}};w.calAnio=2026;w.calMes=11;
  d.getElementById('modo-cuadrante').click();w.calcNominaRegistrado();assert.equal(w.ctxPDF.nomina,null);assert.equal(d.getElementById('n-tarifa-noche-field').hidden,false);
  set('n-tarifa-noche',2);w.calcNominaRegistrado();assert.equal(d.getElementById('r-bruto').textContent,'1977,64 €');
  assert.ok(w.ctxPDF.cuadrante);assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>5000);
 }finally{w.close();}
});

test('UI finiquito: director aplica el nivel confirmado y exporta la categoría sin responsable',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('fbtn-director_seguridad').click();
  set('f-inicio','2025-01-01');set('f-fin','2026-12-31');set('f-tipodespido','objetivo');
  w.calcFiniquitoRegistrado();assert.equal(w.ctxPDF.finiquito,null);
  set('f-convenio-direccion','seguridad');set('f-nivel-direccion','jefe_seguridad');
  w.calcFiniquitoRegistrado();assert.equal(d.getElementById('fr-indem').textContent,'+2998,08 €');
  assert.equal(Object.hasOwn(w.ctxPDF.finiquito,'Responsable de equipo'),false);
  assert.match(w.ctxPDF.finiquito['Categoría'],/Jefe\/a de seguridad/);
  assert.ok(w.construirPDF('finiquito').output('arraybuffer').byteLength>5000);
  set('f-nivel-direccion','general');assert.equal(w.ctxPDF.finiquito,null);
 }finally{w.close();}
});

test('UI baja: exige base real, separa enfermedad profesional y conserva el cálculo en PDF',()=>{
 const {w,d,set}=ui();try{
  d.getElementById('bbtn-director_seguridad').click();set('b-convenio-direccion','seguridad');set('b-nivel-direccion','operaciones');set('b-dias',30);
  w.calcBajaRegistrado();assert.equal(w.ctxPDF.baja,null);
  set('b-baseManual',2700);set('b-tipo','profesional');w.calcBajaRegistrado();assert.equal(w.ctxPDF.baja,null);
  set('b-br-diaria',90);w.calcBajaRegistrado();assert.equal(d.getElementById('br-total-bruto').textContent,'2025,00 €');
  assert.match(w.ctxPDF.baja['Categoría'],/operaciones/);assert.match(w.ctxPDF.baja['Tipo de baja'],/Enfermedad profesional/);
  assert.ok(w.construirPDF('baja').output('arraybuffer').byteLength>5000);
  d.getElementById('bbtn-sin_arma').click();assert.equal(w.ctxPDF.baja,null);assert.equal(d.getElementById('b-tipo').value,'comun');
 }finally{w.close();}
});
