const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
function setup(enabled=true){
 const w=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'http://localhost:4173/',runScripts:'outside-only'}).window;
 const state={callbacks:[],resets:0,removes:0};
 w.VIGILANTE_AUTH_CONFIG={captcha:{enabled,siteKey:'unit-test-only'}};
 w.eval(fs.readFileSync(path.join(root,'auth-ui.js'),'utf8'));
 w.turnstile={render:(_host,options)=>{state.callbacks.push(options);return 'test-widget';},reset:()=>state.resets++,remove:()=>state.removes++};
 w.eval(fs.readFileSync(path.join(root,'captcha.js'),'utf8'));return {w,state,api:w.VigilanteCaptcha};
}
test('Captcha tokens are single use, expire and cannot be reused after closing',async()=>{
 const {w,state,api}=setup();try{
 api.show('signup');assert.equal(state.callbacks.length,0,'Nothing is loaded until the form is used');
 await api.start();assert.throws(()=>api.take(),{code:'captcha_required'});
 state.callbacks.at(-1).callback('verified-token');assert.equal(api.take(),'verified-token');assert.throws(()=>api.take(),{code:'captcha_required'});
 state.callbacks.at(-1).callback('expires');state.callbacks.at(-1)['expired-callback']();assert.throws(()=>api.take(),{code:'captcha_required'});
 api.close();state.callbacks.at(-1).callback('late-token');assert.throws(()=>api.take(),{code:'captcha_required'});
 assert.equal(w.document.getElementById('auth-captcha').hidden,true);
 }finally{w.close();}
});
test('Changing form ignores callbacks from the previous challenge; errors allow retry',async()=>{
 const {w,state,api}=setup();try{
 api.show('signup');await api.start();const old=state.callbacks.at(-1);api.show('reset');await api.start();old.callback('stale');assert.throws(()=>api.take(),{code:'captcha_required'});
 state.callbacks.at(-1)['error-callback']();assert.match(w.document.getElementById('auth-captcha-status').textContent,/Reinténtalo/);
 w.document.getElementById('auth-captcha-retry').click();assert.equal(state.resets,1);
 state.callbacks.at(-1).callback('new');assert.equal(api.take(),'new');
 api.show('consent');await api.start();assert.equal(w.document.getElementById('auth-captcha').hidden,true);assert.equal(state.callbacks.length,2);
 }finally{w.close();}
});
test('Waiting for the check resolves with its answer, its failure or the closed form',async()=>{
 const {w,state,api}=setup();try{
 api.show('signin');let done=false;const waiting=api.wait().then(()=>{done=true;});
 await new Promise(resolve=>setTimeout(resolve,150));assert.equal(done,false);
 state.callbacks.at(-1).callback('late');await waiting;assert.equal(api.take(),'late');
 const failing=api.wait();state.callbacks.at(-1)['error-callback']();await failing;assert.throws(()=>api.take(),{code:'captcha_required'});
 api.reset();const closing=api.wait();api.close();await closing;
 }finally{w.close();}
});
test('The check starts with the first touch on the form and takes no room unless it asks for something',async()=>{
 const {w,state,api}=setup();try{
 const box=w.document.getElementById('auth-captcha'),email=w.document.getElementById('auth-email');
 api.show('signin');email.dispatchEvent(new w.Event('focusin',{bubbles:true}));assert.equal(state.callbacks.length,0);
 await new Promise(resolve=>setTimeout(resolve,450));assert.equal(state.callbacks.length,1);
 const options=state.callbacks[0];assert.equal(options.appearance,'interaction-only');assert.equal(box.dataset.needed,'false');
 options['before-interactive-callback']();assert.equal(box.dataset.needed,'true');await api.wait();assert.throws(()=>api.take(),{code:'captcha_required'});
 options.callback('done');assert.match(w.document.getElementById('auth-captcha-status').textContent,/Ya puedes seguir/);assert.equal(api.take(),'done');
 assert.equal(box.dataset.needed,'true','the button stays under the finger');api.show('signup');assert.equal(box.dataset.needed,'false');
 // Closing before it starts cancels it.
 api.show('signin');email.dispatchEvent(new w.Event('focusin',{bubbles:true}));api.close();await new Promise(resolve=>setTimeout(resolve,450));assert.equal(state.callbacks.length,1);
 }finally{w.close();}
});
test('Disabled captcha does not render or load third-party scripts',async()=>{
 const {w,state,api}=setup(false);try{api.show('signup');await api.start();assert.equal(api.take(),undefined);assert.equal(state.callbacks.length,0);assert.equal(w.document.querySelector('script[src*="challenges.cloudflare.com"]'),null);}finally{w.close();}
});
