/* Tablas por año. 2027: BOE-A-2026-8569, anexos I y II; Real Decreto-ley 46/2026 (MEI). */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const C=require('../calculator-engine.js'),R=require('../calculation-rules.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const base={categoria:'sin_arma',conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:0,horasFestivo:0,diasVac:0,mediaPlusVac:0,pagas:0,irpf:0};
const nomina=o=>C.calcularNomina({...base,anio:2027,...o});
test('Cada fila de 2027 suma el total anual que publica el convenio',()=>{
 const oficial={sin_arma:21508.83,escolta:23927.40,explosivos:25027.02,fondos:28235.22,tr_explo:27520.17,jefe_seguridad:30026.61,inspector:25711.71};
 const anual=c=>Math.round(((c.salBase+c.pelig+c.act)*15+(c.trans+c.vest)*12)*100)/100;
 for(const [k,total]of Object.entries(oficial))assert.equal(anual(C.catEf(k,false,2027)),total,k);
 assert.equal(anual(C.catEf('fondos',true,2027)),29148.75);assert.equal(anual(C.catEf('tr_explo',true,2027)),28433.70);
 assert.equal(C.catEf('con_arma',false,2027).pelig,186.20);assert.equal(C.catEf('escolta',false,2027).esc,323.94);
});
test('Nómina de 2027: bruto, cotización con el MEI del 0,17 % y pluses del año',()=>{
 const r=nomina({horasNoche:10,horasFestivo:10});assert.equal(r.noche,13);assert.equal(r.fest,10.6);
 const s=nomina({});assert.equal(s.bruto,1485.69);assert.equal(s.baseCotizacion,1792.40);
 assert.deepEqual({...s.cuotas},{common:84.24,mei:3.05,unemployment:27.78,training:1.79,overtime:0,total:116.86});assert.equal(s.neto,1368.83);
 assert.equal(nomina({horas:163}).valorHora,10.33);
 assert.equal(C.calcAntig(5,'sin_arma',false,2027),47.47);assert.equal(C.calcAntig(5,'fondos',false,2027),48.22);assert.equal(C.calcAntig(5,'fondos',true,2027),51.99);
 assert.equal(C.calcAntig(5,'tr_explo',false,2027),47.99);assert.equal(C.calcAntig(5,'tr_explo',true,2027),51.74);assert.equal(C.calcAntig(5,'inspector',false,2027),59.86);assert.equal(C.calcAntig(5,'jefe_seguridad',false,2027),88.48);
 assert.equal(nomina({categoria:'fondos',conductor:true,horasNoche:10}).noche,14.1);assert.equal(nomina({categoria:'tr_explo',conductor:true,horasNoche:10}).noche,14);assert.equal(nomina({categoria:'inspector',horasNoche:10}).noche,14.9);
});
test('2026 no cambia, y sin tablas de un año se explica en vez de dar otro importe',()=>{
 assert.equal(nomina({anio:2026}).bruto,1435.45);assert.equal(nomina({anio:2026}).ss,112.56);assert.equal(nomina({anio:undefined}).bruto,1435.45);
 for(const anio of [2025,2028])assert.throws(()=>nomina({anio}),/2026 y 2027/);
 assert.throws(()=>R.limits(2028),/verificadas/);assert.equal(R.limits(2027).max,5341.20);
 assert.equal(nomina({plusServicio:6000}).baseCotizacion,5341.20);assert.equal(nomina({anio:2026,plusServicio:6000}).baseCotizacion,5101.20);
});
test('El finiquito usa las tablas del año en que acaba el contrato',()=>{
 const f={categoria:'sin_arma',conductor:false,jornada:'completa',inicio:'2026-01-01',diasVac:31,prorrateadas:{julio:true,navidad:true,marzo:true},motivo:'voluntaria',irpf:0};
 const a=C.calcularFiniquito({...f,fin:'2026-12-31'}),b=C.calcularFiniquito({...f,fin:'2027-01-01'});
 assert.equal(a.vacaciones,1435.45);assert.equal(b.vacaciones,1485.69);assert.equal(b.salarioAnual,18402.75);assert.equal(b.ssVac,R.contributions(1485.69,1485.69,0,false,2027).total);
 assert.throws(()=>C.calcularFiniquito({...f,inicio:'2024-01-01',fin:'2025-10-10'}),/2026 y 2027/);
});
test('La baja usa la base de dos meses antes y, si cruza de año, las tablas y cuotas de cada día',()=>{
 const b={categoria:'sin_arma',conductor:false,baseMensual:0,anios:0,tipo:'laboral',nbaja:1,dias:10,irpf:0};
 const dic=C.calcularBaja({...b,inicio:'2026-12-10'}),ene=C.calcularBaja({...b,inicio:'2027-01-10'}),feb=C.calcularBaja({...b,inicio:'2027-02-10'}),mar=C.calcularBaja({...b,inicio:'2027-03-10'}),cruza=C.calcularBaja({...b,inicio:'2026-12-28'});
 assert.equal(dic.baseMensual,1731.79);assert.equal(ene.baseMensual,1731.79,'En enero, la base de noviembre');assert.equal(feb.baseMensual,1731.79,'En febrero, la de diciembre');assert.equal(mar.baseMensual,1792.40);
 for(const [dia,anio,mes]of [['2026-11-30',2026,9],['2026-12-01',2026,9],['2026-12-31',2026,9],['2027-01-31',2026,10],['2027-02-01',2026,11],['2027-03-31',2027,0]])assert.deepEqual(R.sickLeaveBaseMonth(dia),{anio,mes},dia);
 assert.equal(dic.bruto,430.65);assert.equal(ene.bruto,445.68);assert.equal(cruza.bruto,440.67,'3 días a 47,85 € y 6 a 49,52 €');
 assert.ok(cruza.ss>dic.ss&&cruza.ss<ene.ss);assert.equal(cruza.tramos.length,2);
 assert.throws(()=>C.calcularBaja({...b,inicio:'2025-12-28'}),/2026 y 2027/);
 const m={categoria:'inspector',anios:0,tipo:'comun',nbaja:1,dias:30,irpf:0,baseMensual:5250,diasCotizados:30};
 assert.throws(()=>C.calcularBaja({...m,inicio:'2026-11-01'}),/bases diarias/);assert.ok(C.calcularBaja({...m,inicio:'2027-03-01'}).bruto>0);
});
function web(fecha){
 const w=new JSDOM(read('index.html'),{url:'http://localhost:4196',runScripts:'outside-only'}).window;
 w.matchMedia=()=>({matches:false});w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.eval('(()=>{const Real=Date;window.Date=class extends Real{constructor(...a){a.length?super(...a):super('+JSON.stringify(fecha)+');}static now(){return new Real('+JSON.stringify(fecha)+').getTime();}};})()');
 for(const f of ['security.js','install.js','calculation-rules.js','auxiliar-engine.js','calculator-engine.js','calculator.js','anio.js'])w.eval(read(f));
 return {w,d:w.document,set:(id,v)=>{const e=w.document.getElementById(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));}};
}
test('La página pasa sola a 2027 el 1 de enero y deja volver a 2026',()=>{
 for(const [fecha,anio,importe]of [['2026-12-31T12:00:00','2026','1.435,45'],['2027-01-01T12:00:00','2027','1.485,69']]){
  const {w,d,set}=web(fecha);try{
   assert.equal(d.getElementById('n-anio').value,anio);assert.equal(d.getElementById('b-inicio').value,fecha.slice(0,10));
   assert.match(d.querySelector('.header-label').textContent,new RegExp(anio+'$'));
   for(const b of ['btn','fbtn','bbtn'])assert.ok(d.getElementById(b+'-sin_arma').textContent.includes(importe),b);
   set('n-anio','2026');assert.ok(d.getElementById('btn-sin_arma').textContent.includes('1.435,45'));assert.match(d.getElementById('badge-noc').textContent,/1,26/);
   set('n-anio','2027');assert.ok(d.getElementById('btn-sin_arma').textContent.includes('1.485,69'));assert.match(d.getElementById('badge-noc').textContent,/1,30/);assert.match(d.getElementById('badge-fest').textContent,/1,06/);
   set('f-fin','2027-02-01');assert.ok(d.getElementById('fbtn-sin_arma').textContent.includes('1.485,69'));set('f-fin','2026-11-01');assert.ok(d.getElementById('fbtn-sin_arma').textContent.includes('1.435,45'));
   set('b-inicio','2027-02-01');assert.ok(d.getElementById('bbtn-sin_arma').textContent.includes('1.485,69'));
  }finally{w.close();}
 }
});
test('Cuadrante: cada mes se calcula con las tablas de su año',()=>{
 const {w,d}=web('2026-12-25T12:00:00');try{
  w.CUAD={'2026-12':{1:{tramos:[{i:'08:00',f:'16:00'}]}},'2027-01':{4:{tramos:[{i:'08:00',f:'16:00'}]}}};d.getElementById('modo-cuadrante').click();
  for(const [a,m,total]of [[2026,11,'1.435,45 €'],[2027,0,'1.485,69 €'],[2026,11,'1.435,45 €']]){w.calAnio=a;w.calMes=m;w.pintarCalendario();w.calcNominaRegistrado();assert.equal(d.getElementById('r-bruto').textContent,total);assert.equal(w.ctxPDF.nomina['Tablas y cotizaciones'],String(a));}
 }finally{w.close();}
});
test('El cuadrante solo deja elegir meses de 2026 y 2027',()=>{
 for(const [fecha,a,m]of [['2026-12-27T12:00:00',2026,11],['2025-06-10T12:00:00',2026,0],['2029-03-10T12:00:00',2027,11]]){
  const {w,d}=web(fecha);try{
   const prev=d.getElementById('cal-prev'),next=d.getElementById('cal-next'),nota=d.getElementById('cal-limite');
   d.getElementById('modo-cuadrante').click();assert.deepEqual([w.calAnio,w.calMes],[a,m],fecha);
   for(let i=0;i<40;i++)prev.click();
   assert.equal(d.getElementById('cal-titulo').textContent,'Enero 2026');assert.equal(prev.disabled,true);assert.equal(next.disabled,false);assert.match(nota.textContent,/enero de 2026/);
   w.moverMes(-1);assert.deepEqual([w.calAnio,w.calMes],[2026,0]);
   next.click();assert.equal(nota.hidden,true);assert.equal(prev.disabled,false);
   for(let i=0;i<40;i++)next.click();
   assert.equal(d.getElementById('cal-titulo').textContent,'Diciembre 2027');assert.equal(next.disabled,true);assert.match(nota.textContent,/diciembre de 2027/);
  }finally{w.close();}
 }
});
test('Baja: la pantalla dice de qué mes es la base que hay que copiar',()=>{
 const {w,d,set}=web('2026-12-27T12:00:00');try{
  const label=()=>d.querySelector('label[for="b-baseManual"]').textContent;
  assert.equal(label(),'Base de cotización de octubre de 2026 (€) · Opcional');
  set('b-inicio','2027-01-15');assert.match(label(),/de noviembre de 2026/);set('b-inicio','2026-11-15');assert.match(label(),/de octubre de 2026/);
  set('b-inicio','2027-01-15');set('b-dias','30');w.calcBajaRegistrado();
  assert.match(d.getElementById('b-info-base').textContent,/1\.731,79 € ÷ 30.*Es la base de noviembre de 2026/);assert.match(w.ctxPDF.baja['Base de cotización'],/noviembre de 2026/);
 }finally{w.close();}
});
test('Finiquito: el interruptor suma el sueldo de los días del último mes',()=>{
 const {w,d,set}=web('2026-12-27T12:00:00');try{
  set('f-inicio','2024-01-01');set('f-fin','2026-11-15');w.calcFiniquitoRegistrado();
  const row=d.getElementById('frow-sueldo'),antes=d.getElementById('fr-total-neto').textContent;assert.equal(row.style.display,'none');
  d.getElementById('switchUltimoMes').click();w.calcFiniquitoRegistrado();
  assert.notEqual(row.style.display,'none');assert.equal(d.getElementById('flbl-sueldo').textContent,'Sueldo de noviembre (15 días)');assert.equal(d.getElementById('fr-sueldo').textContent,'+717,73 €');
  assert.equal(d.getElementById('flbl-ss-liq').textContent,'Seguridad Social del sueldo');assert.equal(d.getElementById('fr-ss-liq').textContent,'-56,29 €');
  assert.notEqual(d.getElementById('fr-total-neto').textContent,antes);assert.equal(w.ctxPDF.finiquito['Sueldo del último mes'],'Incluido');
 }finally{w.close();}
});
test('Guías de baja y finiquito: los ejemplos de los dos años salen del motor',()=>{
 const euros=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+,)/g,'.');
 for(const anio of [2026,2027]){
  const f=(motivo,campo)=>C.calcularFiniquito({categoria:'sin_arma',conductor:false,jornada:'completa',diasVac:1,prorrateadas:{},motivo,irpf:0,inicio:(anio-1)+'-11-01',fin:anio+'-10-31'})[campo];
  const b=C.calcularBaja({categoria:'sin_arma',conductor:false,baseMensual:0,anios:0,tipo:'comun',nbaja:1,dias:30,irpf:0,inicio:anio+'-05-10'});
  for(const [file,valores]of [['finiquito-vigilante.html',[f('improcedente','valorDiaVac'),f('improcedente','basePaga'),f('improcedente','indem'),f('objetivo','indem'),f('temporal','indem')]],['baja-medica-vigilante.html',[b.baseDiaria,...b.tramos.map(t=>t.importe),b.bruto]]]){
   const w=new JSDOM(read(file)).window;try{
    const v=[...w.document.querySelectorAll('.concept-val [data-2027]')].map(n=>anio===2027?n.getAttribute('data-2027'):n.textContent);
    assert.deepEqual(v,valores.map(euros),file+' '+anio);
   }finally{w.close();}
  }
 }
});
test('Guías: los importes de los dos años coinciden con el motor y se pueden consultar',()=>{
 const euros=n=>n.toFixed(2).replace('.',',').replace(/\B(?=(\d{3})+,)/g,'.');
 const w=new JSDOM(read('convenio-2026.html'),{runScripts:'outside-only'}).window,d=w.document;try{
  w.eval(read('anio.js'));
  const filas=['sin_arma','con_arma','escolta','explosivos','fondos','fondos*','tr_explo','tr_explo*'];
  for(const anio of [2027,2026]){
   d.querySelector('[data-ver-anio="'+anio+'"]').click();assert.equal(d.querySelector('[data-ver-anio="'+anio+'"]').getAttribute('aria-pressed'),'true');
   d.querySelectorAll('table')[0].querySelectorAll('tbody tr').forEach((tr,i)=>{
    const k=filas[i].replace('*',''),c=C.catEf(k,filas[i].endsWith('*'),anio),v=[...tr.querySelectorAll('.num')].map(n=>n.textContent);
    assert.deepEqual(v,[c.salBase,c.pelig,c.act,c.trans,c.vest,c.salBase+c.pelig+c.act+c.trans+c.vest].map(n=>n?euros(n)+' €':'—'),k+' '+anio);
   });
  }
 }finally{w.close();}
});
