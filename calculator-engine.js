/* Motor de cálculo 2026, sin acceso al DOM: nómina, finiquito y baja.
   Tablas: Convenio estatal de empresas de seguridad (BOE-A-2026-8569). */
(function(root){
'use strict';
var VigilanteRules=root.VigilanteRules||(typeof require==='function'?require('./calculation-rules.js'):null);
var CATS = {
  sin_arma:  {salBase:1161.28,pelig:24.08, act:0,     trans:137.81,vest:112.28,nocH:1.26},
  con_arma:  {salBase:1161.28,pelig:179.90,act:0,     trans:137.81,vest:112.28,nocH:1.26},
  escolta:   {salBase:1161.28,pelig:177.15,act:0,     trans:137.81,vest:115.67,nocH:1.26,esc:312.99},
  explosivos:{salBase:1161.28,pelig:210.55,act:40.17, trans:137.81,vest:112.25,nocH:1.26},
  fondos:    {salBase:1227.74,pelig:179.90,act:210.19,trans:137.81,vest:113.27,nocH:1.27,cBase:1285.55,cVest:114.56,cNoc:1.36},
  tr_explo:  {salBase:1227.74,pelig:191.59,act:152.44,trans:137.81,vest:113.27,nocH:1.27,cBase:1285.55,cVest:114.56,cNoc:1.36},
  jefe_seguridad:{salBase:1823.83,pelig:0,act:0,trans:137.81,vest:0,nocH:0},
  // La habilitación de director de seguridad no tiene una fila salarial propia.
  director_seguridad:{requiereNivel:true}
};
var QUINQUENIO = {sin_arma:45.86,con_arma:45.86,escolta:45.86,explosivos:45.86,fondos:46.59,tr_explo:46.59,jefe_seguridad:85.49};
// BOE-A-2026-8569, art. 29 y anexos I y II. Solo se usa el nivel que el
// usuario confirma en su contrato; nunca se equipara una habilitación a un sueldo.
var NIVELES_DIRECCION={
  general:{nombre:'Director/a general',salBase:2265.77,quinquenio:107.75},
  comercial:{nombre:'Director/a comercial',salBase:2044.81,quinquenio:96.62},
  administrativo:{nombre:'Director/a administrativo/a',salBase:2044.81,quinquenio:96.62},
  operaciones:{nombre:'Director/a técnico/a y/o de operaciones',salBase:2044.81,quinquenio:96.62},
  personal:{nombre:'Director/a de recursos humanos / personal',salBase:2044.81,quinquenio:96.62},
  jefe_personal:{nombre:'Jefe/a de personal',salBase:1823.83,quinquenio:85.49},
  jefe_seguridad:{nombre:'Jefe/a de seguridad',salBase:1823.83,quinquenio:85.49},
  master:{nombre:'Titulado/a de postgrado / máster',salBase:1823.83,quinquenio:85.49},
  grado:{nombre:'Titulado/a de grado',salBase:1602.80,quinquenio:74.36},
  prevencion:{nombre:'Técnico/a de prevención de nivel superior',salBase:1602.80,quinquenio:74.36},
  delegado:{nombre:'Delegado/a-gerente',salBase:1602.80,quinquenio:74.36}
};
function esDireccion(categoria){return categoria==='jefe_seguridad'||categoria==='director_seguridad';}
function nivelDireccion(nivel){
  if(!Object.prototype.hasOwnProperty.call(NIVELES_DIRECCION,nivel))throw new RangeError('Selecciona el nivel que figura en tu contrato del convenio estatal de empresas de seguridad. Director de seguridad no tiene una tabla salarial propia. Otros convenios y contratos de alta dirección requieren un cálculo específico.');
  return NIVELES_DIRECCION[nivel];
}
function numeroDireccion(value,label,max){
  if(value===null||value===undefined||value===''||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>(max||100000))throw new RangeError('Indica '+label+' según tu nómina o acuerdo.');
  return Number(value);
}
function antigDireccion(o,anios){
  return anios>=30?numeroDireccion(o.antiguedadReconocida,'la antigüedad mensual reconocida a jornada completa',3000):calcAntig(anios,o.categoria,false,o.nivelDireccion);
}
function validarDireccion(o){
  if(o.anio!==undefined&&o.anio!==2026)throw new RangeError('Estas tablas y cotizaciones son de 2026. Elige un periodo de 2026.');
  if(o.categoria==='director_seguridad'&&o.convenioDireccion!=='seguridad')throw new RangeError('Confirma que tu contrato ordinario aplica el convenio estatal de empresas de seguridad. La habilitación no determina el convenio ni el salario.');
}
var JORNADA=162, HORAS_ANUALES=1782, PLUS_FEST=1.02, PLUS_NOCHE_ESPECIAL=83.48;
// Art. 44.b y anexo II.12. La noche se identifica por el 24/31 de diciembre.
// 2025 se conserva para el turno que empieza de madrugada el 1 de enero de 2026.
var NOCHES_NAVIDAD={2025:81.05,2026:83.48,2027:86.40,2028:89.86,2029:93.45,2030:97.66};
function importeNocheEspecial(anio){
  if(!Object.prototype.hasOwnProperty.call(NOCHES_NAVIDAD,anio))throw new RangeError('No hay importe verificado para esa Nochebuena o Nochevieja.');
  return NOCHES_NAVIDAD[anio];
}
function plusesNavidad(noches){
  if(!Array.isArray(noches)||noches.length>2)throw new RangeError('Revisa las noches de Nochebuena y Nochevieja.');
  var seen=new Set();
  return noches.map(function(n){
    var key=n.anio+'-12-'+n.dia;
    if(![24,31].includes(n.dia)||seen.has(key))throw new RangeError('Cada noche especial solo puede cobrarse una vez.');
    seen.add(key);
    return {anio:n.anio,dia:n.dia,descanso:n.descanso===true,importe:n.descanso===true?0:importeNocheEspecial(n.anio)};
  });
}
var BASE_MAXIMA=5101.20, BASE_MINIMA_HORA_PARCIAL=8.58;

// Categoría efectiva, con la variante de conductor cuando existe.
function catEf(k,esCond,nivel){
  if(k==='director_seguridad')return {salBase:nivelDireccion(nivel).salBase,pelig:0,act:0,trans:137.81,vest:0,nocH:0,esc:0};
  var c=CATS[k];
  if(esCond&&c.cBase)return {salBase:c.cBase,pelig:c.pelig,act:c.act,trans:c.trans,vest:c.cVest,nocH:c.cNoc,esc:0};
  return {salBase:c.salBase,pelig:c.pelig,act:c.act||0,trans:c.trans,vest:c.vest,nocH:c.nocH,esc:c.esc||0};
}
function tienePlusFestivo(categoria){return !['fondos','tr_explo','jefe_seguridad','director_seguridad'].includes(categoria);}
function r2(n){var centimos=Math.abs(n)*100;return Math.sign(n)*Math.round(centimos+Number.EPSILON*Math.max(1,centimos))/100;}
function calcAntig(a,cat,conductor,nivel){return r2(Math.floor(a/5)*(cat==='director_seguridad'?nivelDireccion(nivel).quinquenio:conductor&&CATS[cat].cBase?50.23:QUINQUENIO[cat]));}
// Art. 53: valor de la hora ordinaria/extra = (12 mensualidades + 3 pagas) ÷ 1.782 h.
function calcHoraExtra(sb,p,act,ant,esc){
  return r2(((sb+p+act+ant)*15+(esc||0)*12)/HORAS_ANUALES);
}
function calcularNomina(o){
  var direccion=esDireccion(o.categoria);
  if(direccion)validarDireccion(o);
  var cat=catEf(o.categoria,o.conductor,o.nivelDireccion);
  var hp=o.jornada==='parcial'?o.horasContrato:JORNADA;
  var ratio=hp/JORNADA;
  var hVac=r2(o.diasVac*hp/31);
  var hJor=r2(o.horas+hVac);                       // jornada computable del mes
  // Jornada completa: mes entero. Parcial y días sueltos: en proporción a las horas.
  var factor=!direccion&&o.jornada!=='completa'&&hJor<hp?hJor/hp:1;
  var f=ratio*factor;
  var ant=direccion?antigDireccion(o,o.anios):calcAntig(o.anios,o.categoria,o.conductor);
  var r={hp:hp,ratio:ratio,factor:factor,hVac:hVac,hJor:hJor,quinquenios:Math.floor(o.anios/5)};
  r.base=r2(cat.salBase*f); r.pelig=r2(cat.pelig*f); r.act=r2(cat.act*f);
  r.escolta=r2(cat.esc*f); r.trans=r2(cat.trans*f); r.vest=r2(cat.vest*f);
  r.antig=r2(ant*f);
  r.responsable=!direccion&&o.responsable?r2(cat.salBase*0.10*f):0;
  r.residencia=direccion&&o.residencia?r2(cat.salBase*.25*f):0;
  r.plusServicio=r2(o.plusServicio||0);
  // Hora extra (jornada completa) u hora complementaria (parcial): mismo valor de hora.
  r.valorHora=r2(calcHoraExtra(cat.salBase,cat.pelig,cat.act,ant,cat.esc)+(!direccion&&o.responsable?cat.salBase*0.10*12/HORAS_ANUALES:0));
  if(direccion)r.valorHora=r2(((cat.salBase+ant)*15+(o.residencia?cat.salBase*.25*12:0))/HORAS_ANUALES);
  r.horasExtra=Math.max(0,r2(hJor-hp));
  if(direccion&&r.horasExtra>0&&(o.jornada==='parcial'||r.plusServicio>0)){
    r.valorHora=numeroDireccion(o.tarifaAdicional,'el valor reconocido de la hora adicional',1000);
    if(!r.valorHora)throw new RangeError('El valor de la hora adicional debe ser mayor que cero.');
  }
  r.extra=r2(r.horasExtra*r.valorHora);
  r.nocheTarifa=direccion&&o.horasNoche>0?numeroDireccion(o.tarifaNocturna,'la tarifa de nocturnidad reconocida (0 solo si se compensa de otra forma)',100):cat.nocH;
  r.noche=r2(o.horasNoche*r.nocheTarifa);
  r.festAplicable=tienePlusFestivo(o.categoria);
  r.fest=r.festAplicable?r2(o.horasFestivo*PLUS_FEST):0;
  r.detalleNavidad=o.nochesNavidad===undefined?[]:plusesNavidad(o.nochesNavidad);
  r.navidad=o.nochesNavidad===undefined?r2((o.nochesEspeciales||0)*PLUS_NOCHE_ESPECIAL):r2(r.detalleNavidad.reduce(function(s,n){return s+n.importe;},0));
  // Pluses de vacaciones: si no se indica la media, se estiman con los turnos del mes
  // (lo cobrado en noches y festivos por cada día no de vacaciones, aplicado a los días de vacaciones).
  var diasMes=o.diasMes||30;
  r.vacPlus=0;
  if(o.diasVac>0){
    if(o.mediaPlusVac>0)r.vacPlus=r2(o.mediaPlusVac/31*o.diasVac);
    else if(!direccion&&diasMes>o.diasVac)r.vacPlus=r2((r.noche+r.fest)*o.diasVac/(diasMes-o.diasVac));
  }
  r.basePaga=r2((cat.salBase+cat.act+ant+cat.pelig)*ratio);
  if(direccion&&r.plusServicio>0){
    var pagaReal=numeroDireccion(o.pagaReconocida,'el importe completo de una paga extra para tu jornada');
    if(pagaReal<r.basePaga)throw new RangeError('La paga reconocida no puede ser inferior al mínimo de tablas más antigüedad para tu jornada.');
    r.basePaga=pagaReal;
  }
  r.pagasProrrateadas=o.pagas;
  r.prorrata=r2(o.pagas*r.basePaga*factor/12);
  r.bruto=r2(r.base+r.pelig+r.act+r.escolta+r.trans+r.vest+r.antig+r.responsable+r.plusServicio+
    r.residencia+r.vacPlus+r.extra+r.noche+r.fest+r.navidad+r.prorrata);
  // La base de cotización incluye siempre la parte de las 3 pagas, prorrateadas o no.
  var baseCot=r2(r.bruto+r2((3-o.pagas)*r.basePaga*factor/12));
  if(direccion){
    // CC y CP se topan por separado: las horas extra no reducen la base CC.
    // Se detiene el supuesto de solidaridad, no se presenta un neto incompleto.
    if(baseCot>BASE_MAXIMA)throw new RangeError('La remuneración cotizable supera 5.101,20 € al mes. Hay que revisar topes y cotización de solidaridad con tu nómina; no se puede dar un neto fiable con este formulario.');
    var he=o.jornada==='completa'?r.extra:0,cc=r2(baseCot-he),cp=baseCot;
    if(o.jornada==='parcial'){
      var minHora={1:11.98,2:9.94,3:8.65,4:8.58,5:8.58,6:8.58,7:8.58}[o.grupoCotizacion];
      if(!minHora)throw new RangeError('Indica el grupo de cotización (1 a 7) de tu nómina para calcular el mínimo por hora.');
      cc=Math.max(cc,r2(o.horas*minHora));cp=Math.max(cp,r2(o.horas*8.58));
    }
    r.baseCotizacion=cp;
    r.cuotas=VigilanteRules.contributions(cc,cp,he,o.contrato==='temporal');
    r.ss=r.cuotas.total;r.irpf=r2(r.bruto*(o.irpf||0)/100);r.neto=r2(r.bruto-r.ss-r.irpf);
    return r;
  }
  if(o.jornada==='parcial')baseCot=Math.max(baseCot,r2(o.horas*BASE_MINIMA_HORA_PARCIAL));
  baseCot=Math.min(baseCot,BASE_MAXIMA);
  var cotExtra=o.jornada==='completa'?Math.min(r.extra,baseCot):0;
  r.baseCotizacion=baseCot;
  r.cuotas=VigilanteRules.contributions(r2(baseCot-cotExtra),baseCot,cotExtra,o.contrato==='temporal');
  r.ss=r.cuotas.total;
  r.irpf=r2(r.bruto*(o.irpf||0)/100);
  r.neto=r2(r.bruto-r.ss-r.irpf);
  return r;
}
function solapamiento(a1,a2,b1,b2){
  var s=new Date(Math.max(a1.getTime(),b1.getTime()));
  var e=new Date(Math.min(a2.getTime(),b2.getTime()));
  if(e<s)return 0;
  return Math.round((e-s)/864e5)+1;
}
// Parte pendiente de cada paga (art. 45). Las pagas vencidas se dan por cobradas el día 15.
function propPaga(d1,d2,paga){
  var y=d2.getUTCFullYear();
  var pagoNavidad=new Date(Date.UTC(y,11,15));
  if(paga==='navidad'&&d2>=pagoNavidad&&d1<=pagoNavidad)return 0;
  var ds,de;
  if(paga==='julio'){
    ds=new Date(Date.UTC(d2.getUTCMonth()>=6?y:y-1,6,1));
    de=new Date(Date.UTC(d2.getUTCMonth()>=6?y+1:y,5,30));
  }else{ds=new Date(Date.UTC(y,0,1));de=new Date(Date.UTC(y,11,31));}
  var devDias=Math.round((de-ds)/864e5)+1;
  var sol=solapamiento(d1,d2,ds,de);
  var pendiente=0;
  if((paga==='marzo'&&(d2.getUTCMonth()<2||(d2.getUTCMonth()===2&&d2.getUTCDate()<15)))||
     (paga==='julio'&&d2.getUTCMonth()===6&&d2.getUTCDate()<15)){
    var previoInicio=new Date(Date.UTC(ds.getUTCFullYear()-1,ds.getUTCMonth(),ds.getUTCDate()));
    var previoFin=new Date(ds.getTime()-864e5);
    pendiente=solapamiento(d1,previoFin,previoInicio,previoFin)/(Math.round((previoFin-previoInicio)/864e5)+1);
  }
  return Math.min(1,sol/devDias)+pendiente;
}
function calcularFiniquito(o){
  var direccion=esDireccion(o.categoria);
  if(direccion){validarDireccion(o);if(o.fin.slice(0,4)!=='2026')throw new RangeError('El fin del contrato debe estar en 2026 para utilizar estas tablas.');}
  var cat=catEf(o.categoria,o.conductor,o.nivelDireccion);
  var hp=o.jornada==='completa'?JORNADA:o.horasContrato,ratio=hp/JORNADA;
  var r={dias:VigilanteRules.days(o.inicio,o.fin),aniosAnt:VigilanteRules.seniorityYears(o.inicio,o.fin)};
  var ant=direccion?antigDireccion(o,r.aniosAnt):calcAntig(r.aniosAnt,o.categoria,o.conductor);
  var responsableMes=!direccion&&o.responsable?cat.salBase*0.10*ratio:0;
  var residencia=direccion&&o.residencia?cat.salBase*.25*ratio:0;
  // Salario de un mes completo (para valorar las vacaciones) y base de una paga extra.
  var mes=(cat.salBase+cat.pelig+cat.act+cat.esc+cat.trans+cat.vest+ant)*ratio+responsableMes+residencia;
  r.basePaga=r2((cat.salBase+cat.pelig+cat.act+ant)*ratio);
  r.valorDiaVac=r2(mes/30);
  r.vacaciones=r2(o.diasVac*mes/30);
  var d1=new Date(o.inicio+'T00:00:00Z'),d2=new Date(o.fin+'T00:00:00Z');
  r.pctJulio=o.prorrateadas.julio?0:propPaga(d1,d2,'julio');
  r.pctNavidad=o.prorrateadas.navidad?0:propPaga(d1,d2,'navidad');
  r.pctMarzo=o.prorrateadas.marzo?0:propPaga(d1,d2,'marzo');
  r.julio=r2(r.basePaga*r.pctJulio);r.navidad=r2(r.basePaga*r.pctNavidad);r.marzo=r2(r.basePaga*r.pctMarzo);
  r.liqBruta=r2(r.vacaciones+r.julio+r.navidad+r.marzo);
  var temporal=o.motivo==='temporal'||o.motivo==='sustitucion';
  // Las pagas ya cotizaron mes a mes con su prorrata; las vacaciones no disfrutadas cotizan ahora.
  r.ssVac=VigilanteRules.contributions(r.vacaciones,r.vacaciones,0,temporal).total;
  r.irpfLiq=r2(r.liqBruta*o.irpf/100);
  r.liqNeto=r2(r.liqBruta-r.ssVac-r.irpfLiq);
  r.salarioAnual=r2((cat.salBase+cat.pelig+cat.act+cat.esc+ant)*ratio*12+(responsableMes+residencia)*12+r.basePaga*3);
  r.indem=VigilanteRules.severance(o.inicio,o.fin,o.motivo,r.salarioAnual);
  // Hacienda considera que la indemnización por fin de contrato temporal tributa.
  r.irpfIndem=o.motivo==='temporal'?r2(r.indem*o.irpf/100):0;
  r.total=r2(r.liqNeto+r.indem-r.irpfIndem);
  return r;
}
// Vacaciones generadas y no disfrutadas en el año natural en que acaba el contrato:
// 31 días naturales al año (convenio), en proporción a los días trabajados ese año.
function vacacionesGeneradas(inicio,fin){
  if(!VigilanteRules.validDate(inicio)||!VigilanteRules.validDate(fin)||fin<inicio)return null;
  var anio=fin.slice(0,4),desde=inicio>anio+'-01-01'?inicio:anio+'-01-01';
  var diasAnio=VigilanteRules.days(anio+'-01-01',anio+'-12-31');
  var trabajados=VigilanteRules.days(desde,fin);
  return {desde:desde,diasTrabajados:trabajados,dias:r2(31*trabajados/diasAnio)};
}
// Porcentaje de cada día (art. 51 del convenio). day = día de la baja, empezando en 1.
function porcentajeBaja(day,tipo,nbaja){
  if(tipo==='hospitalizacion'&&day<=40)return 1;
  return VigilanteRules.illnessRate(day,nbaja,nbaja===1);
}
function calcularBaja(o){
  var direccion=esDireccion(o.categoria);
  if(direccion)validarDireccion(o);
  var cat=catEf(o.categoria,o.conductor,o.nivelDireccion);
  var ant=direccion?antigDireccion(o,o.anios):calcAntig(o.anios,o.categoria,o.conductor);
  var tabla=r2(cat.salBase+cat.pelig+cat.act+cat.esc+cat.trans+cat.vest+ant);
  if(direccion)return calcularBajaDireccion(o,tabla);
  var prorrata=r2((cat.salBase+cat.pelig+cat.act+ant)*3/12);
  var r={estimada:!(o.baseMensual>0)};
  r.baseMensual=o.baseMensual>0?r2(o.baseMensual):r2(tabla+prorrata);
  r.baseDiaria=r2(r.baseMensual/30);
  r.tablaDiaria=r2(tabla/30);
  r.tramos=[];
  for(var day=1;day<=o.dias;day++){
    var pct,importe,nota='';
    if(o.tipo==='laboral'){
      if(day===1){pct=null;importe=0;nota='nomina';}
      else{pct=1;importe=Math.max(r.baseDiaria*0.75,r.tablaDiaria);}
    }else{pct=porcentajeBaja(day,o.tipo,o.nbaja);importe=r.baseDiaria*pct;}
    var ultimo=r.tramos[r.tramos.length-1];
    if(ultimo&&ultimo.pct===pct&&ultimo.nota===nota){ultimo.hasta=day;ultimo.importe+=importe;}
    else r.tramos.push({desde:day,hasta:day,pct:pct,nota:nota,importe:importe});
  }
  r.tramos.forEach(function(t){t.importe=r2(t.importe);});
  r.bruto=r2(r.tramos.reduce(function(s,t){return s+t.importe;},0));
  var baseCot=r2(r.baseDiaria*o.dias);
  r.ss=VigilanteRules.contributions(baseCot,baseCot,0,false).total;
  r.irpf=r2(r.bruto*o.irpf/100);
  r.neto=r2(r.bruto-r.ss-r.irpf);
  return r;
}

// Los nuevos perfiles usan bases reales: una habilitación no permite deducir
// las mejoras de empresa. No se redondea la base diaria antes de multiplicar.
function calcularBajaDireccion(o,tabla){
  var base=numeroDireccion(o.baseMensual,'la base de contingencias comunes de tu nómina anterior');
  var diasCot=numeroDireccion(o.diasCotizados,'los días cotizados de esa base',31);
  if(!base||!Number.isInteger(diasCot)||diasCot<1)throw new RangeError('Indica la base real y sus días cotizados (de 1 a 31).');
  var cc=base/diasCot,cp=o.baseCPDiaria>0?o.baseCPDiaria:cc;
  if(cc>170.04+1e-8||cp>170.04+1e-8||cc<47.48||cp<47.48)throw new RangeError('Revisa las bases diarias de 2026. Este cálculo de baja cubre jornada completa con contrato vigente; parcial y situaciones especiales necesitan las bases de la resolución.');
  var profesional=o.tipo==='laboral'||o.tipo==='profesional';
  var diaria=profesional?numeroDireccion(o.baseReguladoraDiaria,'la base reguladora diaria reconocida por la mutua'):cc;
  if(!diaria)throw new RangeError('La base reguladora diaria debe ser mayor que cero.');
  var ingreso=o.tipo==='hospitalizacion'?numeroDireccion(o.diaHospital,'el día del proceso en que ingresaste',545):0;
  if(o.tipo==='hospitalizacion'&&(!Number.isInteger(ingreso)||ingreso<1||ingreso>o.dias))throw new RangeError('El día de ingreso debe estar dentro de la baja.');
  var r={estimada:false,baseMensual:base,baseDiaria:diaria,tablaDiaria:tabla/30,tramos:[]};
  for(var day=1;day<=o.dias;day++){
    var pct,importe,nota='';
    if(o.tipo==='laboral'&&day===1){pct=null;importe=0;nota='nomina';}
    else if(profesional){pct=o.tipo==='laboral'?1:.75;importe=o.tipo==='laboral'?Math.max(diaria*.75,tabla/30):diaria*.75;}
    else{
      var hospital=ingreso>0&&day>=ingreso&&day<ingreso+40;
      pct=hospital?1:VigilanteRules.illnessRate(day,o.nbaja,o.sinProcesosPrevios===true);
      importe=diaria*pct;
    }
    var ultimo=r.tramos[r.tramos.length-1];
    if(ultimo&&ultimo.pct===pct&&ultimo.nota===nota){ultimo.hasta=day;ultimo.importe+=importe;}
    else r.tramos.push({desde:day,hasta:day,pct:pct,nota:nota,importe:importe});
  }
  r.tramos.forEach(function(t){t.importe=r2(t.importe);});
  r.bruto=r2(r.tramos.reduce(function(s,t){return s+t.importe;},0));
  // Sin fechas, la cotización es orientativa por los días de prestación.
  var pagados=o.dias-(o.tipo==='laboral'?1:0);
  r.ss=VigilanteRules.contributions(r2(cc*pagados),r2(cp*pagados),0,o.contrato==='temporal').total;
  r.irpf=r2(r.bruto*o.irpf/100);r.neto=r2(r.bruto-r.ss-r.irpf);
  return r;
}

var api={CATS:CATS,JORNADA:JORNADA,catEf:catEf,tienePlusFestivo:tienePlusFestivo,calcAntig:calcAntig,
  NIVELES_DIRECCION:NIVELES_DIRECCION,esDireccion:esDireccion,importeNocheEspecial:importeNocheEspecial,
  calcularNomina:calcularNomina,calcularFiniquito:calcularFiniquito,vacacionesGeneradas:vacacionesGeneradas,calcularBaja:calcularBaja};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VigilanteCalc=Object.freeze(api);
})(typeof window==='object'?window:globalThis);
