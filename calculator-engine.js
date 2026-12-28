/* Motor de cálculo, sin acceso al DOM: nómina, finiquito y baja.
   Tablas de cada año: Convenio estatal de empresas de seguridad (BOE-A-2026-8569).
   Para añadir un año: TABLAS aquí y COTIZACION en calculation-rules.js (admin/TABLAS.md). */
(function(root){
'use strict';
var VigilanteRules=root.VigilanteRules||(typeof require==='function'?require('./calculation-rules.js'):null);
var Auxiliar=root.AuxiliarCalc||(typeof require==='function'?require('./auxiliar-engine.js'):null);
// pluses: importes por hora del anexo II (apartados 3, 6, 7, 8 y 9).
// cBase, cVest y cNoc son los importes de quien conduce. quin: quinquenio; cQuin, el de conductor.
var TABLAS={
  2026:{festivo:1.02,pluses:{arma:1.11,radio:.21,aero:.82,radioaero:1.46,filtro:.74},cats:{
    sin_arma:  {salBase:1161.28,pelig:24.08, act:0,     trans:137.81,vest:112.28,nocH:1.26,quin:45.86},
    con_arma:  {salBase:1161.28,pelig:179.90,act:0,     trans:137.81,vest:112.28,nocH:1.26,quin:45.86},
    escolta:   {salBase:1161.28,pelig:177.15,act:0,     trans:137.81,vest:115.67,nocH:1.26,esc:312.99,quin:45.86},
    explosivos:{salBase:1161.28,pelig:210.55,act:40.17, trans:137.81,vest:112.25,nocH:1.26,quin:45.86},
    fondos:    {salBase:1227.74,pelig:179.90,act:210.19,trans:137.81,vest:113.27,nocH:1.27,quin:46.59,cBase:1285.55,cVest:114.56,cNoc:1.36,cQuin:50.23},
    tr_explo:  {salBase:1227.74,pelig:191.59,act:152.44,trans:137.81,vest:113.27,nocH:1.27,quin:46.59,cBase:1285.55,cVest:114.56,cNoc:1.36,cQuin:50.23},
    jefe_seguridad:{salBase:1823.83,pelig:0,act:0,trans:137.81,vest:0,nocH:0,quin:85.49},
    inspector:{salBase:1516.11,pelig:0,act:29.79,trans:137.81,vest:0,nocH:1.44,quin:57.84}
  }},
  2027:{festivo:1.06,pluses:{arma:1.15,radio:.22,aero:.85,radioaero:1.51,filtro:.77},cats:{
    sin_arma:  {salBase:1201.92,pelig:24.93, act:0,     trans:142.63,vest:116.21,nocH:1.30,quin:47.47},
    con_arma:  {salBase:1201.92,pelig:186.20,act:0,     trans:142.63,vest:116.21,nocH:1.30,quin:47.47},
    escolta:   {salBase:1201.92,pelig:183.36,act:0,     trans:142.63,vest:119.72,nocH:1.30,esc:323.94,quin:47.47},
    explosivos:{salBase:1201.92,pelig:217.92,act:41.58, trans:142.63,vest:116.18,nocH:1.30,quin:47.47},
    fondos:    {salBase:1270.71,pelig:186.20,act:217.55,trans:142.63,vest:117.23,nocH:1.31,quin:48.22,cBase:1330.54,cVest:118.57,cNoc:1.41,cQuin:51.99},
    tr_explo:  {salBase:1270.71,pelig:198.30,act:157.78,trans:142.63,vest:117.23,nocH:1.31,quin:47.99,cBase:1330.54,cVest:118.57,cNoc:1.40,cQuin:51.74},
    jefe_seguridad:{salBase:1887.67,pelig:0,act:0,trans:142.63,vest:0,nocH:0,quin:88.48},
    inspector:{salBase:1569.17,pelig:0,act:30.84,trans:142.63,vest:0,nocH:1.49,quin:59.86}
  }}
};
// Auxiliar de servicios tiene otro convenio: todavía sin tabla de 2027.
var AUXILIAR={salBase:1235.35,pelig:0,act:0,trans:0,vest:0,nocH:.77,quin:0};
var CATS=Object.assign({},TABLAS[2026].cats,{auxiliar:AUXILIAR});
var ANIOS=Object.keys(TABLAS).map(Number);
function aniosDe(categoria){return esAuxiliar(categoria)?Auxiliar.ANIOS:ANIOS;}
// Año de tablas para una fecha: el suyo o, si no lo hay, el más cercano.
function anioVigente(fecha){return Math.min(ANIOS[ANIOS.length-1],Math.max(ANIOS[0],(fecha||new Date()).getFullYear()));}
function tabla(anio){
  anio=anio===undefined?ANIOS[0]:anio;
  if(!Object.prototype.hasOwnProperty.call(TABLAS,anio))throw new RangeError('La calculadora tiene las tablas de '+ANIOS.join(' y ')+'. Elige una fecha de esos años.');
  return TABLAS[anio];
}
function esMando(categoria){return categoria==='jefe_seguridad'||categoria==='inspector';}
function esAuxiliar(categoria){return categoria==='auxiliar';}
function tarifaFestivo(categoria,anio){return esAuxiliar(categoria)?.22:tabla(anio).festivo;}
function numeroPagas(categoria){return esAuxiliar(categoria)?2:3;}
function requiereTarifaNocturna(categoria){return categoria==='jefe_seguridad';}
function numeroPuesto(value,label,max){
  if(value===null||value===undefined||value===''||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>(max||100000))throw new RangeError('Indica '+label+' según tu nómina o acuerdo.');
  return Number(value);
}
function antigMando(o,anios){
  return anios>=30?numeroPuesto(o.antiguedadReconocida,'la antigüedad mensual reconocida a jornada completa',3000):calcAntig(anios,o.categoria,false,o.anio);
}
var JORNADA=162, HORAS_ANUALES=1782;
// Art. 44.b y anexo II.12. La noche se identifica por el 24/31 de diciembre.
var NOCHES_NAVIDAD={2026:83.48,2027:86.40,2028:89.86,2029:93.45,2030:97.66};
function importeNocheEspecial(anio,categoria){
  if(esAuxiliar(categoria))return Auxiliar.importeNocheEspecial(anio);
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
    return {anio:n.anio,dia:n.dia,importe:importeNocheEspecial(n.anio)};
  });
}

// Categoría efectiva, con la variante de conductor cuando existe.
function catEf(k,esCond,anio){
  if(!Object.prototype.hasOwnProperty.call(CATS,k))throw new RangeError('Selecciona una categoría disponible del convenio.');
  var c=esAuxiliar(k)?AUXILIAR:tabla(anio).cats[k];
  if(esCond&&c.cBase)return {salBase:c.cBase,pelig:c.pelig,act:c.act,trans:c.trans,vest:c.cVest,nocH:c.cNoc,esc:0};
  return {salBase:c.salBase,pelig:c.pelig,act:c.act||0,trans:c.trans,vest:c.vest,nocH:c.nocH,esc:c.esc||0};
}
function tienePlusFestivo(categoria){return !['fondos','tr_explo','jefe_seguridad','inspector'].includes(categoria);}
// Suma de muchos días: se quita el ruido binario antes de redondear a céntimos.
function r2suma(n){return r2(Math.round(n*1e6)/1e6);}
function r2(n){var centimos=Math.abs(n)*100;return Math.sign(n)*Math.round(centimos+Number.EPSILON*Math.max(1,centimos))/100;}
function calcAntig(a,cat,conductor,anio){
  if(esAuxiliar(cat))return 0;
  var c=tabla(anio).cats[cat];
  return r2(Math.floor(a/5)*(conductor&&c.cQuin?c.cQuin:c.quin));
}
// Bruto mensual de tablas a jornada completa, sin antigüedad ni pluses variables.
function mensualTablas(k,anio){var c=catEf(k,false,anio);return r2(c.salBase+c.pelig+c.act+c.trans+c.vest+c.esc);}
// Art. 53: valor de la hora ordinaria/extra = (12 mensualidades + 3 pagas) ÷ 1.782 h.
function calcHoraExtra(sb,p,act,ant,esc){
  return r2(((sb+p+act+ant)*15+(esc||0)*12)/HORAS_ANUALES);
}
// Hora extra u hora complementaria. Escolta y residencia se cobran en doce mensualidades, sin repercusión en las extras.
// Art. 53: el responsable de equipo suma aparte su importe por hora (art. 43.d: base ÷ 162 × 10 %).
function valorHoraExtra(cat,ant,o){
  return r2(calcHoraExtra(cat.salBase,cat.pelig,cat.act,ant,cat.esc+(o.residencia?cat.salBase*.25:0))+
    (!esMando(o.categoria)&&o.responsable?r2(cat.salBase*.10/JORNADA):0));
}
/* Art. 43.a: quien lleva arma solo unas horas al mes cobra lo mayor entre el mínimo garantizado y esas horas, nunca la
   suma. Devuelve la peligrosidad a jornada completa que cuenta para pagas, vacaciones e indemnización (arts. 43.a y 45:
   en proporción al tiempo con arma). Las horas son las de verdad: por eso se dividen entre la parte de jornada que luego
   se aplica. */
function peligrosidad(cat,anio,horas,parte){
  var t=tabla(anio);
  return horas?Math.min(t.cats.con_arma.pelig,Math.max(cat.pelig,horas*t.pluses.arma/parte)):cat.pelig;
}
function horasArma(o){
  return o.categoria==='sin_arma'?numeroPuesto(o.horasArma||0,'las horas con arma',744):0;
}
/* Arts. 43.e y 43.f: por hora efectiva de trabajo. La radioscopia de aeropuerto y el filtro, juntos, no pasan del importe
   completo de la primera por la jornada contratada (43.e.4). */
var PLUSES_HORA={radio:'radioscopia',aero:'aeropuerto',radioaero:'radioscopia de aeropuerto',filtro:'filtro rotación'};
function plusesPorHora(o,jornada){
  var horas=['sin_arma','con_arma'].includes(o.categoria)&&o.horasPlus||{},t=tabla(o.anio).pluses,r={total:0};
  Object.keys(PLUSES_HORA).forEach(function(k){
    var h=numeroPuesto(horas[k]||0,'las horas de '+PLUSES_HORA[k],744);
    if(h>o.horas)throw new RangeError('Las horas de '+PLUSES_HORA[k]+' no pueden ser más que las horas totales.');
    r[k]={horas:h,tarifa:t[k],importe:r2(h*t[k])};
  });
  var exceso=r2(r.radioaero.importe+r.filtro.importe-r2(jornada*t.radioaero));
  if(exceso>0){r.filtro.importe=r2(Math.max(0,r.filtro.importe-exceso));r.filtro.tope=true;}
  r.total=r2(r.radio.importe+r.aero.importe+r.radioaero.importe+r.filtro.importe);
  return r;
}
function calcularNomina(o){
  if(esAuxiliar(o.categoria))return Auxiliar.nomina(o);
  var mando=esMando(o.categoria);
  var cat=catEf(o.categoria,o.conductor,o.anio),cot=VigilanteRules.limits(o.anio);
  var hp=o.jornada==='parcial'?o.horasContrato:JORNADA;
  var ratio=hp/JORNADA;
  var hVac=r2(o.diasVac*hp/31);
  var hJor=r2(o.horas+hVac);                       // jornada computable del mes
  // Jornada completa: mes entero. Parcial y días sueltos: en proporción a las horas.
  var factor=!mando&&o.jornada!=='completa'&&hJor<hp?hJor/hp:1;
  var f=ratio*factor;
  var ant=mando?antigMando(o,o.anios):calcAntig(o.anios,o.categoria,o.conductor,o.anio);
  var r={hp:hp,ratio:ratio,factor:factor,hVac:hVac,hJor:hJor,quinquenios:Math.floor(o.anios/5)};
  r.base=r2(cat.salBase*f); r.pelig=r2(cat.pelig*f); r.act=r2(cat.act*f);
  r.escolta=r2(cat.esc*f); r.trans=r2(cat.trans*f); r.vest=r2(cat.vest*f);
  // Con arma a ratos: sus horas, si pasan del mínimo contando también la parte de los días de vacaciones de este mes.
  var diasMes=o.diasMes||30,estimaVac=!mando&&o.diasVac>0&&!(o.mediaPlusVac>0)&&diasMes>o.diasVac;
  var conArma=horasArma(o),armaMes=estimaVac?conArma*diasMes/(diasMes-o.diasVac):conArma;
  if(conArma>o.horas)throw new RangeError('Las horas con arma no pueden ser más que las horas totales.');
  r.armaTarifa=tabla(o.anio).pluses.arma;r.armaHoras=conArma&&r2(armaMes*r.armaTarifa)>r.pelig?conArma:0;
  if(r.armaHoras)r.pelig=r2(conArma*r.armaTarifa);
  r.antig=r2(ant*f);
  r.responsable=!mando&&o.responsable?r2(cat.salBase*0.10*f):0;
  r.residencia=o.residencia?r2(cat.salBase*.25*f):0;
  r.plusServicio=r2(o.plusServicio||0);
  // Con arma a ratos, la hora extra lleva la peligrosidad mínima: la del arma ya va en sus horas (art. 53).
  r.valorHora=valorHoraExtra(cat,ant,o);
  r.horasExtra=Math.max(0,r2(hJor-hp));
  if(mando&&r.horasExtra>0&&(o.jornada==='parcial'||r.plusServicio>0)){
    r.valorHora=numeroPuesto(o.tarifaAdicional,'el valor reconocido de la hora adicional',1000);
    if(!r.valorHora)throw new RangeError('El valor de la hora adicional debe ser mayor que cero.');
  }
  r.extra=r2(r.horasExtra*r.valorHora);
  r.nocheTarifa=requiereTarifaNocturna(o.categoria)&&o.horasNoche>0?numeroPuesto(o.tarifaNocturna,'la tarifa de nocturnidad reconocida (0 solo si se compensa de otra forma)',100):cat.nocH;
  r.noche=r2(o.horasNoche*r.nocheTarifa);
  r.festAplicable=tienePlusFestivo(o.categoria);
  r.fest=r.festAplicable?r2(o.horasFestivo*tarifaFestivo(o.categoria,o.anio)):0;
  r.detalleNavidad=plusesNavidad(o.nochesNavidad||[]);
  r.navidad=r2(r.detalleNavidad.reduce(function(s,n){return s+n.importe;},0));
  r.porHora=plusesPorHora(o,hp+r.horasExtra);
  // Pluses de vacaciones: si no se indica la media, se estiman con los turnos del mes (lo cobrado en noches, festivos y
  // pluses por horas por cada día no de vacaciones, aplicado a los días de vacaciones).
  r.vacPlus=0;
  if(o.diasVac>0&&o.mediaPlusVac>0)r.vacPlus=r2(o.mediaPlusVac/31*o.diasVac);
  else if(estimaVac)r.vacPlus=r2((r.noche+r.fest+r.porHora.total+(r.armaHoras?r.pelig:0))*o.diasVac/(diasMes-o.diasVac));
  r.basePaga=conArma?r2suma((cat.salBase+cat.act+ant+peligrosidad(cat,o.anio,armaMes,f))*ratio):r2((cat.salBase+cat.act+ant+cat.pelig)*ratio);
  if(mando&&r.plusServicio>0){
    var pagaReal=numeroPuesto(o.pagaReconocida,'el importe completo de una paga extra para tu jornada');
    if(pagaReal<r.basePaga)throw new RangeError('La paga reconocida no puede ser inferior al mínimo de tablas más antigüedad para tu jornada.');
    r.basePaga=pagaReal;
  }
  r.pagasProrrateadas=o.pagas;
  r.prorrata=r2(o.pagas*r.basePaga*factor/12);
  r.bruto=r2(r.base+r.pelig+r.act+r.escolta+r.trans+r.vest+r.antig+r.responsable+r.plusServicio+
    r.residencia+r.vacPlus+r.extra+r.noche+r.fest+r.navidad+r.porHora.total+r.prorrata);
  // La base de cotización incluye siempre la parte de las 3 pagas, prorrateadas o no.
  var baseCot=r2(r.bruto+r2((3-o.pagas)*r.basePaga*factor/12));
  if(mando){
    // CC y CP se topan por separado: las horas extra no reducen la base CC.
    // Se detiene el supuesto de solidaridad, no se presenta un neto incompleto.
    if(baseCot>cot.max)throw new RangeError('La remuneración cotizable supera el tope de '+cot.max.toLocaleString('es-ES',{minimumFractionDigits:2,useGrouping:'always'})+' € al mes. Hay que revisar topes y cotización de solidaridad con tu nómina; no se puede dar un neto fiable con este formulario.');
    var he=o.jornada==='completa'?r.extra:0,cc=r2(baseCot-he),cp=baseCot;
    if(o.jornada==='parcial'){
      var minHora=cot.minHora[o.grupoCotizacion];
      if(!minHora)throw new RangeError('Indica el grupo de cotización (1 a 7) de tu nómina para calcular el mínimo por hora.');
      cc=Math.max(cc,r2(o.horas*minHora));cp=Math.max(cp,r2(o.horas*cot.minHora[7]));
    }
    r.baseCotizacion=cp;
    r.cuotas=VigilanteRules.contributions(cc,cp,he,o.contrato==='temporal',o.anio);
    r.ss=r.cuotas.total;r.irpf=r2(r.bruto*(o.irpf||0)/100);r.neto=r2(r.bruto-r.ss-r.irpf);
    return r;
  }
  if(o.jornada==='parcial')baseCot=Math.max(baseCot,r2(o.horas*cot.minHora[7]));
  baseCot=Math.min(baseCot,cot.max);
  var cotExtra=o.jornada==='completa'?Math.min(r.extra,baseCot):0;
  r.baseCotizacion=baseCot;
  r.cuotas=VigilanteRules.contributions(r2(baseCot-cotExtra),baseCot,cotExtra,o.contrato==='temporal',o.anio);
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
  // Quien entró después de cobrarse la paga de Navidad anterior tiene pendientes los días de aquel diciembre.
  if(paga==='navidad'&&d1<ds&&d1>new Date(Date.UTC(y-1,11,15))){
    pendiente=solapamiento(d1,new Date(ds.getTime()-864e5),d1,ds)/VigilanteRules.days((y-1)+'-01-01',(y-1)+'-12-31');
  }
  if((paga==='marzo'&&(d2.getUTCMonth()<2||(d2.getUTCMonth()===2&&d2.getUTCDate()<15)))||
     (paga==='julio'&&d2.getUTCMonth()===6&&d2.getUTCDate()<15)){
    var previoInicio=new Date(Date.UTC(ds.getUTCFullYear()-1,ds.getUTCMonth(),ds.getUTCDate()));
    var previoFin=new Date(ds.getTime()-864e5);
    pendiente=solapamiento(d1,previoFin,previoInicio,previoFin)/(Math.round((previoFin-previoInicio)/864e5)+1);
  }
  return Math.min(1,sol/devDias)+pendiente;
}
// Sueldo de los días trabajados del mes en que acaba el contrato, con la parte de las pagas prorrateadas, y aparte las
// noches, festivos, horas extra y otros pluses que falten por cobrar. Cotiza como una nómina: también por las pagas no
// prorrateadas. tarifas: importe de cada hora nocturna, festiva y extra.
function sueldoUltimoMes(o,mes,paga,pagasAnio,temporal,tarifas){
  var h=o.ultimoMes&&o.ultimoMesHoras||{},v={total:0};
  ['noche','festivo','extra'].forEach(function(k){
    var horas=tarifas[k]?numeroPuesto(h[k]||0,'las horas que faltan por cobrar',744):0;
    v[k]={horas:horas,tarifa:tarifas[k],importe:r2(horas*tarifas[k])};
  });
  v.otros=r2(numeroPuesto(o.ultimoMes&&o.ultimoMesOtros||0,'los otros pluses que faltan por cobrar',10000));
  v.total=r2(v.noche.importe+v.festivo.importe+v.extra.importe+v.otros);
  if(!o.ultimoMes)return {sueldo:0,ssSueldo:0,diasMes:0,variables:v};
  var u=VigilanteRules.lastMonth(o.inicio,o.fin),anio=Number(o.fin.slice(0,4)),cot=VigilanteRules.limits(anio);
  var prorrateadas=['julio','navidad','marzo'].filter(function(p){return o.prorrateadas[p]&&(p!=='marzo'||pagasAnio===3);}).length;
  var base=r2(r2suma(mes*u.parte+pagasAnio*paga/12*u.parte)+v.total);
  if(o.jornada==='parcial')base=Math.max(base,r2((o.horasContrato*u.parte+v.extra.horas)*cot.minHora[7]));
  base=Math.min(base,cot.max);
  // A jornada parcial son horas complementarias y cotizan como las demás.
  var extra=o.jornada==='parcial'?0:Math.min(v.extra.importe,base);
  return {sueldo:r2suma(mes*u.parte+prorrateadas*paga/12*u.parte),diasMes:u.dias,variables:v,ssSueldo:VigilanteRules.contributions(r2(base-extra),base,extra,temporal,anio).total};
}
function calcularFiniquito(o){
  if(esAuxiliar(o.categoria))return Auxiliar.finiquito(o,propPaga,sueldoUltimoMes);
  var mando=esMando(o.categoria);
  // Vacaciones, pagas pendientes e indemnización se liquidan con las tablas del año en que acaba el contrato.
  o=Object.assign({},o,{anio:Number(o.fin.slice(0,4))});
  var cat=catEf(o.categoria,o.conductor,o.anio);
  var hp=o.jornada==='completa'?JORNADA:o.horasContrato,ratio=hp/JORNADA;
  var r={dias:VigilanteRules.days(o.inicio,o.fin),aniosAnt:VigilanteRules.seniorityYears(o.inicio,o.fin)};
  var ant=mando?antigMando(o,r.aniosAnt):calcAntig(r.aniosAnt,o.categoria,o.conductor,o.anio);
  // Con arma a ratos, la peligrosidad de la media de horas al mes.
  var pelig=peligrosidad(cat,o.anio,horasArma(o),ratio),redondeo=pelig===cat.pelig?r2:r2suma;
  var responsableMes=!mando&&o.responsable?cat.salBase*0.10*ratio:0;
  var residencia=o.residencia?cat.salBase*.25*ratio:0;
  // Salario de un mes completo (para valorar las vacaciones) y base de una paga extra.
  var mes=(cat.salBase+pelig+cat.act+cat.esc+cat.trans+cat.vest+ant)*ratio+responsableMes+residencia;
  r.basePaga=redondeo((cat.salBase+pelig+cat.act+ant)*ratio);
  // Art. 57.2: el total de tablas y la media mensual de los pluses variables (noches, festivos…) se dividen entre los
  // 31 días de vacaciones del año. La media llega en euros cobrados: no se vuelve a ajustar a la jornada.
  var media=numeroPuesto(o.mediaVariables||0,'la media al mes de tus pluses',3000);
  r.valorDiaVac=r2((mes+media)/31);
  r.vacaciones=r2suma(o.diasVac*(mes+media)/31);
  var d1=new Date(o.inicio+'T00:00:00Z'),d2=new Date(o.fin+'T00:00:00Z');
  r.pctJulio=o.prorrateadas.julio?0:propPaga(d1,d2,'julio');
  r.pctNavidad=o.prorrateadas.navidad?0:propPaga(d1,d2,'navidad');
  r.pctMarzo=o.prorrateadas.marzo?0:propPaga(d1,d2,'marzo');
  r.julio=r2(r.basePaga*r.pctJulio);r.navidad=r2(r.basePaga*r.pctNavidad);
  // Marzo ya generada y sin cobrar (contratos que acaban antes del 15 de marzo): con la tabla del año en que se generó.
  var previo=o.anio-1,desdePrevio=o.inicio>previo+'-01-01'?o.inicio:previo+'-01-01',finPrevio=previo+'-12-31',vencida=0,basePrevia=r.basePaga;
  if(r.pctMarzo&&o.fin.slice(5)<'03-15'&&o.inicio<=finPrevio&&aniosDe(o.categoria).includes(previo)){
    var aniosPrevios=VigilanteRules.seniorityYears(o.inicio,finPrevio);
    vencida=VigilanteRules.days(desdePrevio,finPrevio)/VigilanteRules.days(previo+'-01-01',finPrevio);
    basePrevia=conceptosPaga(Object.assign({},o,{plus:0}),previo,mando&&aniosPrevios>=30?6:Math.floor(aniosPrevios/5)).completa;
  }
  r.marzoTablas=vencida?previo:o.anio;
  r.marzo=r2(r.basePaga*(r.pctMarzo-vencida)+basePrevia*vencida);
  var temporal=o.motivo==='temporal'||o.motivo==='sustitucion';
  Object.assign(r,sueldoUltimoMes(o,mes,r.basePaga,3,temporal,{noche:cat.nocH,festivo:tienePlusFestivo(o.categoria)?tarifaFestivo(o.categoria,o.anio):0,extra:mando?0:valorHoraExtra(cat,ant,o)}));
  r.liqBruta=r2(r.sueldo+r.variables.total+r.vacaciones+r.julio+r.navidad+r.marzo);
  // Las pagas ya cotizaron mes a mes con su prorrata; las vacaciones no disfrutadas cotizan ahora.
  r.ssVac=VigilanteRules.contributions(r.vacaciones,r.vacaciones,0,temporal,o.anio).total;
  r.irpfLiq=r2(r.liqBruta*o.irpf/100);
  r.liqNeto=r2(r.liqBruta-r.ssSueldo-r.ssVac-r.irpfLiq);
  // El despido se calcula con lo que se cobra de verdad: los pluses variables cuentan por su media de doce meses.
  r.salarioAnual=redondeo((cat.salBase+pelig+cat.act+cat.esc+ant)*ratio*12+(responsableMes+residencia+media)*12+r.basePaga*3);
  r.indem=VigilanteRules.severance(o.inicio,o.fin,o.motivo,r.salarioAnual);
  // Hacienda considera que la indemnización por fin de contrato temporal tributa.
  r.irpfIndem=o.motivo==='temporal'?r2(r.indem*o.irpf/100):0;
  r.total=r2(r.liqNeto+r.indem-r.irpfIndem);
  return r;
}
/* Paga extra suelta (art. 45): una mensualidad de base, peligrosidad, actividad y antigüedad, en proporción
   a los días trabajados del periodo en que se genera. No entran transporte, vestuario ni pluses variables.
   Marzo se cobra por años vencidos, con la tabla del año en que se generó; julio y Navidad, con la del cobro. */
function periodoPaga(paga,cobro){
  var antes=cobro-1;
  if(paga==='marzo')return {desde:antes+'-01-01',hasta:antes+'-12-31',tablas:antes};
  if(paga==='julio')return {desde:antes+'-07-01',hasta:cobro+'-06-30',tablas:cobro};
  if(paga==='navidad')return {desde:cobro+'-01-01',hasta:cobro+'-12-31',tablas:cobro};
  throw new RangeError('Elige qué paga quieres calcular.');
}
function conceptosPaga(o,anio,quinquenios){
  var aux=esAuxiliar(o.categoria),cat=catEf(o.categoria,o.conductor,anio);
  var ratio=o.jornada==='parcial'?o.horasContrato/JORNADA:1,anios=quinquenios*5;
  var ant=aux?0:esMando(o.categoria)?antigMando(Object.assign({},o,{anio:anio}),anios):calcAntig(anios,o.categoria,o.conductor,anio);
  var pelig=peligrosidad(cat,anio,aux?0:horasArma(o),ratio)*ratio;
  var r={base:r2(cat.salBase*ratio),pelig:pelig===cat.pelig*ratio?r2(pelig):r2suma(pelig),act:r2(cat.act*ratio),antig:r2(ant*ratio),plus:r2(o.plus||0)};
  r.completa=r2(r.base+r.pelig+r.act+r.antig+r.plus);
  return r;
}
function calcularPaga(o){
  var p=periodoPaga(o.paga,o.cobro);
  if(esAuxiliar(o.categoria)&&o.paga==='marzo')throw new RangeError('El convenio de auxiliares tiene dos pagas: la de julio y la de Navidad.');
  if(!aniosDe(o.categoria).includes(p.tablas))throw new RangeError('Esa paga va con la tabla de '+p.tablas+', que la calculadora no tiene'+(esAuxiliar(o.categoria)&&p.tablas>2026?' porque el convenio de auxiliares aún no la ha publicado':'')+'.');
  if(!VigilanteRules.validDate(o.inicio))throw new RangeError('Escribe la fecha en que empezaste en la empresa.');
  if(o.jornada==='parcial'&&!(o.horasContrato>0&&o.horasContrato<JORNADA))throw new RangeError('Escribe las horas al mes de tu contrato (menos de 162).');
  if(o.inicio>p.hasta)throw new RangeError('Esa paga se genera hasta el '+p.hasta.split('-').reverse().join('/')+'. Empezaste después, así que no te corresponde.');
  var desde=o.inicio>p.desde?o.inicio:p.desde,anios=VigilanteRules.seniorityYears(o.inicio,p.hasta);
  var r=conceptosPaga(o,p.tablas,esMando(o.categoria)&&anios>=30?6:Math.floor(anios/5));
  Object.assign(r,{desde:p.desde,hasta:p.hasta,tablas:p.tablas,anios:anios,quinquenios:Math.floor(anios/5),
    dias:VigilanteRules.days(desde,p.hasta),diasPeriodo:VigilanteRules.days(p.desde,p.hasta)});
  r.bruto=r2(r.completa*r.dias/r.diasPeriodo);
  // La Seguridad Social de las pagas ya se descuenta cada mes en la nómina: aquí solo se retiene IRPF.
  r.irpf=r2(r.bruto*(o.irpf||0)/100);r.neto=r2(r.bruto-r.irpf);
  r.mensual=r2(r.completa/12);
  // Algunas empresas parten la paga de julio entre las tablas de los dos años en que se genera.
  var cambio=o.cobro+'-01-01';
  if(o.paga==='julio'&&desde<cambio&&aniosDe(o.categoria).includes(o.cobro-1)){
    var antes=VigilanteRules.days(desde,(o.cobro-1)+'-12-31'),previa=conceptosPaga(o,o.cobro-1,esMando(o.categoria)&&anios>=30?6:Math.floor(anios/5));
    r.repartida=r2((previa.completa*antes+r.completa*(r.dias-antes))/r.diasPeriodo);
  }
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
// Año de tablas de cada día de la baja. Sin fecha de inicio, todos los días son del mismo año.
function anioDia(o,day){
  if(!o.inicio)return o.anio;
  var fecha=new Date(o.inicio+'T00:00:00Z');fecha.setUTCDate(fecha.getUTCDate()+day-1);
  return Math.min(ANIOS[ANIOS.length-1],fecha.getUTCFullYear());
}
// Cuotas de los días [desde, hasta], con los tipos del año de cada día.
function cuotasBaja(o,desde,cc,cp,temporal){
  var porAnio={};
  for(var day=desde;day<=o.dias;day++){var a=anioDia(o,day);porAnio[a]=(porAnio[a]||0)+1;}
  return r2(Object.keys(porAnio).reduce(function(s,a){
    return s+VigilanteRules.contributions(r2(cc*porAnio[a]),r2(cp*porAnio[a]),0,temporal,a==='undefined'?undefined:Number(a)).total;
  },0));
}
function calcularBaja(o){
  if(esAuxiliar(o.categoria))return Auxiliar.baja(o);
  var mando=esMando(o.categoria);
  if(o.inicio){
    if(!VigilanteRules.validDate(o.inicio))throw new RangeError('Escribe el primer día de la baja.');
    o=Object.assign({},o,{anio:Number(o.inicio.slice(0,4))});
  }
  tabla(o.anio);
  // Art. 43.i: la residencia forma parte del salario de tablas. Una base real aportada ya
  // incluye el complemento: solo se añade a la estimación y al salario garantizado.
  function salario(anio){
    var cat=catEf(o.categoria,o.conductor,anio);
    var ant=mando?antigMando(Object.assign({},o,{anio:anio}),o.anios):calcAntig(o.anios,o.categoria,o.conductor,anio);
    return {tabla:r2(cat.salBase+cat.pelig+cat.act+cat.esc+cat.trans+cat.vest+ant+(o.residencia?cat.salBase*.25:0)),
      prorrata:r2((cat.salBase+cat.pelig+cat.act+ant)*3/12)};
  }
  var tablas={};
  function tablaDia(day){var a=anioDia(o,day);if(!tablas[a])tablas[a]=salario(a).tabla;return tablas[a];}
  if(mando)return calcularBajaMando(o,tablaDia);
  var r={estimada:!(o.baseMensual>0)};
  // La base estimada sale de las tablas del mes que toma la Seguridad Social, que puede ser del año anterior.
  var previo=o.inicio?Math.max(ANIOS[0],VigilanteRules.sickLeaveBaseMonth(o.inicio).anio):o.anio,anterior=salario(previo);
  r.baseMensual=o.baseMensual>0?r2(o.baseMensual):r2(anterior.tabla+anterior.prorrata);
  r.baseDiaria=r2(r.baseMensual/30);
  r.tablaDiaria=r2(tablaDia(1)/30);
  r.tramos=[];
  for(var day=1;day<=o.dias;day++){
    var pct,importe,nota='';
    if(o.tipo==='laboral'){
      if(day===1){pct=null;importe=0;nota='nomina';}
      else{pct=1;importe=Math.max(r.baseDiaria*0.75,r2(tablaDia(day)/30));}
    }else{pct=porcentajeBaja(day,o.tipo,o.nbaja);importe=r.baseDiaria*pct;}
    var ultimo=r.tramos[r.tramos.length-1];
    if(ultimo&&ultimo.pct===pct&&ultimo.nota===nota){ultimo.hasta=day;ultimo.importe+=importe;}
    else r.tramos.push({desde:day,hasta:day,pct:pct,nota:nota,importe:importe});
  }
  r.tramos.forEach(function(t){t.importe=r2suma(t.importe);});
  r.bruto=r2(r.tramos.reduce(function(s,t){return s+t.importe;},0));
  r.ss=cuotasBaja(o,1,r.baseDiaria,r.baseDiaria,false);
  r.irpf=r2(r.bruto*o.irpf/100);
  r.neto=r2(r.bruto-r.ss-r.irpf);
  return r;
}

// Los mandos usan bases reales: las tablas no permiten deducir
// las mejoras de empresa. No se redondea la base diaria antes de multiplicar.
function calcularBajaMando(o,tablaDia){
  var limites=VigilanteRules.limits(o.anio);
  var base=numeroPuesto(o.baseMensual,'la base de contingencias comunes de tu nómina anterior');
  var diasCot=numeroPuesto(o.diasCotizados,'los días cotizados de esa base',31);
  if(!base||!Number.isInteger(diasCot)||diasCot<1)throw new RangeError('Indica la base real y sus días cotizados (de 1 a 31).');
  var cc=base/diasCot,cp=o.baseCPDiaria>0?o.baseCPDiaria:cc;
  if(cc>limites.maxDia+1e-8||cp>limites.maxDia+1e-8||cc<limites.minDia||cp<limites.minDia)throw new RangeError('Revisa las bases diarias. Este cálculo de baja cubre jornada completa con contrato vigente; parcial y situaciones especiales necesitan las bases de la resolución.');
  var profesional=o.tipo==='laboral'||o.tipo==='profesional';
  var diaria=profesional?numeroPuesto(o.baseReguladoraDiaria,'la base reguladora diaria reconocida por la mutua'):cc;
  if(!diaria)throw new RangeError('La base reguladora diaria debe ser mayor que cero.');
  var ingreso=o.tipo==='hospitalizacion'?numeroPuesto(o.diaHospital,'el día del proceso en que ingresaste',545):0;
  if(o.tipo==='hospitalizacion'&&(!Number.isInteger(ingreso)||ingreso<1||ingreso>o.dias))throw new RangeError('El día de ingreso debe estar dentro de la baja.');
  var r={estimada:false,baseMensual:base,baseDiaria:diaria,tablaDiaria:tablaDia(1)/30,tramos:[]};
  for(var day=1;day<=o.dias;day++){
    var pct,importe,nota='';
    if(o.tipo==='laboral'&&day===1){pct=null;importe=0;nota='nomina';}
    else if(profesional){pct=o.tipo==='laboral'?1:.75;importe=o.tipo==='laboral'?Math.max(diaria*.75,tablaDia(day)/30):diaria*.75;}
    else{
      var hospital=ingreso>0&&day>=ingreso&&day<ingreso+40;
      pct=hospital?1:VigilanteRules.illnessRate(day,o.nbaja,o.sinProcesosPrevios===true);
      importe=diaria*pct;
    }
    var ultimo=r.tramos[r.tramos.length-1];
    if(ultimo&&ultimo.pct===pct&&ultimo.nota===nota){ultimo.hasta=day;ultimo.importe+=importe;}
    else r.tramos.push({desde:day,hasta:day,pct:pct,nota:nota,importe:importe});
  }
  r.tramos.forEach(function(t){t.importe=r2suma(t.importe);});
  r.bruto=r2(r.tramos.reduce(function(s,t){return s+t.importe;},0));
  // La cotización es orientativa, por los días de prestación.
  r.ss=cuotasBaja(o,o.tipo==='laboral'?2:1,cc,cp,o.contrato==='temporal');
  r.irpf=r2(r.bruto*o.irpf/100);r.neto=r2(r.bruto-r.ss-r.irpf);
  return r;
}

var api={CATS:CATS,ANIOS:ANIOS,aniosDe:aniosDe,anioVigente:anioVigente,mensualTablas:mensualTablas,JORNADA:JORNADA,tarifasPlus:function(anio){return Object.assign({},tabla(anio).pluses);},catEf:catEf,tienePlusFestivo:tienePlusFestivo,calcAntig:calcAntig,
  esAuxiliar:esAuxiliar,tarifaFestivo:tarifaFestivo,numeroPagas:numeroPagas,
  esMando:esMando,requiereTarifaNocturna:requiereTarifaNocturna,importeNocheEspecial:importeNocheEspecial,
  calcularNomina:calcularNomina,calcularPaga:calcularPaga,periodoPaga:periodoPaga,calcularFiniquito:calcularFiniquito,vacacionesGeneradas:vacacionesGeneradas,calcularBaja:calcularBaja};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VigilanteCalc=Object.freeze(api);
})(typeof window==='object'?window:globalThis);
