/* Turnstile tokens are checked by Supabase, never trusted as authorization here. */
(function(){
  'use strict';
  const config=window.VIGILANTE_AUTH_CONFIG.captcha||{},box=document.getElementById('auth-captcha');
  const host=document.getElementById('auth-captcha-widget'),notice=document.getElementById('auth-captcha-status');
  const retry=document.getElementById('auth-captcha-retry'),form=document.getElementById('auth-form');
  let widget=null,token='',verifiedAt=0,active=false,started=false,failed=false,asking=false,asked=false,timer=0,revision=0,loading=null,currentMode='signin';
  // The box takes no room unless the person has something to do in it. Once it has appeared
  // it stays, so that the button below does not move away from the finger.
  function tell(text){
    notice.textContent=text;retry.hidden=!failed;
    const needed=failed||asked,appears=needed&&box.dataset.needed!=='true';
    box.dataset.needed=String(needed);
    // Both the box and the button under it have to be in view.
    if(appears)document.getElementById('auth-submit').scrollIntoView?.({block:'nearest',behavior:'smooth'});
  }
  function clear(){token='';verifiedAt=0;}
  function fail(){clear();failed=true;tell('No se ha podido completar la comprobación. Reinténtalo o revisa tu conexión.');}
  function load(){
    if(window.turnstile)return Promise.resolve();
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.async=true;script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      const limit=setTimeout(()=>{script.remove();loading=null;reject(new Error('captcha_load'));},12000);
      script.onload=()=>{clearTimeout(limit);if(window.turnstile)resolve();else{loading=null;reject(new Error('captcha_load'));}};
      script.onerror=()=>{clearTimeout(limit);script.remove();loading=null;reject(new Error('captcha_load'));};
      document.head.appendChild(script);
    });
    return loading;
  }
  function close(){
    clearTimeout(timer);timer=0;
    active=false;started=false;asking=false;asked=false;failed=false;revision++;clear();box.hidden=true;
    if(widget!==null&&window.turnstile)window.turnstile.remove(widget);
    widget=null;host.replaceChildren();tell('');
  }
  // Only gets ready. Nothing is downloaded until the form is used, so the window opens
  // light and whoever enters with Google never needs it.
  function show(mode){
    close();
    currentMode=mode;
    if(!config.enabled||!['signup','signin','reset'].includes(mode))return;
    active=true;box.hidden=false;
  }
  async function start(){
    clearTimeout(timer);timer=0;
    if(!active||started)return;
    started=true;failed=false;tell('');
    const request=revision,mine=()=>active&&request===revision;
    try{
      if(!config.siteKey)throw new Error('captcha_config');
      await load();if(!mine())return;
      widget=window.turnstile.render(host,{
        sitekey:config.siteKey,theme:document.documentElement.classList.contains('nv-oscuro')?'dark':'light',language:'es',action:currentMode,
        // The wide box needs 300 px; very small phones get the square one.
        size:host.clientWidth&&host.clientWidth<290?'compact':'flexible',
        // Most people never see it: it appears only if Cloudflare asks for something.
        appearance:'interaction-only',
        'response-field':false,
        'before-interactive-callback':()=>{if(mine()){asking=asked=true;tell('Marca la casilla para seguir.');}},
        callback:value=>{if(mine()){failed=false;asking=false;token=value;verifiedAt=Date.now();tell(asked?'Comprobado. Ya puedes seguir.':'');}},
        'expired-callback':()=>{if(mine())clear();},
        'error-callback':()=>{if(mine())fail();},
        'timeout-callback':()=>{if(mine())fail();}
      });
    }catch(_){if(mine())fail();}
  }
  // The first touch on the form is the moment to begin: by the time it is filled in, the answer
  // is there. The short wait keeps it away from the opening of the window and of the keyboard.
  function soon(){if(active&&!started&&!timer)timer=setTimeout(start,350);}
  // Resolves when there is an answer, a failure or something to do, or after a few seconds.
  function wait(){
    if(!config.enabled||!active||token)return Promise.resolve();
    start();
    return new Promise(resolve=>{
      const limit=Date.now()+12000,poll=setInterval(()=>{if(token||failed||asking||!active||Date.now()>limit){clearInterval(poll);resolve();}},100);
    });
  }
  function take(){
    if(!config.enabled)return undefined;
    if(!active||!token||Date.now()-verifiedAt>270000){clear();throw Object.assign(new Error('captcha_required'),{code:'captcha_required'});}
    const value=token;clear();return value;
  }
  function reset(){clear();failed=false;asking=false;tell('');if(active&&widget!==null&&window.turnstile)window.turnstile.reset(widget);}
  retry.addEventListener('click',()=>{if(widget===null){started=false;start();}else reset();});
  for(const event of ['focusin','input','change'])form.addEventListener(event,soon);
  window.VigilanteCaptcha=Object.freeze({show,close,start,wait,take,reset});
})();
