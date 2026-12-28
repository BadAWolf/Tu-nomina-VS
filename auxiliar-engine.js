/* Auxiliar de servicios, convenio 99100265012021.
   BOE-A-2024-6406 (arts. 27–29, 47 y 50), revisión BOE-A-2026-9577.
   Reglas separadas de seguridad privada: no hereda sus complementos. */
(function(root){
'use strict';
var rules=root.VigilanteRules||(typeof require==='function'?require('./calculation-rules.js'):null);
// Único año con tabla publicada. Para añadir otro: admin/TABLAS.md.
var ANIOS=[2026],LIMITES=rules.limits(2026);
var round=rules.round,BASE=1235.35,ANUAL=17294.87,JORNADA=162,ANUALES=1782;
function amount(value,label,max){
  if(value===undefined||value===null||value==='')return 0;
  var n=Number(value);
  if(!Number.isFinite(n)||n<0||n>(max||100000))throw new RangeError('Revisa '+label+'.');
  return n;
}
function year(value){if(value!==undefined&&!ANIOS.includes(Number(value)))throw new RangeError(Number(value)>2026?'El convenio de auxiliares todavía no ha publicado la tabla de 2027, así que no se puede dar un importe exacto. Puedes calcular los meses de 2026.':'La calculadora tiene la tabla de auxiliares de 2026. Elige una fecha de ese año.');}
function contract(o){
  var hp=o.jornada==='parcial'?amount(o.horasContrato,'las horas de contrato',162):162;
  if(hp<=0||o.jornada==='parcial'&&hp>=162)throw new RangeError('Indica las horas de tu contrato parcial (menos de 162).');
  return {hp:hp,ratio:hp/162};
}
function fixed(o){
  var languages=amount(o.idiomas,'los idiomas exigidos',10);
  if(!Number.isInteger(languages))throw new RangeError('El número de idiomas debe ser entero.');
  return {personal:amount(o.complementoPersonal,'el complemento personal'),responsable:o.responsable?74.48:0,idiomas:languages*55.17};
}
function special(year){
  var rates={2026:55.17};
  if(!Object.prototype.hasOwnProperty.call(rates,year))throw new RangeError('No hay importe verificado para esa noche especial de auxiliar.');
  return rates[year];
}
function nomina(o){
  year(o.anio);var jornada=contract(o),f=jornada.ratio,p=fixed(o),vac=amount(o.diasVac,'los días de vacaciones',31);
  var hours=amount(o.horas,'las horas trabajadas',744),night=amount(o.horasNoche,'las horas nocturnas',744),fest=amount(o.horasFestivo,'las horas festivas',744);
  if(night>hours||fest>hours)throw new RangeError('Las horas de nocturnidad o festivos no pueden superar las trabajadas.');
  var airport=amount(o.horasAeropuerto,'las horas aeroportuarias',744);
  if(airport>hours)throw new RangeError('Las horas aeroportuarias no pueden superar las trabajadas.');
  var pagas=amount(o.pagas,'las pagas prorrateadas',2);
  if(!Number.isInteger(pagas))throw new RangeError('Auxiliar tiene dos pagas extra: julio y Navidad.');
  var r={hp:jornada.hp,ratio:f,factor:1,hVac:round(vac*jornada.hp/31),quinquenios:0};
  r.hJor=round(hours+r.hVac);r.base=round(BASE*f);r.antig=round(p.personal*f);
  r.pelig=0;r.act=0;r.escolta=0;r.trans=0;r.vest=0;r.residencia=0;
  r.responsable=round(p.responsable*f*(1-vac/31));r.idiomas=round(p.idiomas*f*(1-vac/31));
  r.plusServicio=round(amount(o.plusServicio,'el complemento de puesto'));
  r.aeropuerto=round(airport*.77);
  var reference=o.horasReferencia==null||o.horasReferencia===''?jornada.hp:amount(o.horasReferencia,'la jornada asignada del cuadrante anual',300);
  if(!reference)throw new RangeError('La jornada asignada debe ser mayor que cero.');
  r.horasExtra=Math.max(0,round(r.hJor-reference));
  // El anexo anual conserva los céntimos previos al redondeo de cada mensualidad.
  r.valorHora=round((ANUAL+p.personal*14+(p.responsable+p.idiomas+r.plusServicio/f)*12)/ANUALES);
  if(o.tarifaAdicional>0)r.valorHora=amount(o.tarifaAdicional,'el valor reconocido de la hora adicional',1000);
  r.extra=round(r.horasExtra*r.valorHora);r.nocheTarifa=.77;
  r.horasNochePagables=Math.min(night,reference);r.noche=round(r.horasNochePagables*.77);
  r.festAplicable=!o.soloFestivos;r.fest=r.festAplicable?round(fest*.22):0;
  var seen=new Set(),nights=o.nochesNavidad||[];
  if(!Array.isArray(nights)||nights.length>2)throw new RangeError('Revisa las noches especiales.');
  r.detalleNavidad=nights.map(function(n){
    var key=n.anio+'-'+n.dia;
    if(![24,31].includes(n.dia)||seen.has(key))throw new RangeError('Cada noche especial solo puede cobrarse una vez.');
    seen.add(key);var rate=special(n.anio);
    return {anio:n.anio,dia:n.dia,importe:round(rate*f)};
  });
  r.navidad=round(r.detalleNavidad.reduce(function(s,n){return s+n.importe;},0));
  // Media mensual de pluses de los doce meses anteriores. Si no se indica, se estima con los turnos
  // del mes, como en seguridad privada, y se mantiene el plus de responsable.
  var diasMes=o.diasMes||30;
  if(o.mediaPlusVac!==undefined&&o.mediaPlusVac!==null)r.vacPlus=round(amount(o.mediaPlusVac,'la media de pluses en vacaciones')*vac/31);
  else r.vacPlus=vac>0?round((diasMes>vac?(r.noche+r.fest)*vac/(diasMes-vac):0)+(p.responsable+p.idiomas)*f*vac/31):0;
  r.basePaga=round((BASE+p.personal)*f);r.pagasProrrateadas=pagas;r.prorrata=round(r.basePaga*pagas/12);
  r.bruto=round(r.base+r.antig+r.responsable+r.idiomas+r.plusServicio+r.aeropuerto+r.extra+r.noche+r.fest+r.navidad+r.vacPlus+r.prorrata);
  var cot=round(r.bruto+round((2-pagas)*r.basePaga/12)),he=o.jornada==='parcial'?0:r.extra;
  var cc=round(cot-he),cp=cot;
  // Auxiliar operativo: grupo mínimo 4–11; se preserva el sueldo contratado del mes.
  var min=o.jornada==='parcial'?round(hours*LIMITES.minHora[7]):LIMITES.minMes;
  cc=Math.max(min,cc);cp=Math.max(min,cp);
  if(cp>LIMITES.max||cc>LIMITES.max)throw new RangeError('Se supera el tope de cotización. Revisa la cotización de solidaridad con tu nómina.');
  r.baseCotizacion=cp;r.cuotas=rules.contributions(cc,cp,he,o.contrato==='temporal');
  r.ss=r.cuotas.total;r.irpf=round(r.bruto*amount(o.irpf,'el IRPF',47)/100);r.neto=round(r.bruto-r.ss-r.irpf);
  return r;
}
function finiquito(o,propPaga,sueldoUltimoMes){
  if(!rules.validDate(o.inicio)||!rules.validDate(o.fin)||o.fin<o.inicio)throw new RangeError('Revisa las fechas del contrato.');
  year(o.fin.slice(0,4));
  var f=contract(o).ratio,p=fixed(o),base=(BASE+p.personal)*f;
  var r={dias:rules.days(o.inicio,o.fin),aniosAnt:rules.seniorityYears(o.inicio,o.fin),basePaga:round(base)};
  // Art. 29.4: salario de tablas y complemento personal, sin otros pluses.
  r.valorDiaVac=round(base/31);r.vacaciones=round(amount(o.diasVac,'las vacaciones pendientes',365)*base/31);
  var a=new Date(o.inicio+'T00:00:00Z'),b=new Date(o.fin+'T00:00:00Z');
  r.pctJulio=o.prorrateadas.julio?0:propPaga(a,b,'julio');r.pctNavidad=o.prorrateadas.navidad?0:propPaga(a,b,'navidad');r.pctMarzo=0;
  r.julio=round(r.basePaga*r.pctJulio);r.navidad=round(r.basePaga*r.pctNavidad);r.marzo=0;
  var temporal=['temporal','sustitucion'].includes(o.motivo);
  Object.assign(r,sueldoUltimoMes(o,base+(p.responsable+p.idiomas)*f+amount(o.complementoPuesto,'el complemento de puesto'),r.basePaga,2,temporal,
    {noche:.77,festivo:.22,extra:round((ANUAL+p.personal*14+(p.responsable+p.idiomas)*12)/ANUALES)}));
  r.liqBruta=round(r.sueldo+r.variables.total+r.vacaciones+r.julio+r.navidad);
  r.ssVac=rules.contributions(r.vacaciones,r.vacaciones,0,temporal).total;
  r.irpfLiq=round(r.liqBruta*amount(o.irpf,'el IRPF',47)/100);r.liqNeto=round(r.liqBruta-r.ssSueldo-r.ssVac-r.irpfLiq);
  r.salarioAnual=round((ANUAL+p.personal*14+(p.responsable+p.idiomas)*12)*f+amount(o.complementoPuesto,'el complemento de puesto')*12+amount(o.mediaVariables,'la media de complementos variables')*12);
  r.indem=rules.severance(o.inicio,o.fin,o.motivo,r.salarioAnual);r.irpfIndem=o.motivo==='temporal'?round(r.indem*o.irpf/100):0;
  r.total=round(r.liqNeto+r.indem-r.irpfIndem);return r;
}
function baja(o){
  year(o.inicio?o.inicio.slice(0,4):o.anio);var base=amount(o.baseMensual,'la base común'),days=amount(o.diasCotizados,'los días cotizados',31),duration=amount(o.dias,'los días de baja',545);
  if(!base||!Number.isInteger(days)||days<1)throw new RangeError('Indica la base real de la nómina anterior y sus días cotizados.');
  if(!Number.isInteger(duration)||duration<1)throw new RangeError('Indica los días naturales de la baja.');
  var cc=base/days,cp=o.baseCPDiaria>0?amount(o.baseCPDiaria,'la base profesional diaria'):cc;
  if(cc<LIMITES.minDia||cp<LIMITES.minDia||cc>LIMITES.maxDia+1e-8||cp>LIMITES.maxDia+1e-8)throw new RangeError('Revisa las bases. Esta estimación cubre jornada completa con contrato vigente; para parcial se necesitan las bases de la resolución.');
  var profesional=['laboral','profesional'].includes(o.tipo),br=profesional?amount(o.baseReguladoraDiaria,'la base reguladora diaria de la mutua'):cc;
  if(!br)throw new RangeError('Indica la base reguladora diaria reconocida por la mutua.');
  var r={estimada:false,baseMensual:base,baseDiaria:br,tablaDiaria:BASE/30,tramos:[]};
  for(var day=1;day<=duration;day++){
    var pct,importe,nota='';
    if(profesional&&day===1){pct=null;importe=0;nota='nomina';}
    else if(profesional){pct=o.tipo==='laboral'?.9:.75;importe=o.tipo==='laboral'?Math.max(br*.75,r.tablaDiaria*.9):br*.75;}
    else{pct=day<=3?0:day<=20?.6:.75;importe=br*pct;}
    var last=r.tramos[r.tramos.length-1];
    if(last&&last.pct===pct&&last.nota===nota){last.hasta=day;last.importe+=importe;}
    else r.tramos.push({desde:day,hasta:day,pct:pct,nota:nota,importe:importe});
  }
  r.tramos.forEach(function(t){t.importe=round(Math.round(t.importe*1e6)/1e6);});r.bruto=round(r.tramos.reduce(function(s,t){return s+t.importe;},0));
  var cotDays=duration-(profesional?1:0);
  r.ss=rules.contributions(round(cc*cotDays),round(cp*cotDays),0,o.contrato==='temporal').total;
  r.irpf=round(r.bruto*amount(o.irpf,'el IRPF',47)/100);r.neto=round(r.bruto-r.ss-r.irpf);return r;
}
var api=Object.freeze({ANIOS:ANIOS,nomina:nomina,finiquito:finiquito,baja:baja,importeNocheEspecial:special});
if(typeof module==='object'&&module.exports)module.exports=api;else root.AuxiliarCalc=api;
})(typeof window==='object'?window:globalThis);
