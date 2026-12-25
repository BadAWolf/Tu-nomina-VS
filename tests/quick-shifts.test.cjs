const {test}=require('node:test'),assert=require('node:assert/strict');
process.env.TZ='Europe/Madrid';
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const calendarKey='cuadrante_vigilante',templatesKey='cuadrante_vigilante_turnos_v1';
const plain=value=>JSON.parse(JSON.stringify(value));
const tick=()=>new Promise(resolve=>setTimeout(resolve,20));

async function setup({calendar,templates}={}){
  const w=new JSDOM(read('index.html'),{url:'http://localhost:4173/',runScripts:'outside-only'}).window;
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.alert=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  if(calendar!==undefined)w.localStorage.setItem(calendarKey,typeof calendar==='string'?calendar:JSON.stringify(calendar));
  if(templates!==undefined)w.localStorage.setItem(templatesKey,typeof templates==='string'?templates:JSON.stringify(templates));
  require('./load-calculator.cjs')(w);await tick();
  const d=w.document;
  d.getElementById('modo-cuadrante').click();
  w.calAnio=2026;w.calMes=9;w.pintarCalendario();
  const button=selector=>{
    const node=d.querySelector(selector);assert.ok(node,'Control disponible: '+selector);return node;
  };
  const cell=day=>button('.cal-cell[data-dia="'+day+'"]');
  const preset=id=>button('[data-shift-id="'+id+'"]').click();
  const tool=id=>button('[data-shift-tool="'+id+'"]').click();
  const apply=(id,day)=>{preset(id);cell(day).click();};
  const edit=id=>{
    preset(id);button('#shift-edit-toggle').click();
    const select=button('#shift-template');select.value=id;select.dispatchEvent(new w.Event('change',{bubbles:true}));
    return button('#shift-editor-tramos');
  };
  const customize=(id,times)=>{
    const editor=edit(id);
    times.forEach((time,index)=>{
      if(index)button('#shift-add-tramo').click();
      const row=editor.querySelectorAll('.tramo')[index];
      row.querySelector('.t-ini').value=time.i;row.querySelector('.t-fin').value=time.f;
    });
    button('#shift-save').click();
    assert.equal(button('#shift-editor').hidden,true);
  };
  return {w,d,button,cell,preset,tool,apply,edit,customize,totals:()=>plain(w.totalesMes(w.calAnio,w.calMes)),
    day:day=>w.CUAD[w.claveMes(w.calAnio,w.calMes)]?.[day]};
}

test('Seleccionar un turno no cambia el calendario; Listo permite volver a editar un día',async()=>{
  const x=await setup();try{
    x.preset('morning');assert.deepEqual(plain(x.w.CUAD),{});
    x.cell(7).click();assert.equal(x.totals().horasTrabajadas,8);
    assert.equal(x.d.getElementById('dlg-overlay').classList.contains('abierto'),false);
    x.button('#shift-done').click();x.cell(7).click();
    assert.equal(x.d.getElementById('dlg-overlay').classList.contains('abierto'),true);
    assert.equal(x.d.querySelector('#dlg-tramos .t-ini').value,'06:00');
    assert.equal(x.d.querySelector('#dlg-tramos .t-fin').value,'14:00');
  }finally{x.w.close();}
});

test('D1 añade doce horas de día y DN1 reparte correctamente una noche de viernes a sábado',async()=>{
  const x=await setup();try{
    x.apply('day12',7);
    assert.equal(x.totals().horasTrabajadas,12);assert.equal(x.totals().noct,0);
    assert.deepEqual(plain(x.day(7).tramos),[{i:'07:00',f:'19:00'}]);
    x.apply('night12',2);
    assert.equal(x.totals().horasTrabajadas,24);assert.equal(x.totals().noct,8);
    assert.equal(x.totals().plus,7);
    assert.equal(x.w.resumenDia(2026,9,2).horas,5);
    assert.equal(x.w.resumenDia(2026,9,3).horas,7);
    assert.equal(x.w.resumenDia(2026,9,3).continua,true);
    assert.deepEqual(plain(x.day(2).tramos),[{i:'19:00',f:'07:00'}]);
  }finally{x.w.close();}
});

test('Tarde, noche y un horario personalizado con dos tramos conservan las horas y el descanso intermedio',async()=>{
  const x=await setup();try{
    x.apply('afternoon',5);x.apply('night',7);
    x.customize('morning',[{i:'06:00',f:'10:00'},{i:'18:00',f:'22:00'}]);x.apply('morning',9);
    assert.equal(x.totals().horasTrabajadas,24);assert.equal(x.totals().noct,8);
    assert.deepEqual(plain(x.day(9).tramos),[{i:'06:00',f:'10:00'},{i:'18:00',f:'22:00'}]);
    assert.equal(x.w.tramosDelDia(2026,9,9).length,2);
  }finally{x.w.close();}
});

test('La paleta ofrece cinco turnos sin Partido y conserva los turnos partidos guardados antes del cambio',async()=>{
  const times=[{i:'06:00',f:'10:00'},{i:'18:00',f:'22:00'}];
  const calendar={'2026-10':{'9':{tramos:times,turno:'split',vac:false,fest:false,nofest:false}}};
  const x=await setup({calendar,templates:{version:1,templates:{split:times}}});let stored;
  try{
    const expected=['morning','afternoon','night','day12','night12'];
    assert.deepEqual(Array.from(x.d.querySelectorAll('[data-shift-id]'),node=>node.dataset.shiftId),expected);
    assert.deepEqual(Array.from(x.button('#shift-template').options,option=>option.value),expected);
    assert.equal(x.d.querySelector('[data-shift-id="split"]'),null);
    assert.deepEqual(plain(x.day(9).tramos),times);assert.equal(x.day(9).turno,'split');
    assert.equal(x.totals().horasTrabajadas,8);assert.equal(x.w.tramosDelDia(2026,9,9).length,2);
    x.apply('day12',13);stored=x.w.localStorage.getItem(calendarKey);
  }finally{x.w.close();}
  const again=await setup({calendar:stored});try{
    assert.deepEqual(plain(again.day(9).tramos),times);assert.equal(again.day(9).turno,'split');
    assert.equal(again.totals().horasTrabajadas,20);
  }finally{again.w.close();}
});

test('Un turno nocturno de doce horas cruza el mes sin perder ni duplicar horas',async()=>{
  const x=await setup();try{
    x.apply('night12',31);
    assert.equal(x.totals().horasTrabajadas,5);
    const next=plain(x.w.totalesMes(2026,10));
    assert.equal(next.horasTrabajadas,7);
    assert.equal(Math.round((x.totals().noct+next.noct)*100)/100,8);
    assert.equal(x.totals().plus,5);assert.equal(next.plus,7);
  }finally{x.w.close();}
});

test('Marcar y desmarcar un festivo local conserva el horario; cambiar turno conserva el festivo',async()=>{
  const x=await setup();let stored;
  const marked=(view,day)=>{
    assert.equal(view.cell(day).classList.contains('is-holiday'),true);
    assert.match(view.cell(day).querySelector('.cal-holiday-badge').textContent,/F/);
    assert.match(view.cell(day).getAttribute('aria-label'),/festivo/);
  };
  try{
    x.apply('day12',7);x.tool('fest');x.cell(7).click();
    assert.equal(x.day(7).fest,true);assert.equal(x.totals().plus,12);
    marked(x,7);
    assert.deepEqual(plain(x.day(7).tramos),[{i:'07:00',f:'19:00'}]);
    x.apply('afternoon',7);
    assert.equal(x.day(7).fest,true);assert.equal(x.totals().plus,8);
    marked(x,7);
    x.tool('fest');x.cell(7).click();
    assert.equal(x.day(7).fest,false);assert.equal(x.totals().plus,0);
    assert.equal(x.totals().horasTrabajadas,8);
    assert.equal(x.cell(7).classList.contains('is-holiday'),false);
    assert.equal(x.cell(7).querySelector('.cal-holiday-badge'),null);
    x.button('#shift-undo').click();marked(x,7);
    assert.equal(x.day(7).fest,true);assert.equal(x.totals().plus,8);
    stored=x.w.localStorage.getItem(calendarKey);
  }finally{x.w.close();}
  const again=await setup({calendar:stored});try{
    marked(again,7);assert.equal(again.totals().plus,8);assert.equal(again.totals().horasTrabajadas,8);
  }finally{again.w.close();}
});

test('El marcado rápido respeta un sábado desactivado y permite reactivarlo',async()=>{
  const x=await setup();try{
    x.tool('fest');x.cell(3).click();assert.equal(x.day(3).nofest,true);
    x.apply('day12',3);assert.equal(x.day(3).nofest,true);assert.equal(x.totals().plus,0);
    x.tool('fest');x.cell(3).click();
    assert.equal(x.day(3).nofest,false);assert.equal(x.totals().plus,12);
    assert.equal(x.totals().horasTrabajadas,12);
  }finally{x.w.close();}
});

test('Un marcado que se solapa con la noche anterior no reemplaza ni guarda datos',async()=>{
  const x=await setup();try{
    x.apply('night12',5);
    const before=plain(x.w.CUAD),stored=x.w.localStorage.getItem(calendarKey);
    x.apply('morning',6);
    assert.deepEqual(plain(x.w.CUAD),before);
    assert.equal(x.w.localStorage.getItem(calendarKey),stored);
    assert.equal(x.totals().horasTrabajadas,12);
  }finally{x.w.close();}
});

test('Modificar una plantilla afecta a nuevos días, no a los ya marcados; se conserva al recargar',async()=>{
  const x=await setup();let stored,templates;
  try{
    x.apply('day12',7);
    const editor=x.edit('day12');
    editor.querySelector('.t-ini').value='08:00';editor.querySelector('.t-fin').value='20:00';
    x.button('#shift-save').click();x.apply('day12',9);
    assert.deepEqual(plain(x.day(7).tramos),[{i:'07:00',f:'19:00'}]);
    assert.deepEqual(plain(x.day(9).tramos),[{i:'08:00',f:'20:00'}]);
    stored=x.w.localStorage.getItem(calendarKey);templates=x.w.localStorage.getItem(templatesKey);
  }finally{x.w.close();}
  const reloaded=await setup({calendar:stored,templates});try{
    reloaded.apply('day12',13);
    assert.deepEqual(plain(reloaded.day(7).tramos),[{i:'07:00',f:'19:00'}]);
    assert.deepEqual(plain(reloaded.day(13).tramos),[{i:'08:00',f:'20:00'}]);
    assert.equal(reloaded.totals().horasTrabajadas,36);
  }finally{reloaded.w.close();}
});

test('Cancelar la edición mantiene el horario de la plantilla',async()=>{
  const x=await setup();try{
    const editor=x.edit('night12');editor.querySelector('.t-ini').value='18:00';
    x.button('#shift-cancel').click();x.apply('night12',7);
    assert.deepEqual(plain(x.day(7).tramos),[{i:'19:00',f:'07:00'}]);
    assert.equal(x.totals().horasTrabajadas,12);
  }finally{x.w.close();}
});

test('Cambiar una plantilla actualiza el color de un horario manual coincidente sin cambiar sus horas',async()=>{
  const calendar={'2026-10':{'7':{tramos:[{i:'08:00',f:'16:00'}],vac:false,fest:false,nofest:false}}};
  const x=await setup({calendar});try{
    assert.equal(x.cell(7).dataset.tone,'custom');
    const before=plain(x.w.CUAD),editor=x.edit('morning');
    editor.querySelector('.t-ini').value='08:00';editor.querySelector('.t-fin').value='16:00';
    x.button('#shift-save').click();
    assert.equal(x.cell(7).dataset.tone,'morning');
    assert.deepEqual(plain(x.w.CUAD),before);assert.equal(x.totals().horasTrabajadas,8);
  }finally{x.w.close();}
});

test('Deshacer recupera un horario anterior y su festivo, sin borrar otros días',async()=>{
  const x=await setup();try{
    x.apply('morning',5);x.apply('day12',7);x.tool('fest');x.cell(7).click();
    const before=plain(x.w.CUAD);
    x.apply('afternoon',7);assert.equal(x.totals().horasTrabajadas,16);
    x.button('#shift-undo').click();
    assert.deepEqual(plain(x.w.CUAD),before);
    assert.equal(x.totals().horasTrabajadas,20);assert.equal(x.totals().plus,12);
  }finally{x.w.close();}
});

test('Deshacer no pisa una edición manual guardada después del marcado rápido',async()=>{
  const x=await setup();try{
    x.apply('day12',7);x.button('#shift-done').click();x.cell(7).click();
    x.d.querySelector('#dlg-tramos .t-ini').value='09:00';
    x.d.querySelector('#dlg-tramos .t-fin').value='17:00';x.button('#dlg-guardar').click();
    x.button('#shift-undo').click();
    assert.deepEqual(plain(x.day(7).tramos),[{i:'09:00',f:'17:00'}]);
    assert.equal(x.totals().horasTrabajadas,8);
  }finally{x.w.close();}
});

test('Vacaciones solicita cuenta y una respuesta tardía nunca marca otro mes',async()=>{
  const x=await setup();try{
    let authorize;let requests=0;
    x.w.VigilanteAuth={require(action){requests++;authorize=action;}};
    x.tool('vac');
    assert.equal(requests,1);assert.equal(typeof authorize,'function');
    assert.notEqual(x.day(7)?.vac,true);
    x.w.actualizarAccesoVacaciones(true);authorize();
    x.cell(7).click();assert.equal(requests,2);
    assert.notEqual(x.day(7)?.vac,true);
    assert.equal(x.totals().diasVac,0);
    x.button('#cal-next').click();assert.equal(x.w.calMes,10);
    authorize();
    assert.notEqual(x.w.CUAD['2026-11']?.[7]?.vac,true,'No marca noviembre con una acción iniciada en octubre');
    const marked=Object.entries(x.w.CUAD).flatMap(([month,days])=>Object.entries(days).filter(([,day])=>day.vac).map(([day])=>month+'-'+day));
    assert.ok(marked.length===0||(marked.length===1&&marked[0]==='2026-10-7'));
  }finally{x.w.close();}
});

test('Vacaciones con cuenta se guarda y rechaza el solapamiento con una noche anterior',async()=>{
  const x=await setup();try{
    x.w.actualizarAccesoVacaciones(true);x.w.VigilanteAuth={require(action){action();}};
    x.tool('vac');x.cell(7).click();assert.equal(x.day(7).vac,true);assert.equal(x.totals().diasVac,1);
    x.apply('night12',9);const before=plain(x.w.CUAD);
    x.tool('vac');x.cell(10).click();assert.deepEqual(plain(x.w.CUAD),before);
    assert.equal(x.totals().diasVac,1);assert.equal(x.totals().horasTrabajadas,12);
  }finally{x.w.close();}
});

test('Libre y Borrar quitan las horas sin perder el festivo marcado aparte',async()=>{
  const x=await setup();try{
    x.apply('day12',7);x.tool('fest');x.cell(7).click();x.tool('libre');x.cell(7).click();
    assert.equal(x.day(7).libre,true);assert.equal(x.day(7).fest,true);
    assert.deepEqual(plain(x.day(7).tramos),[]);assert.equal(x.day(7).vac,false);
    assert.equal(x.totals().horasTrabajadas,0);
    x.tool('erase');x.cell(7).click();assert.notEqual(x.day(7).libre,true);
    assert.equal(x.day(7).fest,true);assert.deepEqual(plain(x.day(7).tramos),[]);
    x.tool('fest');x.cell(7).click();assert.equal(x.day(7),undefined);
    assert.equal(x.w.diaConPlus(new x.w.Date(2026,9,7)),false);
  }finally{x.w.close();}
});

test('No se puede guardar una plantilla con horas iguales ni con tramos superpuestos',async()=>{
  const x=await setup();try{
    const editor=x.edit('day12');
    editor.querySelector('.t-ini').value='07:00';editor.querySelector('.t-fin').value='07:00';
    x.button('#shift-save').click();
    assert.equal(x.button('#shift-editor').hidden,false);
    assert.ok(x.button('#shift-editor-error').textContent);
    editor.querySelector('.t-fin').value='19:00';x.button('#shift-add-tramo').click();
    const last=editor.querySelectorAll('.tramo')[1];
    last.querySelector('.t-ini').value='18:00';last.querySelector('.t-fin').value='21:00';
    x.button('#shift-save').click();assert.equal(x.button('#shift-editor').hidden,false);
    x.button('#shift-cancel').click();x.apply('day12',7);
    assert.deepEqual(plain(x.day(7).tramos),[{i:'07:00',f:'19:00'}]);
    assert.equal(x.totals().horasTrabajadas,12);
  }finally{x.w.close();}
});

test('Mantener pulsado abre Mis horarios y el clic de soltar no selecciona el turno',async()=>{
  const x=await setup();try{
    const choice=x.button('[data-shift-id="day12"]');
    choice.dispatchEvent(new x.w.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:20,clientY:20}));
    await new Promise(resolve=>setTimeout(resolve,650));
    choice.dispatchEvent(new x.w.MouseEvent('pointerup',{bubbles:true,button:0,clientX:20,clientY:20}));
    choice.click();
    assert.equal(x.button('#shift-editor').hidden,false);
    assert.equal(x.button('#shift-template').value,'day12');
    assert.equal(choice.getAttribute('aria-pressed'),'false');
    assert.deepEqual(plain(x.w.CUAD),{});
  }finally{x.w.close();}
});

test('Deslizar el dedo cancela la pulsación larga para permitir hacer scroll',async()=>{
  const x=await setup();try{
    const choice=x.button('[data-shift-id="night12"]');
    choice.dispatchEvent(new x.w.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:20,clientY:20}));
    x.d.dispatchEvent(new x.w.MouseEvent('pointermove',{bubbles:true,clientX:20,clientY:50}));
    await new Promise(resolve=>setTimeout(resolve,650));
    assert.equal(x.button('#shift-editor').hidden,true);
    assert.deepEqual(plain(x.w.CUAD),{});
  }finally{x.w.close();}
});

test('Mantener la paleta pulsada más de 1,8 segundos no cierra el editor al soltar ni cambia la herramienta activa',async()=>{
  const x=await setup();try{
    x.preset('morning');
    const choice=x.button('[data-shift-id="day12"]');
    choice.dispatchEvent(new x.w.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:20,clientY:20}));
    await new Promise(resolve=>setTimeout(resolve,1900));
    assert.equal(x.button('#shift-editor').hidden,false);
    choice.dispatchEvent(new x.w.MouseEvent('pointerup',{bubbles:true,button:0,clientX:20,clientY:20}));
    choice.click();
    assert.equal(x.button('#shift-editor').hidden,false);
    assert.equal(x.button('#shift-template').value,'day12');
    assert.equal(choice.getAttribute('aria-pressed'),'false');
    assert.equal(x.button('[data-shift-id="morning"]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(plain(x.w.CUAD),{});
  }finally{x.w.close();}
});

test('Mantener un día pulsado más de 1,8 segundos permite editar sin aplicar el turno seleccionado al soltar',async()=>{
  const x=await setup();try{
    x.apply('morning',7);x.preset('night12');
    const before=plain(x.w.CUAD),cell=x.cell(7);
    cell.dispatchEvent(new x.w.MouseEvent('pointerdown',{bubbles:true,button:0,clientX:20,clientY:20}));
    await new Promise(resolve=>setTimeout(resolve,1900));
    assert.equal(x.button('#dlg-overlay').classList.contains('abierto'),true);
    cell.dispatchEvent(new x.w.MouseEvent('pointerup',{bubbles:true,button:0,clientX:20,clientY:20}));
    cell.click();
    assert.equal(x.button('#dlg-overlay').classList.contains('abierto'),true);
    assert.deepEqual(plain(x.w.CUAD),before);
    assert.equal(x.d.querySelector('#dlg-tramos .t-ini').value,'06:00');
    x.button('#dlg-cancelar').click();x.cell(9).click();
    assert.deepEqual(plain(x.day(9).tramos),[{i:'19:00',f:'07:00'}],'La siguiente pulsación corta funciona con normalidad');
  }finally{x.w.close();}
});

test('Una plantilla dañada no introduce HTML ni horarios inválidos y permite seguir marcando',async()=>{
  for(const templates of ['{','[]',JSON.stringify({version:1,templates:{day12:[{i:'07:00" onfocus="alert(1)',f:'19:00'}],night12:[{i:'19:00',f:'19:00'}],unknown:[{i:'08:00',f:'16:00'}]}})]){
    const x=await setup({templates});try{
      assert.equal(x.d.querySelector('[onfocus]'),null);
      x.apply('day12',7);assert.equal(x.totals().horasTrabajadas,12);
      assert.deepEqual(plain(x.day(7).tramos),[{i:'07:00',f:'19:00'}]);
      x.apply('night12',9);assert.equal(x.totals().horasTrabajadas,24);
    }finally{x.w.close();}
  }
});

test('Recargar conserva solo códigos de turno conocidos y marcas Libre válidas sin permitir inyección',async()=>{
  const ids=['morning','afternoon','night','split','day12','night12'];
  const days={};
  ids.forEach((id,index)=>{days[index+1]={tramos:[{i:'08:00',f:'16:00'}],turno:id};});
  Object.assign(days,{
    7:{tramos:[],libre:true},
    8:{tramos:[{i:'08:00',f:'16:00'}],turno:'night12" onfocus="alert(1)'},
    9:{tramos:[],libre:'true',turno:'day12'},
    10:{tramos:[],vac:true,libre:true,turno:'morning'},
    11:{tramos:[{i:'08:00',f:'16:00'}],libre:true,turno:'unknown'},
    12:{tramos:[],turno:{toString:'night12'},libre:{value:true}}
  });
  const x=await setup({calendar:{'2026-10':days}});let stored;
  try{
    ids.forEach((id,index)=>assert.equal(x.day(index+1).turno,id));
    assert.equal(x.day(7).libre,true);
    for(const day of [8,9,10,11,12])assert.equal(x.day(day).turno,undefined);
    for(const day of [9,10,11,12])assert.equal(x.day(day).libre,undefined);
    assert.equal(x.d.querySelector('[onfocus]'),null);
    assert.equal(x.cell(8).querySelector('script,img'),null);
    x.w.guardarCuad();stored=x.w.localStorage.getItem(calendarKey);
    assert.doesNotMatch(stored,/onfocus|alert\(|unknown/);
  }finally{x.w.close();}
  const again=await setup({calendar:stored});try{
    ids.forEach((id,index)=>assert.equal(again.day(index+1).turno,id));
    assert.equal(again.day(7).libre,true);
    assert.equal(again.day(8).turno,undefined);
    assert.equal(again.day(11).libre,undefined);
    assert.equal(again.totals().horasTrabajadas,64);
  }finally{again.w.close();}
});

test('Los días son botones accesibles y el marcado invalida un resultado de nómina anterior',async()=>{
  const x=await setup();try{
    x.apply('day12',7);x.w.calcNominaRegistrado();assert.ok(x.w.ctxPDF.nomina);
    const cell=x.cell(9);assert.equal(cell.tagName,'BUTTON');assert.equal(cell.type,'button');
    assert.ok(cell.getAttribute('aria-label'));
    x.preset('morning');cell.click();assert.equal(x.w.ctxPDF.nomina,null);
    assert.equal(x.totals().horasTrabajadas,20);
  }finally{x.w.close();}
});

test('El diálogo de un día mantiene el foco con Tab, cierra con Escape y lo devuelve al calendario',async()=>{
  const x=await setup();try{
    const cell=x.cell(7);cell.focus();cell.click();
    const dialog=x.button('#dlg-overlay [role="dialog"]');
    assert.equal(dialog.getAttribute('aria-modal'),'true');
    assert.equal(dialog.getAttribute('aria-labelledby'),'dlg-titulo');
    const first=x.d.querySelector('#dlg-tramos .t-ini'),last=x.button('#dlg-guardar');
    assert.equal(x.d.activeElement,first);
    first.dispatchEvent(new x.w.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));
    assert.equal(x.d.activeElement,last);
    last.dispatchEvent(new x.w.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
    assert.equal(x.d.activeElement,first);
    first.dispatchEvent(new x.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    assert.equal(x.button('#dlg-overlay').classList.contains('abierto'),false);
    assert.equal(x.d.activeElement,cell);
    cell.click();
    x.d.querySelector('#dlg-tramos .t-ini').value='07:00';
    x.d.querySelector('#dlg-tramos .t-fin').value='19:00';
    x.button('#dlg-guardar').click();
    assert.equal(x.button('#dlg-overlay').classList.contains('abierto'),false);
    assert.equal(x.d.activeElement,x.cell(7),'Guardar conserva el foco aunque se vuelva a dibujar el calendario');
  }finally{x.w.close();}
});

test('Cambiar un turno navideño mantiene la compensación por descanso del mismo día',async()=>{
  const calendar={'2026-12':{'24':{tramos:[{i:'22:00',f:'06:00'}],vac:false,fest:false,nofest:false,descansoNavidad:true}}};
  const x=await setup({calendar});try{
    x.w.calMes=11;x.w.pintarCalendario();x.apply('night12',24);
    assert.equal(x.day(24).descansoNavidad,true);
    assert.deepEqual(plain(x.day(24).tramos),[{i:'19:00',f:'07:00'}]);
    assert.equal(x.w.nochesNavidadFormulario().length,1);
    assert.equal(x.w.nochesNavidadFormulario()[0].descanso,true);
  }finally{x.w.close();}
});

test('Las plantillas y los mismos horarios introducidos a mano producen la misma nómina y un PDF completo',async()=>{
  const quick=await setup(),manual=await setup();
  try{
    quick.apply('day12',5);quick.apply('night12',7);
    quick.customize('morning',[{i:'06:00',f:'10:00'},{i:'18:00',f:'22:00'}]);quick.apply('morning',9);
    const shifts=[
      [5,[{i:'07:00',f:'19:00'}]],
      [7,[{i:'19:00',f:'07:00'}]],
      [9,[{i:'06:00',f:'10:00'},{i:'18:00',f:'22:00'}]]
    ];
    for(const [day,times]of shifts){
      manual.cell(day).click();
      times.forEach((time,index)=>{
        if(index)manual.button('#dlg-add').click();
        const row=manual.d.querySelectorAll('#dlg-tramos .tramo')[index];
        row.querySelector('.t-ini').value=time.i;row.querySelector('.t-fin').value=time.f;
      });
      manual.button('#dlg-guardar').click();
    }
    assert.deepEqual(quick.totals(),manual.totals());
    const {jsPDF}=require('jspdf'),results=[],importe=v=>v.replace(/^\+/,'').replace(/(\d)(?=\d{3},\d{2} €)/,'$1.');
    for(const x of [quick,manual]){
      const printed=[];
      x.w.jspdf={jsPDF:function(options){
        const doc=new jsPDF(options),text=doc.text.bind(doc);
        doc.text=(value,...args)=>{printed.push([value].flat().join(' '));return text(value,...args);};
        return doc;
      }};
      x.w.eval(read('pdf-layout.js'));x.w.guardarOCompartir=()=>{};
      x.d.getElementById('irpf').value='10';
      x.w.calcNominaRegistrado();assert.ok(x.w.ctxPDF.nomina);
      const pdf=x.w.construirPDF('nomina');
      assert.equal(pdf.getNumberOfPages(),1);
      assert.equal(Buffer.from(pdf.output('arraybuffer')).subarray(0,5).toString(),'%PDF-');
      for(const row of x.w.leerResultado('resultado').flatMap(block=>block.filas))assert.ok(printed.includes(importe(row.v)),'PDF conserva importe '+row.v);
      assert.ok(printed.includes(importe(x.d.getElementById('r-neto').textContent)));
      for(const hour of ['7 a 19 h','6 a 10 h','18 a 22 h'])assert.ok(printed.some(value=>value.includes(hour)),'PDF conserva hora '+hour);
      results.push(plain(x.w.ctxPDF.nomina));
    }
    assert.deepEqual(results[0],results[1]);
  }finally{quick.w.close();manual.w.close();}
});
