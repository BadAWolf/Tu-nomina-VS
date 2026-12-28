/* ══════════════════════════════════════════════════════════
   EXPORTACIÓN A PDF
   ══════════════════════════════════════════════════════════ */
var ctxPDF = {nomina:null, paga:null, finiquito:null, baja:null, cuadrante:null};
function invalidarCalculo(tipo){
  ctxPDF[tipo]=null;
  if(tipo==='nomina')ctxPDF.cuadrante=null;
  var result=document.getElementById(tipo==='nomina'?'resultado':'resultado-'+tipo);
  if(result)result.style.display='none';
}
['nomina','paga','finiquito','baja'].forEach(function(tipo){
  var view=document.getElementById('view-'+tipo);
  ['input','change'].forEach(function(event){view.addEventListener(event,function(){invalidarCalculo(tipo);});});
  // Botones de categoría, jornada, pagas y modo también alteran las bases.
  view.addEventListener('click',function(e){if(e.target.closest('.cat-btn,.jorn-btn,.paga-btn,#modo-manual,#modo-cuadrante'))invalidarCalculo(tipo);});
});

function validarCuadrante(data,a,m){
  var intervals=[],vac=[],start=new Date(a,m,0),end=new Date(a,m+1,2);
  for(var day=new Date(start);day<end;day=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1)){
    var entry=data[claveMes(day.getFullYear(),day.getMonth())]?.[day.getDate()];
    if(!entry)continue;
    if(entry.vac)vac.push({start:+day,end:+new Date(day.getFullYear(),day.getMonth(),day.getDate()+1)});
    for(var tramo of entry.tramos||[]){
      var ff=tramoAFechas(day.getFullYear(),day.getMonth(),day.getDate(),tramo);
      if(!ff)return 'Hay un turno sin horario válido o con inicio y fin iguales. Revisa el día '+day.getDate()+'.';
      intervals.push({start:+ff.ini,end:+ff.fin});
    }
  }
  intervals.sort(function(x,y){return x.start-y.start;});
  for(var i=0;i<intervals.length;i++){
    var t=intervals[i];
    if(i&&t.start<intervals[i-1].end)return 'Hay turnos que se solapan, incluso entre días consecutivos. Corrige sus horas antes de calcular.';
    if(vac.some(function(v){return t.start<v.end&&t.end>v.start;}))return 'Un día de vacaciones coincide con horas trabajadas, posiblemente de la noche anterior. Revisa ese día.';
  }
  return '';
}

var NOMBRES_CAT = {
  sin_arma:"Vigilante de Seguridad sin arma",
  con_arma:"Vigilante de Seguridad con arma",
  escolta:"Escolta Privado",
  explosivos:"Vigilante de Explosivos",
  fondos:"Vigilante de Transporte de Fondos",
  tr_explo:"Vigilante de Transporte de Explosivos",
  jefe_seguridad:"Jefe/a de seguridad",
  inspector:"Inspector/a de vigilancia, tráfico o servicios",
  auxiliar:"Auxiliar de servicios"
};
function nombreCat(k,esCond){
  return NOMBRES_CAT[k] + (esCond&&CATS[k].cBase ? " — Conductor" : "");
}
function fechaES(iso){
  if(!iso) return "—";
  var p=iso.split("-");
  return p[2]+"/"+p[1]+"/"+p[0];
}
function hoyLargo(){
  var M=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  var d=new Date();
  return d.getDate()+" de "+M[d.getMonth()]+" de "+d.getFullYear();
}
function sufijoArchivo(){
  var d=new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
}

/* Lee el bloque de resultados tal y como se ve en pantalla */
function leerResultado(idContenedor){
  var cont=document.getElementById(idContenedor);
  var top=cont.querySelector(".res-top");
  var bloques=[], actual=null;
  Array.prototype.forEach.call(top.children,function(el){
    if(el.style.display==="none") return;
    if(el.classList.contains("res-section-label")){
      actual={titulo:el.textContent.trim(),
              color:el.classList.contains("red")?"rojo":(el.classList.contains("blue")?"azul":"verde"),
              filas:[]};
      bloques.push(actual);
    } else if(el.classList.contains("res-row")){
      var c=el.querySelector(".res-concept"), v=el.querySelector(".res-val");
      if(!c||!v) return;
      if(!actual){actual={titulo:"",color:"verde",filas:[]};bloques.push(actual);}
      actual.filas.push({c:c.textContent.trim(), v:v.textContent.trim(),
                         neg:v.className.indexOf("down")>=0, exento:v.className.indexOf("exento")>=0});
    } else if(el.classList.contains("bruto-row")){
      var lb=el.querySelector(".bruto-label"), vb=el.querySelector(".bruto-val");
      if(!lb||!vb) return;
      if(!actual){actual={titulo:"",color:"verde",filas:[]};bloques.push(actual);}
      actual.filas.push({c:lb.textContent.trim(), v:vb.textContent.trim(), total:true});
    }
  });
  return bloques;
}

var pdfLoading = null;
function cargarJsPDF(cb, onError){
  if(window.jspdf&&window.jspdf.jsPDF){cb();return;}
  if(!pdfLoading) pdfLoading=new Promise(function(resolve,reject){
    var s=document.createElement('script');s.src='vendor/jspdf.umd.min.js';
    s.onload=function(){resolve();};s.onerror=function(){s.remove();pdfLoading=null;reject(new Error('PDF no disponible'));};
    document.head.appendChild(s);
  });
  pdfLoading.then(cb).catch(function(){if(onError)onError();});
}
function exportarPDF(tipo,btn){
  if(window.VigilanteAuth)window.VigilanteAuth.require(function(){exportarPDFRegistrado(tipo,btn);});
}
function exportarPDFRegistrado(tipo,btn){
  var txt=btn.textContent;btn.disabled=true;btn.textContent='Preparando tu PDF…';
  function restore(){btn.disabled=false;btn.textContent=txt;}
  cargarJsPDF(function(){
    try{construirPDF(tipo);}catch(e){alert('No se ha podido generar el PDF. Inténtalo de nuevo.');}finally{restore();}
  },function(){restore();alert('No se ha podido cargar el generador de PDF. Comprueba tu conexión y vuelve a intentarlo.');});
}
function construirPDF(tipo){
  var cfg={
    nomina:{title:'Tu nómina mensual',cont:'resultado',netoId:'r-neto',netLabel:'NETO A COBRAR',archivo:'nomina'},
    paga:{title:'Tu paga extra',cont:'resultado-paga',netoId:'xr-neto',netLabel:'NETO DE LA PAGA',archivo:'paga-extra'},
    finiquito:{title:'Tu finiquito',cont:'resultado-finiquito',netoId:'fr-total-neto',netLabel:'TOTAL NETO',archivo:'finiquito'},
    baja:{title:'Tu prestación por baja (IT)',cont:'resultado-baja',netoId:'br-neto',netLabel:'NETO DE LA BAJA',archivo:'baja-it'}
  }[tipo];
  if(!cfg||!ctxPDF[tipo]){alert('Primero pulsa el botón de calcular.');return;}
  var doc=window.VigilantePDF.create({sponsor:window.VIGILANTE_PDF_SPONSOR||null,title:cfg.title,date:hoyLargo(),data:ctxPDF[tipo],netLabel:cfg.netLabel,
    net:document.getElementById(cfg.netoId).textContent,
    monthly:null,
    auxiliar:ctxPDF[tipo]["Convenio"]==='Servicios auxiliares',
    notes:tipo==='paga'?[el('x-notas').textContent]:tipo==='finiquito'?[document.getElementById('f-notas-calculo').textContent].concat(el('f-aviso-plazo').hidden?[]:[el('f-aviso-plazo').textContent]):tipo==='baja'?[C.esAuxiliar(bcatActual)?el('b-aux-limites').textContent:el('b-notas').textContent]:(C.esMando(catActual)||C.esAuxiliar(catActual))?[el('n-notas-mando').textContent]:null,
    projection:false,
    blocks:leerResultado(cfg.cont).map(function(b){return {title:b.titulo,rows:b.filas.map(function(f){return {label:f.c,value:f.v,total:f.total,negative:f.neg,exempt:f.exento};})};}),
    calendar:tipo==='nomina'&&ctxPDF.cuadrante?function(doc,y,M,A,W,C){return dibujarCuadrantePDF(doc,y,M,A,W,ctxPDF.cuadrante.anio,ctxPDF.cuadrante.mes,C);}:null
  });
  guardarOCompartir(doc,'calculo-'+cfg.archivo+'-'+sufijoArchivo()+'.pdf',tipo);
  return doc;
}

/* Dibuja el cuadrante del mes en la mitad superior de la hoja */
/* Cuadrante del PDF: calendario de casillas casi cuadradas a la izquierda y resumen del mes a la derecha. */
function dibujarCuadrantePDF(doc, y, MG, ancho, W, anio, mes, C){
  var t=totalesMes(anio,mes);
  /* Mismos colores que los botones de turno de la web: [fondo, texto] */
  var TONOS={morning:[[243,203,92],[80,58,8]],afternoon:[[38,115,81],[255,255,255]],night:[[62,72,137],[255,255,255]],
    day12:[[201,232,225],[24,91,78]],night12:[[41,57,84],[255,255,255]],split:[[123,75,160],[255,255,255]],
    custom:[[185,212,180],[33,62,51]],vac:[[214,232,248],[36,84,128]]};
  var ROJO=[176,52,42];
  function f(size,weight,color){doc.setFont('helvetica',weight);doc.setFontSize(size);doc.setTextColor(color[0],color[1],color[2]);}
  function hora(s){return Number(s.slice(0,2))+(s.slice(3)==='00'?'':s.slice(2));}
  function tramoTxt(tr){return hora(tr.i)+' a '+hora(tr.f==='00:00'?'24:00':tr.f)+(tr.i.slice(3)==='00'&&tr.f.slice(3)==='00'?' h':'');}
  var hh=function(n){return String(Math.round(n*100)/100).replace('.',',')+' h';};
  function dur(tramos){var m=0;tramos.forEach(function(x){var a=x.i.split(':'),b=x.f.split(':');m+=((b[0]*60+ +b[1])-(a[0]*60+ +a[1])+1440)%1440;});return m/60;}

  /* Mes a la derecha del título */
  f(12,'bold',C.ORO);doc.text(MESES_ES[mes]+' de '+anio,W-MG,y-7,{align:'right'});
  y-=1.4;

  var offset=(new Date(anio,mes,1).getDay()+6)%7,ultimo=new Date(anio,mes+1,0).getDate();
  var filas=Math.ceil((offset+ultimo)/7),gap=1.1;
  var panel=49,hueco=9,cw=(ancho-panel-hueco-gap*6)/7,ch=filas>=6?14.9:16;
  var top=y,tipos={},orden=[],turnos=0;

  ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].forEach(function(n,i){
    f(8,'bold',i>4?ROJO:C.MUT);doc.text(n,MG+i*(cw+gap)+cw/2,y+2.6,{align:'center'});
  });
  y+=5;

  for(var d=1;d<=ultimo;d++){
    var pos=offset+d-1,x=MG+(pos%7)*(cw+gap),yy=y+Math.floor(pos/7)*(ch+gap);
    var plus=diaConPlus(new Date(anio,mes,d)),dd=datosDia(anio,mes,d);
    var meta=window.VigilanteShifts?window.VigilanteShifts.metadata(anio,mes,d):null;
    var propio=!!(dd&&dd.tramos&&dd.tramos.length),tono=null;
    if(propio)tono=TONOS[meta&&TONOS[meta.tone]?meta.tone:'custom'];
    else if(dd&&dd.vac)tono=TONOS.vac;

    if(tono){doc.setFillColor.apply(doc,tono[0]);doc.roundedRect(x,yy,cw,ch,1.6,1.6,'F');}
    else{
      if(plus){doc.setFillColor(252,243,240);doc.setDrawColor(240,214,208);}else{doc.setFillColor(250,251,249);doc.setDrawColor.apply(doc,C.LIN);}
      doc.setLineWidth(.25);doc.roundedRect(x,yy,cw,ch,1.6,1.6,'FD');
    }
    /* Número: en rojo si lleva plus de fin de semana o festivo, como en un calendario de pared */
    if(tono){doc.setFillColor(255,255,255);doc.roundedRect(x+1,yy+1,5.4,4.3,1,1,'F');}
    f(8.2,'bold',plus?ROJO:tono?C.TXT:C.MUT);doc.text(String(d),x+3.7,yy+4.15,{align:'center'});

    var cx=x+cw/2;
    if(propio){
      turnos++;
      var id=meta?meta.tone:'custom',codigo=meta&&id!=='custom'?meta.code:hh(dur(dd.tramos));
      var firma=id==='custom'||id==='split'?id:id+dd.tramos.map(tramoTxt).join();
      if(!tipos[firma]){tipos[firma]={n:0,codigo:id==='custom'?'···':meta.code,tono:tono,nombre:id==='custom'?'Otros turnos':id==='split'?'Partido':meta.name.split(' · ')[0],horario:id==='custom'||id==='split'?'':dd.tramos.map(tramoTxt).join(' y ')};orden.push(firma);}
      tipos[firma].n++;
      if(dd.tramos.length===1){
        f(11,'bold',tono[1]);doc.text(codigo,cx,yy+ch*.65,{align:'center'});
        f(7,'normal',tono[1]);doc.text(tramoTxt(dd.tramos[0]),cx,yy+ch*.87,{align:'center'});
      }else{
        f(7.5,'bold',tono[1]);doc.text(codigo,x+cw-1.6,yy+4.1,{align:'right'});
        f(7,'normal',tono[1]);
        if(dd.tramos.length===2)dd.tramos.forEach(function(tr,i){doc.text(tramoTxt(tr),cx,yy+ch*(.62+.24*i),{align:'center'});});
        else doc.text(dd.tramos.length+' tramos',cx,yy+ch*.75,{align:'center'});
      }
    }else if(dd&&dd.vac){f(7,'bold',tono[1]);doc.text('Vacaciones',cx,yy+ch*.75,{align:'center'});}
    else if(dd&&dd.libre){f(7,'normal',C.MUT);doc.text('Libre',cx,yy+ch*.75,{align:'center'});}
    else if(meta&&meta.continuation){f(6.8,'normal',C.MUT);doc.text('Saliente',cx,yy+ch*.75,{align:'center'});}
  }
  var fin=y+filas*(ch+gap)-gap;

  /* Panel del mes, a la derecha */
  var px=MG+ancho-panel,py=top;
  doc.setFillColor.apply(doc,C.ORObg);doc.roundedRect(px,py,panel,19,2.5,2.5,'F');
  f(23,'bold',C.ORO);doc.text(hh(t.horas),px+panel/2,py+10.2,{align:'center'});
  f(8.5,'normal',C.TXT2);doc.text(t.diasVac?'trabajo y vacaciones':'trabajadas este mes',px+panel/2,py+15.4,{align:'center'});
  py+=25;
  var datos=[['Días trabajados',String(turnos)],['Horas de noche',hh(t.noct)],['Finde y festivo',hh(t.plus)]];
  if(t.diasVac)datos.push(['Vacaciones',t.diasVac+(t.diasVac===1?' día':' días')]);
  datos.forEach(function(it){
    f(9,'normal',C.TXT2);doc.text(it[0],px,py);f(9,'bold',C.TXT);doc.text(it[1],px+panel,py,{align:'right'});
    doc.setDrawColor.apply(doc,C.LIN);doc.setLineWidth(.25);doc.line(px,py+1.9,px+panel,py+1.9);py+=6;
  });
  if(orden.length){
    py+=3;f(9.5,'bold',C.ORO);doc.text('Tus turnos',px,py);py+=2.6;
    var libre=fin-py,alto=Math.min(9,libre/orden.length);
    orden.forEach(function(k){
      var q=tipos[k],h=Math.min(6.6,alto-1);
      doc.setFillColor.apply(doc,q.tono[0]);doc.roundedRect(px,py,10,h,1.2,1.2,'F');
      f(8,'bold',q.tono[1]);doc.text(q.codigo,px+5,py+h/2+1,{align:'center'});
      f(8.5,'bold',C.TXT);doc.text(q.nombre,px+12.5,py+h/2+(q.horario&&h>5?-.3:1));
      if(q.horario&&h>5){f(7,'normal',C.MUT);doc.text(q.horario,px+12.5,py+h/2+2.7);}
      f(9,'bold',C.TXT);doc.text('× '+q.n,px+panel,py+h/2+1,{align:'right'});
      py+=alto;
    });
  }
  f(7,'normal',C.MUT);
  doc.text('En rojo, días con plus de fin de semana o festivo. Cada turno sale el día en que empieza.',MG,fin+4.2);
  return fin+13;
}

/* Comparte el PDF por el panel nativo del móvil (WhatsApp, Mail, Guardar...)
   si el navegador lo permite; si no, lo descarga directamente. */
function guardarOCompartir(doc, filename, tipo){
  var blob;
  try{ blob=doc.output("blob"); }
  catch(e){ doc.save(filename); return; }

  var file=null;
  try{ file=new File([blob],filename,{type:"application/pdf"}); }catch(e){ file=null; }

  /* En móvil/tablet abrimos el panel de compartir; en ordenador descargamos directamente */
  var esTactil=false;
  try{
    esTactil = (navigator.maxTouchPoints||0)>0 &&
               window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  }catch(e){ esTactil=false; }

  var puedeCompartir=false;
  try{puedeCompartir=esTactil&&file&&typeof navigator.share==='function'&&navigator.canShare&&navigator.canShare({files:[file]});}catch(e){}
  if(puedeCompartir){
    try{Promise.resolve(navigator.share({files:[file], title:filename})).then(function(){
      window.VigilanteAnalytics?.track('pdf_export',{method:'Share'});
    }).catch(function(err){
      if(err && err.name==="AbortError") return; // el usuario ha cancelado, no hacemos nada más
      descargarBlobDirecto(blob,filename,tipo);
    });}catch(e){descargarBlobDirecto(blob,filename,tipo);}
  } else {
    descargarBlobDirecto(blob,filename,tipo);
  }
}

function descargarBlobDirecto(blob, filename, tipo){
  var url=URL.createObjectURL(blob);
  var a=document.createElement("a");
  a.href=url; a.download=filename;
  document.body.appendChild(a); a.click();
  setTimeout(function(){ a.remove(); URL.revokeObjectURL(url); },10000);
  window.VigilanteAnalytics?.track('pdf_export',{method:'Download'});
}

/* ══════════════════════════════════════════════════════════
   CUADRANTE MENSUAL
   Calcula totales y los vuelca a los campos de horas.
   No toca el motor de nómina: solo lo alimenta.
   ══════════════════════════════════════════════════════════ */
var CUAD = {};                 // { "2026-09": { "1": {tramos:[...], vac:bool, fest:bool, nofest:bool} } }
                               // fest: festivo autonómico o local marcado a mano.
                               // nofest: sábado, domingo o festivo nacional que el usuario quita.
var calAnio, calMes;           // mes visible (mes 0-11)
var dlgClave = null;           // "2026-09|1" del día que se está editando
var dlgReturnFocus = null;
var MODO_HORAS = "manual";

var MESES_ES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

/* ── Festivos nacionales (Viernes Santo calculado con el algoritmo de Pascua) ── */
function domingoPascua(a){
  var A=a%19, B=Math.floor(a/100), C=a%100, D=Math.floor(B/4), E=B%4;
  var F=Math.floor((B+8)/25), G=Math.floor((B-F+1)/3), H=(19*A+B-D-G+15)%30;
  var I=Math.floor(C/4), K=C%4, L=(32+2*E+2*I-H-K)%7;
  var M=Math.floor((A+11*H+22*L)/451);
  var mes=Math.floor((H+L-7*M+114)/31), dia=((H+L-7*M+114)%31)+1;
  return new Date(a,mes-1,dia);
}
function festivosNacionales(a){
  var f={};
  [[0,1],[0,6],[4,1],[7,15],[9,12],[10,1],[11,6],[11,8],[11,25]].forEach(function(p){
    f[p[0]+"-"+p[1]]=true;
  });
  var vs=new Date(domingoPascua(a).getTime()-2*864e5);   // Viernes Santo
  f[vs.getMonth()+"-"+vs.getDate()]=true;
  return f;
}
var CACHE_FEST={};
function esFestivoNacional(d){
  var a=d.getFullYear();
  if(!CACHE_FEST[a]) CACHE_FEST[a]=festivosNacionales(a);
  return !!CACHE_FEST[a][d.getMonth()+"-"+d.getDate()];
}

/* ── Acceso a datos ── */
function claveMes(a,m){ return a+"-"+String(m+1).padStart(2,"0"); }
function datosDia(a,m,d){
  var mm=CUAD[claveMes(a,m)];
  return (mm&&mm[d])?mm[d]:null;
}
function guardarCuad(){
  invalidarCalculo('nomina');
  if(window.VigilanteShifts)window.VigilanteShifts.calendarSaved();
  try{ localStorage.setItem("cuadrante_vigilante",JSON.stringify(CUAD)); }catch(e){}
}
function cargarCuad(){
  try{
    var parsed=window.VigilanteSecurity.calendar(localStorage.getItem("cuadrante_vigilante"));CUAD=parsed.data;
    if(parsed.rejected){
      var notice=document.getElementById('calendar-warning');
      notice.hidden=false;notice.textContent='Se han descartado datos de turnos no válidos. Revisa tu cuadrante antes de calcular.';
    }
  }catch(e){ CUAD=Object.create(null); }
}

/* ── Sábados, domingos y festivos nacionales cuentan solos para el plus ── */
function festivoAutomatico(fecha){
  var dow=fecha.getDay();                    // 0 domingo, 6 sábado
  return dow===0||dow===6||esFestivoNacional(fecha);
}
/* ── ¿Este día concreto genera plus de fin de semana / festivo? ──
   Los automáticos cuentan salvo que el usuario los quite; los demás, si los marca. */
function diaConPlus(fecha){
  var dd=datosDia(fecha.getFullYear(),fecha.getMonth(),fecha.getDate());
  return festivoAutomatico(fecha)?!(dd&&dd.nofest):!!(dd&&dd.fest);
}

/* ── Trocea un tramo en minutos y los reparte por día natural y franja ──
   conPlus decide qué días llevan plus (por defecto, lo guardado en el cuadrante). */
function trocearTramo(inicio, fin, conPlus){
  conPlus=conPlus||diaConPlus;
  var res={total:0,noct:0,plus:0};
  var cur=new Date(inicio.getTime()), FIN=fin.getTime();
  var guardia=0;
  while(cur.getTime()<FIN && guardia++<400){
    var h=cur.getHours();
    // siguiente frontera relevante: 06:00, 22:00 o medianoche
    var lim=new Date(cur.getFullYear(),cur.getMonth(),cur.getDate(), h<6?6:(h<22?22:24), 0, 0, 0);
    var next=Math.min(FIN, lim.getTime());
    var mins=(next-cur.getTime())/60000;
    if(mins>0){
      res.total+=mins;
      if(h<6||h>=22) res.noct+=mins;
      if(conPlus(cur)) res.plus+=mins;
    }
    cur=new Date(next);
  }
  return res;
}

/* ── Convierte {i:"22:00", f:"06:00"} del día d en fechas reales ── */
function tramoAFechas(a,m,d,t){
  if(!t||!window.VigilanteSecurity.validTime(t.i)||!window.VigilanteSecurity.validTime(t.f)) return null;
  if(t.i===t.f)return null;
  var pi=t.i.split(":"), pf=t.f.split(":");
  var ini=new Date(a,m,d,parseInt(pi[0],10),parseInt(pi[1],10),0,0);
  var fin=new Date(a,m,d,parseInt(pf[0],10),parseInt(pf[1],10),0,0);
  if(fin.getTime()<=ini.getTime()) fin=new Date(a,m,d+1,parseInt(pf[0],10),parseInt(pf[1],10),0,0);  // cruza medianoche
  return {ini:ini,fin:fin};
}

/* ── Totales del mes visible ── */
function horasDiaVacaciones(){
  return (jornActual==='parcial'?(parseFloat(document.getElementById('hPactadas').value)||0):162)/31;
}
/* hasta: último día que cuenta (el finiquito para en el último día de trabajo). */
function totalesMes(a,m,hasta,cat){
  var t={horas:0,horasTrabajadas:0,noct:0,plus:0,diasTrab:0,diasVac:0,diasLibres:0};
  var inicio=new Date(a,m,1),fin=new Date(a,m+1,1),ultimo=Math.min(hasta||31,new Date(a,m+1,0).getDate()),trabajados=new Set();
  // Include the previous evening; clip both sides to the actual calendar month.
  for(var d=0;d<=ultimo;d++){
    var fecha=new Date(a,m,d),dd=datosDia(fecha.getFullYear(),fecha.getMonth(),fecha.getDate());
    var jornada=(dd&&dd.tramos||[]).map(function(tr){return tramoAFechas(fecha.getFullYear(),fecha.getMonth(),fecha.getDate(),tr);}).filter(Boolean);
    var completa=jornada.reduce(function(r,ff){var p=trocearTramo(ff.ini,ff.fin);r.total+=p.total;r.noct+=p.noct;return r;},{total:0,noct:0});
    var noctPagable=VigilanteRules.nightPremium(completa.total,completa.noct);
    jornada.forEach(function(ff){
      var ini=new Date(Math.max(inicio.getTime(),ff.ini.getTime())),lim=new Date(Math.min(fin.getTime(),ff.fin.getTime()));
      if(ini>=lim)return;
      var r=trocearTramo(ini,lim);t.horasTrabajadas+=r.total;t.noct+=!C.esAuxiliar(cat||catActual)&&completa.noct>=240?noctPagable*r.total/completa.total:r.noct;t.plus+=r.plus;
      var dia=new Date(ini.getFullYear(),ini.getMonth(),ini.getDate());
      while(dia<lim){trabajados.add(dia.getDate());dia=new Date(a,m,dia.getDate()+1);}
    });
  }
  for(var d=1;d<=ultimo;d++){
    var dd=datosDia(a,m,d);
    if(trabajados.has(d))t.diasTrab++;
    else if(dd&&dd.vac)t.diasVac++;
    else t.diasLibres++;
  }
  t.horasTrabajadas=Math.round(t.horasTrabajadas/60*100)/100;
  t.horas=Math.round((t.horasTrabajadas+t.diasVac*horasDiaVacaciones())*100)/100;
  t.noct=Math.round(t.noct/60*100)/100;t.plus=Math.round(t.plus/60*100)/100;
  return t;
}

/* Horas del día natural, incluida la continuación de la noche anterior. */
function tramosDelDia(a,m,d){
  var inicio=new Date(a,m,d),fin=new Date(a,m,d+1),tramos=[];
  [new Date(a,m,d-1),inicio].forEach(function(fecha){
    var dd=datosDia(fecha.getFullYear(),fecha.getMonth(),fecha.getDate());
    (dd&&dd.tramos||[]).forEach(function(tr){
      var ff=tramoAFechas(fecha.getFullYear(),fecha.getMonth(),fecha.getDate(),tr);
      if(!ff||ff.ini>=fin||ff.fin<=inicio)return;
      tramos.push({ini:new Date(Math.max(+inicio,+ff.ini)),fin:new Date(Math.min(+fin,+ff.fin)),continua:ff.ini<inicio});
    });
  });
  return tramos.sort(function(x,y){return x.ini-y.ini;});
}

/* ── Resumen compacto de un día para la celda y el PDF ── */
function resumenDia(a,m,d){
  var dd=datosDia(a,m,d),tramos=tramosDelDia(a,m,d);
  if(tramos.length){
    var mins=tramos.reduce(function(total,tr){return total+(tr.fin-tr.ini)/60000;},0);
    var hora=function(fecha){return +fecha===+new Date(a,m,d+1)?'24:00':String(fecha.getHours()).padStart(2,'0')+':'+String(fecha.getMinutes()).padStart(2,'0');};
    var lineas=tramos.length===1?[hora(tramos[0].ini),hora(tramos[0].fin)]:[tramos.length+' tramos'];
    return {tipo:'trab',lineas:lineas,horas:Math.round(mins/60*100)/100,continua:tramos.some(function(tr){return tr.continua;})};
  }
  if(dd&&dd.vac) return {tipo:"vac", lineas:["V"], horas:horasDiaVacaciones()};
  if(dd&&dd.libre)return {tipo:'libre',lineas:[],horas:0};
  return null;
}

/* ── Meses con tablas: de enero del primer año a diciembre del último ── */
var ANIOS_CUADRANTE=window.VigilanteCalc.ANIOS;
function mesConTablas(a,m){return a*12+m>=ANIOS_CUADRANTE[0]*12&&a*12+m<=ANIOS_CUADRANTE[ANIOS_CUADRANTE.length-1]*12+11;}
function moverMes(paso){
  var n=calAnio*12+calMes+paso;
  if(!mesConTablas(Math.floor(n/12),n%12))return;
  calAnio=Math.floor(n/12);calMes=n%12;pintarCalendario();
}
function pintarLimitesCalendario(){
  var primero=!mesConTablas(calAnio,calMes-1),ultimo=!mesConTablas(calAnio,calMes+1),nota=document.getElementById("cal-limite");
  document.getElementById("cal-prev").disabled=primero;
  document.getElementById("cal-next").disabled=ultimo;
  nota.hidden=!primero&&!ultimo;
  nota.textContent=primero?"El cuadrante empieza en enero de "+ANIOS_CUADRANTE[0]+": antes se aplicaban otras tablas.":
    ultimo?"El cuadrante llega hasta diciembre de "+ANIOS_CUADRANTE[ANIOS_CUADRANTE.length-1]+": son las últimas tablas que tiene la calculadora.":"";
}
/* ── Pintado del calendario ── */
function pintarCalendario(){
  invalidarCalculo('nomina');
  var grid=document.getElementById("cal-grid");
  if(!grid) return;
  document.getElementById("cal-titulo").textContent=MESES_ES[calMes]+" "+calAnio;
  pintarLimitesCalendario();
  var primero=new Date(calAnio,calMes,1);
  var offset=(primero.getDay()+6)%7;              // lunes = 0
  var ultimo=new Date(calAnio,calMes+1,0).getDate();
  var hoy=new Date();
  var h="";
  for(var i=0;i<offset;i++) h+='<div class="cal-cell vacio"></div>';
  for(var d=1; d<=ultimo; d++){
    var fecha=new Date(calAnio,calMes,d);
    var r=resumenDia(calAnio,calMes,d);
    var cls="cal-cell";
    if(diaConPlus(fecha)) cls+=" finde";
    if(r&&r.tipo==="trab") cls+=" trab";
    else if(r&&r.tipo==="vac") cls+=" vac";
    if(fecha.toDateString()===hoy.toDateString()) cls+=" hoy";
    h+='<button type="button" class="'+cls+'" data-dia="'+d+'"'+(r&&r.continua?' title="Incluye la continuación del turno del día anterior"':'')+'>';
    h+='<span class="cal-num">'+d+'</span>';
    if(r&&r.lineas&&r.lineas.length){
      h+='<span class="cal-tag">'+r.lineas.join('<br>')+'</span>';
    }
    if(r&&r.horas>0&&r.tipo==="trab") h+='<span class="cal-hrs">'+String(r.horas).replace(".",",")+'h</span>';
    h+='</button>';
  }
  grid.innerHTML=h;
  Array.prototype.forEach.call(grid.querySelectorAll(".cal-cell[data-dia]"),function(c){
    c.addEventListener("click",function(){
      var d=Number(c.dataset.dia);
      if(!window.VigilanteShifts||!window.VigilanteShifts.dayClick(d))abrirDialogo(d);
    });
  });
  if(window.VigilanteShifts)window.VigilanteShifts.renderCalendar(grid,calAnio,calMes);
  pintarResumen();
}

function pintarResumen(){
  var t=totalesMes(calAnio,calMes);
  var box=document.getElementById("cal-resumen");
  if(!box) return;
  if(t.horas===0&&t.diasTrab===0&&t.diasVac===0){
    box.innerHTML='<div class="cal-vacio-msg">Aún no has introducido ningún turno de este mes.</div>';
  } else {
    function fila(l,v,dest){ return '<div class="cal-res-row'+(dest?' destacada':'')+'"><span class="cal-res-lbl">'+l+'</span><span class="cal-res-val">'+v+'</span></div>'; }
    var hh=function(n){ return String(Math.round(n*100)/100).replace(".",",")+" h"; };
    box.innerHTML =
      fila("Días trabajados", t.diasTrab)+
      fila("Días libres", t.diasLibres)+
      (t.diasVac>0?fila("Días de vacaciones", t.diasVac):"")+
      fila("Horas nocturnas", hh(t.noct))+
      fila("Horas fin de semana / festivo", hh(t.plus))+
      fila("Horas totales del mes", hh(t.horas), true);
  }
  volcarTotales(t);
  actualizarComplementoVacaciones();
  if(C)actualizarDatosPuesto();
}

/* Vuelca los totales a los campos que ya usa el motor de nómina */
function volcarTotales(t){
  if(MODO_HORAS!=="cuadrante") return;
  document.getElementById("hTTotal").value = t.horasTrabajadas>0 ? t.horasTrabajadas : "";
  document.getElementById("hNoc").value    = t.noct>0  ? t.noct  : "";
  document.getElementById("hFest").value   = t.plus>0  ? t.plus  : "";
}

/* ── Diálogo de turnos ── */
function filaTramo(i,f){
  i=window.VigilanteSecurity.validTime(i)?i:'';
  f=window.VigilanteSecurity.validTime(f)?f:'';
  return '<div class="tramo">'+
    '<input type="time" class="t-ini" aria-label="Hora de entrada" value="'+(i||"")+'" step="300">'+
    '<span class="tramo-sep">a</span>'+
    '<input type="time" class="t-fin" aria-label="Hora de salida" value="'+(f||"")+'" step="300">'+
    '<button type="button" class="tramo-del" aria-label="Quitar tramo">×</button></div>';
}
function engancharBorrarTramo(){
  var cont=document.getElementById("dlg-tramos");
  Array.prototype.forEach.call(cont.querySelectorAll(".tramo-del"),function(b){
    b.onclick=function(){
      b.parentNode.parentNode.removeChild(b.parentNode);
      if(!cont.querySelector(".tramo")) cont.innerHTML=filaTramo("","");
      engancharBorrarTramo(); actualizarNotaDlg();
    };
  });
  Array.prototype.forEach.call(cont.querySelectorAll("input[type=time]"),function(inp){
    inp.onchange=actualizarNotaDlg;
  });
}
function actualizarNotaDlg(){
  if(!dlgClave) return;
  var p=dlgClave.split("|"), pm=p[0].split("-");
  var a=parseInt(pm[0],10), m=parseInt(pm[1],10)-1, d=parseInt(p[1],10);
  var tramos=leerTramosDlg();
  if(!tramos.length){ document.getElementById("dlg-nota").innerHTML=""; return; }
  var marcado=document.getElementById("dlg-fest").checked;
  var conPlus=function(f){return f.getFullYear()===a&&f.getMonth()===m&&f.getDate()===d?marcado:diaConPlus(f);};
  var tot=0,noc=0,plus=0;
  tramos.forEach(function(tr){
    var ff=tramoAFechas(a,m,d,tr);
    if(!ff) return;
    var r=trocearTramo(ff.ini,ff.fin,conPlus);
    tot+=r.total; noc+=r.noct; plus+=r.plus;
  });
  var hh=function(n){ return String(Math.round(n/60*100)/100).replace(".",","); };
  var txt="Total del día: <b>"+hh(tot)+" h</b>";
  if(noc>0)  txt+=" · "+hh(C.esAuxiliar(catActual)?noc:VigilanteRules.nightPremium(tot,noc))+" h con plus nocturno";
  if(plus>0) txt+=" · "+hh(plus)+" h con plus de fin de semana/festivo";
  document.getElementById("dlg-nota").innerHTML=txt;
}
function leerTramosDlg(){
  var out=[];
  Array.prototype.forEach.call(document.querySelectorAll("#dlg-tramos .tramo"),function(t){
    var i=t.querySelector(".t-ini").value, f=t.querySelector(".t-fin").value;
    if(out.length<24&&window.VigilanteSecurity.validTime(i)&&window.VigilanteSecurity.validTime(f)) out.push({i:i,f:f});
  });
  return out;
}

function abrirDialogo(d){
  dlgReturnFocus=document.activeElement;
  dlgClave=claveMes(calAnio,calMes)+"|"+d;
  var fecha=new Date(calAnio,calMes,d);
  var DOW=["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
  document.getElementById("dlg-titulo").textContent="Turnos del día "+d;
  var sub=DOW[fecha.getDay()]+", "+d+" de "+MESES_ES[calMes].toLowerCase()+" de "+calAnio;
  if(esFestivoNacional(fecha)) sub+="  ·  Festivo nacional";
  else if(fecha.getDay()===0||fecha.getDay()===6) sub+="  ·  Fin de semana";
  document.getElementById("dlg-subtitulo").textContent=sub;
  var continuacion=tramosDelDia(calAnio,calMes,d).filter(function(tr){return tr.continua;});
  var avisoContinuacion=document.getElementById('dlg-continuacion');
  avisoContinuacion.hidden=!continuacion.length;
  if(continuacion.length){
    var anterior=new Date(calAnio,calMes,d-1);
    avisoContinuacion.textContent='Este día incluye la continuación de un turno del '+anterior.getDate()+' de '+MESES_ES[anterior.getMonth()].toLowerCase()+'. Para cambiar esa parte, edita el día en que empezó el turno.';
  }

  var dd=datosDia(calAnio,calMes,d);
  var cont=document.getElementById("dlg-tramos");
  if(dd&&dd.tramos&&dd.tramos.length){
    cont.innerHTML=dd.tramos.map(function(t){return filaTramo(t.i,t.f);}).join("");
  } else {
    cont.innerHTML=filaTramo("","");
  }
  document.getElementById("dlg-vac").checked = !!(dd&&dd.vac);
  // Sábados, domingos y festivos nacionales salen activados; se pueden quitar.
  var auto=festivoAutomatico(fecha);
  document.getElementById("dlg-fest").checked = auto ? !(dd&&dd.nofest) : !!(dd&&dd.fest);
  document.getElementById("dlg-fest-label").textContent = esFestivoNacional(fecha) ? "Festivo nacional" : auto ? "Fin de semana" : "Día festivo";
  document.getElementById("dlg-fest-note").textContent = auto
    ? "Ya cuenta para el plus de fin de semana y festivos. Si lo quitas, este día se calcula como uno normal."
    : "Autonómico o local. Los nacionales, sábados y domingos ya salen activados.";
  engancharBorrarTramo(); actualizarNotaDlg();
  document.getElementById("dlg-overlay").classList.add("abierto");
  cont.querySelector('input').focus({preventScroll:true});
}
function cerrarDialogo(){
  document.getElementById("dlg-overlay").classList.remove("abierto");
  var d=dlgClave?Number(dlgClave.split('|')[1]):null;
  dlgClave=null;
  var target=document.querySelector('#cal-grid [data-dia="'+d+'"]')||dlgReturnFocus;
  if(target&&target.isConnected)target.focus({preventScroll:true});
  dlgReturnFocus=null;
}
function guardarDialogo(){
  if(document.getElementById("dlg-vac").checked){
    var clave=dlgClave;
    solicitarCuentaVacaciones(function(){
      if(clave&&dlgClave===clave) guardarDialogoRegistrado();
    });
    return;
  }
  guardarDialogoRegistrado();
}
function guardarDialogoRegistrado(){
  if(!dlgClave) return;
  var p=dlgClave.split("|"), mk=p[0], d=p[1];
  var tramos=leerTramosDlg();
  var vac=document.getElementById("dlg-vac").checked;
  var marcado=document.getElementById("dlg-fest").checked;
  var auto=festivoAutomatico(new Date(Number(mk.slice(0,4)),Number(mk.slice(5))-1,Number(d)));
  var dia={tramos:tramos,vac:vac,fest:!auto&&marcado,nofest:auto&&!marcado};
  var anterior=CUAD[mk]&&CUAD[mk][d];
  if(anterior&&anterior.turno&&tramos.length&&JSON.stringify(tramos)===JSON.stringify(anterior.tramos))dia.turno=anterior.turno;
  if(anterior&&anterior.libre&&!tramos.length&&!vac)dia.libre=true;
  var incompleto=Array.from(document.querySelectorAll('#dlg-tramos .tramo')).some(function(row){return !!row.querySelector('.t-ini').value!==!!row.querySelector('.t-fin').value;});
  if(incompleto){document.getElementById('dlg-nota').textContent='Completa el inicio y el final de cada tramo.';return;}
  var candidato=JSON.parse(JSON.stringify(CUAD));
  if(!candidato[mk])candidato[mk]={};
  candidato[mk][d]=dia;
  var conflicto=validarCuadrante(candidato,Number(mk.slice(0,4)),Number(mk.slice(5))-1);
  if(conflicto){document.getElementById('dlg-nota').textContent=conflicto;return;}
  if(!CUAD[mk]) CUAD[mk]={};
  if(!tramos.length&&!vac&&!dia.libre&&!dia.fest&&!dia.nofest){ delete CUAD[mk][d]; }
  else { CUAD[mk][d]=dia; }
  if(!Object.keys(CUAD[mk]).length) delete CUAD[mk];
  guardarCuad(); pintarCalendario(); cerrarDialogo();
}
function borrarDialogo(){
  if(!dlgClave) return;
  var p=dlgClave.split("|"), mk=p[0], d=p[1];
  if(CUAD[mk]){ delete CUAD[mk][d]; if(!Object.keys(CUAD[mk]).length) delete CUAD[mk]; }
  guardarCuad(); pintarCalendario(); cerrarDialogo();
}

/* ── Arranque del cuadrante ── */
(function initCuadrante(){
  function listo(){
    cargarCuad();
    var hoy=new Date(); calAnio=hoy.getFullYear(); calMes=hoy.getMonth();
    if(!mesConTablas(calAnio,calMes)){calMes=calAnio<ANIOS_CUADRANTE[0]?0:11;calAnio=window.VigilanteCalc.anioVigente(hoy);}

    var bm=document.getElementById("modo-manual"), bc=document.getElementById("modo-cuadrante");
    if(!bm||!bc) return;
    bm.addEventListener("click",function(){
      if(MODO_HORAS==='cuadrante'){
        trasladarNochesAManual();
        var trasladado=totalesMes(calAnio,calMes);
        document.getElementById('diasVac').value=trasladado.diasVac;
        document.getElementById('switchVac').checked=trasladado.diasVac>0&&cuentaVacacionesActiva;
        document.getElementById('vac-field').style.display=trasladado.diasVac>0&&cuentaVacacionesActiva?'block':'none';
      }
      invalidarCalculo('nomina');
      MODO_HORAS="manual";
      bm.classList.add("active"); bc.classList.remove("active");
      document.getElementById("campos-manual").style.display="block";
      document.getElementById("campos-cuadrante").style.display="none";
      actualizarComplementoVacaciones();
      actualizarNochesEspeciales();
    });
    bc.addEventListener("click",function(){
      MODO_HORAS="cuadrante";
      bc.classList.add("active"); bm.classList.remove("active");
      document.getElementById("campos-manual").style.display="none";
      document.getElementById("campos-cuadrante").style.display="block";
      pintarCalendario();
    });
    document.getElementById("cal-prev").addEventListener("click",function(){
      moverMes(-1);
    });
    document.getElementById("cal-next").addEventListener("click",function(){
      moverMes(1);
    });
    document.getElementById("dlg-add").addEventListener("click",function(){
      if(document.querySelectorAll('#dlg-tramos .tramo').length>=24){
        document.getElementById('dlg-nota').textContent='Puedes añadir hasta 24 tramos por día.';
        return;
      }
      document.getElementById("dlg-tramos").insertAdjacentHTML("beforeend",filaTramo("",""));
      engancharBorrarTramo();
    });
    document.getElementById("dlg-guardar").addEventListener("click",guardarDialogo);
    document.getElementById("dlg-borrar").addEventListener("click",borrarDialogo);
    document.getElementById("dlg-cancelar").addEventListener("click",cerrarDialogo);
    document.getElementById("dlg-overlay").addEventListener("click",function(e){
      if(e.target===this) cerrarDialogo();
    });
    document.getElementById('dlg-overlay').addEventListener('keydown',function(e){
      if(e.key==='Escape'){e.preventDefault();cerrarDialogo();return;}
      if(e.key!=='Tab')return;
      var controls=Array.from(this.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(function(n){return !n.closest('[hidden]');});
      var first=controls[0],last=controls[controls.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    document.getElementById("dlg-vac").addEventListener("change",function(){
      if(!this.checked){actualizarNotaDlg();return;}
      this.checked=false;
      var clave=dlgClave, control=this;
      solicitarCuentaVacaciones(function(){
        if(clave&&dlgClave===clave){control.checked=true;actualizarNotaDlg();}
      });
    });
    document.getElementById("dlg-fest").addEventListener("change",actualizarNotaDlg);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",listo);
  else listo();
})();

/* Tablas y motor de cálculo: calculator-engine.js */
var C=window.VigilanteCalc;
var CATS=C.CATS,JORNADA=C.JORNADA;
var catEf=C.catEf,tienePlusFestivo=C.tienePlusFestivo,calcAntig=C.calcAntig;
var calcularNomina=C.calcularNomina,calcularFiniquito=C.calcularFiniquito,calcularBaja=C.calcularBaja;




/* Los ocho puestos de la lista. «Con arma» no está: es un plus del vigilante. */
var PUESTOS=Object.keys(CATS).filter(function(c){return c!=="con_arma";});
var catActual="sin_arma", jornActual="completa";
var fcatActual="sin_arma", fjornActual="completa", bcatActual="sin_arma";
var cuentaVacacionesActiva=false;


// Con punto de miles siempre (1.407,01 €): en español, de serie, solo sale a partir de cinco cifras.
function fmt(n){return n.toLocaleString("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:"always"})+" €";}
function num(n){return String(Math.round(n*100)/100).replace(".",",");}


function valor(id){return document.getElementById(id).value;}
function numero(id){return Number(valor(id))||0;}
function el(id){return document.getElementById(id);}
/* Año de las tablas de cada calculadora: el del mes del cuadrante, el elegido al escribir las horas,
   el del último día de trabajo o el del primer día de baja. */
function anioNomina(){
  if(MODO_HORAS==='cuadrante')return calAnio;
  return C.esAuxiliar(catActual)?C.aniosDe(catActual)[0]:Number(valor('n-anio'));
}
function anioFecha(id){return VigilanteRules.validDate(valor(id))?Number(valor(id).slice(0,4)):C.anioVigente();}
/* Mes de la base de cotización de la baja: «de octubre de 2026». */
function mesBaseBaja(){
  var inicio=valor('b-inicio');if(!VigilanteRules.validDate(inicio))return 'del mes que toca';
  var m=VigilanteRules.sickLeaveBaseMonth(inicio);return 'de '+MESES_ES[m.mes].toLowerCase()+' de '+m.anio;
}
function anioVista(p){return p==='n'?anioNomina():anioFecha(p==='f'?'f-fin':'b-inicio');}
// Para mostrar importes: si no hay tablas de ese año, las más cercanas.
function anioMostrado(p,cat){
  var anios=C.aniosDe(cat);
  return Math.min(anios[anios.length-1],Math.max(anios[0],anioVista(p)));
}
function actualizarImportesCategorias(){
  [['n','btn'],['f','fbtn'],['b','bbtn']].forEach(function(v){
    PUESTOS.forEach(function(c){
      el(v[1]+'-'+c).querySelector('.cat-salary').textContent=fmt(C.mensualTablas(c,anioMostrado(v[0],c)))+' brutos/mes';
    });
  });
}
/* Art. 44.b: el plus es de quien trabaja la noche del 24 al 25 o del 31 al 1. Se suma si hay turno antes
   y después de medianoche (franja 22:00-06:00), en diciembre. Con solo una de las dos partes no se suma: se avisa. */
function detalleNochesEspeciales(a,m){
  if(m!==11&&m!==0)return [];
  var anio=m===11?a:a-1,out=[];
  [24,31].forEach(function(d){
    var ini=new Date(anio,11,d,22),medianoche=new Date(anio,11,d+1),fin=new Date(anio,11,d+1,6),antes=false,despues=false;
    [d-1,d,d+1].forEach(function(n){var fecha=new Date(anio,11,n),entry=datosDia(fecha.getFullYear(),fecha.getMonth(),fecha.getDate());
      (entry&&entry.tramos||[]).forEach(function(t){
        var f=tramoAFechas(fecha.getFullYear(),fecha.getMonth(),fecha.getDate(),t);
        if(!f)return;
        if(f.ini<medianoche&&f.fin>ini)antes=true;
        if(f.ini<fin&&f.fin>medianoche)despues=true;
      });
    });
    if(!antes&&!despues)return;
    // La madrugada del 1 de enero se trabaja en enero; el resto, en diciembre.
    var enEnero=d===31&&!antes;
    if((m===0)===enEnero)out.push({anio:anio,dia:d,completa:antes&&despues,antes:antes});
  });return out;
}
function nochesNavidadFormulario(){
  if(MODO_HORAS==='cuadrante')return detalleNochesEspeciales(calAnio,calMes).filter(function(n){return n.completa;}).map(function(n){return {anio:n.anio,dia:n.dia};});
  return [24,31].filter(function(d){return el('n-especial-'+d).checked;}).map(function(d){return {anio:anioNomina(),dia:d};});
}
function trasladarNochesAManual(){
  var noches=nochesNavidadFormulario();
  if(C.ANIOS.includes(calAnio))el('n-anio').value=String(calAnio);
  [24,31].forEach(function(d){el('n-especial-'+d).checked=noches.some(function(n){return n.dia===d;});});
}
// Al escribir las horas, Nochebuena y Nochevieja solo se preguntan en diciembre y enero, o al repasar una nómina de otro año.
function epocaNochesEspeciales(hoy){
  return [11,0].includes(hoy.getMonth())||(!C.esAuxiliar(catActual)&&anioNomina()<hoy.getFullYear())||[24,31].some(function(d){return el('n-especial-'+d).checked;});
}
var specialRenderKey='';
function actualizarNochesEspeciales(){
  var manual=MODO_HORAS!=='cuadrante',nights=manual?[]:detalleNochesEspeciales(calAnio,calMes);
  el('n-especial-card').hidden=manual?!epocaNochesEspeciales(new Date()):calMes!==11&&!nights.length;
  el('n-especial-manual').hidden=!manual;el('n-especial-calendario').hidden=manual;
  if(manual){
    document.querySelectorAll('.n-especial-de').forEach(function(n){n.textContent=' de '+anioNomina();});
    [24,31].forEach(function(d){el('n-especial-importe-'+d).textContent=fmt(C.importeNocheEspecial(anioNomina(),catActual))+' brutos';});
    el('n-especial-resumen').textContent='Actívala si tu turno pasó de la noche a la madrugada.'+(C.esAuxiliar(catActual)?' En jornada parcial, el importe se ajusta a tus horas.':'');
    return;
  }
  el('n-especial-resumen').textContent=nights.length?'Según tus turnos:':'Se añadirán solas cuando haya turnos en esas noches.';
  var key=JSON.stringify([catActual,calAnio,calMes,nights]);
  if(key===specialRenderKey)return;specialRenderKey=key;
  var box=el('n-especial-calendario');box.replaceChildren();
  nights.forEach(function(n){
    var row=document.createElement('div');row.className='special-night-choice';
    var title=document.createElement('p');title.className='field-label';
    var amount;try{amount=fmt(C.importeNocheEspecial(n.anio,catActual));}catch(_){amount='importe sin publicar';}
    title.textContent=(n.dia===24?'Nochebuena':'Nochevieja')+' '+n.anio+' · '+(n.completa?amount:'no sumada');row.append(title);
    if(!n.completa){
      var note=document.createElement('p');note.className='field-hint';
      note.textContent=(n.antes?'Saliste antes de medianoche':'Entraste ya de madrugada')+' y el plus es para quien trabaja la noche. Pregunta en tu empresa si también te lo paga ('+amount+').';
      row.append(note);
    }
    box.append(row);
  });
}
function showR(rid,lid,vid,lbl,val,cls){
  var row=el(rid);
  cls=cls||"up";
  if(val>0.005){
    row.style.display="flex";
    if(lid)el(lid).textContent=lbl;
    el(vid).textContent=(cls==="down"?"-":"+")+fmt(val);
    el(vid).className="res-val "+cls;
  } else {row.style.display="none";}
}
function mostrarError(boxId,resultId,tipo,mensaje){
  var box=el(boxId);box.textContent=mensaje;box.style.display='block';
  invalidarCalculo(tipo);
}
function ocultarError(boxId){el(boxId).style.display='none';}
function irAResultado(id){setTimeout(function(){el(id).scrollIntoView({behavior:"smooth",block:"nearest"});},60);}
function tras_calcular(tipo){
  cargarJsPDF(function(){});
  window.VigilanteInstall?.calculationCompleted();
  // Count successful calculations, not merely opening or switching a mode.
  var detalles={calculator_type:tipo};
  if(tipo==='nomina')detalles.calculation_mode=MODO_HORAS;
  window.VigilanteAnalytics?.track('calculation_complete',detalles);
}

/* ── Pestañas ── */
["nomina","finiquito","baja"].forEach(function(t){
  el("tab-"+t).addEventListener("click",function(){
    if(t!=="nomina"&&window.VigilanteAuth){window.VigilanteAuth.require(function(){mostrarVista(t);});return;}
    mostrarVista(t);
  });
});
function mostrarVista(t){
  ["nomina","finiquito","baja"].forEach(function(x){
    el("tab-"+x).classList.toggle("active",x===t);
    el("tab-"+x).setAttribute("aria-pressed",String(x===t));
    el("view-"+x).style.display=x===t?"block":"none";
  });
}

/* ── Controles compartidos ── */
function grupoCategorias(prefijo,vista,tarjetaCond,switchCond,alCambiar){
  PUESTOS.forEach(function(c){
    el(prefijo+"-"+c).addEventListener("click",function(){
      document.querySelectorAll("#"+vista+" .cat-btn").forEach(function(b){b.classList.remove("active");});
      el(prefijo+"-"+c).classList.add("active");
      var conConductor=!!CATS[c].cBase;
      el(tarjetaCond).style.display=conConductor?"block":"none";
      if(!conConductor)el(switchCond).checked=false;
      alCambiar(c);
      actualizarDatosPuesto();
      if(vista==='view-nomina'&&MODO_HORAS==='cuadrante')pintarCalendario();
      if(vista==='view-finiquito')actuFechas();
    });
  });
}
/* Un plus con su interruptor y, dentro, todo el mes u horas sueltas. */
function plusPorHoras(id,alCambiar){
  var si=el(id+"-si"),todo=el(id+"-todo"),sueltas=el(id+"-sueltas");
  function modo(porHoras){
    [[todo,!porHoras],[sueltas,porHoras]].forEach(function(b){b[0].classList.toggle("active",b[1]);b[0].setAttribute("aria-pressed",String(b[1]));});
    el(id+"-campo").hidden=!porHoras;
  }
  si.addEventListener("change",function(){el(id+"-detalle").hidden=!si.checked;if(alCambiar)alCambiar(si.checked);});
  todo.addEventListener("click",function(){modo(false);});
  sueltas.addEventListener("click",function(){modo(true);el(id+"-horas").focus();});
}
/* null: todo el mes. Si no, las horas escritas. */
function horasDelPlus(id,nombre){
  var sueltas=el(id+"-sueltas");
  if(!sueltas||!sueltas.classList.contains("active"))return null;
  if(!(numero(id+"-horas")>0))throw new RangeError("Escribe las horas "+nombre+" o elige «Todo el mes».");
  return numero(id+"-horas");
}
/* El arma no es un puesto, es un plus del vigilante. La de todo el mes se calcula con la fila «con arma» de las tablas. */
function conArma(id,cat){
  if(cat!=="sin_arma"||!el(id+"-si").checked)return {categoria:cat,horasArma:0};
  var horas=horasDelPlus(id,"con arma");
  return horas===null?{categoria:"con_arma",horasArma:0}:{categoria:cat,horasArma:horas};
}
function nombrePuesto(datos,conductor,detalle){
  return datos.horasArma?"Vigilante de Seguridad, con arma "+num(datos.horasArma)+" h"+detalle:nombreCat(datos.categoria,conductor);
}
function grupoJornada(prefijo,campo,alCambiar){
  var botones={completa:el(prefijo+"jorn-completa"),parcial:el(prefijo+"jorn-parcial"),dias:el(prefijo+"jorn-dias")};
  Object.keys(botones).forEach(function(tipo){
    if(!botones[tipo])return;
    botones[tipo].addEventListener("click",function(){
      Object.keys(botones).forEach(function(t){if(botones[t])botones[t].classList.toggle("active",t===tipo);});
      el(campo).style.display=tipo==="parcial"?"block":"none";alCambiar(tipo);
    });
  });
}
function grupoPagas(ids,activa,inactiva){
  ids.forEach(function(id){
    el(id).addEventListener("click",function(){
      this.classList.toggle("active");
      this.setAttribute("aria-pressed",String(this.classList.contains("active")));
      this.querySelector(".paga-sub").textContent=this.classList.contains("active")?activa:inactiva;
    });
  });
}

/* ══════════════════════════════════════════════════════════
   NÓMINA
   ══════════════════════════════════════════════════════════ */
function actualizarPlusesCategoria(){
  var conductor=el('switchCond').checked;
  var a=parseInt(valor('aniosAntiguedad'),10)||0, q=Math.floor(a/5);
  var anio=anioMostrado('n',catActual),cat=catEf(catActual,conductor,anio);
  el('badge-noc').textContent=C.requiereTarifaNocturna(catActual)?'Según acuerdo':'+'+cat.nocH.toFixed(2).replace('.',',')+' €/h';
  el('badge-fest').hidden=!tienePlusFestivo(catActual);
  el('badge-fest').textContent='+'+fmt(C.tarifaFestivo(catActual,anio))+'/h';
  el("hint-antiguedad").textContent=q<1
    ?"Cada 5 años cobras un quinquenio ("+fmt(calcAntig(5,catActual,conductor,anio))+"/mes)"
    :q+" quinquenio"+(q>1?"s":"")+" = +"+fmt(calcAntig(a,catActual,conductor,anio))+"/mes";
  if(C.esMando(catActual)&&a>=30)el('hint-antiguedad').textContent='Introduce el importe reconocido para conservar los trienios anteriores a 1997.';
}

/* Los mandos muestran únicamente los datos necesarios para su cálculo. El estado
   de cada calculadora es independiente y los complementos ocultos no se aplican. */
['n','f','b'].forEach(function(p){
  ['input','change'].forEach(function(event){el('view-'+({n:'nomina',f:'finiquito',b:'baja'}[p])).addEventListener(event,actualizarDatosPuesto);});
});
function actualizarDatosPuesto(){
  [{p:'n',c:catActual,s:'switchResponsable'},{p:'f',c:fcatActual,s:'switchResponsableF'},{p:'b',c:bcatActual}].forEach(function(v){
    var p=v.p,mando=C.esMando(v.c),aux=C.esAuxiliar(v.c);
    el(p+'-auxiliar-convenio').hidden=!aux;
    el(p+'-residencia-card').hidden=aux;el(p+'-residencia').disabled=aux;
    if(aux)el(p+'-residencia').checked=false;
    if(p!=='f')el(p==='n'?'aniosAntiguedad':'b-anios').closest('.card').hidden=aux;
    if(p!=='b'){var paga=el(p==='n'?'paga-mar':'fpaga-mar');paga.hidden=aux;paga.disabled=aux;if(aux){paga.classList.remove('active');paga.setAttribute('aria-pressed','false');paga.querySelector('.paga-sub').textContent=p==='n'?'inactiva':'no prorrateada';}}
    if(v.s){
      var input=el(v.s),card=input.closest('.card'),label=aux?'Soy responsable':'Soy responsable de equipo';
      card.querySelector('.switch-text').textContent=label;input.setAttribute('aria-label',label);
      card.querySelector('.switch-sub').textContent=aux?'Funciones de coordinación asignadas · 74,48 €/mes a jornada completa':'Plus del 10% del salario base';
      card.hidden=mando;input.disabled=mando;if(mando)input.checked=false;
    }
    var years=p==='n'?numero('aniosAntiguedad'):p==='b'?numero('b-anios'):VigilanteRules.validDate(valor('f-inicio'))&&VigilanteRules.validDate(valor('f-fin'))&&valor('f-fin')>=valor('f-inicio')?VigilanteRules.seniorityYears(valor('f-inicio'),valor('f-fin')):0;
    el(p+'-antig-reconocida-field').hidden=!mando||years<30;
    el(p+'-mando-card').hidden=(!mando&&!aux)||(p==='f'&&(!mando||years<30));
  });
  var auxF=C.esAuxiliar(fcatActual);
  el('f-media-sub').textContent=auxF?'Sube la indemnización':'Suben las vacaciones y la indemnización';
  el('f-media-porque').textContent=auxF?'El convenio de auxiliares paga las vacaciones pendientes sin esos pluses (artículo 29). La indemnización sí se calcula con lo que cobras de verdad.':'El convenio paga las vacaciones pendientes con esa media (artículo 57) y la indemnización se calcula con lo que cobras de verdad.';
  pistaVacaciones();
  el('card-puesto').hidden=catActual!=='sin_arma';
  el('f-arma-card').hidden=fcatActual!=='sin_arma';el('b-arma-card').hidden=bcatActual!=='sin_arma';
  ponerUltimoMes();
  var n=C.esMando(catActual),tarifaPactada=C.requiereTarifaNocturna(catActual),mes=MODO_HORAS==='cuadrante'?totalesMes(calAnio,calMes):null;
  var horas=mes?mes.horasTrabajadas:numero('hTTotal'),noche=mes?mes.noct:numero('hNoc'),vac=diasVacacionesMes();
  var parcial=jornActual==='parcial',hp=parcial?numero('hPactadas'):JORNADA;
  var adicional=horas+vac*hp/31>hp+.005,plus=el('switchPlus').checked&&numero('plusServicio')>0;
  el('n-grupo-field').hidden=!n||!parcial;
  el('hFest').closest('.field').hidden=n;el('hFest').disabled=n;
  el('n-tarifa-noche-field').hidden=!tarifaPactada||noche<=0;el('n-noche-nota').hidden=!tarifaPactada||noche<=0;
  el('n-media-vac-field').hidden=!n||vac<=0;el('n-media-nota').hidden=!n||vac<=0;
  el('n-paga-real-field').hidden=!n||!plus;
  el('n-tarifa-adicional-field').hidden=!n||!adicional||(!parcial&&!plus);
  el('n-adicional-nota').hidden=el('n-tarifa-adicional-field').hidden;
  el('n-pluses-mando').hidden=!n||((!tarifaPactada||noche<=0)&&vac<=0&&!plus&&(!adicional||!parcial));
  el('vac-plus-field').hidden=n||vac<=0;
  var plusCard=el('switchPlus').closest('.card');
  plusCard.querySelector('.switch-text').textContent=n?'Tengo un complemento pactado':C.esAuxiliar(catActual)?'Tengo un plus de servicio':'Tengo un plus de servicio especial';
  plusCard.querySelector('.switch-sub').textContent=n?'Importe de este mes, sin repetir residencia ni nocturnidad':'Metro, servicio especial...';
  el('hint-jornada').textContent=parcial?(n?'Mes completo según las horas de tu contrato. Las horas complementarias requieren su valor reconocido.':'Cobras en proporción a tus horas. Si haces más de las de tu contrato, son horas complementarias.'):'Cobras el sueldo del mes entero. Si pasas de 162 h, el exceso es hora extra.';
  var b=C.esMando(bcatActual)||C.esAuxiliar(bcatActual),auxB=C.esAuxiliar(bcatActual),tipo=valor('b-tipo');
  el('b-tipo').querySelector('[value="hospitalizacion"]').textContent=auxB?'Enfermedad común con hospitalización':'Hospitalización (100% hasta 40 días)';
  el('b-profesional-option').hidden=!b;el('b-profesional-option').disabled=!b;
  if(!b&&tipo==='profesional'){el('b-tipo').value='comun';tipo='comun';}
  el('b-tipo').querySelector('[value="laboral"]').textContent=b?'Accidente laboral':'Accidente laboral o enfermedad profesional';
  el('b-br-diaria-field').hidden=!b||!['laboral','profesional'].includes(tipo);
  el('b-hospital-dia-field').hidden=!b||auxB||tipo!=='hospitalizacion';
  el('b-sin-procesos-field').hidden=!b||auxB||['laboral','profesional'].includes(tipo)||numero('b-dias')<=90||valor('b-nbaja')!=='1';
  el('b-field-nbaja').style.display=auxB||['laboral','profesional'].includes(tipo)?'none':'block';
  el('b-baseManual').required=b;
  el('b-aux-notas').hidden=!auxB;
  document.querySelector('label[for="b-baseManual"]').textContent='Base de cotización '+mesBaseBaja()+' (€)'+(b?'':' · Opcional');
  el('b-baseManual').closest('.card').querySelector('details').hidden=b;
  el('b-anios').closest('.card').querySelector('.field-hint').textContent=b?'Se usa para el salario de convenio en accidente laboral':'Se usa para estimar tu base si no la escribes';
  el('n-anio-field').hidden=C.esAuxiliar(catActual);
  actualizarTextoAuxiliar();
  actualizarImportesCategorias();
  actualizarPlusesCategoria();
  actualizarNochesEspeciales();
}
function actualizarTextoAuxiliar(){
  var aux=C.esAuxiliar(catActual);
  var explanation=el('hNoc').closest('.field').querySelector('.explanation-content');
  if(!explanation.dataset.original)explanation.dataset.original=explanation.innerHTML;
  if(aux)explanation.textContent='Cuenta únicamente las horas efectivas entre las 22:00 y las 06:00, hasta la jornada ordinaria. Un turno de 02:00 a 10:00 tiene 4 horas nocturnas. Pueden coincidir con horas festivas.';
  else explanation.innerHTML=explanation.dataset.original;
  if(aux){
    el('switchPlus').closest('.card').querySelector('.switch-sub').textContent='Idiomas, aeropuerto, puesto… Suma los que ponga tu nómina';
  }
  var fest=el('hFest').closest('.field').querySelector('.explanation-content');
  if(!fest.dataset.original)fest.dataset.original=fest.innerHTML;
  if(aux)fest.textContent='Cuenta sábados, domingos y festivos oficiales del centro de trabajo. Si tu contrato es solo para esos días, este plus no se cobra: déjalo a 0.';
  else fest.innerHTML=fest.dataset.original;
}
function datosAuxiliar(p){
  if(p==='b')return {residencia:false,inicio:valor('b-inicio'),contrato:valor('b-contrato-mando'),diasCotizados:numero('b-dias-cotizados'),baseReguladoraDiaria:numero('b-br-diaria'),baseCPDiaria:numero('b-cp-diaria')};
  if(p==='f')return {residencia:false};
  return {residencia:false,anio:anioNomina(),contrato:valor('n-contrato-mando'),mediaPlusVac:null};
}
function datosPuesto(p,c){
  if(C.esAuxiliar(c))return datosAuxiliar(p);
  var data={residencia:el(p+'-residencia').checked};
  if(p==='n')data.anio=anioNomina();
  if(p==='b')data.inicio=valor('b-inicio');
  if(!C.esMando(c))return data;
  var nullable=function(id){return valor(id)===''?null:numero(id);};
  data.antiguedadReconocida=nullable(p+'-antig-reconocida');
  if(p!=='f')data.contrato=valor(p+'-contrato-mando');
  if(p==='n')Object.assign(data,{tarifaNocturna:nullable('n-tarifa-noche'),mediaPlusVac:nullable('n-media-vac'),pagaReconocida:nullable('n-paga-real'),tarifaAdicional:nullable('n-tarifa-adicional'),grupoCotizacion:valor('n-grupo-cotizacion')});
  if(p==='b')Object.assign(data,{diasCotizados:numero('b-dias-cotizados'),baseReguladoraDiaria:nullable('b-br-diaria'),baseCPDiaria:nullable('b-cp-diaria'),diaHospital:numero('b-hospital-dia'),sinProcesosPrevios:el('b-sin-procesos').checked});
  return data;
}
grupoCategorias("btn","view-nomina","card-cond","switchCond",function(c){catActual=c;actualizarPlusesCategoria();});
grupoJornada("","parcial-field",function(j){
  jornActual=j;
  el("hint-jornada").textContent={
    completa:"Cobras el sueldo del mes entero. Si pasas de 162 h, el exceso es hora extra.",
    parcial:"Cobras en proporción a tus horas. Si haces más de las de tu contrato, son horas complementarias."
  }[j];
  actualizarHintVac();
  actualizarDatosPuesto();
  if(MODO_HORAS==='cuadrante')pintarCalendario();
});
el('hPactadas').addEventListener('input',function(){actualizarHintVac();if(MODO_HORAS==='cuadrante')pintarCalendario();});
el('aniosAntiguedad').addEventListener('input',actualizarPlusesCategoria);
el('switchCond').addEventListener('change',actualizarPlusesCategoria);
el("switchPlus").addEventListener("change",function(){
  el("plus-servicio-field").style.display=this.checked?"block":"none";
});
grupoPagas(["paga-julio","paga-dic","paga-mar"],"activa","inactiva");

/* Pluses de servicio del convenio: arma, radioscopia y aeropuerto. Los de aeropuerto cuelgan del plus aeropuerto. */
var PLUSES={arma:["Arma","con arma"],radio:["Radioscopia","de radioscopia"],aero:["Aeropuerto","en el aeropuerto"],radioaero:["Radioscopia de aeropuerto","de radioscopia de aeropuerto"],filtro:["Filtro rotación","de filtro rotación"]};
var NOMBRE_PLUS={radio:"Plus de radioscopia",aero:"Plus aeropuerto",radioaero:"Plus de radioscopia de aeropuerto",filtro:"Plus filtro rotación"};
el("switchPuesto").addEventListener("change",function(){el("puesto-campos").hidden=!this.checked;});
Object.keys(PLUSES).forEach(function(k){plusPorHoras("p-"+k,k==="aero"?function(si){el("p-radioaero").hidden=el("p-filtro").hidden=!si;}:null);});
function plusesDeServicio(horasMes){
  var r={categoria:catActual,horasArma:0,horasPlus:{},texto:""},textos=[];
  if(catActual!=="sin_arma"||!el("switchPuesto").checked)return r;
  Object.keys(PLUSES).forEach(function(k){
    if(!el("p-"+k+"-si").checked||el("p-"+k).hidden)return;
    var enAeropuerto=k==="radioaero"||k==="filtro",tope=enAeropuerto?r.horasPlus.aero:horasMes,horas=horasDelPlus("p-"+k,PLUSES[k][1]);
    if(horas===null)horas=tope;
    if(horas>tope)throw new RangeError("Las horas "+PLUSES[k][1]+" no pueden ser más que las horas "+(enAeropuerto?"en el aeropuerto.":"totales."));
    if(k!=="arma")r.horasPlus[k]=horas;
    else if(horas===horasMes)r.categoria="con_arma";
    else r.horasArma=horas;
    textos.push(PLUSES[k][0].toLowerCase()+", "+(horas===horasMes?"todo el mes":num(horas)+" h"));
  });
  if(!textos.length)throw new RangeError("Marca qué plus tienes o apaga «Tengo un plus de servicio».");
  // Art. 43.f: la radioscopia básica es la de fuera de los aeropuertos.
  if(r.horasPlus.radio+r.horasPlus.aero>horasMes+.001)throw new RangeError("«Radioscopia» es la de fuera de los aeropuertos. Para la del aeropuerto, apágala y enciende «Radioscopia de aeropuerto».");
  r.texto=textos.join("; ");r.texto=r.texto.charAt(0).toUpperCase()+r.texto.slice(1);
  return r;
}

/* Vacaciones: función de la cuenta gratuita */
function solicitarCuentaVacaciones(action){
  if(window.VigilanteAuth)return window.VigilanteAuth.require(action);
  var notice=el('account-notice');
  if(notice)notice.textContent='El acceso a cuentas no está disponible. Para añadir vacaciones necesitas iniciar sesión.';
}
el("switchVac").addEventListener("change",function(){
  if(this.checked){
    this.checked=false;
    solicitarCuentaVacaciones(function(){
      el("switchVac").checked=true;
      el("vac-field").style.display="block";
      actualizarHintVac();
      el("diasVac").focus();
    });
    return;
  }
  el("vac-field").style.display="none";
  el("diasVac").value="";
  actualizarHintVac();
});
el("diasVac").addEventListener("input",actualizarHintVac);
function actualizarAccesoVacaciones(member){
  cuentaVacacionesActiva=member;
  ['vac-access-note','dlg-vac-access-note'].forEach(function(id){
    var note=el(id);
    if(note)note.textContent=member?'Incluido en tu cuenta':'Disponible con registro gratuito';
  });
  if(member){actualizarComplementoVacaciones();return;}
  el('switchVac').checked=false;
  el('vac-field').style.display='none';
  el('diasVac').value='';
  actualizarHintVac();
  if(ctxPDF.nomina&&ctxPDF.nomina['Vacaciones']&&ctxPDF.nomina['Vacaciones']!=='Ninguna'){
    ctxPDF.nomina=null;
    el('resultado').style.display='none';
  }
}
window.actualizarAccesoVacaciones=actualizarAccesoVacaciones;
function diasVacSolicitados(){
  if(MODO_HORAS==='cuadrante')return totalesMes(calAnio,calMes).diasVac;
  return el('switchVac').checked?numero('diasVac'):0;
}
function diasVacacionesMes(){return cuentaVacacionesActiva?diasVacSolicitados():0;}
function actualizarHintVac(){
  actualizarComplementoVacaciones();
  var d=numero("diasVac");
  el("hint-vac").textContent=d>0
    ?d+" día"+(d!==1?"s":"")+" × "+horasDiaVacaciones().toFixed(2).replace(".",",")+" h = "+num(d*horasDiaVacaciones())+" h que cuentan como trabajadas"
    :"Cada día de vacaciones cuenta como horas de tu jornada.";
}
function actualizarComplementoVacaciones(){
  var conVacaciones=MODO_HORAS==='manual'?el('switchVac').checked:totalesMes(calAnio,calMes).diasVac>0;
  el('vac-plus-field').hidden=!(cuentaVacacionesActiva&&conVacaciones);
}

el("btnCalc").addEventListener("click",function(){calcNomina();});
document.querySelectorAll('[data-pdf]').forEach(function(button){
  button.addEventListener('click',function(){exportarPDF(button.dataset.pdf,button);});
});

/* Motor de la nómina: no lee el DOM, para poder probarlo. */


function calcNomina(){
  if(diasVacSolicitados()>0&&!cuentaVacacionesActiva){
    ctxPDF.nomina=null;el('resultado').style.display='none';
    solicitarCuentaVacaciones(calcNominaRegistrado);
    return;
  }
  calcNominaRegistrado();
}
function calcNominaRegistrado(){
  ctxPDF.nomina=null;
  actualizarDatosPuesto();
  var fail=function(m){mostrarError('errorBox','resultado','nomina',m);};
  if(MODO_HORAS==='cuadrante'){
    var conflicto=validarCuadrante(CUAD,calAnio,calMes);
    if(conflicto){fail(conflicto);return;}
    volcarTotales(totalesMes(calAnio,calMes));
  }
  if(!window.VigilanteSecurity.validateInputs('view-nomina','errorBox','resultado')){invalidarCalculo('nomina');return;}
  var conductor=el("switchCond").checked;
  var mes=MODO_HORAS==='cuadrante'?totalesMes(calAnio,calMes):null;
  var datos={
    categoria:catActual,conductor:conductor,jornada:jornActual,horasContrato:numero('hPactadas'),
    contrato:'indefinido',responsable:!C.esMando(catActual)&&el('switchResponsable').checked,
    plusServicio:el('switchPlus').checked?numero('plusServicio'):0,anios:numero('aniosAntiguedad'),
    horas:mes?mes.horasTrabajadas:numero('hTTotal'),horasNoche:numero('hNoc'),horasFestivo:numero('hFest'),
    diasVac:diasVacacionesMes(),mediaPlusVac:0,diasMes:mes?new Date(calAnio,calMes+1,0).getDate():30,
    nochesNavidad:nochesNavidadFormulario(),
    pagas:document.querySelectorAll("#view-nomina .paga-btn.active").length,irpf:numero('irpf')
  };
  if(datos.jornada==='parcial'&&!(datos.horasContrato>0)){fail("Escribe las horas al mes que pone tu contrato.");return;}
  if(datos.jornada==='parcial'&&datos.horasContrato>=JORNADA){fail("A tiempo parcial, las horas de contrato deben ser menos de 162. Si haces 162, elige jornada completa.");return;}
  if(datos.horas<=0&&datos.diasVac<=0){fail(MODO_HORAS==='cuadrante'?"Añade tus turnos en el cuadrante para calcular.":"Escribe las horas que has trabajado este mes.");return;}
  if(datos.horasNoche>datos.horas){fail("Las horas nocturnas no pueden ser más que las horas totales.");return;}
  if(!mes&&datos.nochesNavidad.length&&datos.horasNoche<=0){fail('Has indicado una noche especial. Añade también sus horas en el campo de horas nocturnas.');return;}
  Object.assign(datos,datosPuesto('n',catActual));
  var pluses;try{pluses=plusesDeServicio(datos.horas);}catch(error){fail(error.message);return;}
  datos.categoria=pluses.categoria;datos.horasArma=pluses.horasArma;datos.horasPlus=pluses.horasPlus;
  if(C.esMando(catActual))datos.horasFestivo=0;
  if(datos.horasFestivo>datos.horas){fail("Las horas de fin de semana o festivo no pueden ser más que las horas totales.");return;}
  ocultarError('errorBox');
  var r;try{r=calcularNomina(datos);}catch(error){fail(error.message);return;}

  var suf=r.factor<1?" ("+num(r.hJor)+" h de "+num(r.hp)+" h)":(jornActual==='parcial'?" ("+num(r.hp)+" h de 162 h)":"");
  el("lbl-base").textContent="Salario base"+suf;
  el("lbl-pelig").textContent=r.armaHoras?"Plus peligrosidad — "+num(r.armaHoras)+" h con arma × "+fmt(r.armaTarifa):datos.horasArma?"Plus peligrosidad, mínimo del convenio"+suf:"Plus peligrosidad"+suf;
  el("r-base").textContent="+"+fmt(r.base);
  el("r-pelig").textContent="+"+fmt(r.pelig);
  showR("row-act","lbl-act","r-act","Plus de actividad"+suf,r.act);
  showR("row-escolta","lbl-escolta","r-escolta","Plus escolta"+suf,r.escolta);
  el("lbl-trans").textContent="Plus transporte"+suf;
  el("lbl-vest").textContent="Plus vestuario"+suf;
  el("r-trans").textContent="+"+fmt(r.trans);
  el("r-vest").textContent="+"+fmt(r.vest);
  el('r-pelig').closest('.res-row').style.display=r.pelig>0?'flex':'none';
  el('r-vest').closest('.res-row').style.display=r.vest>0?'flex':'none';
  el('r-trans').closest('.res-row').style.display=r.trans>0?'flex':'none';
  showR('row-aux-idiomas','lbl-aux-idiomas','r-aux-idiomas','Plus de idiomas',r.idiomas||0);
  showR('row-aux-aeropuerto','lbl-aux-aeropuerto','r-aux-aeropuerto','Plus aeroportuario',r.aeropuerto||0);
  showR('row-residencia','lbl-residencia','r-residencia','Residencia Ceuta / Melilla (25% del salario base)',r.residencia);
  showR("row-antig","lbl-antig","r-antig",C.esAuxiliar(catActual)?'Complemento personal':C.esMando(catActual)&&datos.anios>=30?'Antigüedad reconocida':"Antigüedad ("+r.quinquenios+" quinquenio"+(r.quinquenios!==1?"s":"")+")",r.antig);
  showR("row-responsable","lbl-responsable","r-responsable",C.esAuxiliar(catActual)?'Plus de responsable':'Plus de responsable de equipo (10% del salario base)',r.responsable);
  Object.keys(NOMBRE_PLUS).forEach(function(k){
    var p=r.porHora?r.porHora[k]:{importe:0};
    showR("row-p-"+k,"lbl-p-"+k,"r-p-"+k,NOMBRE_PLUS[k]+" — "+(p.importe?num(p.horas)+" h × "+fmt(p.tarifa)+(p.tope?", hasta el tope del convenio":""):""),p.importe);
    if(p.tope&&!p.importe){
      el("row-p-"+k).style.display="flex";el("lbl-p-"+k).textContent=NOMBRE_PLUS[k]+": con la radioscopia ya llegas al tope del convenio";el("r-p-"+k).textContent="+"+fmt(0);
    }
  });
  showR("row-plusserv","lbl-plusserv","r-plusserv",C.esMando(catActual)||C.esAuxiliar(catActual)?"Plus de servicio":"Plus de servicio especial",r.plusServicio);
  if(r.hVac>0){
    el("row-vacinfo").style.display="flex";
    el("lbl-vacinfo").textContent="Vacaciones: "+datos.diasVac+" día"+(datos.diasVac!==1?"s":"");
    el("r-vacinfo").textContent=num(r.hVac)+" h de jornada";
  } else el("row-vacinfo").style.display="none";
  showR("row-vacplus","lbl-vacplus","r-vacplus",((C.esMando(catActual)||C.esAuxiliar(catActual)||r.armaHoras||r.porHora.total>0)?'Promedio de pluses en vacaciones (':'Pluses de noches y festivos en vacaciones (')+datos.diasVac+" días)",r.vacPlus);
  showR("row-extra","lbl-extra","r-extra",(jornActual==="parcial"?"Horas complementarias — ":"Horas extra — ")+num(r.horasExtra)+" h × "+fmt(r.valorHora),r.extra);
  showR("row-noc","lbl-noc","r-noc","Plus nocturnidad — "+num(r.horasNochePagables===undefined?datos.horasNoche:r.horasNochePagables)+" h × "+fmt(r.nocheTarifa),r.noche);
  showR("row-fest","lbl-fest","r-fest","Plus fin de semana y festivos — "+num(datos.horasFestivo)+" h × "+fmt(C.tarifaFestivo(catActual,anioNomina())),r.fest);
  [24,31].forEach(function(d){var noche=r.detalleNavidad.find(function(n){return n.dia===d;}),id=d===24?'nochebuena':'nochevieja';showR('row-'+id,'lbl-'+id,'r-'+id,'Plus '+(d===24?'Nochebuena':'Nochevieja')+(noche?' '+noche.anio:''),noche?noche.importe:0);});
  showR("row-prorr","lbl-prorr","r-prorr",datos.pagas+" paga"+(datos.pagas!==1?"s":"")+" extra prorrateada"+(datos.pagas!==1?"s":""),r.prorrata);
  el("r-bruto").textContent=fmt(r.bruto);
  el("lbl-ss").textContent="Seguridad Social";
  el("r-ss").textContent="-"+fmt(r.ss);
  el('r-ss').title='Contingencias comunes '+fmt(r.cuotas.common)+' · MEI '+fmt(r.cuotas.mei)+' · Desempleo '+fmt(r.cuotas.unemployment)+' · Formación '+fmt(r.cuotas.training)+(r.cuotas.overtime?' · Horas extra '+fmt(r.cuotas.overtime):'');
  if(datos.irpf>0){el("row-irpf").style.display="flex";el("row-irpf0").style.display="none";el("lbl-irpf").textContent="Retención IRPF ("+num(datos.irpf)+"%)";el("r-irpf").textContent="-"+fmt(r.irpf);}
  else{el("row-irpf").style.display="none";el("row-irpf0").style.display="flex";}
  el("r-neto").textContent=fmt(r.neto);
  el("resultado").style.display="block";
  tras_calcular('nomina');
  ctxPDF.cuadrante=(MODO_HORAS==="cuadrante")?{anio:calAnio,mes:calMes}:null;
  ctxPDF.nomina={
    "Categoría":nombrePuesto(datos,conductor," este mes"),
    "Jornada":jornActual==='completa'?'Completa (mes entero)':'Parcial ('+num(r.hp)+' h/mes)',
    "Horas trabajadas":num(datos.horas)+" h"+(r.horasExtra>0?" ("+num(r.horasExtra)+" h "+(jornActual==='parcial'?'complementarias':'extra')+")":""),
    "Horas nocturnas":datos.horasNoche>0?num(datos.horasNoche)+" h":"Ninguna",
    "Horas fin de semana / festivo":r.festAplicable?(datos.horasFestivo>0?num(datos.horasFestivo)+" h":"Ninguna"):"Sin plus en esta categoría",
    "Vacaciones":datos.diasVac>0?datos.diasVac+" día"+(datos.diasVac!==1?"s":"")+" ("+num(r.hVac)+" h)":"Ninguna",
    "Antigüedad":datos.anios>0?datos.anios+" años ("+r.quinquenios+" quinquenio"+(r.quinquenios!==1?"s":"")+")":"Sin antigüedad",
    "Responsable de equipo":datos.responsable?"Sí":"No",
    "Pagas extra prorrateadas":datos.pagas>0?datos.pagas+" de "+C.numeroPagas(catActual):"Ninguna",
    "Retención IRPF":num(datos.irpf)+" %",
    "Tablas y cotizaciones":String(anioNomina())
  };
  if(pluses.texto)ctxPDF.nomina['Pluses de servicio']=pluses.texto;
  if(datos.residencia)ctxPDF.nomina['Residencia Ceuta / Melilla']='25 % del salario base, sin pagas extra';
  el('n-notas-mando').hidden=!C.esMando(catActual);
  if(r.detalleNavidad.length)ctxPDF.nomina['Noches especiales']=r.detalleNavidad.map(function(n){return (n.dia===24?'Nochebuena':'Nochevieja')+' '+n.anio+': '+fmt(n.importe);}).join('; ');
  if(C.esMando(catActual)){
    delete ctxPDF.nomina['Responsable de equipo'];
    ctxPDF.nomina['Antigüedad']=fmt(r.antig)+'/mes'+(datos.anios>=30?' · importe reconocido':'');
    el('n-notas-mando').textContent='Mes completo. Complementos e IRPF según tus datos.'+(datos.diasVac>0?' Pluses de vacaciones: '+(datos.mediaPlusVac===null?'no incluidos al no indicar el promedio.':fmt(datos.mediaPlusVac)+' de media mensual ÷ 31 × '+datos.diasVac+' días.'):'');
  }
  if(C.esAuxiliar(catActual)){
    delete ctxPDF.nomina['Antigüedad'];ctxPDF.nomina['Convenio']='Servicios auxiliares';
    ctxPDF.nomina['Responsable']=ctxPDF.nomina['Responsable de equipo'];delete ctxPDF.nomina['Responsable de equipo'];
    el('n-notas-mando').hidden=false;
    el('n-notas-mando').textContent='Mes completo según tu contrato. Nocturnidad: solo horas efectivas de 22:00 a 06:00, hasta la jornada ordinaria. Complementos e IRPF según tus datos. No incluye dietas, suplidos ni ayudas familiares.';
  }
  irAResultado("resultado");
}

/* ══════════════════════════════════════════════════════════
   FINIQUITO
   ══════════════════════════════════════════════════════════ */
grupoCategorias("fbtn","view-finiquito","card-condF","switchCondF",function(c){fcatActual=c;});
grupoJornada("f","f-parcial-field",function(j){fjornActual=j;pistaVacaciones();});
/* Los días de vacaciones no dependen de las horas (art. 57.1 y art. 12.4.d del Estatuto): solo cambia lo que vale cada uno. */
function pistaVacaciones(){
  var horas=numero("fhPactadas");
  el("f-vacas-pista").textContent=fjornActual==="parcial"
    ?"A jornada parcial generas los mismos días, unos 2,58 por mes. Cada uno se paga según tus "+(horas>0&&horas<JORNADA?num(horas)+" h.":"horas.")
    :"Generas unos 2,58 días por mes trabajado.";
}
plusPorHoras("f-arma");
/* Noches y festivos del último mes: salen del cuadrante, si ese mes tiene turnos, hasta que la persona los cambie. */
var ultimoMesAMano=false;
function ponerUltimoMes(){
  var si=el("switchUltimoMes").checked,mando=C.esMando(fcatActual),sf=valor("f-fin"),t=null,mes="";
  el("f-um-campos").hidden=!si;el("f-um-horas").hidden=mando;el("f-um-festivo-field").hidden=!C.tienePlusFestivo(fcatActual);
  if(!si)return;
  if(VigilanteRules.validDate(sf)){
    var a=Number(sf.slice(0,4)),m=Number(sf.slice(5,7))-1;mes=MESES_ES[m].toLowerCase();
    if(CUAD[claveMes(a,m)])t=totalesMes(a,m,Number(sf.slice(8,10)),fcatActual);
  }
  t=t&&(t.noct>0||t.plus>0)?t:null;
  if(!ultimoMesAMano)[["f-um-noche",t&&t.noct],["f-um-festivo",t&&t.plus]].forEach(function(v){
    var horas=v[1]?String(v[1]):"";
    if(el(v[0]).value!==horas){el(v[0]).value=horas;invalidarCalculo("finiquito");}
  });
  el("f-um-nota").textContent="El sueldo de esos días sale solo con la fecha. "+(mando?"No incluye noches, horas extra ni otros complementos."
    :t&&!ultimoMesAMano?"Las noches y los festivos son los de tu cuadrante de "+mes+"; puedes cambiarlos."
    :"Si te deben noches, festivos u horas extra, ponlas aquí.");
}
["f-um-noche","f-um-festivo"].forEach(function(id){el(id).addEventListener("input",function(){ultimoMesAMano=true;});});
el("switchMediaF").addEventListener("change",function(){el("f-media-field").style.display=this.checked?"block":"none";});
grupoPagas(["fpaga-julio","fpaga-dic","fpaga-mar"],"prorrateada","no prorrateada");
function textoDuracion(si,sf){
  var dias=VigilanteRules.days(si,sf);
  // Meses completos desde el inicio y días restantes, con el último día incluido.
  var a=new Date(si+'T00:00:00Z'),fin=new Date(sf+'T00:00:00Z');fin.setUTCDate(fin.getUTCDate()+1);
  function sumarMeses(n){var y=a.getUTCFullYear(),m=a.getUTCMonth()+n,ultimo=new Date(Date.UTC(y,m+1,0)).getUTCDate();return new Date(Date.UTC(y,m,Math.min(a.getUTCDate(),ultimo)));}
  var meses=0;while(sumarMeses(meses+1)<=fin)meses++;
  var resto=Math.round((fin-sumarMeses(meses))/864e5),anios=Math.floor(meses/12),partes=[];meses%=12;
  if(anios)partes.push(anios+" año"+(anios>1?"s":""));
  if(meses)partes.push(meses+" mes"+(meses>1?"es":""));
  if(resto)partes.push(resto+" día"+(resto>1?"s":""));
  var texto=partes.length>1?partes.slice(0,-1).join(", ")+" y "+partes[partes.length-1]:partes[0];
  return texto+" ("+dias+(dias===1?" día natural)":" días naturales)");
}
function actuFechas(){
  var si=valor("f-inicio"),sf=valor("f-fin");
  if(!VigilanteRules.validDate(si)||!VigilanteRules.validDate(sf)||sf<si)return;
  var q=C.esAuxiliar(fcatActual)?0:Math.floor(VigilanteRules.seniorityYears(si,sf)/5);
  el("f-hint-fechas").textContent=textoDuracion(si,sf)+(q>0?" · "+q+" quinquenio"+(q>1?"s":"")+" de antigüedad":"");
}
el("f-inicio").addEventListener("change",actuFechas);
el("f-fin").addEventListener("change",actuFechas);

/* «No he disfrutado vacaciones este año»: la calculadora pone los días generados. */
function fechaCorta(iso){return iso.slice(8,10)+"/"+iso.slice(5,7)+"/"+iso.slice(0,4);}
function actuVacAuto(){
  var auto=el("switchVacAuto").checked,campo=el("f-vacas"),nota=el("f-vac-auto-nota");
  campo.readOnly=auto;campo.classList.toggle("vac-auto-valor",auto);
  if(!auto){nota.hidden=true;nota.textContent="";return;}
  var v=C.vacacionesGeneradas(valor("f-inicio"),valor("f-fin"));
  nota.hidden=false;
  if(!v){campo.value="";nota.textContent="Escribe la fecha de inicio y el último día de trabajo y calculamos tus días.";return;}
  campo.value=String(v.dias);
  nota.textContent="Te corresponden "+num(v.dias)+" días: 31 días al año en proporción a los "+v.diasTrabajados+" días trabajados desde el "+fechaCorta(v.desde)+
    ". Si te quedan días de años anteriores, desactívalo y escribe el total.";
}
el("switchVacAuto").addEventListener("change",actuVacAuto);
el("f-inicio").addEventListener("change",actuVacAuto);
el("f-fin").addEventListener("change",actuVacAuto);
el("btnCalcFiniquito").addEventListener("click",function(){calcFiniquito();});





/* Qué parte del finiquito lleva la media de noches, festivos y otros pluses. */
function notaMedia(datos,r){
  var aux=C.esAuxiliar(datos.categoria),llevan=[];
  if(!datos.mediaVariables)return aux?'Va sin la media de noches, idiomas, puesto u otros pluses: si los cobras, sube la indemnización. '
    :'Va sin la media de noches, festivos y otros pluses: si los cobras, suben las vacaciones y la indemnización. ';
  if(!aux&&r.vacaciones>0)llevan.push('las vacaciones');
  if(r.indem>0)llevan.push('la indemnización');
  if(!llevan.length)return 'La media de tus pluses no cambia este cálculo: solo cuenta para '+(aux?'':'las vacaciones pendientes y ')+'la indemnización. ';
  var texto=llevan.join(' y ');
  return texto.charAt(0).toUpperCase()+texto.slice(1)+(llevan.length>1||!r.indem?' llevan ':' lleva ')+fmt(datos.mediaVariables)+' al mes de media de tus pluses. ';
}
function calcFiniquito(){
  if(window.VigilanteAuth){window.VigilanteAuth.require(calcFiniquitoRegistrado);return;}
  calcFiniquitoRegistrado();
}
function calcFiniquitoRegistrado(){
  ctxPDF.finiquito=null;
  actualizarDatosPuesto();
  var fail=function(m){mostrarError('f-errorBox','resultado-finiquito','finiquito',m);};
  if(!window.VigilanteSecurity.validateInputs('view-finiquito','f-errorBox','resultado-finiquito')){invalidarCalculo('finiquito');return;}
  var si=valor('f-inicio'),sf=valor('f-fin');
  if(!si||!sf){fail('Escribe la fecha de inicio y el último día de trabajo.');return;}
  if(!VigilanteRules.validDate(si)||!VigilanteRules.validDate(sf)||sf<si){fail('El último día de trabajo no puede ser anterior a la fecha de inicio.');return;}
  if(el('switchVacAuto').checked)actuVacAuto();
  var conductor=el('switchCondF').checked;
  var datos={
    categoria:fcatActual,conductor:conductor,jornada:fjornActual,horasContrato:numero('fhPactadas'),
    responsable:!C.esMando(fcatActual)&&el('switchResponsableF').checked,inicio:si,fin:sf,diasVac:numero('f-vacas'),
    prorrateadas:{julio:el('fpaga-julio').classList.contains('active'),navidad:el('fpaga-dic').classList.contains('active'),marzo:el('fpaga-mar').classList.contains('active')},
    motivo:valor('f-tipodespido'),irpf:numero('f-irpf'),ultimoMes:el('switchUltimoMes').checked,mediaVariables:el('switchMediaF').checked?numero('f-media'):0
  };
  if(datos.jornada==='parcial'&&!(datos.horasContrato>0&&datos.horasContrato<JORNADA)){fail('Escribe las horas al mes de tu contrato (menos de 162).');return;}
  if(el('switchMediaF').checked&&!(datos.mediaVariables>0)){fail('Escribe la media al mes de tus pluses o desactiva esa casilla.');return;}
  try{Object.assign(datos,conArma('f-arma',fcatActual));}catch(error){fail(error.message);return;}
  if(datos.ultimoMes&&!C.esMando(fcatActual))datos.ultimoMesHoras={noche:numero('f-um-noche'),festivo:C.tienePlusFestivo(fcatActual)?numero('f-um-festivo'):0,extra:numero('f-um-extra')};
  ocultarError('f-errorBox');
  Object.assign(datos,datosPuesto('f',fcatActual));
  var r;try{r=calcularFiniquito(datos);}catch(error){fail(error.message);return;}
  var sufRatio=datos.jornada==='parcial'?' ('+num(datos.horasContrato)+' h/mes)':'';
  var q=C.esAuxiliar(fcatActual)?0:Math.floor(r.aniosAnt/5);
  el('f-info-duracion').innerHTML='';
  el('f-info-duracion').append(Object.assign(document.createElement('strong'),{textContent:'Duración: '}),textoDuracion(si,sf)+(q>0?' · '+q+' quinquenio'+(q>1?'s':''):''));
  showR('frow-sueldo','flbl-sueldo','fr-sueldo','Sueldo de '+MESES_ES[Number(sf.slice(5,7))-1].toLowerCase()+' ('+r.diasMes+' día'+(r.diasMes===1?'':'s')+')'+sufRatio,r.sueldo);
  [['noche','Plus nocturnidad'],['festivo','Plus fin de semana y festivos'],['extra',datos.jornada==='parcial'?'Horas complementarias':'Horas extra']].forEach(function(v){
    var x=r.variables[v[0]];showR('frow-um-'+v[0],'flbl-um-'+v[0],'fr-um-'+v[0],v[1]+' — '+num(x.horas)+' h × '+fmt(x.tarifa),x.importe);
  });
  showR('frow-vacas','flbl-vacas','fr-vacas','Vacaciones no disfrutadas ('+num(datos.diasVac)+' días × '+fmt(r.valorDiaVac)+')'+sufRatio,r.vacaciones);
  showR('frow-julio','flbl-julio','fr-julio','Paga de julio ('+Math.round(r.pctJulio*100)+'% pendiente)',r.julio);
  showR('frow-navidad','flbl-navidad','fr-navidad','Paga de Navidad ('+Math.round(r.pctNavidad*100)+'% pendiente)',r.navidad);
  showR('frow-marzo','flbl-marzo','fr-marzo','Paga de marzo ('+Math.round(r.pctMarzo*100)+'% pendiente)',r.marzo);
  el('fr-liq-bruta').textContent=fmt(r.liqBruta);
  showR('frow-ss-liq','flbl-ss-liq','fr-ss-liq',r.sueldo>0?'Seguridad Social'+(r.vacaciones>0?' del sueldo y las vacaciones':' del sueldo'):'Seguridad Social de las vacaciones',Math.round((r.ssSueldo+r.ssVac)*100)/100,'down');
  showR('frow-irpf-liq','flbl-irpf-liq','fr-irpf-liq','Retención IRPF ('+num(datos.irpf)+'%)',r.irpfLiq,'down');
  el('fr-liq-neto').textContent=fmt(r.liqNeto);
  var etiquetas={temporal:'Fin de contrato temporal (12 días por año)',objetivo:'Despido objetivo (20 días por año, máx. 12 meses)',improcedente:'Despido improcedente (33 días por año, máx. 24 meses)'};
  var hayIndem=r.indem>0;
  el('frow-indem-label').style.display=hayIndem?'block':'none';
  showR('frow-indem','flbl-indem','fr-indem',(etiquetas[datos.motivo]||'Indemnización')+sufRatio,r.indem,'exento');
  showR('frow-irpf-indem','flbl-irpf-indem','fr-irpf-indem','Retención IRPF de la indemnización ('+num(datos.irpf)+'%)',r.irpfIndem,'down');
  var exento=el('f-exento-info');
  exento.style.display=hayIndem?'block':'none';
  exento.textContent=hayIndem?(datos.motivo==='temporal'
    ?'La indemnización por fin de contrato temporal paga IRPF, como el resto del finiquito. Se calcula sobre un salario anual de '+fmt(r.salarioAnual)+'.'
    :'La indemnización por despido no paga IRPF ni Seguridad Social dentro de los límites legales: te llega entera. Se calcula sobre un salario anual de '+fmt(r.salarioAnual)+'.'):'';
  el('fr-total-neto').textContent=fmt(r.total);
  el('f-notas-calculo').textContent=(datos.ultimoMes?(r.variables.total>0?'':'El sueldo del último mes va sin noches, festivos ni horas extra. '):'No incluye el sueldo de los días trabajados del último mes ni horas extra. ')+notaMedia(datos,r)+'Compáralo siempre con el documento de tu empresa.'+(r.marzo>0&&sf.slice(5)<'03-15'?(r.marzoTablas<Number(sf.slice(0,4))?' Lo que generaste de la paga de marzo en '+r.marzoTablas+' va con la tabla de ese año.':' La paga de marzo se calcula con la tabla de '+sf.slice(0,4)+'; si tu empresa la paga con la del año en que la generaste, será algo menor.'):'');
  /* Plazo del artículo 59 del Estatuto de los Trabajadores */
  el('f-aviso-plazo').hidden=datos.motivo==='voluntaria';
  el('f-aviso-plazo').textContent=datos.motivo==='voluntaria'?'':'Si no estás de acuerdo con el despido o con el fin del contrato, tienes 20 días hábiles para reclamar. Hacer este cálculo no para el plazo: consulta cuanto antes con un sindicato o un abogado laboralista.';
  ctxPDF.finiquito={
    'Categoría':nombrePuesto(datos,conductor,' al mes'),
    'Jornada':datos.jornada==='completa'?'Completa (162 h/mes)':'Parcial ('+num(datos.horasContrato)+' h/mes)',
    'Inicio del contrato':fechaES(si),'Último día de trabajo':fechaES(sf),'Duración':textoDuracion(si,sf),
    'Responsable de equipo':datos.responsable?'Sí':'No',
    'Sueldo del último mes':datos.ultimoMes?'Incluido':'No incluido',
    'Vacaciones pendientes':num(datos.diasVac)+' días',
    'Motivo':el('f-tipodespido').selectedOptions[0].textContent,
    'Retención IRPF':num(datos.irpf)+' %',
    'Tablas y cotizaciones':sf.slice(0,4)
  };
  if(C.esMando(fcatActual)){
    delete ctxPDF.finiquito['Responsable de equipo'];
    el('f-notas-calculo').textContent+=' Estimación con condiciones estables: no incluye mejoras contractuales. La cotización de vacaciones es orientativa; la exención de la indemnización depende del cumplimiento de los requisitos legales.';
    if(hayIndem&&datos.motivo!=='temporal')exento.textContent='Indemnización bruta calculada sobre '+fmt(r.salarioAnual)+' al año. No se aplica retención: la exención fiscal requiere cumplir los límites y requisitos legales.';
  }
  if(C.esAuxiliar(fcatActual)){ctxPDF.finiquito['Responsable']=ctxPDF.finiquito['Responsable de equipo'];delete ctxPDF.finiquito['Responsable de equipo'];ctxPDF.finiquito['Convenio']='Servicios auxiliares';el('f-notas-calculo').textContent+=' Convenio de auxiliares: vacaciones a salario base dividido entre 31. Cotización de vacaciones orientativa.';if(hayIndem&&datos.motivo!=='temporal')exento.textContent='Indemnización bruta calculada sobre '+fmt(r.salarioAnual)+' al año. No se aplica retención: la exención fiscal requiere cumplir los límites y requisitos legales.';}
  if(datos.mediaVariables)ctxPDF.finiquito['Media de pluses']=fmt(datos.mediaVariables)+' al mes';
  if(datos.residencia)ctxPDF.finiquito['Residencia Ceuta / Melilla']='25 % del salario base, sin pagas extra';
  el('resultado-finiquito').style.display='block';
  tras_calcular('finiquito');
  irAResultado('resultado-finiquito');
}

/* ══════════════════════════════════════════════════════════
   BAJA (INCAPACIDAD TEMPORAL)
   ══════════════════════════════════════════════════════════ */
grupoCategorias("bbtn","view-baja","card-condB","switchCondB",function(c){bcatActual=c;});
el("b-tipo").addEventListener("change",function(){
  el("b-field-nbaja").style.display=this.value==="laboral"?"none":"block";
});
el("btnCalcBaja").addEventListener("click",function(){calcBaja();});

/* Año de las tablas: hoy, salvo que la persona elija otro. */
(function(){
  var hoy=new Date(),dos=function(n){return String(n).padStart(2,'0');};
  el('n-anio').value=String(C.anioVigente(hoy));
  el('b-inicio').value=hoy.getFullYear()+'-'+dos(hoy.getMonth()+1)+'-'+dos(hoy.getDate());
  el('f-fin').addEventListener('change',actualizarDatosPuesto);
  el('b-inicio').addEventListener('change',actualizarDatosPuesto);
  actualizarDatosPuesto();
})();



function calcBaja(){
  if(window.VigilanteAuth){window.VigilanteAuth.require(calcBajaRegistrado);return;}
  calcBajaRegistrado();
}
function calcBajaRegistrado(){
  ctxPDF.baja=null;
  actualizarDatosPuesto();
  var fail=function(m){mostrarError('b-errorBox','resultado-baja','baja',m);};
  if(!window.VigilanteSecurity.validateInputs('view-baja','b-errorBox','resultado-baja')){invalidarCalculo('baja');return;}
  var conductor=el('switchCondB').checked;
  var datos={categoria:bcatActual,conductor:conductor,baseMensual:numero('b-baseManual'),anios:numero('b-anios'),
    tipo:valor('b-tipo'),nbaja:Number(valor('b-nbaja'))||1,dias:numero('b-dias'),irpf:numero('b-irpf')};
  if(!(datos.dias>=1)||!Number.isInteger(datos.dias)){fail('Escribe cuántos días ha durado (o va a durar) la baja.');return;}
  ocultarError('b-errorBox');
  Object.assign(datos,datosPuesto('b',bcatActual));
  Object.assign(datos,conArma('b-arma',bcatActual));
  var r;try{r=calcularBaja(datos);}catch(error){fail(error.message);return;}
  var top=el('b-res-top'),fin=el('b-tramos-fin');
  top.querySelectorAll('.b-tramo').forEach(function(n){n.remove();});
  r.tramos.forEach(function(t){
    var row=document.createElement('div');row.className='res-row b-tramo';
    var c=document.createElement('span');c.className='res-concept';
    var v=document.createElement('span');
    var dias=t.desde===t.hasta?'Día '+t.desde:'Días '+t.desde+'–'+t.hasta;
    var n=t.hasta-t.desde+1;
    if(t.nota==='nomina'){c.textContent=dias+' · lo paga la empresa en tu nómina';v.className='res-val neu';v.textContent='En nómina';}
    else{
      var pctTexto=datos.tipo!=='laboral'?Math.round(t.pct*100)+'%':(r.baseDiaria*0.75>r.tablaDiaria*(C.esAuxiliar(bcatActual)?.9:1)?'75% de tu base':(C.esAuxiliar(bcatActual)?'90%':'100%')+' de tu salario de convenio');
      c.textContent=dias+' · '+pctTexto+' — '+n+' día'+(n>1?'s':'');
      v.className='res-val '+(t.importe>0?'up':'neu');v.textContent=(t.importe>0?'+':'')+fmt(t.importe);
    }
    row.append(c,v);top.insertBefore(row,fin);
  });
  el('b-info-base').innerHTML='';
  el('b-info-base').append(Object.assign(document.createElement('strong'),{textContent:'Base diaria: '}),
    fmt(r.baseDiaria)+' ('+fmt(r.baseMensual)+' ÷ 30)'+(r.estimada?' · estimada con la base mínima del convenio':'')+'. Es la base '+mesBaseBaja()+'.');
  el('br-total-bruto').textContent=fmt(r.bruto);
  el('br-ss').textContent='-'+fmt(r.ss);
  if(datos.irpf>0){el('brow-irpf').style.display='flex';el('brow-irpf0').style.display='none';el('blbl-irpf').textContent='Retención IRPF ('+num(datos.irpf)+'%)';el('br-irpf').textContent='-'+fmt(r.irpf);}
  else{el('brow-irpf').style.display='none';el('brow-irpf0').style.display='flex';}
  el('br-neto').textContent=fmt(r.neto);
  el('b-notas').textContent=(datos.tipo==='laboral'
    ?'En accidente laboral, el día del accidente se cobra como trabajado y desde el día siguiente el convenio completa hasta el 100% de tu salario de tablas.'
    :'Si cobras las pagas extra en julio y Navidad, la parte de los días de baja ya va incluida aquí y la empresa la descontará de esas pagas.')+
    ' Durante la baja sigues cotizando a la Seguridad Social.';
  if(C.esMando(bcatActual)){
    el('b-info-base').textContent='Base reguladora diaria: '+fmt(r.baseDiaria)+'. Base CC aportada: '+fmt(datos.baseMensual)+' por '+datos.diasCotizados+' días cotizados.';
    el('b-notas').textContent='Estimación para una baja ordinaria continua, a jornada completa y con contrato vigente. No incluye sueldo trabajado ni mejoras de empresa. Las cuotas se estiman por días de prestación y pueden variar por el ajuste mensual a 30 días. No cubre recaídas, contratos parciales ni IT especiales.'+(datos.tipo==='laboral'?' El día del accidente se paga en la nómina de trabajo; el complemento de convenio preserva las pagas extra.':datos.tipo==='profesional'?' Se calcula el 75% legal; no se extiende automáticamente el complemento de accidente laboral.':' La base ya incluye la prorrata de pagas extra; no la sumes de nuevo.');
  }
  ctxPDF.baja={
    'Categoría':nombreCat(datos.categoria,conductor),
    'Tipo de baja':el('b-tipo').selectedOptions[0].textContent,
    'Baja del año':['laboral','profesional'].includes(datos.tipo)?'No aplica':el('b-nbaja').selectedOptions[0].textContent,
    'Primer día de baja':fechaES(datos.inicio),
    'Días de baja':datos.dias+' días',
    'Base de cotización':fmt(r.baseMensual)+' ('+mesBaseBaja()+')'+(r.estimada?' (mínima de convenio)':''),
    'Base diaria':fmt(r.baseDiaria),
    'Retención IRPF':num(datos.irpf)+' %'
  };
  if(C.esAuxiliar(bcatActual)){
    ctxPDF.baja['Convenio']='Servicios auxiliares';delete ctxPDF.baja['Baja del año'];
    el('b-info-base').textContent='Base reguladora diaria: '+fmt(r.baseDiaria)+'. Base CC: '+fmt(datos.baseMensual)+' por '+datos.diasCotizados+' días cotizados.';
    el('b-notas').textContent='Convenio de auxiliares. Cuotas orientativas para jornada completa y contrato vigente.'+(['laboral','profesional'].includes(datos.tipo)?' El primer día se paga en tu nómina de trabajo.':' La base ya incluye la prorrata de pagas extra; no la sumes de nuevo.');
  }
  if(datos.residencia)ctxPDF.baja['Residencia Ceuta / Melilla']='25 % del salario base, sin pagas extra';
  el('resultado-baja').style.display='block';
  tras_calcular('baja');
  irAResultado('resultado-baja');
}

actualizarDatosPuesto();
