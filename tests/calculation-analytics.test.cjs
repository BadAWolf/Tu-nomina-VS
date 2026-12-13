const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const plain=value=>JSON.parse(JSON.stringify(value));

async function setup(){
  const w=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'http://localhost:4173/',runScripts:'outside-only'}).window;
  w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.alert=message=>{throw Error(message);};w.HTMLElement.prototype.scrollIntoView=()=>{};
  const events=[];
  w.VigilanteAnalytics={track:(name,details)=>{events.push({name,details:plain(details||{})});return true;}};
  require('./load-calculator.cjs')(w);
  await new Promise(resolve=>setTimeout(resolve,20));
  // PDF preloading is unrelated to recording a successful calculation.
  w.cargarJsPDF=()=>{};
  const d=w.document;
  const set=(id,value)=>{const input=d.getElementById(id);input.value=String(value);input.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const click=id=>d.getElementById(id).click();
  const calculations=()=>events.filter(event=>event.name==='calculation_complete').map(event=>event.details);
  const calendar=()=>{click('modo-cuadrante');w.calAnio=2026;w.calMes=9;w.pintarCalendario();};
  return {w,d,set,click,calculations,calendar};
}

test('Successful payroll calculations record their current input mode exactly once, not mode selection or editing',async()=>{
  const x=await setup();try{
    x.set('hTTotal',162);x.set('hNoc',0);x.set('hFest',0);x.set('irpf',10);
    assert.deepEqual(x.calculations(),[]);
    x.click('btnCalc');
    assert.equal(x.d.getElementById('resultado').style.display,'block');
    assert.deepEqual(x.calculations(),[{calculator_type:'nomina',calculation_mode:'manual'}]);

    x.calendar();
    x.d.querySelector('.cal-cell[data-dia="7"]').click();
    x.d.querySelector('#dlg-tramos .t-ini').value='07:00';
    x.d.querySelector('#dlg-tramos .t-fin').value='19:00';
    x.click('dlg-guardar');
    assert.equal(x.w.totalesMes(2026,9).horasTrabajadas,12);
    assert.equal(x.calculations().length,1,'Choosing a mode or saving shifts is not a completed calculation');
    x.click('btnCalc');
    assert.deepEqual(x.calculations(),[
      {calculator_type:'nomina',calculation_mode:'manual'},
      {calculator_type:'nomina',calculation_mode:'cuadrante'}
    ]);

    x.click('modo-manual');x.set('hTTotal',162);x.click('btnCalc');
    assert.deepEqual(x.calculations()[2],{calculator_type:'nomina',calculation_mode:'manual'});
    assert.equal(x.calculations().length,3,'Switching back does not retain the previous mode or double count');
  }finally{x.w.close();}
});

test('Invalid payroll inputs and empty or conflicting calendars never record a completed calculation',async()=>{
  const x=await setup();try{
    x.set('hTTotal',0);x.click('btnCalc');
    assert.equal(x.d.getElementById('errorBox').style.display,'block');
    x.set('hTTotal',8);x.set('hNoc',9);x.click('btnCalc');
    assert.equal(x.d.getElementById('errorBox').style.display,'block');
    x.calendar();x.click('btnCalc');
    assert.equal(x.d.getElementById('errorBox').style.display,'block');
    x.w.CUAD['2026-10']={7:{tramos:[{i:'07:00',f:'15:00'},{i:'14:00',f:'19:00'}]}};
    x.click('btnCalc');
    assert.equal(x.d.getElementById('errorBox').style.display,'block');
    assert.deepEqual(x.calculations(),[]);
  }finally{x.w.close();}
});

test('Severance and sick-leave calculations identify their tool without inheriting the payroll mode',async()=>{
  const x=await setup();try{
    x.calendar();
    x.click('tab-finiquito');
    x.set('f-inicio','2024-03-01');x.set('f-fin','2026-10-05');x.set('f-vacas',10);
    x.click('btnCalcFiniquito');
    assert.equal(x.d.getElementById('resultado-finiquito').style.display,'block');
    x.click('tab-baja');x.set('b-dias',45);x.click('btnCalcBaja');
    assert.equal(x.d.getElementById('resultado-baja').style.display,'block');
    assert.deepEqual(x.calculations(),[{calculator_type:'finiquito'},{calculator_type:'baja'}]);

    x.set('f-inicio','2026-10-06');x.click('btnCalcFiniquito');
    x.set('b-dias',0);x.click('btnCalcBaja');
    assert.equal(x.calculations().length,2,'Rejected calculations do not increment the successful count');
  }finally{x.w.close();}
});

test('An account prompt without a completed calculation does not generate usage metrics',async()=>{
  const x=await setup();try{
    let prompts=0;x.w.VigilanteAuth={require:()=>{prompts++;}};
    x.click('btnCalcFiniquito');x.click('btnCalcBaja');
    assert.equal(prompts,2);assert.deepEqual(x.calculations(),[]);
  }finally{x.w.close();}
});
