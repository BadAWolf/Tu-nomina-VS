/* Device-local shift templates. Payroll still receives the calendar's real hours. */
(function () {
  'use strict';
  var KEY = 'cuadrante_vigilante_turnos_v1';
  var definitions = [
    {id:'morning',name:'Mañana',code:'M',times:[{i:'06:00',f:'14:00'}],pdf:[255,244,205]},
    {id:'afternoon',name:'Tarde',code:'T',times:[{i:'14:00',f:'22:00'}],pdf:[228,242,231]},
    {id:'night',name:'Noche',code:'N',times:[{i:'22:00',f:'06:00'}],pdf:[233,236,255]},
    {id:'day12',name:'Día · D1',code:'D1',times:[{i:'07:00',f:'19:00'}],pdf:[225,243,238]},
    {id:'night12',name:'Noche · DN1',code:'DN1',times:[{i:'19:00',f:'07:00'}],pdf:[229,237,245]}
  ];
  // Display existing split shifts without offering another template to create them.
  var legacySplit = {id:'split',name:'Turno personalizado',code:'P',pdf:[243,232,250]};
  var templates = {}, selected = null, editing = null, history = [], ownSave = false;
  var press = null, consumedPress = null, selectionVersion = 0;
  var byId = function(id){return definitions.find(function(t){return t.id===id;});};
  var el = function(id){return document.getElementById(id);};
  var copy = function(value){return JSON.parse(JSON.stringify(value));};
  var timeMinutes = function(s){return Number(s.slice(0,2))*60+Number(s.slice(3));};
  function duration(tramos){return tramos.reduce(function(sum,t){return sum+(timeMinutes(t.f)-timeMinutes(t.i)+1440)%1440;},0)/60;}
  function validTimes(times){
    if(!Array.isArray(times)||!times.length||times.length>4)return false;
    var intervals=[];
    for(var t of times){
      if(!t||!VigilanteSecurity.validTime(t.i)||!VigilanteSecurity.validTime(t.f)||t.i===t.f)return false;
      var start=timeMinutes(t.i),end=timeMinutes(t.f);if(end<=start)end+=1440;
      intervals.push({start:start,end:end});
    }
    intervals.sort(function(a,b){return a.start-b.start;});
    return intervals.every(function(t,i){return !i||t.start>=intervals[i-1].end;})&&duration(times)<=24;
  }
  function loadTemplates(){
    definitions.forEach(function(t){templates[t.id]=copy(t.times);});
    try{
      var raw=localStorage.getItem(KEY);if(!raw||raw.length>12000)return;
      var stored=JSON.parse(raw);
      if(!stored||stored.version!==1||!stored.templates||typeof stored.templates!=='object')return;
      definitions.forEach(function(t){
        if(validTimes(stored.templates[t.id]))templates[t.id]=stored.templates[t.id].map(function(v){return {i:v.i,f:v.f};});
      });
    }catch(_){/* Invalid storage never prevents using the calendar. */}
  }
  function notice(message){el('shift-status').textContent=message;}
  function scheduleLabel(times){return times.map(function(t){return t.i+'–'+t.f;}).join(' / ');}
  function renderPalette(){
    var box=el('shift-palette'),focusId=document.activeElement&&document.activeElement.dataset.shiftId;
    box.replaceChildren();
    definitions.forEach(function(t){
      var button=document.createElement('button');button.type='button';button.className='shift-choice';
      button.dataset.shiftId=t.id;button.dataset.tone=t.id;
      var name=document.createElement('span');name.className='shift-name';name.textContent=t.name;
      var time=document.createElement('span');time.className='shift-time';
      time.textContent=scheduleLabel(templates[t.id]);
      var hours=document.createElement('span');hours.className='shift-duration';hours.textContent=String(duration(templates[t.id])).replace('.',',')+' h';
      button.append(name,time,hours);button.setAttribute('aria-label',t.name+', '+time.textContent+', '+hours.textContent);
      box.append(button);
    });
    updateSelection();
    if(focusId){var focused=box.querySelector('[data-shift-id="'+focusId+'"]');if(focused)focused.focus({preventScroll:true});}
  }
  function updateSelection(){
    document.querySelectorAll('[data-shift-id],[data-shift-tool]').forEach(function(button){
      var active=(button.dataset.shiftId||button.dataset.shiftTool)===selected;
      button.classList.toggle('is-selected',active);button.setAttribute('aria-pressed',String(active));
    });
    el('shift-done').hidden=!selected;
  }
  function selectTool(id){
    selectionVersion++;
    if(id==='vac'){
      var version=selectionVersion;
      solicitarCuentaVacaciones(function(){if(version===selectionVersion)activate(id);});
    }else activate(id);
  }
  function activate(id){
    selected=id;closeEditor(false);updateSelection();
    var def=byId(id);
    notice(def?'Toca los días en los que empieza tu turno de '+def.name.toLowerCase()+'.':
      id==='fest'?'Toca un día para activar o quitar su plus de festivo. El horario se mantiene.':
      id==='erase'?'Toca un día para borrar su turno. Los festivos se mantienen.':
      id==='vac'?'Toca los días de vacaciones.':'Toca los días libres.');
  }
  function candidateDay(a,m,d,tool){
    var old=datosDia(a,m,d),day=old?copy(old):{tramos:[],vac:false,fest:false,nofest:false};
    if(tool==='fest'){
      var date=new Date(a,m,d),on=!diaConPlus(date),automatic=festivoAutomatico(date);
      day.fest=!automatic&&on;day.nofest=automatic&&!on;
    }else{
      var def=byId(tool);
      day.tramos=def?copy(templates[tool]):[];day.vac=tool==='vac';
      delete day.turno;delete day.libre;
      if(def)day.turno=tool;
      if(tool==='libre')day.libre=true;
      // Holiday flags and an explicit Christmas rest agreement are independent.
    }
    return day;
  }
  function writeDay(data,key,d,day){
    if(!data[key])data[key]={};
    if(!day||(!day.tramos.length&&!day.vac&&!day.libre&&!day.fest&&!day.nofest&&!day.descansoNavidad))delete data[key][d];
    else data[key][d]=day;
    if(!Object.keys(data[key]).length)delete data[key];
  }
  function persist(){
    ownSave=true;
    try{guardarCuad();}finally{ownSave=false;}
    pintarCalendario();el('shift-undo').hidden=!history.length;
  }
  function applyDay(a,m,d,tool){
    var key=claveMes(a,m),before=datosDia(a,m,d),day=candidateDay(a,m,d,tool),candidate=copy(CUAD);
    writeDay(candidate,key,d,day);
    var error=validarCuadrante(candidate,a,m);
    if(error){notice(error);return;}
    if(JSON.stringify(candidate)===JSON.stringify(CUAD)){notice('Ese día ya está marcado así.');return;}
    history.push({a:a,m:m,d:d,before:before?copy(before):null});if(history.length>30)history.shift();
    CUAD=candidate;persist();
    var continuation=tramosDelDia(a,m,d).some(function(t){return t.continua;});
    notice(d+' de '+MESES_ES[m].toLowerCase()+': '+(tool==='fest'?(diaConPlus(new Date(a,m,d))?'festivo activado.':'festivo desactivado.'):
      tool==='erase'?'turno borrado.':tool==='libre'?'libre.':tool==='vac'?'vacaciones.':'turno guardado.')+
      (continuation&&(tool==='erase'||tool==='libre')?' Aún incluye horas del turno anterior; se cambian en el día en que empezó.':''));
    var cell=el('cal-grid').querySelector('[data-dia="'+d+'"]');if(a===calAnio&&m===calMes&&cell)cell.focus({preventScroll:true});
  }
  function dayClick(d){
    if(!selected)return false;
    var a=calAnio,m=calMes,tool=selected,version=selectionVersion;
    if(tool==='vac')solicitarCuentaVacaciones(function(){
      if(version===selectionVersion&&a===calAnio&&m===calMes&&MODO_HORAS==='cuadrante')applyDay(a,m,d,tool);
    });
    else applyDay(a,m,d,tool);
    return true;
  }
  function undo(){
    var last=history[history.length-1];if(!last)return;
    var restore=function(){
      if(history[history.length-1]!==last)return;
      var candidate=copy(CUAD);writeDay(candidate,claveMes(last.a,last.m),last.d,last.before);
      var error=validarCuadrante(candidate,last.a,last.m);if(error){notice(error);return;}
      history.pop();CUAD=candidate;persist();notice('Deshecho el cambio del '+last.d+' de '+MESES_ES[last.m].toLowerCase()+'.');
    };
    if(last.before&&last.before.vac)solicitarCuentaVacaciones(restore);else restore();
  }
  function calendarSaved(){if(!ownSave){history=[];if(el('shift-undo'))el('shift-undo').hidden=true;}}
  function metadata(a,m,d){
    var dd=datosDia(a,m,d),segments=tramosDelDia(a,m,d),fromPrevious=false;
    // A continuation alone keeps the colour of the shift on the previous date.
    if((!dd||!dd.tramos.length)&&segments.length){
      var prev=new Date(a,m,d-1);dd=datosDia(prev.getFullYear(),prev.getMonth(),prev.getDate());fromPrevious=true;
    }
    if(!dd)return null;
    if(dd.tramos.length){
      var def=(dd.turno==='split'?legacySplit:byId(dd.turno))||definitions.find(function(t){return JSON.stringify(dd.tramos)===JSON.stringify(templates[t.id])||JSON.stringify(dd.tramos)===JSON.stringify(t.times);});
      if(def)return {tone:def.id,code:(fromPrevious?'↳ ':'')+def.code,pdf:copy(def.pdf),name:def.name,continuation:fromPrevious};
      return {tone:'custom',code:fromPrevious?'↳':'Turno',pdf:[237,247,239],name:'Turno personalizado',continuation:fromPrevious};
    }
    if(dd.vac)return {tone:'vac',code:'V',pdf:[229,241,252],name:'Vacaciones'};
    if(dd.libre)return {tone:'libre',code:'L',pdf:[237,240,237],name:'Libre'};
    return null;
  }
  function renderCalendar(grid,a,m){
    grid.querySelectorAll('[data-dia]').forEach(function(cell){
      var d=Number(cell.dataset.dia),meta=metadata(a,m,d),r=resumenDia(a,m,d),date=new Date(a,m,d),plus=diaConPlus(date);
      if(meta){
        cell.dataset.tone=meta.tone;
        var code=document.createElement('span');code.className='cal-shift-code';code.textContent=meta.code;code.setAttribute('aria-hidden','true');
        cell.querySelector('.cal-num').after(code);
      }
      if(plus){
        cell.classList.add('is-holiday');
        var heading=document.createElement('span');heading.className='cal-day-heading';
        var number=cell.querySelector('.cal-num');number.before(heading);heading.append(number);
        var badge=document.createElement('span');badge.className='cal-holiday-badge';badge.textContent='F';badge.setAttribute('aria-hidden','true');heading.append(badge);
      }
      var text=d+' de '+MESES_ES[m].toLowerCase()+', '+a+(meta?', '+meta.name:'')+
        (r&&r.tipo==='trab'?', '+r.lineas.join(' a ')+', '+r.horas+' horas':'')+
        (r&&r.continua?', incluye horas del turno anterior':'')+(plus?', fin de semana o festivo':'');
      cell.setAttribute('aria-label',text);cell.title=text;
    });
  }
  function editorRows(times){
    el('shift-editor-tramos').innerHTML=times.map(function(t){return filaTramo(t.i,t.f);}).join('');
    el('shift-add-tramo').disabled=times.length>=4;
  }
  function openEditor(id){
    cancelPress();editing=byId(id)?id:definitions[0].id;
    el('shift-template').value=editing;editorRows(templates[editing]);
    el('shift-editor-error').textContent='';el('shift-editor').hidden=false;
    el('shift-edit-toggle').setAttribute('aria-expanded','true');
    el('shift-template').focus({preventScroll:true});
    el('shift-editor').scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  function closeEditor(returnFocus){
    editing=null;el('shift-editor').hidden=true;el('shift-edit-toggle').setAttribute('aria-expanded','false');
    if(returnFocus)el('shift-edit-toggle').focus({preventScroll:true});
  }
  function saveTemplate(){
    if(!editing)return;
    var times=Array.from(el('shift-editor-tramos').querySelectorAll('.tramo')).map(function(row){return {i:row.querySelector('.t-ini').value,f:row.querySelector('.t-fin').value};});
    if(!validTimes(times)){el('shift-editor-error').textContent='Completa las horas, con entrada y salida distintas y sin tramos solapados.';return;}
    templates[editing]=times;var name=byId(editing).name,saved=true;
    try{localStorage.setItem(KEY,JSON.stringify({version:1,templates:templates}));}catch(_){saved=false;}
    renderPalette();pintarCalendario();closeEditor(true);
    notice(name+': horario actualizado. '+(saved?'Los días ya añadidos no cambian.':'No se ha podido guardar en este dispositivo; se perderá al cerrar.'));
  }
  function cancelPress(){if(press)clearTimeout(press.timer);press=null;}
  function releasePress(event){
    // The compatibility click belongs to the release, however long the hold lasted.
    if(consumedPress&&event.pointerId===consumedPress.id)consumedPress.until=Date.now()+1000;
    cancelPress();
  }
  function cancelGesture(){cancelPress();consumedPress=null;}
  function beginPress(event){
    if(event.button!==0||event.isPrimary===false)return;
    // A fresh gesture must never be swallowed by an earlier long press.
    consumedPress=null;
    var target=event.target.closest('[data-shift-id],#cal-grid [data-dia]');if(!target)return;
    cancelPress();var item={target:target,x:event.clientX,y:event.clientY,id:event.pointerId};
    item.timer=setTimeout(function(){
      if(press!==item)return;press=null;
      consumedPress={target:target,id:item.id,until:Infinity};
      if(target.dataset.shiftId)openEditor(target.dataset.shiftId);
      else abrirDialogo(Number(target.dataset.dia));
    },600);press=item;
  }
  function init(){
    if(!el('shift-palette'))return;
    loadTemplates();
    definitions.forEach(function(t){var o=document.createElement('option');o.value=t.id;o.textContent=t.name;el('shift-template').append(o);});
    renderPalette();
    el('shift-palette').addEventListener('click',function(e){var b=e.target.closest('[data-shift-id]');if(b)selectTool(b.dataset.shiftId);});
    el('shift-tools').addEventListener('click',function(e){var b=e.target.closest('[data-shift-tool]');if(b)selectTool(b.dataset.shiftTool);});
    el('campos-cuadrante').addEventListener('click',function(e){
      var target=e.target.closest('[data-shift-id],#cal-grid [data-dia]');
      if(consumedPress&&target===consumedPress.target&&Date.now()<consumedPress.until){
        e.preventDefault();e.stopImmediatePropagation();consumedPress=null;
      }
    },true);
    el('campos-cuadrante').addEventListener('pointerdown',beginPress);
    document.addEventListener('pointermove',function(e){if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelPress();},{passive:true});
    document.addEventListener('pointerup',releasePress,{capture:true,passive:true});
    document.addEventListener('pointercancel',cancelGesture,{capture:true,passive:true});
    document.addEventListener('scroll',cancelPress,{capture:true,passive:true});
    window.addEventListener('blur',cancelGesture);
    el('shift-edit-toggle').addEventListener('click',function(){if(editing)closeEditor(true);else openEditor(selected);});
    el('shift-template').addEventListener('change',function(){editing=this.value;editorRows(templates[editing]);el('shift-editor-error').textContent='';});
    el('shift-add-tramo').addEventListener('click',function(){
      var box=el('shift-editor-tramos');if(box.children.length>=4)return;
      box.insertAdjacentHTML('beforeend',filaTramo('',''));this.disabled=box.children.length>=4;
      box.lastElementChild.querySelector('input').focus();
    });
    el('shift-editor-tramos').addEventListener('click',function(e){
      var button=e.target.closest('.tramo-del');if(!button)return;
      button.closest('.tramo').remove();if(!this.children.length)this.innerHTML=filaTramo('','');
      el('shift-add-tramo').disabled=false;
    });
    el('shift-save').addEventListener('click',saveTemplate);
    el('shift-cancel').addEventListener('click',function(){closeEditor(true);});
    el('shift-reset').addEventListener('click',function(){if(editing){editorRows(byId(editing).times);el('shift-editor-error').textContent='Horario original preparado. Pulsa Guardar horario para aplicarlo.';}});
    el('shift-editor').addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();closeEditor(true);}});
    el('shift-done').addEventListener('click',function(){selected=null;selectionVersion++;updateSelection();notice('Listo. Toca cualquier día para revisar o ajustar sus horas.');el('cal-grid').querySelector('[data-dia]').focus({preventScroll:true});});
    el('shift-undo').addEventListener('click',undo);
    el('modo-manual').addEventListener('click',function(){selectionVersion++;cancelGesture();});
    ['cal-prev','cal-next'].forEach(function(id){el(id).addEventListener('click',function(){selectionVersion++;cancelGesture();});});
    if(MODO_HORAS==='cuadrante')renderCalendar(el('cal-grid'),calAnio,calMes);
  }
  window.VigilanteShifts=Object.freeze({dayClick:dayClick,renderCalendar:renderCalendar,metadata:metadata,calendarSaved:calendarSaved});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
