/* Pluses de servicio del vigilante: arma, radioscopia y aeropuerto (arts. 43.a, 43.e, 43.f, 45 y 53; anexo II.3 y II.6 a II.9). */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('jsdom'),{jsPDF}=require('jspdf');
const C=require('../calculator-engine.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const base={categoria:'sin_arma',anio:2026,conductor:false,jornada:'completa',horasContrato:0,contrato:'indefinido',responsable:false,plusServicio:0,anios:0,horas:162,horasNoche:0,horasFestivo:0,diasVac:0,mediaPlusVac:0,pagas:0,irpf:0};
const nomina=o=>C.calcularNomina({...base,...o}),cent=n=>Math.round((n+Number.EPSILON)*100)/100;
const fin={categoria:'sin_arma',conductor:false,jornada:'completa',responsable:false,residencia:false,inicio:'2026-01-01',fin:'2026-12-20',diasVac:0,prorrateadas:{},motivo:'voluntaria',irpf:0,ultimoMes:true};
function web(){
 const w=new JSDOM(read('index.html'),{url:'https://calculadoravigilante.com/',runScripts:'outside-only'}).window,d=w.document;
 w.HTMLElement.prototype.scrollIntoView=()=>{};w.alert=()=>{};w.matchMedia=()=>({matches:false,addEventListener(){}});w.jspdf={jsPDF};
 require('./load-calculator.cjs')(w);w.eval(read('pdf-layout.js'));w.guardarOCompartir=()=>{};
 const set=(id,v)=>{const e=d.getElementById(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}));};
 const toca=(...ids)=>ids.forEach(id=>d.getElementById(id).click()),txt=id=>d.getElementById(id).textContent,ve=id=>!d.getElementById(id).closest('[hidden]')&&d.getElementById(id).style.display!=='none';
 return {w,d,set,toca,txt,ve};
}
test('Arma a ratos: se cobra lo mayor entre el mínimo y las horas con arma, nunca la suma',()=>{
 assert.equal(nomina({}).pelig,24.08);
 const r=nomina({horasArma:60});assert.equal(r.pelig,66.6);assert.equal(r.armaHoras,60);assert.equal(r.bruto,cent(1435.45-24.08+66.6));
 const poco=nomina({horasArma:10});assert.equal(poco.pelig,24.08);assert.equal(poco.armaHoras,0);assert.equal(poco.bruto,1435.45);
 assert.equal(nomina({horasArma:60,anio:2027}).pelig,69);
 assert.equal(nomina({horasArma:60,horas:170}).valorHora,9.98,'la hora extra lleva la peligrosidad mínima: la del arma ya va en sus horas');
 assert.equal(nomina({categoria:'con_arma'}).bruto,1591.27);
});
test('Arma a ratos: las pagas llevan la peligrosidad en proporción a esas horas (art. 45)',()=>{
 assert.equal(nomina({horasArma:60,pagas:3}).prorrata,cent((1161.28+66.6)*3/12));
 assert.equal(nomina({horasArma:60}).baseCotizacion,cent(1477.97+(1161.28+66.6)*3/12));
 const p=C.calcularPaga({categoria:'sin_arma',conductor:false,jornada:'completa',horasContrato:0,paga:'navidad',cobro:2026,inicio:'2020-01-01',irpf:0,plus:0,horasArma:60});
 assert.equal(p.pelig,66.6);assert.equal(p.completa,cent(1161.28+66.6+45.86));
 const f=C.calcularFiniquito({...fin,ultimoMes:false,diasVac:31,horasArma:60});assert.equal(f.basePaga,1227.88);assert.equal(f.vacaciones,1477.97);
 assert.equal(C.calcularFiniquito({...fin,horasArma:400}).basePaga,C.calcularFiniquito({...fin,categoria:'con_arma'}).basePaga,'como mucho, la del mes entero con arma');
});
test('Arma a ratos a jornada parcial: el mínimo va según la jornada y las horas con arma, enteras',()=>{
 const r=nomina({jornada:'parcial',horasContrato:81,horas:81,horasArma:30,pagas:3});
 assert.equal(r.pelig,33.3);assert.equal(r.prorrata,153.49,'(580,64 + 33,30) × 3 / 12 = 153,485');
 assert.equal(nomina({jornada:'parcial',horasContrato:81,horas:81,horasArma:5}).pelig,12.04);
});
test('Arma a ratos en un mes con vacaciones: la parte de esos días va en proporción (art. 43.a.2)',()=>{
 const o={horas:81,diasVac:15,diasMes:30},r=nomina({...o,horasArma:80});
 assert.deepEqual([r.pelig,r.vacPlus,r.basePaga],[88.8,88.8,1338.88]);
 assert.deepEqual([nomina({...o,horasArma:12}).pelig,nomina({...o,horasArma:12}).vacPlus],[13.32,13.32],'26,64 € en todo el mes: más que el mínimo');
 assert.deepEqual([nomina({...o,horasArma:10}).pelig,nomina({...o,horasArma:10}).vacPlus],[24.08,0],'22,20 €: se queda el mínimo');
});
test('Radioscopia y aeropuerto: por hora trabajada, fuera de las pagas y con el tope del artículo 43.e.4',()=>{
 const r=nomina({horasPlus:{radio:162}});assert.equal(r.porHora.radio.importe,34.02);assert.equal(r.bruto,1469.47);assert.equal(r.basePaga,nomina({}).basePaga);
 const a=nomina({horasPlus:{aero:162,radioaero:40,filtro:40}});assert.deepEqual([a.porHora.aero.importe,a.porHora.radioaero.importe,a.porHora.filtro.importe],[132.84,58.4,29.6]);assert.equal(a.porHora.filtro.tope,undefined);
 const t=nomina({horasPlus:{radioaero:150,filtro:162}});assert.equal(cent(t.porHora.radioaero.importe+t.porHora.filtro.importe),236.52);assert.equal(t.porHora.filtro.tope,true);
 assert.deepEqual(C.tarifasPlus(2027),{arma:1.15,radio:.22,aero:.85,radioaero:1.51,filtro:.77});
 assert.equal(nomina({horasPlus:{radio:100},horas:140,diasVac:4}).vacPlus,cent(21*4/26),'cuentan en la media de vacaciones');
 assert.equal(nomina({categoria:'escolta',horasPlus:{radio:100}}).porHora.total,0,'solo para el vigilante');
});
test('Pluses por horas: no pueden pasar de las trabajadas',()=>{
 assert.throws(()=>nomina({horasArma:163}),/con arma no pueden ser más/);assert.throws(()=>nomina({horasPlus:{filtro:163}}),/filtro rotación no pueden ser más/);
 for(const h of [-1,'x',745])assert.throws(()=>nomina({horasArma:h}),RangeError);
});
test('Finiquito: noches, festivos y horas extra del último mes, con su cotización',()=>{
 const sin=C.calcularFiniquito(fin),con=C.calcularFiniquito({...fin,ultimoMesHoras:{noche:40,festivo:16,extra:8}});
 assert.equal(sin.sueldo,956.97);assert.equal(con.sueldo,956.97);
 assert.deepEqual([con.variables.noche.importe,con.variables.festivo.importe,con.variables.extra.importe,con.variables.total],[50.4,16.32,79.84,146.56]);
 assert.equal(cent(con.liqBruta-sin.liqBruta),146.56);
 const R=require('../calculation-rules.js'),cot=cent(956.97+sin.basePaga*3/12*20/30);
 assert.equal(sin.ssSueldo,R.contributions(cot,cot,0,false,2026).total);
 assert.equal(con.ssSueldo,R.contributions(cent(cot+66.72),cent(cot+146.56),79.84,false,2026).total);
 for(const campo of ['vacaciones','julio','navidad','marzo','salarioAnual','indem'])assert.equal(con[campo],sin[campo],campo);
 assert.equal(C.calcularFiniquito({...fin,ultimoMes:false,ultimoMesHoras:{noche:40}}).variables.total,0,'apagado no cuenta');
 assert.equal(C.calcularFiniquito({...fin,categoria:'fondos',ultimoMesHoras:{festivo:10}}).variables.total,0,'transporte no tiene plus de festivo');
 assert.deepEqual([C.calcularFiniquito({...fin,categoria:'auxiliar',ultimoMesHoras:{noche:10,festivo:10,extra:1}}).variables.total],[cent(7.7+2.2+9.71)]);
 assert.throws(()=>C.calcularFiniquito({...fin,ultimoMesHoras:{noche:-1}}),RangeError);
});
test('Los ocho puestos son iguales en las cuatro calculadoras y el arma es un plus del vigilante',()=>{
 const {w,d,toca,ve}=web();try{
  const lista=['sin_arma','escolta','explosivos','fondos','tr_explo','jefe_seguridad','inspector','auxiliar'];
  for(const p of ['btn','fbtn','bbtn','xbtn']){
   const g=d.getElementById(p+'-sin_arma').parentElement;assert.deepEqual([...g.children].map(b=>b.id),lista.map(k=>p+'-'+k));assert.match(g.children[0].textContent,/^Vigilante de seguridad/);
  }
  for(const [p,card] of [['btn','card-puesto'],['fbtn','f-arma-card'],['bbtn','b-arma-card'],['xbtn','x-arma-card']]){
   assert.equal(d.getElementById(card).hidden,false,card);
   for(const k of lista.slice(1)){toca(p+'-'+k);assert.equal(d.getElementById(card).hidden,true,p+k);}
   toca(p+'-sin_arma');assert.equal(d.getElementById(card).hidden,false);
  }
  const s=d.getElementById('switchPuesto').closest('.card');assert.equal(s.nextElementSibling,d.getElementById('switchPlus').closest('.card'),'encima del plus especial');
  assert.equal(s.nextElementSibling.querySelector('.switch-text').textContent,'Tengo un plus de servicio especial');assert.equal(s.nextElementSibling.querySelector('.switch-sub').textContent,'Metro, servicio especial...');
  assert.equal(ve('puesto-campos'),false);
 }finally{w.close();}
});
test('Siempre armado: «Todo el mes» da lo mismo que la fila con arma, escribiendo horas y con el cuadrante',()=>{
 const {w,d,set,toca,txt}=web();try{
  set('hTTotal','162');toca('switchPuesto','p-arma-si');w.calcNominaRegistrado();
  assert.equal(txt('r-bruto'),'1.591,27 €');assert.equal(txt('lbl-pelig'),'Plus peligrosidad');assert.equal(w.ctxPDF.nomina['Categoría'],'Vigilante de Seguridad con arma');assert.equal(w.ctxPDF.nomina['Pluses de servicio'],'Arma, todo el mes');
  w.CUAD={'2026-12':{1:{tramos:[{i:'08:00',f:'16:00'}]}}};w.calAnio=2026;w.calMes=11;toca('modo-cuadrante');w.calcNominaRegistrado();assert.equal(txt('r-bruto'),'1.591,27 €');
  toca('btn-escolta');w.calcNominaRegistrado();assert.equal(txt('r-bruto'),'1.904,90 €','en otro puesto no se aplica');assert.equal(w.ctxPDF.nomina['Pluses de servicio'],undefined);
 }finally{w.close();}
});
test('Pluses en pantalla: horas sueltas, filas del resultado y PDF',()=>{
 const {w,d,set,toca,txt,ve}=web();try{
  set('hTTotal','162');toca('switchPuesto');w.calcNominaRegistrado();assert.match(txt('errorBox'),/Marca qué plus tienes/);
  toca('p-arma-si');assert.equal(ve('p-arma-campo'),false);toca('p-arma-sueltas');assert.equal(ve('p-arma-campo'),true);assert.equal(d.getElementById('p-arma-sueltas').getAttribute('aria-pressed'),'true');
  w.calcNominaRegistrado();assert.match(txt('errorBox'),/Escribe las horas con arma o elige «Todo el mes»/);assert.equal(d.getElementById('resultado').style.display,'none');
  set('p-arma-horas','200');w.calcNominaRegistrado();assert.match(txt('errorBox'),/con arma no pueden ser más que las horas totales/);
  set('p-arma-horas','60');toca('p-radio-si');w.calcNominaRegistrado();
  assert.equal(txt('lbl-pelig'),'Plus peligrosidad — 60 h con arma × 1,11 €');assert.equal(txt('r-pelig'),'+66,60 €');assert.equal(txt('lbl-p-radio'),'Plus de radioscopia — 162 h × 0,21 €');assert.equal(txt('r-p-radio'),'+34,02 €');assert.equal(ve('row-p-aero'),false);
  assert.equal(txt('r-bruto'),'1.511,99 €');assert.equal(w.ctxPDF.nomina['Categoría'],'Vigilante de Seguridad, con arma 60 h este mes');assert.equal(w.ctxPDF.nomina['Pluses de servicio'],'Arma, 60 h; radioscopia, todo el mes');
  assert.ok(w.construirPDF('nomina').output('arraybuffer').byteLength>4000);
  set('p-arma-horas','10');w.calcNominaRegistrado();assert.equal(txt('lbl-pelig'),'Plus peligrosidad, mínimo del convenio');assert.equal(txt('r-pelig'),'+24,08 €');
  set('p-arma-horas','162');w.calcNominaRegistrado();assert.equal(txt('r-pelig'),'+179,90 €','todas las horas con arma son el mes entero');
  assert.equal(ve('p-radioaero'),false);toca('p-aero-si');assert.equal(ve('p-radioaero'),true);
  w.calcNominaRegistrado();assert.match(txt('errorBox'),/«Radioscopia» es la de fuera de los aeropuertos/);toca('p-radio-si');
  toca('p-radioaero-si','p-filtro-si','p-filtro-sueltas');set('p-filtro-horas','40');w.calcNominaRegistrado();
  assert.equal(txt('r-p-aero'),'+132,84 €');assert.equal(txt('r-p-radioaero'),'+236,52 €');
  assert.equal(ve('row-p-filtro'),true,'con la radioscopia de todo el mes ya se llega al tope: se explica');assert.match(txt('lbl-p-filtro'),/ya llegas al tope del convenio/);assert.equal(txt('r-p-filtro'),'+0,00 €');
  toca('p-radioaero-sueltas');set('p-radioaero-horas','150');w.calcNominaRegistrado();assert.equal(txt('lbl-p-filtro'),'Plus filtro rotación — 40 h × 0,74 €, hasta el tope del convenio');assert.equal(txt('r-p-filtro'),'+17,52 €');
  toca('p-aero-sueltas');set('p-aero-horas','50');w.calcNominaRegistrado();assert.match(txt('errorBox'),/de radioscopia de aeropuerto no pueden ser más que las horas en el aeropuerto/);
  toca('p-radioaero-todo');w.calcNominaRegistrado();assert.equal(txt('lbl-p-radioaero'),'Plus de radioscopia de aeropuerto — 50 h × 1,46 €','«Todo el mes» son todas las horas de aeropuerto');
  assert.equal(w.ctxPDF.nomina['Pluses de servicio'],'Arma, todo el mes; aeropuerto, 50 h; radioscopia de aeropuerto, 50 h; filtro rotación, 40 h');
  toca('p-aero-si');w.calcNominaRegistrado();assert.equal(ve('row-p-radioaero'),false,'sin aeropuerto no cuentan los suyos');
  toca('switchPuesto');w.calcNominaRegistrado();assert.equal(txt('r-bruto'),'1.435,45 €');
  toca('switchPlus');set('plusServicio','650');w.calcNominaRegistrado();assert.equal(txt('lbl-plusserv'),'Plus de servicio especial');assert.equal(txt('r-bruto'),'2.085,45 €');
 }finally{w.close();}
});
test('«Llevo arma» en Finiquito, Baja y Paga extra',()=>{
 const {w,d,set,toca,txt}=web();try{
  set('f-inicio','2025-01-01');set('f-fin','2026-12-31');set('f-vacas','31');toca('f-arma-si');w.calcFiniquitoRegistrado();
  assert.match(txt('flbl-vacas'),/31 días × 51,33 €/);assert.equal(w.ctxPDF.finiquito['Categoría'],'Vigilante de Seguridad con arma');
  toca('f-arma-sueltas');w.calcFiniquitoRegistrado();assert.match(txt('f-errorBox'),/Escribe las horas con arma/);
  set('f-arma-horas','60');w.calcFiniquitoRegistrado();assert.match(txt('flbl-vacas'),/31 días × 47,68 €/);assert.equal(w.ctxPDF.finiquito['Categoría'],'Vigilante de Seguridad, con arma 60 h al mes');
  set('b-dias','30');toca('b-arma-si');w.calcBajaRegistrado();assert.equal(w.ctxPDF.baja['Categoría'],'Vigilante de Seguridad con arma');
  w.VigilantePaga.pintar(new Date(2026,11,27));set('x-inicio','2020-01-01');toca('x-arma-si');w.VigilantePaga.calcular();assert.equal(txt('xr-pelig'),'+179,90 €');
  toca('x-arma-sueltas');w.VigilantePaga.calcular();assert.match(txt('x-errorBox'),/Escribe las horas con arma/);
  set('x-arma-horas','60');w.VigilantePaga.calcular();assert.equal(txt('xr-pelig'),'+66,60 €');assert.equal(txt('xlbl-pelig'),'Plus peligrosidad (60 h al mes con arma)');
  toca('x-arma-si');w.VigilantePaga.calcular();assert.equal(txt('xr-pelig'),'+24,08 €');
 }finally{w.close();}
});
test('Último mes: las noches y los festivos salen del cuadrante hasta el último día, y se pueden cambiar',()=>{
 const {w,d,set,toca,txt,ve}=web();try{
  const v=id=>d.getElementById(id).value;
  w.CUAD={'2026-12':{1:{tramos:[{i:'22:00',f:'06:00'}]},5:{tramos:[{i:'08:00',f:'16:00'}]},19:{tramos:[{i:'22:00',f:'06:00'}]},28:{tramos:[{i:'22:00',f:'06:00'}]}}};
  set('f-inicio','2020-01-01');set('f-fin','2026-12-20');assert.equal(ve('f-um-campos'),false);
  toca('switchUltimoMes');assert.equal(ve('f-um-noche'),true);assert.equal(v('f-um-noche'),'16','la del 28 ya no cuenta');assert.equal(v('f-um-festivo'),'16','sábado 5 entero y la noche del sábado 19 al domingo 20');
  assert.match(txt('f-um-nota'),/son los de tu cuadrante de diciembre; puedes cambiarlos/);
  w.calcFiniquitoRegistrado();assert.equal(txt('flbl-um-noche'),'Plus nocturnidad — 16 h × 1,26 €');assert.equal(txt('fr-um-noche'),'+20,16 €');assert.equal(txt('fr-um-festivo'),'+16,32 €');assert.equal(ve('frow-um-extra'),false);assert.doesNotMatch(txt('f-notas-calculo'),/va sin noches/);
  set('f-um-noche','40');set('f-um-extra','8');set('f-fin','2026-12-31');assert.equal(v('f-um-noche'),'40','lo escrito a mano no se pisa');
  w.calcFiniquitoRegistrado();assert.match(txt('flbl-um-extra'),/^Horas extra — 8 h × /);
  toca('fbtn-fondos');assert.equal(ve('f-um-festivo'),false);toca('fbtn-inspector');assert.equal(ve('f-um-noche'),false);w.calcFiniquitoRegistrado();assert.equal(ve('frow-um-noche'),false);
 }finally{w.close();}
});
test('Último mes sin cuadrante: casillas vacías y se avisa de lo que falta',()=>{
 const {w,d,set,toca,txt}=web();try{
  set('f-inicio','2020-01-01');set('f-fin','2026-12-20');toca('switchUltimoMes');assert.equal(d.getElementById('f-um-noche').value,'');assert.match(txt('f-um-nota'),/Si te deben noches, festivos u horas extra, ponlas aquí/);
  w.calcFiniquitoRegistrado();assert.match(txt('f-notas-calculo'),/El sueldo del último mes va sin noches, festivos ni horas extra/);
 }finally{w.close();}
});
