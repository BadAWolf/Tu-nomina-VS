/* Paga extra: una sola paga de marzo, julio o Navidad. El cálculo está en calculator-engine.js. */
(function(){
'use strict';
var categoria='sin_arma',jornada='completa',elegida=null;
var NOMBRE={marzo:'Marzo',julio:'Julio',navidad:'Navidad'},MES={marzo:2,julio:6,navidad:11},DE={marzo:'de marzo',julio:'de julio',navidad:'de Navidad'};
var MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function fecha(iso){var p=iso.split('-');return Number(p[2])+' de '+MESES[p[1]-1]+' de '+p[0];}
function cobro(p){return new Date(p.cobro,MES[p.paga],15);}
/* Todas las pagas que se pueden calcular con las tablas publicadas, por orden de cobro. */
function disponibles(cat){
  var out=[],anios=C.aniosDe(cat);
  for(var a=anios[0];a<=anios[anios.length-1]+1;a++)['marzo','julio','navidad'].forEach(function(paga){
    if(C.esAuxiliar(cat)&&paga==='marzo')return;
    if(anios.includes(C.periodoPaga(paga,a).tablas))out.push({paga:paga,cobro:a});
  });
  return out;
}
/* Tres a la vista: la última que se cobró y las dos siguientes. */
function aLaVista(cat,hoy){
  var todas=disponibles(cat),cobradas=todas.filter(function(p){return cobro(p)<=hoy;}).length;
  var desde=Math.max(0,Math.min(cobradas-1,todas.length-3));
  return todas.slice(desde,desde+3);
}
/* Durante un mes, la que se acaba de cobrar, para comprobarla; después, la siguiente. */
function porDefecto(lista,hoy){
  var pasadas=lista.filter(function(p){return cobro(p)<=hoy;}),ultima=pasadas[pasadas.length-1];
  if(ultima&&(hoy-cobro(ultima))/864e5<=31)return ultima;
  return lista.find(function(p){return cobro(p)>hoy;})||ultima||lista[0];
}
function misma(a,b){return !!a&&!!b&&a.paga===b.paga&&a.cobro===b.cobro;}
function pintarPagas(hoy){
  var lista=aLaVista(categoria,hoy),box=el('x-pagas');
  if(!lista.some(function(p){return misma(p,elegida);}))elegida=porDefecto(lista,hoy);
  box.replaceChildren();
  lista.forEach(function(p){
    var b=document.createElement('button'),sub=document.createElement('span'),si=misma(p,elegida);
    b.type='button';b.className='paga-btn'+(si?' active':'');b.setAttribute('aria-pressed',String(si));b.dataset.paga=p.paga;
    sub.className='paga-sub';sub.textContent=p.cobro;b.append(NOMBRE[p.paga],sub);
    b.addEventListener('click',function(){elegida=p;pintarPagas(hoy);invalidarCalculo('paga');box.querySelector('[data-paga="'+p.paga+'"]').focus();});
    box.append(b);
  });
  var q=C.periodoPaga(elegida.paga,elegida.cobro);
  var mismo=q.desde.slice(0,4)===q.hasta.slice(0,4);
  el('x-periodo').textContent='Se cobra del 13 al 15 de '+MESES[MES[elegida.paga]]+' de '+elegida.cobro+'. Es por lo trabajado del '+(mismo?fecha(q.desde).replace(/ de \d+$/,''):fecha(q.desde))+' al '+fecha(q.hasta)+'.';
  PUESTOS.forEach(function(c){
    var texto='—';
    try{texto=fmt(C.calcularPaga({categoria:c,jornada:'completa',paga:c==='auxiliar'&&elegida.paga==='marzo'?'navidad':elegida.paga,cobro:c==='auxiliar'?C.aniosDe(c)[0]:elegida.cobro,inicio:q.desde}).completa)+' brutos';}catch(_){}
    el('xbtn-'+c).querySelector('.cat-salary').textContent=texto;
  });
}
function actualizar(){
  var inicio=valor('x-inicio'),q=C.periodoPaga(elegida.paga,elegida.cobro),anios=VigilanteRules.validDate(inicio)&&inicio<=q.hasta?VigilanteRules.seniorityYears(inicio,q.hasta):0;
  el('x-antig-reconocida-field').hidden=!C.esMando(categoria)||anios<30;
  el('x-arma-card').hidden=categoria!=='sin_arma';
}
function datos(){
  return Object.assign(conArma('x-arma',categoria),{conductor:el('switchCondX').checked,jornada:jornada,horasContrato:numero('xhPactadas'),paga:elegida.paga,cobro:elegida.cobro,
    inicio:valor('x-inicio'),plus:el('switchPlusX').checked?numero('x-plus'):0,irpf:numero('x-irpf'),antiguedadReconocida:valor('x-antig-reconocida')===''?null:numero('x-antig-reconocida')});
}
function notas(o,r){
  var t='Se cobra entre el 13 y el 15 de '+MESES[MES[o.paga]]+' de '+o.cobro+', con la tabla de '+r.tablas+(o.paga==='marzo'?', que es el año en que se genera':'')+'.';
  if(r.repartida&&Math.abs(r.repartida-r.bruto)>.005)t+=' Algunas empresas la reparten entre las tablas de '+(r.tablas-1)+' y '+r.tablas+': serían '+fmt(r.repartida)+' brutos.';
  t+=' Si la cobras prorrateada, ya la recibes cada mes ('+fmt(r.mensual)+' brutos) y no te llega aparte.';
  return t+' Una baja por enfermedad, una excedencia o un permiso sin sueldo pueden reducirla.';
}
/* Si falta algo se dice antes de pedir la cuenta. */
function calcular(){
  if(!comprobar())return;
  if(window.VigilanteAuth)window.VigilanteAuth.require(calcularRegistrado);else calcularRegistrado();
}
function comprobar(){
  ctxPDF.paga=null;actualizar();
  if(!window.VigilanteSecurity.validateInputs('view-paga','x-errorBox','resultado-paga')){invalidarCalculo('paga');return null;}
  try{var o=datos(),r=C.calcularPaga(o);ocultarError('x-errorBox');return {o:o,r:r};}
  catch(error){mostrarError('x-errorBox','resultado-paga','paga',error.message);return null;}
}
function calcularRegistrado(){
  var cuenta=comprobar();if(!cuenta)return;
  var o=cuenta.o,r=cuenta.r;
  var parte=o.jornada==='parcial'?' ('+num(o.horasContrato)+' h/mes)':'',entera=r.dias===r.diasPeriodo;
  el('xr-titulo').textContent='PAGA '+DE[o.paga].toUpperCase()+' DE '+o.cobro;
  el('xlbl-base').textContent='Salario base'+parte;el('xr-base').textContent='+'+fmt(r.base);
  showR('xrow-pelig','xlbl-pelig','xr-pelig','Plus peligrosidad'+(o.horasArma?' ('+num(o.horasArma)+' h al mes con arma)':parte),r.pelig);
  showR('xrow-act','xlbl-act','xr-act','Plus de actividad'+parte,r.act);
  showR('xrow-antig','xlbl-antig','xr-antig',C.esMando(categoria)&&r.anios>=30?'Antigüedad reconocida':'Antigüedad ('+r.quinquenios+' quinquenio'+(r.quinquenios===1?'':'s')+')',r.antig);
  showR('xrow-plus','xlbl-plus','xr-plus','Otro plus',r.plus);
  el('xrow-completa').style.display=entera?'none':'flex';el('xr-completa').textContent=fmt(r.completa);
  el('xlbl-bruto').textContent=entera?'Paga bruta':'Tu parte: '+r.dias+' de '+r.diasPeriodo+' días';el('xr-bruto').textContent=fmt(r.bruto);
  el('xlbl-irpf').textContent='Retención IRPF ('+num(o.irpf)+'%)';el('xr-irpf').textContent=(r.irpf>0?'-':'')+fmt(r.irpf);
  el('xr-neto').textContent=fmt(r.neto);el('x-notas').textContent=notas(o,r);
  el('resultado-paga').style.display='block';
  tras_calcular('paga');
  ctxPDF.paga={'Categoría':nombrePuesto(o,o.conductor,' al mes'),'Paga':NOMBRE[o.paga]+' de '+o.cobro,'Periodo en que se genera':fechaES(r.desde)+' a '+fechaES(r.hasta),
    'Días trabajados del periodo':r.dias+' de '+r.diasPeriodo,'Fecha de inicio':fechaES(o.inicio),'Jornada':o.jornada==='completa'?'Completa (162 h/mes)':'Parcial ('+num(o.horasContrato)+' h/mes)',
    'Retención IRPF':num(o.irpf)+' %','Tablas':String(r.tablas)};
  if(C.esAuxiliar(categoria))ctxPDF.paga.Convenio='Servicios auxiliares';
  irAResultado('resultado-paga');
}
plusPorHoras('x-arma');
grupoCategorias('xbtn','view-paga','card-condX','switchCondX',function(c){categoria=c;pintarPagas(new Date());actualizar();});
grupoJornada('x','x-parcial-field',function(j){jornada=j;});
el('x-inicio').addEventListener('change',actualizar);
el('switchPlusX').addEventListener('change',function(){el('x-plus-field').style.display=this.checked?'block':'none';});
el('btnCalcPaga').addEventListener('click',calcular);
/* Solo se entra desde el menú, con index.html#paga-extra. Ocupa el sitio de la calculadora, que se queda como estaba. */
var DIRECCION='#paga-extra',dentro=false;
function ponerVista(){
  var si=location.hash===DIRECCION;
  if(si===dentro)return;
  dentro=si;document.documentElement.classList.toggle('vista-paga',si);
  document.querySelectorAll('#menu-panel a[href="index.html"],#menu-panel a[href="index.html#paga-extra"]').forEach(function(a){
    var activo=(a.getAttribute('href')!=='index.html')===si;
    a.classList.toggle('activo',activo);
    if(activo)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
}
function ir(si){
  if(si!==dentro)history.pushState(null,'',si?DIRECCION:location.pathname+location.search);
  ponerVista();window.scrollTo(0,0);
}
/* Entre las dos no se recarga la página: lo que ya estaba escrito sigue ahí. */
document.addEventListener('click',function(e){
  var a=e.target.closest('a[href="index.html"],a[href="index.html#paga-extra"]');
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  var si=a.getAttribute('href')!=='index.html';
  if(!si&&!dentro)return;
  e.preventDefault();el('menu-cerrar').click();ir(si);
  if(si)el('titulo-paga').focus({preventScroll:true});
});
// Los atajos de «Mi cuenta» abren el finiquito y la baja. Al cerrar la sesión se pulsa «Nómina»: aquí solo se borra el resultado.
['finiquito','baja'].forEach(function(t){el('tab-'+t).addEventListener('click',function(){if(dentro)ir(false);});});
el('tab-nomina').addEventListener('click',function(){if(dentro)invalidarCalculo('paga');});
window.addEventListener('hashchange',ponerVista);window.addEventListener('popstate',ponerVista);
pintarPagas(new Date());actualizar();
ponerVista();
window.VigilantePaga=Object.freeze({calcular:calcularRegistrado,pintar:pintarPagas,aLaVista:aLaVista,porDefecto:porDefecto});
})();
