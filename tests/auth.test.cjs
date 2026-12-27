const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
const member={id:'test-user',email:'test@example.test',email_confirmed_at:'2026-09-14',is_anonymous:false};
async function setup(state={}){
  const dom=new JSDOM(read('index.html'),{url:state.url||'http://localhost:4173/',runScripts:'outside-only',...(state.agent?{resources:{userAgent:state.agent}}:{})});
  const w=dom.window,d=w.document;w.alert=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.matchMedia=()=>({matches:false,addListener(){},addEventListener(){}});
  // Without a window for Google the whole page goes there and back; the tests that need one put it here.
  w.open=url=>{state.opened=url;return state.googleWindow||null;};
  if(state.arrived)w.NVEntrada=state.arrived;
  if(state.answer)w.localStorage.setItem('nv-entrada',JSON.stringify(state.answer));
  const calls=[];let callback;
  const auth={
    getUser:async()=>{state.verifications=(state.verifications||0)+1;if(state.renews){state.renews=false;callback('TOKEN_REFRESHED',{user:state.user});callback('INITIAL_SESSION',{user:state.user});await tick();}if(state.connectionLost)return {data:{user:null},error:{name:'AuthRetryableFetchError',status:0}};return state.networkError?Promise.reject(new Error('offline')):{data:{user:state.user||null},error:null};},
    onAuthStateChange:cb=>{callback=cb;},
    signUp:async data=>{calls.push(['signup',data]);return {data:{user:null,session:null},error:state.mailError||null};},
    signInWithPassword:async data=>{calls.push(['signin',data]);if(state.loginError)return {error:{code:'email_not_confirmed'}};state.user=member;callback('SIGNED_IN',{user:member});return {data:{user:member,session:{}},error:null};},
    resetPasswordForEmail:async(...args)=>{calls.push(['reset',...args]);return {error:state.mailError||null};},
    updateUser:async data=>{calls.push(['update',data]);return {data:{user:member},error:state.updateError||null};},
    resend:async data=>{calls.push(['resend',data]);return {error:null};},
    signInWithOAuth:async data=>{calls.push(['google',data]);return {data:{url:'https://accounts.example.test/'},error:null};},
    setSession:async tokens=>{calls.push(['session',tokens]);if(state.sessionError)return {data:{user:null,session:null},error:{name:'AuthRetryableFetchError',status:0}};state.user=state.enters||member;callback('SIGNED_IN',{user:state.user});return {data:{user:state.user,session:{}},error:null};},
    signOut:async()=>{state.user=null;callback('SIGNED_OUT',null);return {error:null};}
  };
  const rpc=async(name,args)=>{
    assert.equal(name,'save_marketing_choices');state.rpcArgs=args;
    const data={own_news:args.p_own_news,partner_offers:args.p_partner_offers,personalize:args.p_personalize,source:args.p_source};
    calls.push(['marketing',data]);if(state.marketingError)return {error:{code:'offline'}};
    const same=state.preferences?.email_at_consent===state.user.email && state.preferences?.own_news===data.own_news && state.preferences?.partner_offers===data.partner_offers && Boolean(state.preferences?.personalize)===data.personalize;
    state.preferences={...data,email_at_consent:state.user.email};
    state.profile=data.personalize?{age_band:args.p_age_band,province_code:args.p_province_code,city:args.p_city,email_at_consent:state.user.email}:null;
    return {error:null,data:same?[]:[data]};
  };
  w.__sdk={createClient:(_url,_key,options)=>{state.clientOptions=options;return {auth,rpc,from:table=>{
    const query={select:()=>query,eq:()=>query,in:async(_column,versions)=>{state.versionsAsked=versions;return {data:state.accepted?[{version:state.oldTerms?'2026-09-15':'2026-12-27'}]:[],error:null};},limit:async()=>({data:(state.accepted||state.historicalAcceptance)?[{version:'previous'}]:[],error:null}),maybeSingle:async()=>{
      if(table==='marketing_preferences' && state.preferencesReadGate)await state.preferencesReadGate;
      return {data:table==='marketing_profiles'?(state.profile||null):table==='marketing_preferences'?(state.preferences||null):null,error:table==='marketing_preferences'&&state.marketingReadError?{code:'offline'}:null};
    },insert:data=>{
      calls.push(['accept',data]);if(state.acceptError)return {error:{code:'offline'}};if(state.accepted&&!state.oldTerms)return {error:{code:'23505'}};state.accepted=true;state.oldTerms=false;return {error:null};}};return query;
  }};}};
  require('./load-calculator.cjs')(w);
  w.eval(read('auth-config.js').replace('googleEnabled: false','googleEnabled: true'));
  w.VIGILANTE_AUTH_CONFIG={...w.VIGILANTE_AUTH_CONFIG,captcha:{enabled:false,siteKey:''}};
  if(state.captcha){
    w.VIGILANTE_AUTH_CONFIG={...w.VIGILANTE_AUTH_CONFIG,captcha:{enabled:true,siteKey:'unit-test-only'}};
    w.VigilanteCaptcha={show(){},close(){},reset(){state.captchaToken=null;},take(){if(!state.captchaToken)throw Object.assign(new Error('captcha'),{code:'captcha_required'});return state.captchaToken;}};
  }
  w.eval(read('auth-ui.js'));
  for (const dialog of d.querySelectorAll('dialog')) {dialog.showModal=function(){this.open=true;};dialog.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};}
  w.eval(read('marketing.js'));
  state.analytics=[];w.VigilanteAnalytics={track:(...args)=>state.analytics.push(args)};
  if(!state.sdkMissing)w.VigilanteSupabase=w.__sdk;
  w.eval(read('auth.js'));
  await tick();
  return {w,d,state,calls,close:()=>w.close(),emit:event=>callback(event,{user:state.user}),click:id=>d.getElementById(id).click(),fill:(id,value)=>{d.getElementById(id).value=value;},submit:()=>d.getElementById('auth-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}))};
}
test('No public script uses import() or modules: Chrome 159 blocks them under the strict policy',()=>{
 for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.js')))assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,''),/\bimport\s*\(/,file);
 for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.html')))assert.doesNotMatch(read(file),/type="module"/,file);
 const w=new JSDOM('',{runScripts:'outside-only',url:'https://example.test/'}).window;w.eval(read('vendor/supabase.iife.js')+';window.__made=typeof VigilanteSupabase.createClient');assert.equal(w.__made,'function');w.close();
});
test('Without the accounts file the buttons explain it instead of doing nothing',async()=>{
 const x=await setup({sdkMissing:true});try{
  const tag=x.d.querySelector('script[src^="vendor/supabase.iife.js"]');tag.dispatchEvent(new x.w.Event('error'));await tick();
  const again=x.d.head.querySelector('script[src*="otra=1"]');assert.equal(again.integrity,tag.integrity);again.dispatchEvent(new x.w.Event('error'));await tick();
  x.d.querySelector('[data-auth-open="signin"]').click();x.click('auth-google');await tick();
  assert.match(x.d.getElementById('auth-status').textContent,/Recarga la página/);assert.equal(x.calls.length,0);
 }finally{x.close();}
});
test('A second attempt at the accounts file is enough to sign in with Google',async()=>{
 const x=await setup({sdkMissing:true});try{
  x.d.querySelector('script[src^="vendor/supabase.iife.js"]').dispatchEvent(new x.w.Event('error'));await tick();
  x.w.VigilanteSupabase=x.w.__sdk;x.d.head.querySelector('script[src*="otra=1"]').dispatchEvent(new x.w.Event('load'));await tick();
  x.d.querySelector('[data-auth-open="signin"]').click();x.click('auth-google');await tick();
  assert.equal(x.calls.filter(c=>c[0]==='google').length,1);
 }finally{x.close();}
});
test('Guest can calculate repeatedly; PDF, finiquito and baja request registration',async()=>{
 const x=await setup();try{x.fill('hTTotal','162');x.click('btnCalc');assert.notEqual(x.d.getElementById('r-neto').textContent,'—');const first=x.d.getElementById('r-neto').textContent;
 x.fill('hTTotal','190');x.click('btnCalc');assert.notEqual(x.d.getElementById('r-neto').textContent,first);
 for(const id of ['btnPdfNomina','tab-finiquito','tab-baja']){x.click(id);await tick();assert.equal(x.d.getElementById('auth-dialog').open,true);assert.equal(x.d.getElementById('view-nomina').style.display,'block');x.click('auth-close');}
 }finally{x.close();}
});

test('Vacation switch requests registration and cancelling leaves ordinary payroll available',async()=>{
 const x=await setup();try{
  assert.equal(x.d.getElementById('vac-plus-field').hidden,true);
  x.fill('hTTotal','162');x.click('btnCalc');const original=x.d.getElementById('r-neto').textContent;
  x.click('switchVac');await tick();
  assert.equal(x.d.getElementById('auth-dialog').open,true);
  assert.equal(x.d.getElementById('switchVac').checked,false);
  assert.equal(x.d.getElementById('vac-field').style.display,'none');
  assert.match(x.d.querySelector('.account-plan-featured').textContent,/Añadir vacaciones/);
  x.click('auth-close');x.click('btnCalc');assert.equal(x.d.getElementById('r-neto').textContent,original);
 }finally{x.close();}
});

test('Signing in resumes the requested vacation switch; logging out locks it and clears the stale result',async()=>{
 const x=await setup({accepted:true});try{
  x.click('switchVac');await tick();
  x.d.querySelector('[data-auth-open="signin"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('switchVac').checked,true);
  assert.equal(x.d.getElementById('vac-field').style.display,'block');
  assert.equal(x.d.getElementById('vac-plus-field').hidden,false);
  x.fill('hTTotal','150');x.fill('diasVac','5');x.click('btnCalc');await tick();
  assert.equal(x.w.ctxPDF.nomina['Vacaciones'],'5 días (26,13 h)');
  x.click('account-signout');await tick();
  assert.equal(x.d.getElementById('switchVac').checked,false);
  assert.equal(x.d.getElementById('vac-field').style.display,'none');
  assert.equal(x.d.getElementById('vac-plus-field').hidden,true);
  assert.equal(x.d.getElementById('resultado').style.display,'none');assert.equal(x.w.ctxPDF.nomina,null);
  x.click('btnCalc');assert.ok(x.w.ctxPDF.nomina);assert.equal(x.w.ctxPDF.nomina['Vacaciones'],'Ninguna');
 }finally{x.close();}
});

test('Unverified accounts, missing terms and failed verification cannot enable holidays',async()=>{
 for(const state of [{user:{...member,email_confirmed_at:null},accepted:true},{user:member,accepted:false},{user:member,accepted:true,networkError:true}]){
  const x=await setup(state);try{
   x.click('switchVac');await tick();assert.equal(x.d.getElementById('switchVac').checked,false);assert.equal(x.d.getElementById('auth-dialog').open,true);
  }finally{x.close();}
 }
});

test('Calendar vacation creation requires an account while ordinary shifts remain free',async()=>{
 const x=await setup({accepted:true});try{
  x.click('modo-cuadrante');x.w.abrirDialogo(4);x.click('dlg-vac');await tick();
  assert.equal(x.d.getElementById('dlg-vac').checked,false);assert.equal(x.d.getElementById('auth-dialog').open,true);
  x.click('auth-close');x.d.querySelector('.t-ini').value='08:00';x.d.querySelector('.t-fin').value='16:00';x.click('dlg-guardar');
  const key=x.w.claveMes(x.w.calAnio,x.w.calMes);assert.equal(x.w.CUAD[key]['4'].vac,false);assert.equal(x.w.CUAD[key]['4'].tramos.length,1);
  x.w.abrirDialogo(5);x.click('dlg-vac');await tick();
  x.d.querySelector('[data-auth-open="signin"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('dlg-vac').checked,true);x.click('dlg-guardar');await tick();assert.equal(x.w.CUAD[key]['5'].vac,true);
  assert.equal(x.d.getElementById('vac-plus-field').hidden,false);
  x.click('btnCalc');await tick();assert.match(x.w.ctxPDF.nomina['Vacaciones'],/^1 día/);
  const saved=x.w.localStorage.getItem('cuadrante_vigilante');x.click('account-signout');await tick();
  assert.equal(x.w.localStorage.getItem('cuadrante_vigilante'),saved);
  assert.equal(x.d.getElementById('vac-plus-field').hidden,true);
  x.click('btnCalc');await tick();assert.equal(x.d.getElementById('auth-dialog').open,true);assert.equal(x.w.ctxPDF.nomina,null);
 }finally{x.close();}
});

test('Previously stored vacations cannot bypass registration, and are not erased when the request is cancelled',async()=>{
 const x=await setup();try{
  const key=x.w.claveMes(x.w.calAnio,x.w.calMes);x.w.CUAD[key]={'1':{tramos:[],vac:true,fest:false}};x.w.guardarCuad();
  const saved=x.w.localStorage.getItem('cuadrante_vigilante');x.click('modo-cuadrante');x.click('btnCalc');await tick();
  assert.equal(x.d.getElementById('auth-dialog').open,true);assert.equal(x.w.ctxPDF.nomina,null);x.click('auth-close');
  assert.equal(x.w.localStorage.getItem('cuadrante_vigilante'),saved);
  x.w.abrirDialogo(1);x.click('dlg-guardar');await tick();assert.equal(x.d.getElementById('auth-dialog').open,true);
  x.click('auth-close');assert.equal(x.w.localStorage.getItem('cuadrante_vigilante'),saved);
  x.click('dlg-vac');x.click('dlg-guardar');assert.equal(x.d.getElementById('auth-dialog').open,false);assert.equal(x.w.CUAD[key],undefined);
 }finally{x.close();}
});

test('An expired session preserves requested manual vacation days when the person signs back in',async()=>{
 const x=await setup({accepted:true});try{
  x.fill('hTTotal','150');x.d.getElementById('switchVac').checked=true;x.fill('diasVac','7');x.click('btnCalc');await tick();
  assert.equal(x.w.ctxPDF.nomina,null);assert.equal(x.d.getElementById('auth-dialog').open,true);
  x.d.querySelector('[data-auth-open="signin"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('diasVac').value,'7');assert.equal(x.d.getElementById('switchVac').checked,true);
  assert.match(x.w.ctxPDF.nomina['Vacaciones'],/^7 días/);
 }finally{x.close();}
});

test('Rapid member actions reuse verification, but logout immediately invalidates it',async()=>{
 const x=await setup({user:member,accepted:true});try{
 const initial=x.state.verifications;let completed=0;
 await Promise.all(Array.from({length:10},()=>x.w.VigilanteAuth.require(()=>completed++)));
 assert.equal(completed,10);assert.equal(x.state.verifications,initial);
 x.state.user=null;x.emit('SIGNED_OUT');
 await x.w.VigilanteAuth.require(()=>completed++);
 assert.equal(completed,10);assert.equal(x.d.getElementById('account-member').hidden,true);
 assert.equal(x.d.getElementById('auth-dialog').open,true);
 }finally{x.close();}
});

test('Confirmed user can leave without accepting terms or unlocking tools',async()=>{
 const x=await setup({user:member,accepted:false});try{
 assert.equal(x.d.getElementById('account-member').hidden,false);
 assert.equal(x.d.getElementById('account-title').textContent,'Has iniciado sesión');
 let unlocked=false;await x.w.VigilanteAuth.require(()=>{unlocked=true;});
 assert.equal(unlocked,false);assert.equal(x.d.getElementById('auth-title').textContent,'Último paso');
 x.click('auth-close');x.click('account-signout');await tick();
 assert.equal(x.d.getElementById('account-member').hidden,true);
 assert.equal(x.calls.some(c=>c[0]==='accept'),false);
 }finally{x.close();}
});

test('Double form submission sends only one signup request',async()=>{
 const x=await setup();try{
 x.d.querySelector('[data-auth-open="signup"]').click();x.fill('auth-email','test@example.test');
 x.fill('auth-password','test-password-123');x.d.getElementById('auth-terms').checked=true;
 x.submit();x.submit();await tick();
 assert.equal(x.calls.filter(c=>c[0]==='signup').length,1);
 }finally{x.close();}
});

test('Stalled auth requests abort and caller cancellation is preserved',async()=>{
 const x=await setup();try{
 const original=x.w.setTimeout.bind(x.w);x.w.setTimeout=(fn,delay)=>original(fn,delay===12000?2:delay);
 x.w.fetch=(_input,init)=>new Promise((resolve,reject)=>{
 const abort=()=>reject(new x.w.DOMException('Aborted','AbortError'));
 if(init.signal.aborted)abort();else init.signal.addEventListener('abort',abort,{once:true});
 });
 await assert.rejects(x.state.clientOptions.global.fetch('https://example.invalid'),{name:'AbortError'});
 const controller=new x.w.AbortController();controller.abort();
 await assert.rejects(x.state.clientOptions.global.fetch('https://example.invalid',{signal:controller.signal}),{name:'AbortError'});
 }finally{x.close();}
});
test('Signup asks for the password once, can show it, and needs the conditions ticked',async()=>{
 const x=await setup();try{
 x.d.querySelector('[data-auth-open="signup"]').click();
 const password=x.d.getElementById('auth-password'),reveal=x.d.getElementById('auth-reveal');
 assert.equal(x.d.querySelectorAll('#auth-form input[type="password"]').length,1);
 x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');
 x.submit();await tick();assert.equal(x.calls.length,0,'conditions are not ticked by default');
 reveal.click();assert.equal(password.type,'text');assert.equal(reveal.textContent,'Ocultar');assert.equal(reveal.getAttribute('aria-pressed'),'true');
 x.d.getElementById('auth-terms').checked=true;x.submit();await tick();
 assert.equal(password.type,'password','the password is hidden again before sending');
 assert.equal(x.calls[0][0],'signup');assert.equal(x.calls[0][1].password,'test-password-123');
 assert.match(x.d.getElementById('auth-status').textContent,/confirmar tu cuenta/);assert.equal(x.d.getElementById('account-member').hidden,true);
 reveal.click();x.click('auth-close');assert.equal(password.type,'password');
 }finally{x.close();}
});
test('Tabs switch between signing in and signing up; other links appear only when they help',async()=>{
 const x=await setup({loginError:true});try{
 const tab=mode=>x.d.querySelector('#auth-tabs [data-auth-open="'+mode+'"]'),hidden=id=>x.d.getElementById(id).hidden;
 x.d.querySelector('.topbar-login').click();
 assert.equal(tab('signin').getAttribute('aria-pressed'),'true');assert.equal(tab('signup').getAttribute('aria-pressed'),'false');
 assert.equal(hidden('auth-forgot'),false);assert.equal(hidden('auth-resend'),true);
 tab('signup').click();assert.equal(x.d.getElementById('auth-title').textContent,'Crea tu cuenta gratis');
 assert.equal(tab('signup').getAttribute('aria-pressed'),'true');assert.equal(hidden('auth-forgot'),true);
 tab('signin').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.submit();await tick();
 assert.match(x.d.getElementById('auth-status').textContent,/Confirma primero tu correo/);assert.equal(hidden('auth-resend'),false);
 x.click('auth-forgot');assert.equal(x.d.getElementById('auth-title').textContent,'Recupera tu contraseña');assert.equal(hidden('auth-resend'),true);
 }finally{x.close();}
});
test('The account card shows shortcuts to members and only the activation to the rest',async()=>{
 const x=await setup({user:member,accepted:true});try{
 assert.equal(x.d.getElementById('account-title').textContent,'Mi cuenta');assert.equal(x.d.getElementById('account-avatar').textContent,'T');
 assert.equal(x.d.getElementById('account-links').hidden,false);assert.equal(x.d.getElementById('account-activate').hidden,true);
 x.d.querySelector('[data-account-tab="finiquito"]').click();await tick();assert.equal(x.d.getElementById('view-finiquito').style.display,'block');
 }finally{x.close();}
 const y=await setup({user:member});try{
 assert.equal(y.d.getElementById('account-links').hidden,true);assert.equal(y.d.getElementById('account-activate').hidden,false);
 y.click('auth-close');y.click('account-activate');assert.equal(y.d.getElementById('auth-title').textContent,'Último paso');assert.equal(y.d.getElementById('auth-tabs').hidden,true);
 }finally{y.close();}
});
test('Verified user must accept terms before restricted actions; server acceptance resumes requested tab',async()=>{
 const x=await setup({user:member});try{x.click('tab-baja');await tick();assert.equal(x.d.getElementById('auth-title').textContent,'Último paso');assert.equal(x.d.getElementById('auth-terms').checked,false);
 x.d.getElementById('auth-terms').checked=true;x.submit();await tick();await tick();assert.equal(x.calls[0][0],'accept');assert.equal(x.d.getElementById('view-baja').style.display,'block');assert.equal(x.d.getElementById('account-member').hidden,false);
 }finally{x.close();}
});
test('Confirmed member signs in and signs out; logout locks restricted views',async()=>{
 const x=await setup({accepted:true});try{x.d.querySelector('[data-auth-open="signin"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.submit();await tick();await tick();assert.equal(x.d.getElementById('account-member').hidden,false);assert.equal(x.d.getElementById('auth-dialog').open,false);
 x.click('tab-finiquito');await tick();assert.equal(x.d.getElementById('view-finiquito').style.display,'block');x.click('account-signout');await tick();assert.equal(x.d.getElementById('view-finiquito').style.display,'none');
 }finally{x.close();}
});
test('Anonymous or unconfirmed sessions do not unlock member features',async()=>{
 for(const user of [{...member,email_confirmed_at:null},{...member,is_anonymous:true}]){const x=await setup({user,accepted:true});try{x.click('tab-baja');await tick();assert.equal(x.d.getElementById('account-member').hidden,true);assert.equal(x.d.getElementById('auth-title').textContent,'Crea tu cuenta gratis');}finally{x.close();}}
});
test('Recovery hides signup fields and updates password only after recovery event',async()=>{
 const x=await setup();try{x.d.querySelector('[data-auth-open="reset"]').click();x.fill('auth-email','test@example.test');x.submit();await tick();assert.equal(x.calls[0][0],'reset');assert.equal(x.d.getElementById('auth-password').disabled,true);
 x.state.user=member;x.state.accepted=true;x.emit('PASSWORD_RECOVERY');await tick();assert.equal(x.d.getElementById('auth-title').textContent,'Elige una contraseña nueva');x.fill('auth-password','new-test-password-456');x.submit();await tick();assert.equal(x.calls[1][0],'update');assert.equal(x.d.getElementById('auth-dialog').open,false);
 }finally{x.close();}
});
test('Offline verification fails closed while payroll keeps working',async()=>{
 const x=await setup({networkError:true});try{x.fill('hTTotal','162');x.click('btnCalc');assert.notEqual(x.d.getElementById('r-neto').textContent,'—');x.click('tab-baja');await tick();assert.equal(x.d.getElementById('auth-dialog').open,true);assert.equal(x.d.getElementById('account-member').hidden,true);}finally{x.close();}
});
test('Coming back with an expired token recognises the member while the session renews itself',async()=>{
 const x=await setup({user:member,accepted:true,renews:true});try{
  await tick();await tick();
  assert.equal(x.d.getElementById('account-title').textContent,'Mi cuenta');assert.equal(x.d.getElementById('account-guest').hidden,true);
  assert.equal(x.w.VigilanteAuth.member,true);assert.equal(x.d.getElementById('auth-dialog').open,false);
 }finally{x.close();}
});
test('Losing the connection keeps the member in the same view instead of logging out',async()=>{
 const x=await setup({user:member,accepted:true});try{
  x.emit('SIGNED_IN');await tick();x.click('tab-finiquito');await tick();
  assert.equal(x.d.getElementById('view-finiquito').style.display,'block');
  x.state.connectionLost=true;x.emit('SIGNED_IN');await tick();
  assert.equal(x.w.VigilanteAuth.member,true);assert.equal(x.d.getElementById('view-finiquito').style.display,'block');
  assert.equal(x.d.getElementById('auth-dialog').open,false);
  x.state.connectionLost=false;x.state.user=null;x.emit('SIGNED_OUT');await tick();
  assert.equal(x.w.VigilanteAuth.member,false);assert.equal(x.d.getElementById('view-nomina').style.display,'block');
 }finally{x.close();}
});
test('A member without connection is told so, not asked to register, and recovers when it returns',async()=>{
 const x=await setup({user:member,accepted:true,connectionLost:true});try{
  x.click('tab-finiquito');await tick();
  assert.equal(x.w.VigilanteAuth.member,false);assert.equal(x.d.getElementById('auth-dialog').open,false);
  assert.match(x.d.getElementById('account-notice').textContent,/Revisa la conexión/);
  x.state.connectionLost=false;x.w.dispatchEvent(new x.w.Event('online'));await tick();
  assert.equal(x.w.VigilanteAuth.member,true);
 }finally{x.close();}
});
test('Settlement warns about the deadline to challenge a dismissal, on screen and in the PDF notes',async()=>{
 const x=await setup({user:member,accepted:true});try{
  const notice=x.d.getElementById('f-aviso-plazo');let notes=null;
  x.fill('f-inicio','2024-03-01');x.fill('f-fin','2026-10-05');x.fill('f-tipodespido','improcedente');x.w.calcFiniquitoRegistrado();
  assert.equal(notice.hidden,false);assert.match(notice.textContent,/20 días hábiles/);
  x.w.VigilantePDF={create:options=>{notes=options.notes;throw new Error('stop');}};
  assert.throws(()=>x.w.construirPDF('finiquito'));assert.ok(Array.from(notes).includes(notice.textContent));
  x.fill('f-tipodespido','voluntaria');x.w.calcFiniquitoRegistrado();assert.equal(notice.hidden,true);
  assert.throws(()=>x.w.construirPDF('finiquito'));assert.equal(notes.length,1);
 }finally{x.close();}
});
test('The owner is named only in the privacy policy, and the site publishes no tax number or home address',()=>{
 for(const file of fs.readdirSync(root).filter(name=>name.endsWith('.html'))){
  const html=read(file),legal=file==='privacidad.html';
  assert.equal(/Carlos|Adán/.test(html),legal,file);
  if(['condiciones.html','privacidad.html'].includes(file))assert.match(html,/name="robots" content="noindex/);
  assert.doesNotMatch(html,/autónomo[.,]/,file);assert.doesNotMatch(html,/\bNIF\b|Domicilio:|domicilio profesional/,file);
 }
});
test('Whoever comes back signed in is never drawn as a visitor first',()=>{
 const page=(file,hash,stored)=>{
  const dom=new JSDOM('<!doctype html><html><body><div id="guide-gate"></div></body></html>',{url:'https://calculadoravigilante.com/'+file+hash,runScripts:'outside-only'});
  if(stored)dom.window.localStorage.setItem('sb-qhqbrtxzbfokqdlhstuo-auth-token','{}');
  dom.window.eval(read('entrada.js'));if(file)dom.window.eval(read('guide-gate.js'));
  const result=[dom.window.document.documentElement.className,dom.window.location.hash,dom.window.NVEntrada?.type];dom.window.close();return result;
 };
 const back='#access_token=a.b.c&refresh_token=r1&token_type=bearer';
 assert.deepEqual(page('','',false),['','',undefined]);
 assert.deepEqual(page('','#registro',false),['','#registro',undefined]);
 assert.deepEqual(page('','#error=access_denied&error_code=otp_expired',false),['','#error=access_denied&error_code=otp_expired',undefined]);
 assert.deepEqual(page('','',true),['nv-session-pending','',undefined]);
 // The answer leaves the address at once and waits for auth.js.
 assert.deepEqual(page('',back,false),['nv-session-pending nv-session-returning','','']);
 assert.deepEqual(page('',back+'&type=recovery',false),['nv-session-pending nv-session-returning','','recovery']);
 assert.deepEqual(page('convenio-2026.html','',false),['guide-gated','',undefined]);
 assert.deepEqual(page('convenio-2026.html',back,false),['nv-session-pending nv-session-returning','','']);
 // It has to run before anything is painted: right after the one that sets dark mode, neither deferred nor asynchronous.
 for(const file of fs.readdirSync(root).filter(name=>name.endsWith('.html')&&/<script src="auth\.js/.test(read(name)))){
  const [theme,first]=read(file).match(/<script src="[^>]*>/g);
  assert.match(theme,/tema\.js/,file);assert.match(first,/entrada\.js/,file);assert.doesNotMatch(theme+first,/defer|async/,file);
 }
});
test('The window opened for Google hands over the answer and closes; email links never do',async()=>{
 const back='#access_token=a.b.c&refresh_token=r1&token_type=bearer',refused='#error=access_denied&error_description=The+user+denied+your+request';
 const visit=(hash,opened)=>{
  const w=new JSDOM('<!doctype html><html><head></head><body><main>Portada</main></body></html>',{url:'https://calculadoravigilante.com/'+hash,runScripts:'outside-only'}).window;
  const state={closed:0,end:w.close.bind(w)};w.close=()=>state.closed++;
  if(opened)w.localStorage.setItem('nv-ventana',String(opened));
  w.eval(read('entrada.js'));state.answer=JSON.parse(w.localStorage.getItem('nv-entrada'));state.mark=w.localStorage.getItem('nv-ventana');state.text=w.document.body.textContent;state.hash=w.location.hash;
  return {w,...state,state};
 };
 for(const [hash,text,token,error] of [[back,'Entrando…','a.b.c',null],[refused,'Volviendo…',null,'access_denied']]){
  const x=visit(hash,Date.now());try{
   assert.equal(x.answer.access_token,token);assert.equal(x.answer.error,error);assert.equal(x.mark,null);assert.equal(x.text,text);assert.equal(x.hash,'');
   assert.equal(x.w.document.documentElement.className,'');assert.equal(x.w.NVEntrada,undefined);assert.equal(x.state.closed,0);
   // The page behind has taken the answer.
   x.w.dispatchEvent(new x.w.StorageEvent('storage',{key:'nv-entrada',newValue:null}));assert.equal(x.state.closed,1);
  }finally{x.state.end();}
 }
 // Nobody asked for a window, or that was long ago: an ordinary page.
 for(const [hash,opened] of [[back,0],[back,Date.now()-3600000],[back+'&type=recovery',Date.now()],[back+'&type=signup',Date.now()],['#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',Date.now()],['',Date.now()]]){
  const x=visit(hash,opened);try{assert.equal(x.answer,null,hash);assert.equal(x.text,'Portada');}finally{x.state.end();}
 }
});
test('The guessed session gives way to the checked one, whatever the answer',async()=>{
 for(const [state,signedIn] of [[{user:member,accepted:true},true],[{},false],[{networkError:true},false]]){
  const x=await setup(state);try{
   const root=x.d.documentElement;root.classList.add('nv-session-pending','nv-session-returning');
   x.emit(state.user?'SIGNED_IN':'SIGNED_OUT');await tick();
   assert.equal(root.classList.contains('nv-session-pending'),false);assert.equal(root.classList.contains('nv-session-returning'),false);
   assert.equal(x.w.VigilanteAuth.member,signedIn);
  }finally{x.close();}
 }
});
test('On a phone the window opens without raising the keyboard; on a computer the email is ready',async()=>{
 for(const touch of [true,false]){
  const x=await setup();try{
   x.w.matchMedia=query=>({matches:touch&&/hover: none/.test(query),addListener(){},addEventListener(){}});
   x.d.querySelector('[data-auth-open="signin"]').click();
   assert.equal(x.d.activeElement.id,touch?'auth-title':'auth-email');
   x.d.querySelector('#auth-tabs [data-auth-open="signup"]').click();
   assert.equal(x.d.activeElement.id,touch?'auth-title':'auth-email');
  }finally{x.close();}
 }
});
test('A finger never drags the page behind an open window, and the header stays while the content moves',async()=>{
 const x=await setup();try{
  x.d.querySelector('[data-auth-open="signup"]').click();
  const dialog=x.d.getElementById('auth-dialog'),body=dialog.querySelector('.auth-body');
  const drag=(target,fingers=1)=>{const event=new x.w.Event('touchmove',{bubbles:true,cancelable:true});event.touches=Array(fingers).fill({});target.dispatchEvent(event);return event.defaultPrevented;};
  const size=(content,visible)=>{Object.defineProperty(body,'scrollHeight',{value:content,configurable:true});Object.defineProperty(body,'clientHeight',{value:visible,configurable:true});};
  await tick();
  size(500,500);assert.equal(drag(dialog),true);assert.equal(drag(body),true);assert.equal(drag(x.d.getElementById('auth-title')),true);
  size(900,500);assert.equal(drag(x.d.getElementById('auth-title')),false);assert.equal(drag(dialog.querySelector('.auth-top')),true);assert.equal(drag(dialog),true);
  assert.equal(drag(dialog,2),false,'pinch zoom keeps working');
  assert.equal(drag(x.d.body),true,'the dimmed area may not belong to the dialog');
  assert.equal(body.contains(dialog.querySelector('.auth-top')),false);
  size(500,500);
  const event=(type,data)=>{const e=new x.w.Event(type,{bubbles:true,cancelable:true});Object.assign(e,data);x.d.body.dispatchEvent(e);return e.defaultPrevented;};
  assert.equal(event('wheel',{}),true);assert.equal(event('wheel',{ctrlKey:true}),false,'zoom keeps working');
  assert.equal(event('keydown',{key:'PageDown'}),true);assert.equal(event('keydown',{key:'a'}),false);assert.equal(event('keydown',{key:'Tab'}),false);
  const css=read('auth.css');
  // Hiding the overflow of the page would take its scrollbar away and leave a pale strip in its place.
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/html[^{}]*\{[^}]*overflow/);assert.match(css,/\.auth-body\{[^}]*overflow-y:auto;overscroll-behavior:contain/);
  // Same size and place in every step, in units that Safari does not recalculate when its bars move.
  assert.match(css,/\.auth-dialog\{position:fixed;inset:0;margin:auto;[^}]*height:min\(calc\(100% - 1\.5rem\),40rem\)/);assert.doesNotMatch(css,/[0-9]dvh/);
  x.click('auth-close');await tick();assert.equal(drag(x.d.body),false,'the page moves again once the window is closed');
 }finally{x.close();}
});
test('With the keyboard on screen the end of the form can still be reached',()=>{
 const w=new JSDOM('<!doctype html><html><body></body></html>',{runScripts:'outside-only'}).window;try{
  const view=w.visualViewport=new w.EventTarget();Object.defineProperty(w.document.documentElement,'clientHeight',{value:700});
  w.eval(read('auth-ui.js'));
  const room=(scale,height)=>{Object.assign(view,{scale,height});view.dispatchEvent(new w.Event('resize'));return w.document.getElementById('auth-dialog').style.getPropertyValue('--auth-keyboard');};
  assert.equal(room(1,400),'300px');assert.equal(room(1,690),'0px');assert.equal(room(2,350),'0px','zooming in is not a keyboard');
  assert.match(read('auth.css'),/padding:[^;]*var\(--auth-keyboard,0px\)/);
 }finally{w.close();}
});
test('After asking for an email the button counts down, so nobody cancels their own link by asking twice',async()=>{
 const x=await setup();try{
  const submit=x.d.getElementById('auth-submit'),status=x.d.getElementById('auth-status'),resend=x.d.getElementById('auth-resend'),email=x.d.getElementById('auth-email');
  const type=value=>{email.value=value;email.dispatchEvent(new x.w.Event('input',{bubbles:true}));};
  x.w.VigilanteAuth.open('reset');type('ana@example.test');x.submit();await tick();
  assert.equal(submit.disabled,true);assert.match(submit.textContent,/^Enviado\. Podrás pedir otro en \d+ s$/);assert.match(status.textContent,/Si pides otro, el anterior deja de servir/);
  // Another address does not have to wait, and the wait is still there on coming back to the first one.
  type('luis@example.test');assert.equal(submit.disabled,false);assert.equal(submit.textContent,'Enviar enlace de recuperación');type(' ANA@example.test ');assert.equal(submit.disabled,true);
  // It never follows to another step.
  x.w.VigilanteAuth.open('signin');assert.equal(submit.disabled,false);assert.equal(submit.textContent,'Entrar');x.w.VigilanteAuth.open('reset');assert.equal(submit.disabled,true);
  const later=x.w.Date.now()+61000;x.w.Date.now=()=>later;type('ana@example.test');assert.equal(submit.disabled,false);
  assert.equal(x.calls.filter(call=>call[0]==='reset').length,1);
  // Signing up offers another email, but not before a minute.
  x.w.VigilanteAuth.open('signup');type('nueva@example.test');x.fill('auth-password','una-clave-larga');x.d.getElementById('auth-terms').checked=true;x.submit();await tick();
  assert.equal(resend.hidden,false);assert.equal(resend.disabled,true);assert.match(resend.textContent,/Podrás pedir otro correo en \d+ s/);
 }finally{x.close();}
});
test('The server limit on emails is explained as an email already on its way',async()=>{
 for(const mode of ['reset','signup']){const x=await setup({mailError:{code:'over_email_send_rate_limit',status:429}});try{
  x.w.VigilanteAuth.open(mode);x.fill('auth-email','ana@example.test');x.fill('auth-password','una-clave-larga');x.d.getElementById('auth-terms').checked=true;x.submit();await tick();
  assert.match(x.d.getElementById('auth-status').textContent,/Acabamos de enviarte un correo/);
  assert.equal(x.d.getElementById(mode==='reset'?'auth-submit':'auth-resend').disabled,true);assert.equal(x.d.getElementById('auth-resend').hidden,mode==='reset');
 }finally{x.close();}}
});
test('Choosing the same password again is not an error, and a short one is caught before sending it',async()=>{
 const x=await setup({user:member,accepted:true,updateError:{code:'same_password',status:422}});try{
  x.emit('PASSWORD_RECOVERY');await tick();
  x.fill('auth-password','corta');x.submit();await tick();
  assert.match(x.d.getElementById('auth-status').textContent,/al menos 12 caracteres/);assert.equal(x.calls.length,0);
  x.fill('auth-password','la-misma-de-siempre');x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('auth-dialog').open,false);assert.equal(x.w.VigilanteAuth.member,true);assert.match(x.d.getElementById('account-toast').textContent,/ya era tu contraseña/);
 }finally{x.close();}
});
test('Google is not offered as a dead end inside other apps, and the Google app goes with the whole page',async()=>{
 const ios='Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
 for(const agent of [ios+'Mobile/15E148 musical_ly_43.1.0 JsSdk/2.0 BytedanceWebview/d8a21c6',ios+'Mobile/15E148 [FBAN/FBIOS;FBAV/500.0.0;FBDV/iPhone16,1]',ios+'Mobile/15E148 Instagram 400.0.0 (iPhone16,1)','Mozilla/5.0 (Linux; Android 15; SM-A556B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36']){
  const x=await setup({agent});try{
   x.w.VigilanteAuth.open('signin');const note=x.d.getElementById('auth-google-note');assert.equal(note.hidden,true);
   x.click('auth-google');await tick();assert.equal(x.state.opened,undefined,agent);assert.equal(x.calls.length,0);assert.equal(note.hidden,false);assert.match(note.textContent,/Chrome o Safari/);
   assert.equal(x.d.getElementById('auth-google').disabled,false);x.w.VigilanteAuth.open('signup');assert.equal(note.hidden,true);
  }finally{x.close();}
 }
 for(const [agent,own] of [[ios+'GSA/451.3.1037362368 Mobile/15E148 Safari/604.1',false],[ios+'CriOS/159.0.8154.57 Mobile/15E148 Safari/604.1',true],[ios+'Version/27.2 Mobile/15E148 Safari/604.1',true],['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/148.0.0.0 Mobile Safari/537.36',true]]){
  const x=await setup({agent,googleWindow:{close(){}}});try{
   x.w.VigilanteAuth.open('signin');x.click('auth-google');await tick();assert.equal(Boolean(x.state.opened),own,agent);assert.equal(x.calls.length,own?0:1);
  }finally{x.close();}
 }
});
test('If a browser leaves the window out of view, it is brought back; every account window behaves the same',async()=>{
 const x=await setup({user:member,accepted:true});try{
  const auth=x.d.getElementById('auth-dialog');let top=1500;auth.getBoundingClientRect=()=>({top:top+(parseFloat(auth.style.getPropertyValue('--auth-shift'))||0)});
  // The real element reflects «open» as an attribute, which is what the page watches.
  const show=async dialog=>{dialog.setAttribute('open','');await tick();};
  await show(auth);assert.equal(auth.style.getPropertyValue('--auth-shift'),'-1488px');
  auth.removeAttribute('open');auth.dispatchEvent(new x.w.Event('close'));assert.equal(auth.style.getPropertyValue('--auth-shift'),'');
  top=88;await show(auth);assert.equal(auth.style.getPropertyValue('--auth-shift'),'','a window in its place is not touched');
  assert.match(read('auth.css'),/\.auth-dialog\{[^}]*translate:0 var\(--auth-shift,0px\)/);
  for(const file of ['avatar.js','marketing.js','auth.js'])assert.doesNotMatch(read(file).replace(/if \((?:changed|!eligible|!user)[^\n]*|if \(dialog\?\.open\) dialog\.close\(\);|: dialog\.close\(\);/g,''),/dialog\.close\(\)/,file);
 }finally{x.close();}
});
test('The Google button says it is leaving and does not accept a second press',async()=>{
 const x=await setup();try{
  const button=x.d.getElementById('auth-google'),label=button.textContent;
  x.d.querySelector('[data-auth-open="signin"]').click();x.click('auth-google');await tick();
  assert.equal(button.textContent,'Abriendo Google…');assert.equal(button.disabled,true);
  x.click('auth-google');await tick();assert.equal(x.calls.filter(call=>call[0]==='google').length,1);
  const back=new x.w.Event('pageshow');Object.defineProperty(back,'persisted',{value:true});x.w.dispatchEvent(back);
  assert.equal(button.textContent,label);assert.equal(button.disabled,false);
 }finally{x.close();}
});
test('Google opens in its own window and the page goes on where it was, without loading again',async()=>{
 const start=async state=>{
  const google={closed:0,close(){this.closed++;}};
  const x=await setup({...state,googleWindow:google});x.fill('hTTotal','171');let done=0;await x.w.VigilanteAuth.require(()=>done++);
  x.click('auth-google');await tick();
  const answer=async data=>{const value=JSON.stringify({at:Date.now(),...data});x.w.localStorage.setItem('nv-entrada',value);x.w.dispatchEvent(new x.w.StorageEvent('storage',{key:'nv-entrada',newValue:value}));await tick();await tick();};
  return {...x,google,answer,done:()=>done,button:x.d.getElementById('auth-google')};
 };
 const x=await start({accepted:true});try{
  assert.equal(x.state.opened,x.w.VIGILANTE_AUTH_CONFIG.url+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent('http://localhost:4173/'));
  assert.equal(x.calls.length,0,'the page itself does not go anywhere');
  assert.ok(Date.now()-Number(x.w.localStorage.getItem('nv-ventana'))<5000);assert.equal(x.button.textContent,'Abriendo Google…');
  await x.answer({access_token:'a.b.c',refresh_token:'r1'});
  assert.equal(x.w.VigilanteAuth.member,true);assert.equal(x.d.getElementById('auth-dialog').open,false);assert.equal(x.done(),1);assert.equal(x.d.getElementById('hTTotal').value,'171');
  assert.equal(x.google.closed,1);assert.equal(x.w.localStorage.getItem('nv-entrada'),null);assert.equal(x.button.textContent,'Continuar con Google');assert.equal(x.button.disabled,false);
 }finally{x.close();}
 // A new account accepts the conditions in the same window, and then the pending tool opens.
 const y=await start({});try{
  await y.answer({access_token:'a.b.c',refresh_token:'r1'});
  assert.equal(y.d.getElementById('auth-dialog').open,true);assert.equal(y.d.getElementById('auth-title').textContent,'Último paso');assert.equal(y.done(),0);
  y.d.getElementById('auth-terms').checked=true;y.submit();await tick();await tick();assert.equal(y.w.VigilanteAuth.member,true);assert.equal(y.done(),1);
 }finally{y.close();}
 // Google refuses, or there is no connection: the form is still there.
 for(const [state,data,text] of [[{},{error:'access_denied'},''],[{sessionError:true},{access_token:'a.b.c',refresh_token:'r1'},'Revisa la conexión']]){
  const z=await start(state);try{
   await z.answer(data);assert.equal(z.google.closed,1);assert.equal(z.d.getElementById('auth-dialog').open,true);assert.equal(z.button.disabled,false);assert.equal(z.button.textContent,'Continuar con Google');
   assert.ok(z.d.getElementById('auth-status').textContent.includes(text));assert.equal(z.w.VigilanteAuth.member,false);
  }finally{z.close();}
 }
 // The window came to nothing: the button returns, and the next press goes with the whole page.
 const w=await start({});try{
  Object.defineProperty(w.d,'hidden',{value:false,configurable:true});
  w.w.dispatchEvent(new w.w.Event('focus'));await new Promise(resolve=>setTimeout(resolve,1000));
  assert.equal(w.button.disabled,false);assert.equal(w.button.textContent,'Continuar con Google');w.state.opened=null;
  w.click('auth-google');await tick();assert.equal(w.state.opened,null);assert.equal(w.calls[0][0],'google');assert.equal(w.calls[0][1].options.redirectTo,'http://localhost:4173/');
 }finally{w.close();}
});
test('An answer kept by the first script becomes a session, a new password or nothing if it is old',async()=>{
 const tokens={access_token:'a.b.c',refresh_token:'r1'};
 for(const [state,check] of [
  [{accepted:true,arrived:{...tokens,type:''}},x=>{assert.equal(x.w.VigilanteAuth.member,true);assert.equal(x.d.getElementById('auth-dialog').open,false);}],
  [{accepted:true,answer:{...tokens,at:Date.now()}},x=>{assert.equal(x.w.VigilanteAuth.member,true);assert.equal(x.w.localStorage.getItem('nv-entrada'),null);}],
  [{accepted:true,answer:{...tokens,at:Date.now()-300000}},x=>{assert.equal(x.calls.length,0);assert.equal(x.w.VigilanteAuth.member,false);assert.equal(x.w.localStorage.getItem('nv-entrada'),null);}],
  [{accepted:true,arrived:{...tokens,type:'recovery'}},x=>{assert.equal(x.d.getElementById('auth-title').textContent,'Elige una contraseña nueva');assert.equal(x.d.getElementById('auth-dialog').open,true);assert.equal(x.w.VigilanteAuth.member,false);}],
  [{sessionError:true,arrived:{...tokens,type:'signup'}},x=>{assert.match(x.d.getElementById('auth-status').textContent,/Revisa la conexión/);assert.equal(x.w.VigilanteAuth.member,false);}],
 ]){const x=await setup(state);try{await tick();await tick();check(x);}finally{x.close();}}
});
test('Signing in keeps the account card in place; signing out never moves the page',async()=>{
 const x=await setup({user:member,accepted:true});try{
  const moves=[];x.w.scrollBy=data=>moves.push(data.top);let top=300;
  x.d.getElementById('account-section').getBoundingClientRect=()=>({top:top-=100,bottom:600});
  assert.equal(x.w.VigilanteAuth.member,true);x.click('account-signout');await tick();await tick();
  assert.equal(x.w.VigilanteAuth.member,false);assert.deepEqual(moves,[],'the buttons to sign in again would end up below the screen');
 }finally{x.close();}
});
test('An account with the earlier terms keeps working and is asked once for the new ones, with one tap',async()=>{
 const choice={own_news:true,partner_offers:false,email_at_consent:member.email};
 const x=await setup({user:member,accepted:true,oldTerms:true,preferences:choice});try{
  await tick();const dialog=x.d.getElementById('auth-dialog'),visible=id=>!x.d.getElementById(id).hidden;
  assert.equal(x.w.VigilanteAuth.member,true,'nobody loses a tool');assert.equal(dialog.open,true);assert.equal(x.d.getElementById('auth-title').textContent,'Hemos actualizado las condiciones');
  assert.equal(visible('auth-news'),true);for(const id of ['auth-tabs','auth-provider-options','auth-email-field','auth-password-field','auth-marketing-step','auth-terms-field'])assert.equal(visible(id),false,id);
  assert.equal(x.d.querySelector('#auth-news a').getAttribute('href'),'condiciones.html');
  x.submit();await tick();await tick();
  assert.equal(dialog.open,false);assert.deepEqual(x.calls.filter(call=>call[0]==='accept').map(call=>({...call[1]})),[{user_id:member.id,version:'2026-12-27'}]);
  assert.equal(x.calls.some(call=>call[0]==='marketing'),false,'the emails already chosen are not touched');assert.equal(x.state.preferences,choice);
  assert.equal(x.state.analytics.some(([name])=>name==='sign_up'),false);assert.equal(x.w.localStorage.getItem('nv-condiciones'),null);
 }finally{x.close();}
});
test('Closing the notice of new terms leaves it for another day',async()=>{
 const x=await setup({user:member,accepted:true,oldTerms:true,preferences:{own_news:false,partner_offers:false,email_at_consent:member.email}});try{
  await tick();const dialog=x.d.getElementById('auth-dialog');assert.equal(dialog.open,true);x.click('auth-close');await tick();
  let done=0;await x.w.VigilanteAuth.require(()=>done++);assert.equal(done,1);assert.equal(dialog.open,false);
  x.emit('SIGNED_IN');await tick();await tick();assert.equal(dialog.open,false,'not again today');
  x.w.localStorage.setItem('nv-condiciones',String(Date.now()-90000000));x.emit('SIGNED_IN');await tick();await tick();assert.equal(dialog.open,true,'another day');
  x.state.acceptError=true;x.submit();await tick();await tick();assert.equal(dialog.open,true);assert.match(x.d.getElementById('auth-status').textContent,/No se pudo/);
 }finally{x.close();}
});
test('The notice of new terms never gets in the way of what the person came to do',async()=>{
 const x=await setup({accepted:true,oldTerms:true});try{
  let done=0;await x.w.VigilanteAuth.require(()=>done++);x.w.VigilanteAuth.open('signin');
  x.fill('auth-email','ana@example.test');x.fill('auth-password','una-clave');x.submit();await tick();await tick();await tick();
  assert.equal(done,1);assert.equal(x.d.getElementById('auth-dialog').open,false);
 }finally{x.close();}
});
test('The terms say what the notice sums up, and the code, the page and the database agree on the version',()=>{
 const terms=read('condiciones.html').replace(/<[^>]+>/g,' '),version=read('auth.js').match(/legalVersion = '(\d{4})-(\d{2})-(\d{2})'/);
 assert.match(terms,new RegExp('Versión vigente: '+Number(version[3])+' de diciembre de '+version[1]));assert.ok(read('supabase-schema.sql').includes("'"+version[1]+'-'+version[2]+'-'+version[3]+"'"));
 for(const text of [/patrocinadores y colaboradores del sector\. Irán siempre señalados/,/Compruébalos antes de reclamar, firmar un finiquito/,/Sin su permiso por escrito no está permitido/,/18 años o más/,/no limita la responsabilidad que la ley no permite excluir/])assert.match(terms,text);
});
test('No text promises an exact figure, and creating an account says it is for adults',()=>{
 for(const file of fs.readdirSync(root).filter(name=>name.endsWith('.html')))assert.doesNotMatch(read(file).replace(/<[^>]+>/g,' '),/exactamente (?:cuánto|lo que) te corresponde|con claridad y precisión/i,file);
 assert.match(read('auth-ui.js'),/Soy mayor de edad, he leído y acepto/);assert.match(read('condiciones.html'),/18 años/);
});
test('The Google button carries its official logo, which survives when the label changes',()=>{
 const png=fs.readFileSync(path.join(root,'google.png'));assert.equal(png.toString('ascii',1,4),'PNG');assert.equal(png.readUInt32BE(16),54);assert.equal(png.readUInt32BE(20),54);
 assert.match(read('auth.css'),/\.auth-google::before\{content:"";[^}]*url\(google\.png\)/);
});
test('Google uses the configured callback and only the google provider',async()=>{
 const x=await setup();try{x.d.querySelector('[data-auth-open="signin"]').click();x.click('auth-google');await tick();assert.equal(x.calls[0][0],'google');assert.equal(x.calls[0][1].provider,'google');assert.equal(x.calls[0][1].options.redirectTo,'http://localhost:4173/');}finally{x.close();}
});

test('Signup blocks missing captcha and passes a fresh token to Supabase',async()=>{
 const x=await setup({captcha:true});try{
 x.d.querySelector('[data-auth-open="signup"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.d.getElementById('auth-terms').checked=true;
 x.submit();await tick();assert.equal(x.calls.length,0);assert.match(x.d.getElementById('auth-status').textContent,/comprobación de seguridad/);
 x.state.captchaToken='verified';x.submit();await tick();assert.equal(x.calls[0][1].options.captchaToken,'verified');assert.equal(x.state.captchaToken,null);
 }finally{x.close();}
});
test('Password login, recovery and resend include the captcha token; Google stays independent',async()=>{
 for(const mode of ['signin','reset','resend','google']){
 const x=await setup({captcha:true,accepted:true});try{
 x.d.querySelector('[data-auth-open="'+(mode==='reset'?'reset':'signin')+'"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');x.state.captchaToken='verified';
 if(mode==='resend')x.click('auth-resend');else if(mode==='google'){x.state.captchaToken=null;x.click('auth-google');}else x.submit();
 await tick();
 if(mode==='google')assert.equal(x.calls[0][0],'google');
 else if(mode==='reset')assert.equal(x.calls[0][2].captchaToken,'verified');
 else assert.equal(x.calls[0][1].options.captchaToken,'verified');
 }finally{x.close();}}
});
test('Cookies do not load analytics until explicit acceptance; rejection persists',async()=>{
 const x=await setup({url:'https://calculadoravigilante.com/'});try{x.w.eval(read('cookies.js'));assert.equal(x.d.querySelectorAll('script[src*="googletagmanager"]').length,0);x.w.rejectCookies();assert.equal(x.d.querySelectorAll('script[src*="googletagmanager"]').length,0);assert.equal(JSON.parse(x.w.localStorage.getItem('vigilante_cookie_preferences_v1')).analytics,false);
 x.w.openCookieSettings();assert.equal(x.d.getElementById('cookie-banner').hidden,false);x.w.acceptCookies();assert.equal(x.d.querySelectorAll('script[src*="googletagmanager"]').length,1);assert.equal(x.d.querySelectorAll('script[src*="pagead2"]').length,0);
 }finally{x.close();}
});

test('The last activation step offers both email categories unticked and saves the choice with the account',async()=>{
 for(const [own,partners] of [[false,false],[true,false],[false,true],[true,true]]){
  const x=await setup({user:member});try{
   x.click('tab-baja');await tick();
   assert.equal(x.d.getElementById('auth-title').textContent,'Último paso');
   assert.equal(x.d.getElementById('auth-marketing-step').hidden,false);
   for(const id of ['signup-own','signup-partners']){assert.equal(x.d.getElementById(id).checked,false);assert.equal(x.d.getElementById(id).required,false);}
   x.d.getElementById('signup-own').checked=own;x.d.getElementById('signup-partners').checked=partners;
   x.d.getElementById('auth-terms').checked=true;x.submit();await tick();await tick();await tick();
   const saved=x.calls.find(c=>c[0]==='marketing')[1];
   assert.equal(saved.own_news,own);assert.equal(saved.partner_offers,partners);assert.equal(saved.source,'account_activation');
   assert.equal(x.d.getElementById('marketing-dialog').open,false,'No second window after activation');
   assert.equal(x.d.getElementById('view-baja').style.display,'block');
   assert.equal(x.state.analytics.filter(c=>c[0]==='marketing_own_opt_in').length,Number(own));
   assert.equal(x.state.analytics.filter(c=>c[0]==='marketing_partner_opt_in').length,Number(partners));
   assert.equal(x.state.analytics.filter(c=>c[0]==='sign_up').length,1);
  }finally{x.close();}
 }
});
test('Marketing outage does not take away an activated account or report a successful subscription',async()=>{
 const x=await setup({user:member,marketingError:true});try{
  x.click('tab-baja');await tick();x.d.getElementById('signup-own').checked=true;x.d.getElementById('auth-terms').checked=true;
  x.submit();await tick();await tick();await tick();
  assert.equal(x.d.getElementById('account-title').textContent,'Mi cuenta');
  assert.equal(x.state.analytics.filter(c=>c[0].startsWith('marketing_')).length,0);
  let used=false;await x.w.VigilanteAuth.require(()=>used=true);assert.equal(used,true);
 }finally{x.close();}
});
test('Email sign-up keeps the choice with the account and applies it, with the conditions, after confirmation',async()=>{
 const x=await setup();try{
  x.d.querySelector('[data-auth-open="signup"]').click();x.fill('auth-email','test@example.test');x.fill('auth-password','test-password-123');
  x.click('signup-partners');x.click('signup-personalize');x.fill('signup-province','12');x.d.getElementById('auth-terms').checked=true;
  x.submit();await tick();
  const data=x.calls.find(c=>c[0]==='signup')[1].options.data.nv_signup;
  assert.deepEqual({...data},{terms:'2026-12-27',own:false,partners:true,personalize:true,province:'12'});
 }finally{x.close();}
 const confirmed={...member,user_metadata:{nv_signup:{terms:'2026-12-27',own:false,partners:true,personalize:true,province:'12'}}};
 const y=await setup({user:confirmed});try{
  await tick();await tick();
  assert.equal(y.calls.filter(c=>c[0]==='accept').length,1);
  const saved=y.calls.find(c=>c[0]==='marketing')[1];assert.equal(saved.partner_offers,true);assert.equal(saved.personalize,true);
  assert.equal(y.state.rpcArgs.p_province_code,'12');assert.equal(y.state.rpcArgs.p_age_band,null);
  assert.ok(y.calls.some(c=>c[0]==='update'&&c[1].data.nv_signup===null));
  assert.equal(y.d.getElementById('auth-dialog').open,false);assert.equal(y.d.getElementById('marketing-dialog').open,false);
  assert.equal(y.d.getElementById('account-title').textContent,'Mi cuenta');
 }finally{y.close();}
});
test('An empty activation choice never overwrites an earlier subscription',async()=>{
 const x=await setup({user:member,historicalAcceptance:true,preferences:{email_at_consent:member.email,own_news:true,partner_offers:true}});try{
  x.click('tab-baja');await tick();x.d.getElementById('auth-terms').checked=true;x.submit();await tick();await tick();await tick();
  assert.equal(x.calls.filter(c=>c[0]==='marketing').length,0);assert.equal(x.state.preferences.own_news,true);
 }finally{x.close();}
});
test('Existing members are not subscribed retroactively and can withdraw both categories without losing tools',async()=>{
 const x=await setup({user:member,accepted:true,preferences:{email_at_consent:member.email,own_news:true,partner_offers:true}});try{
  assert.equal(x.calls.some(c=>c[0]==='marketing'),false);
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  assert.equal(x.d.getElementById('marketing-own').checked,true);assert.equal(x.d.getElementById('marketing-partners').checked,true);
  x.click('marketing-withdraw');await tick();await tick();
  const saved=x.calls.find(c=>c[0]==='marketing')[1];assert.equal(saved.own_news,false);assert.equal(saved.partner_offers,false);
  assert.match(x.d.getElementById('marketing-status').textContent,/sin publicidad/);
  assert.equal(x.state.analytics.filter(c=>c[0]==='marketing_own_opt_out').length,1);
  assert.equal(x.state.analytics.filter(c=>c[0]==='marketing_partner_opt_out').length,1);
  let allowed=false;await x.w.VigilanteAuth.require(()=>{allowed=true;});assert.equal(allowed,true);
 }finally{x.close();}
});
test('A changed email does not inherit the old address marketing preferences',async()=>{
 const x=await setup({user:member,accepted:true,preferences:{email_at_consent:'old@example.test',own_news:true,partner_offers:true}});try{
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  assert.equal(x.d.getElementById('marketing-own').checked,false);assert.equal(x.d.getElementById('marketing-partners').checked,false);
 }finally{x.close();}
});

test('Accepting updated terms does not count an existing account as a new registration',async()=>{
 const x=await setup({user:member,historicalAcceptance:true});try{
  x.click('tab-baja');await tick();x.d.getElementById('auth-terms').checked=true;x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('account-title').textContent,'Mi cuenta');
  assert.equal(x.state.analytics.filter(c=>c[0]==='sign_up').length,0);
  assert.equal(x.state.clientOptions.auth.persistSession,true);assert.equal(x.state.clientOptions.auth.autoRefreshToken,true);
 }finally{x.close();}
});

test('First entry asks verified members with no choice, including Google; guests and unverified users are never asked',async()=>{
 for(const user of [null,{...member,email_confirmed_at:null},{...member,is_anonymous:true},member,{...member,app_metadata:{provider:'google'}}]){
  const x=await setup({user,accepted:true});try{
   assert.equal(x.d.getElementById('marketing-dialog').open,Boolean(user?.email_confirmed_at&&!user.is_anonymous));
   assert.equal(x.calls.filter(c=>c[0]==='marketing').length,0);
  }finally{x.close();}
 }
});

test('Continue without advertising clears either selection and the stored refusal survives a fresh visit',async()=>{
 const x=await setup({user:member,accepted:true});let preferences;try{
  x.d.getElementById('auth-marketing-own').checked=true;x.d.getElementById('auth-marketing-partners').checked=true;
  x.click('marketing-skip');await tick();await tick();
  preferences=x.state.preferences;
  assert.equal(preferences.own_news,false);assert.equal(preferences.partner_offers,false);
  assert.equal(x.d.getElementById('marketing-dialog').open,false);
  assert.equal(x.state.analytics.filter(c=>c[0].startsWith('marketing_')).length,0);
 }finally{x.close();}
 const fresh=await setup({user:member,accepted:true,preferences});try{
  assert.equal(fresh.d.getElementById('marketing-dialog').open,false);
  await fresh.w.VigilanteAuth.require(()=>{});assert.equal(fresh.calls.length,0);
 }finally{fresh.close();}
});

test('Dismissing the offer records no choice and does not reopen it during the visit',async()=>{
 const x=await setup({user:member,accepted:true});try{
  x.click('marketing-close');await tick();await x.w.VigilanteAuth.require(()=>{});
  assert.equal(x.d.getElementById('marketing-dialog').open,false);
  assert.equal(x.calls.filter(c=>c[0]==='marketing').length,0);
  assert.equal(x.state.analytics.filter(c=>c[0].startsWith('marketing_')).length,0);
 }finally{x.close();}
});

test('Stored consent is not reset on new legal acceptance, nor counted again on reading or saving the same preferences',async()=>{
 const x=await setup({user:member,historicalAcceptance:true,preferences:{email_at_consent:member.email,own_news:true,partner_offers:false}});try{
  x.click('tab-baja');await tick();x.d.getElementById('auth-terms').checked=true;x.submit();await tick();await tick();
  assert.equal(x.d.getElementById('marketing-dialog').open,false);
  assert.equal(x.calls.filter(c=>c[0]==='marketing').length,0);
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  x.click('marketing-save');await tick();await tick();
  assert.equal(x.state.preferences.own_news,true);
  assert.equal(x.state.analytics.filter(c=>c[0].startsWith('marketing_')).length,0);
 }finally{x.close();}
});

test('Unreadable preferences are not treated as a new account or written automatically',async()=>{
 const x=await setup({user:member,accepted:true,marketingReadError:true});try{
  assert.equal(x.d.getElementById('marketing-dialog').open,false);
  assert.equal(x.calls.length,0);
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  assert.equal(x.d.getElementById('marketing-save').disabled,true);
  assert.match(x.d.getElementById('marketing-status').textContent,/No se pudieron cargar/);
 }finally{x.close();}
});

test('Logout during a pending preference read prevents both the offer and a stale write',async()=>{
 let resolve;const gate=new Promise(done=>resolve=done);
 const x=await setup({user:member,accepted:true,preferencesReadGate:gate});try{
  x.click('account-signout');await tick();resolve();await tick();
  assert.equal(x.d.getElementById('marketing-dialog').open,false);assert.equal(x.calls.length,0);
 }finally{x.close();}
 const y=await setup({user:member,accepted:true});try{
  y.state.preferencesReadGate=new Promise(done=>resolve=done);
  y.d.getElementById('auth-marketing-own').checked=true;y.click('marketing-welcome-save');await tick();
  y.click('account-signout');await tick();resolve();await tick();await tick();
  assert.equal(y.calls.filter(c=>c[0]==='marketing').length,0);
  assert.equal(y.state.analytics.filter(c=>c[0].startsWith('marketing_')).length,0);
 }finally{y.close();}
});

test('Province is optional, needs its own permission and is only saved with an email category',async()=>{
 const x=await setup({user:member,accepted:true});try{
  assert.equal(x.d.getElementById('marketing-dialog').open,true);
  assert.equal(x.d.getElementById('auth-marketing-zone').hidden,true);
  x.click('auth-marketing-own');assert.equal(x.d.getElementById('auth-marketing-zone').hidden,false);
  assert.equal(x.d.getElementById('auth-marketing-province').disabled,true);
  x.click('auth-marketing-personalize');assert.equal(x.d.getElementById('auth-marketing-province').required,true);
  x.d.getElementById('marketing-welcome-form').dispatchEvent(new x.w.Event('submit',{bubbles:true,cancelable:true}));await tick();
  assert.equal(x.calls.filter(c=>c[0]==='marketing').length,0,'A ticked permission needs a province');
  x.fill('auth-marketing-province','12');x.click('marketing-welcome-save');await tick();await tick();
  assert.equal(x.state.rpcArgs.p_personalize,true);assert.equal(x.state.rpcArgs.p_province_code,'12');
  assert.equal(x.state.rpcArgs.p_age_band,null);assert.equal(x.state.rpcArgs.p_city,null);
  assert.equal(x.d.getElementById('marketing-dialog').open,false);
 }finally{x.close();}
 const y=await setup({user:member,accepted:true});try{
  y.click('auth-marketing-own');y.click('auth-marketing-personalize');y.fill('auth-marketing-province','12');y.click('auth-marketing-own');
  assert.equal(y.d.getElementById('auth-marketing-personalize').checked,false);
  y.click('marketing-welcome-save');await tick();await tick();
  assert.equal(y.state.rpcArgs.p_personalize,false);assert.equal(y.state.rpcArgs.p_province_code,null);
 }finally{y.close();}
});
test('Personalization can be erased without withdrawing advertising, and saved profiles load only for the matching email',async()=>{
 const profile={email_at_consent:member.email,age_band:'25-34',province_code:'12',city:'Burriana'};
 const x=await setup({user:member,accepted:true,profile,preferences:{email_at_consent:member.email,own_news:true,partner_offers:true,personalize:true}});try{
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  assert.equal(x.d.getElementById('marketing-city').value,'Burriana');assert.equal(x.d.getElementById('marketing-personalize').checked,true);
  x.click('marketing-personalize');x.click('marketing-save');await tick();await tick();
  assert.equal(x.state.profile,null);assert.equal(x.state.preferences.own_news,true);assert.equal(x.state.preferences.partner_offers,true);
  assert.equal(x.state.analytics.filter(e=>e[0].startsWith('marketing_')).length,0);
 }finally{x.close();}
 const y=await setup({user:member,accepted:true,profile:{...profile,email_at_consent:'old@example.test'},preferences:{email_at_consent:member.email,own_news:true,partner_offers:true,personalize:true}});try{
  y.d.getElementById('marketing-preferences').open=true;await tick();await tick();
  assert.equal(y.d.getElementById('marketing-personalize').checked,false);assert.equal(y.d.getElementById('marketing-city').value,'');
 }finally{y.close();}
});

test('Changing only an existing profile is not an extra advertising subscription',async()=>{
 const x=await setup({user:member,accepted:true,profile:{email_at_consent:member.email,age_band:'25-34',province_code:'12',city:'Burriana'},preferences:{email_at_consent:member.email,own_news:true,partner_offers:true,personalize:true}});try{
  x.d.getElementById('marketing-preferences').open=true;await tick();await tick();x.fill('marketing-city','Castelló de la Plana');x.click('marketing-save');await tick();await tick();
  assert.equal(x.state.profile.city,'Castelló de la Plana');assert.equal(x.state.analytics.filter(e=>e[0].startsWith('marketing_')).length,0);
 }finally{x.close();}
});


test('Google sign-in returns to the last step with the choice already ticked',async()=>{
 const x=await setup();try{
  x.d.querySelector('[data-auth-open="signup"]').click();x.click('signup-own');x.click('auth-google');await tick();
  assert.equal(x.calls[0][0],'google');
  assert.equal(JSON.parse(x.w.sessionStorage.getItem('nv_pending_signup')).own,true);
 }finally{x.close();}
 const y=await setup({user:{...member,app_metadata:{provider:'google'}}});try{
  await tick();
  assert.equal(y.d.getElementById('auth-dialog').open,true);assert.equal(y.d.getElementById('auth-title').textContent,'Último paso');
  assert.equal(y.d.getElementById('auth-marketing-step').hidden,false);
 }finally{y.close();}
});
