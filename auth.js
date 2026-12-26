/* Static-site account UI. Public calculation code is not a server authorization boundary. */
(function () {
  'use strict';
  const config = window.VIGILANTE_AUTH_CONFIG;
  const $ = id => document.getElementById(id);
  const dialog = $('auth-dialog'), form = $('auth-form'), status = $('auth-status');
  if (!config || !dialog || !form) return;
  const email = $('auth-email'), password = $('auth-password'), reveal = $('auth-reveal'), resend = $('auth-resend');
  const terms = $('auth-terms'), submit = $('auth-submit'), google = $('auth-google');
  const accountSection = $('account-section'), sectorResources = $('sector-resources');
  const legalVersion = '2026-09-15';
  const pendingKey = 'nv_pending_signup';
  let client = null, user = null, accepted = false, pending = null;
  let mode = 'signup', recovery = false, revision = 0, ready, busy = false;
  let verificationTask=null, verifiedAt=0;
  // sessionUser: owner of the stored session. unreachable: the last check failed for lack of connection, not of account.
  let sessionUser=null, unreachable=false, retries=0, activation=null;
  function invalidate(){revision++;verifiedAt=0;verificationTask=null;}
  function temporary(error){return Boolean(error)&&(error.name==='AuthRetryableFetchError'||error.status===0||error.status===429||error.status>=500);}
  // Bounds stalled network requests; database RLS remains the authorization boundary.
  async function authFetch(input,init={}){
    const controller=new AbortController();
    const abort=()=>controller.abort();
    if(init.signal?.aborted)abort();else init.signal?.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(abort,12000);
    try{return await fetch(input,{...init,signal:controller.signal});}
    finally{clearTimeout(timer);init.signal?.removeEventListener('abort',abort);}
  }
  const titles = {signup:'Crea tu cuenta gratis',signin:'Te damos la bienvenida',reset:'Recupera tu contraseña',recovery:'Elige una contraseña nueva',consent:'Último paso'};
  const buttons = {signup:'Crear mi cuenta',signin:'Entrar',reset:'Enviar enlace de recuperación',recovery:'Guardar contraseña',consent:'Activar mi cuenta'};
  const intros = {
    signup:'Para descargar el PDF, añadir vacaciones, calcular la baja y el finiquito y leer las guías.',
    signin:'Entra para usar todas tus herramientas.',
    reset:'Te enviaremos un enlace para elegir una nueva contraseña.',
    recovery:'Usa al menos 12 caracteres y una contraseña que no utilices en otras webs.',
    consent:'Acepta las condiciones para activar tu cuenta. Si quieres, elige también qué correos recibir.'
  };
  function message(text, error) { status.textContent = text; status.dataset.error = String(Boolean(error)); }
  // One field and a «Ver» button replace typing the password twice.
  function showPasswordText(visible) {
    password.type = visible ? 'text' : 'password';
    reveal.textContent = visible ? 'Ocultar' : 'Ver';
    reveal.setAttribute('aria-label', visible ? 'Ocultar la contraseña' : 'Ver la contraseña');
    reveal.setAttribute('aria-pressed', String(visible));
  }
  function notice(text) {
    const box = $('account-notice');
    if (box) box.textContent = text;
    window.VigilanteAuthUI?.toast(text);
  }
  async function captchaToken(){
    if(!config.captcha?.enabled)return undefined;
    if(!window.VigilanteCaptcha)throw Object.assign(new Error('captcha_required'),{code:'captcha_required'});
    // With a saved password people press the button before the check has finished.
    await window.VigilanteCaptcha.wait?.();
    return window.VigilanteCaptcha.take();
  }
  function readPending(){try{return JSON.parse(sessionStorage.getItem(pendingKey)||'null');}catch(_){return null;}}
  function writePending(value){try{if(value)sessionStorage.setItem(pendingKey,JSON.stringify(value));else sessionStorage.removeItem(pendingKey);}catch(_){}}
  const pendingSession = () => document.documentElement.classList.contains('nv-session-pending');
  // The check has an answer: stop showing the state guessed by session-hint.js.
  function settle() { document.documentElement.classList.remove('nv-session-pending','nv-session-returning'); }
  function render(nextUser) {
    user = nextUser && nextUser.email_confirmed_at && !nextUser.is_anonymous ? nextUser : null;
    const member = Boolean(user && accepted && !recovery);
    if ($('account-guest')) $('account-guest').hidden = member;
    if ($('account-member')) $('account-member').hidden = !user;
    if (accountSection) {
      accountSection.setAttribute('aria-labelledby', member ? 'account-title' : 'account-heading');
      // Move the shared card in the DOM so visual and keyboard order stay aligned.
      if (sectorResources) {
        if (user || pendingSession()) { if (sectorResources.nextElementSibling !== accountSection) accountSection.before(sectorResources); }
        else if (accountSection.nextElementSibling !== sectorResources) accountSection.after(sectorResources);
      }
    }
    if ($('account-title')) $('account-title').textContent = member ? 'Mi cuenta' : 'Has iniciado sesión';
    if ($('account-avatar')) $('account-avatar').textContent = user?.email ? user.email[0].toUpperCase() : '';
    window.VigilanteAvatar?.setUser(member ? user : null, data => client.auth.updateUser({data}));
    if ($('account-links')) $('account-links').hidden = !member;
    if ($('account-activate')) $('account-activate').hidden = member || recovery;
    if ($('account-benefits')) $('account-benefits').hidden = member;
    if ($('account-benefits')) $('account-benefits').textContent = recovery ? 'Completa el cambio de contraseña para continuar.' : 'Acepta las condiciones para activar tu cuenta. También puedes cerrar la sesión.';
    if ($('account-email')) $('account-email').textContent = user ? user.email : '';
    window.VigilanteMarketing?.setUser(recovery ? null : user, member);
    window.actualizarAccesoVacaciones?.(member);
    ['Nomina','Finiquito','Baja'].forEach(kind => {
      if ($('btnPdf'+kind)) $('btnPdf'+kind).textContent = member ? 'Compartir / Descargar PDF' : 'Regístrate gratis para descargar el PDF';
    });
    if (!member) $('tab-nomina')?.click();
    document.documentElement.classList.toggle('nv-member', member);
    document.documentElement.classList.toggle('nv-signed-in', Boolean(user));
    document.dispatchEvent(new CustomEvent('vigilante:account', {detail: {member, signedIn: Boolean(user)}}));
  }
  // Changing tab grows or shrinks the window from where it was, instead of jumping.
  function glide(before) {
    if (!dialog.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const after = dialog.offsetHeight, ease = 'cubic-bezier(.2,.8,.25,1)';
    if (Math.abs(after - before) > 4) dialog.animate([{height: before + 'px'}, {height: after + 'px'}], {duration: 260, easing: ease});
    dialog.querySelector('.auth-body').animate([{opacity: .25}, {opacity: 1}], {duration: 220, easing: 'ease-out'});
  }
  function open(nextMode) {
    if (busy) return;
    const before = dialog.open ? dialog.offsetHeight : 0;
    mode = recovery ? 'recovery' : nextMode || 'signup';
    $('auth-title').textContent = titles[mode];
    $('auth-intro').textContent = intros[mode];
    const showEmail = ['signup','signin','reset'].includes(mode);
    const showPassword = ['signup','signin','recovery'].includes(mode);
    const showMarketing = ['signup','consent'].includes(mode);
    $('auth-email-field').hidden = !showEmail; email.disabled = !showEmail;
    $('auth-password-field').hidden = !showPassword; password.disabled = !showPassword;
    password.minLength = mode === 'signin' ? 1 : 12;
    password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    $('auth-password-hint').hidden = mode === 'signin';
    $('auth-forgot').hidden = mode !== 'signin';
    $('auth-marketing-step').hidden = !showMarketing;
    $('signup-fields').disabled = !showMarketing;
    if (showMarketing) window.VigilanteAuthUI?.fill('signup', mode === 'consent' ? readPending() : null);
    $('auth-terms-field').hidden = !showMarketing;
    terms.disabled = !showMarketing; terms.checked = false;
    if(mode === 'signup') window.VigilanteAnalytics?.track('sign_up_start');
    $('auth-provider-options').hidden = !['signup','signin'].includes(mode);
    $('auth-tabs').hidden = !['signup','signin','reset'].includes(mode);
    $('auth-tabs').querySelectorAll('[data-auth-open]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.authOpen === mode)));
    // Only offered when a verification email is actually pending.
    resend.hidden = true;
    submit.textContent = buttons[mode];
    password.value = ''; showPasswordText(false);
    message('');
    if (!dialog.open) dialog.showModal();
    window.VigilanteCaptcha?.show(mode);
    // On a phone the keyboard would jump up and cover the Google button: wait until a field is tapped.
    const touch = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
    (touch ? $('auth-title') : showEmail ? email : showPassword ? password : terms).focus({preventScroll:true});
    dialog.querySelector('.auth-body').scrollTop = 0;
    if (before) glide(before);
  }
  // force starts a new check even if another one is running, whose answer is then discarded.
  async function verifiedUser(force=false) {
    await ready;
    if (!client) return null;
    if(!force&&verifiedAt&&Date.now()-verifiedAt<15000)return user;
    if(!force&&verificationTask)return verificationTask;
    const request = ++revision;
    // A discarded check follows the newer one, so nobody is left without an answer.
    const newer = () => verificationTask || verifiedUser();
    const task=(async()=>{
    try {
      const acceptance = id => client.from('legal_acceptances').select('version').eq('user_id',id).eq('version',legalVersion).maybeSingle();
      // With a known session both questions travel together: half the wait.
      const known = sessionUser, early = known ? Promise.resolve(acceptance(known)).catch(error => ({error})) : null;
      const {data,error} = await client.auth.getUser();
      if (request !== revision) return newer();
      if (temporary(error)) { unreachable=true; throw error; }
      if (error || !data.user) { unreachable=false;accepted=false; settle();render(null);if(!error)verifiedAt=Date.now(); return null; }
      const result = await (early && data.user.id === known ? early : acceptance(data.user.id));
      if (request !== revision) return newer();
      if (result.error) { unreachable=true; throw result.error; }
      unreachable = false; retries = 0;
      accepted = Boolean(result.data);
      settle();
      render(data.user);
      verifiedAt=Date.now();
    } catch (_) {
      if (request !== revision) return newer();
      if (sessionUser) unreachable = true;
      // Losing the connection does not log anyone out: keep what was already checked for the same person.
      settle();
      if (!user || user.id !== sessionUser) { accepted=false; render(null); }
      if (unreachable) retryLater();
    }
    finally {if(request===revision)verificationTask=null;}
    return user;
    })();
    // Already discarded if the session changed while the request was being prepared.
    if (request === revision) verificationTask=task;
    return task;
  }
  function retryLater() {
    if (retries >= 4) return;
    setTimeout(async () => { if (!unreachable || busy) return; await verifiedUser(); await afterSignIn(); }, 2000 * 2 ** retries++);
  }
  function finish(text) {
    const action = pending; pending = null;
    if(dialog.open) dialog.close();
    notice(text || 'Tu cuenta está lista. Ya tienes acceso a todas las herramientas.');
    if(action) action();
  }
  // termsAccepted: the person ticked the conditions box, now or when registering by email.
  async function recordAcceptance(termsAccepted) {
    if(!user || !termsAccepted) throw new Error('acceptance');
    const previous = await client.from('legal_acceptances').select('version').eq('user_id',user.id).limit(1);
    if(previous.error) throw previous.error;
    const result = await client.from('legal_acceptances').insert({user_id:user.id,version:legalVersion});
    if(result.error && result.error.code!=='23505') throw result.error;
    const newlyActivated = !result.error && !previous.data?.length;
    await verifiedUser(true);
    if(!accepted) throw new Error(unreachable?'verification':'acceptance');
    if(newlyActivated) window.VigilanteAnalytics?.track('sign_up', {method: user.app_metadata?.provider === 'google' ? 'Google' : 'Email'});
  }
  async function saveMarketing(choice) {
    if (!window.VigilanteMarketing || !choice) return;
    try { await window.VigilanteMarketing.applyChoice(choice); }
    catch (_) { window.VigilanteMarketing.releaseChoice(); }
  }
  // Email sign-up: the choices travel with the account until the address is confirmed.
  // Shared while it runs: opening the link can ask for it twice at once.
  function completeEmailSignup() {
    if (!activation) activation = activateEmailSignup().finally(() => { activation = null; });
    return activation;
  }
  async function activateEmailSignup() {
    const saved = user?.user_metadata?.nv_signup;
    if (accepted || !saved || saved.terms !== legalVersion) return false;
    window.VigilanteMarketing?.expectChoice();
    try {
      await recordAcceptance(true);
      await saveMarketing(saved);
      client.auth.updateUser({data:{nv_signup:null}}).catch(()=>{});
      finish('Correo confirmado. Tu cuenta está lista.');
      return true;
    } catch (_) { window.VigilanteMarketing?.releaseChoice(); return false; }
  }
  async function afterSignIn() {
    if (recovery || !user) return;
    if (accepted) {
      // The access was completed elsewhere, for example by opening the email link in another tab.
      if (dialog.open && !busy && ['signup','signin','consent'].includes(mode)) finish('Has iniciado sesión.');
      return;
    }
    if (await completeEmailSignup()) return;
    if (!accepted && !dialog.open) open('consent');
  }
  window.VigilanteAuth = {
    require: async function(action){
      await verifiedUser();
      if(user && accepted && !recovery) return action();
      if(unreachable && !user && !recovery) { notice('No hemos podido comprobar tu cuenta. Revisa la conexión y vuelve a intentarlo.'); return; }
      pending = action;
      open(recovery ? 'recovery' : user ? 'consent' : 'signup');
    },
    open: mode => open(mode),
    get member(){ return Boolean(user && accepted && !recovery); }
  };
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-auth-open]');
    if (!trigger) return;
    event.preventDefault();
    open(trigger.dataset.authOpen);
  });
  // Shortcuts in the account card: open the settlement or sick leave calculator.
  $('account-links')?.addEventListener('click', event => {
    const link = event.target.closest('[data-account-tab]');
    if (!link) return;
    $('tab-'+link.dataset.accountTab)?.click();
    document.querySelector('.tab-selector')?.scrollIntoView();
  });
  $('auth-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{pending=null;password.value='';showPasswordText(false);window.VigilanteCaptcha?.close();});
  reveal.addEventListener('click',()=>{showPasswordText(password.type==='password');password.focus();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy)return;
    if(!form.reportValidity()) return;
    await ready;
    if(busy)return;
    if(!client){message('No se ha podido cargar el acceso a las cuentas. Recarga la página y vuelve a intentarlo.',true);return;}
    // Browsers save a password only from a password field.
    showPasswordText(false);
    busy=true;submit.disabled=true; google.disabled=true; message('Un momento…');
    const currentMode=mode;
    try {
      const verification=['signup','signin','reset'].includes(currentMode)?await captchaToken():undefined;
      if(currentMode==='consent'){
        const choice=window.VigilanteAuthUI?.read('signup');
        window.VigilanteMarketing?.expectChoice();
        await recordAcceptance(terms.checked);
        await saveMarketing(choice);
        writePending(null);
        finish();
        return;
      }
      if(currentMode==='reset'){
        const result=await client.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:config.redirectTo,captchaToken:verification});
        if(result.error) throw result.error;
        message('Si existe una cuenta con ese correo, recibirás un enlace de recuperación. Revisa también el spam.'); return;
      }
      if(currentMode==='recovery'){
        const result=await client.auth.updateUser({password:password.value});
        if(result.error) throw result.error;
        recovery=false; password.value='';
        await verifiedUser(true); busy=false;
        if(accepted) finish('Contraseña actualizada.'); else open('consent');
        return;
      }
      if(currentMode==='signup'){
        const choice=window.VigilanteAuthUI?.read('signup')||{};
        const data={nv_signup:{terms:legalVersion,own:Boolean(choice.own),partners:Boolean(choice.partners),personalize:Boolean(choice.personalize),province:choice.province||null}};
        const result=await client.auth.signUp({email:email.value.trim(),password:password.value,options:{emailRedirectTo:config.redirectTo,captchaToken:verification,data}});
        if(result.error) throw result.error;
        password.value='';
        if(result.data.session){
          await verifiedUser(true);
          window.VigilanteMarketing?.expectChoice();
          await recordAcceptance(true);await saveMarketing(choice);finish();
        }
        else {message('¡Casi está! Te hemos enviado un correo: pulsa el enlace para confirmar tu cuenta. Revisa también el spam. Si ya tenías cuenta con ese correo no te llegará nada: pulsa «Entrar» o «Continuar con Google».');resend.hidden=false;}
        return;
      }
      const result=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value,options:{captchaToken:verification}});
      if(result.error) throw result.error;
      password.value=''; await verifiedUser(true);
      if(!user) throw new Error('verification');
      window.VigilanteAnalytics?.track('login',{method:'Email'});
      busy=false;
      if(accepted) finish('Has iniciado sesión.');
      else if(!(await completeEmailSignup())) open('consent');
    } catch(error){
      window.VigilanteMarketing?.releaseChoice();
      if(error.code==='email_not_confirmed')resend.hidden=false;
      message(error.code==='captcha_required' ? 'Completa la comprobación de seguridad antes de continuar.'
        : error.code==='captcha_failed' ? 'La comprobación de seguridad no es válida. Reinténtalo.'
        : error.status===429 ? 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.'
        : error.code==='email_not_confirmed' ? 'Confirma primero tu correo. Si no encuentras el mensaje, pide otro aquí abajo.'
        : error.message==='acceptance' ? 'Marca la casilla de las condiciones para continuar.'
        : temporary(error)||error.message==='verification' ? 'No hemos podido conectar. Revisa la conexión y vuelve a intentarlo.'
        : currentMode==='signin' ? 'El correo o la contraseña no coinciden. Si creaste la cuenta con Google, pulsa «Continuar con Google».'
        : 'No se pudo completar la operación. Inténtalo más tarde.',true);
    } finally {busy=false;submit.disabled=false;google.disabled=!config.googleEnabled;window.VigilanteCaptcha?.reset();}
  });
  resend.addEventListener('click',async()=>{
    if(!email.reportValidity()||busy)return;
    await ready;if(!client||busy)return;
    busy=true;resend.disabled=true;
    try{
      const result=await client.auth.resend({type:'signup',email:email.value.trim(),options:{emailRedirectTo:config.redirectTo,captchaToken:await captchaToken()}});
      if(result.error)throw result.error;
      message('Si hay una verificación pendiente, recibirás un nuevo correo.');
    }catch(error){message(error.code==='captcha_required'?'Completa la comprobación de seguridad antes de reenviar el correo.':'No se pudo reenviar el correo. Espera un minuto e inténtalo de nuevo.',true);}
    finally{busy=false;resend.disabled=false;window.VigilanteCaptcha?.reset();}
  });
  google.disabled=!config.googleEnabled;
  $('auth-google-note').hidden=Boolean(config.googleEnabled);
  const googleLabel=google.textContent;
  function restoreGoogle(){google.textContent=googleLabel;google.disabled=!config.googleEnabled;}
  window.addEventListener('pageshow',event=>{if(event.persisted)restoreGoogle();});
  google.addEventListener('click',async()=>{
    await ready;if(!config.googleEnabled || busy)return;
    // Never a button that does nothing.
    if(!client){message('No se ha podido cargar el acceso a las cuentas. Recarga la página y vuelve a intentarlo.',true);return;}
    busy=true;google.disabled=true;google.textContent='Abriendo Google…';
    // Keep any choice already ticked, to show it again in the last step after Google.
    if(mode==='signup')writePending(window.VigilanteAuthUI?.read('signup'));
    try{
      const result=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:config.redirectTo}});
      if(result.error)throw result.error;
      // The browser is already leaving: keep the button quiet, unless it never leaves.
      setTimeout(restoreGoogle,6000);
    }catch(_){restoreGoogle();message('No se pudo conectar con Google. Inténtalo de nuevo.',true);}
    finally{busy=false;}
  });
  $('account-signout')?.addEventListener('click',async()=>{
    if(!client)return;
    try{
      const result=await client.auth.signOut({scope:'local'});
      if(result.error)throw result.error;
      invalidate();accepted=false;recovery=false;pending=null;render(null);notice('Has cerrado la sesión.');
    }catch(_){notice('No se pudo cerrar la sesión. Inténtalo de nuevo.');}
  });
  render(null);
  /* A plain script and not import(): since version 159, Chrome and Edge refuse import() under this
     page's security policy, and nobody could sign in. If it does not arrive, it is asked for once more. */
  function loadSdk(){
    const tag=document.querySelector('script[src^="vendor/supabase.iife.js"]');
    const arrives=script=>new Promise((resolve,reject)=>{
      if(window.VigilanteSupabase)return resolve(window.VigilanteSupabase);
      if(!script)return reject(new Error('sdk'));
      script.addEventListener('load',()=>window.VigilanteSupabase?resolve(window.VigilanteSupabase):reject(new Error('sdk')));
      script.addEventListener('error',()=>reject(new Error('sdk')));
    });
    return arrives(tag).catch(error=>{
      if(!tag)throw error;
      const again=document.createElement('script');again.src='vendor/supabase.iife.js?otra=1';again.integrity=tag.integrity;
      const arrived=arrives(again);document.head.appendChild(again);return arrived;
    });
  }
  ready=(async()=>{
    try{
      const sdk=await loadSdk();
      // Persist across visits and refresh short-lived access tokens. Never sign out on tab close.
      client=sdk.createClient(config.url,config.publishableKey,{global:{fetch:authFetch},auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      window.VigilanteMarketing?.init(client, verifiedUser);
      client.auth.onAuthStateChange((event,session)=>{
        const id=session?.user?.id||null;
        // Renewing the session of the same person must not discard a check in progress.
        if(id&&id===sessionUser&&event!=='PASSWORD_RECOVERY')verifiedAt=0;else invalidate();
        sessionUser=id;
        if(event==='PASSWORD_RECOVERY'){accepted=false;recovery=true;setTimeout(()=>open('recovery'),0);return;}
        if(event==='SIGNED_OUT'||!session){accepted=false;recovery=false;pending=null;settle();render(null);return;}
        // Return before any async Auth operation, to avoid the SDK's internal lock.
        if(event==='SIGNED_IN'||!user) setTimeout(async()=>{
          if(busy)return;
          await verifiedUser();
          await afterSignIn();
        },0);
      });
    }catch(_){client=null;settle();render(null);notice('El acceso a cuentas no está disponible ahora mismo. Puedes seguir calculando tu nómina.');}
  })();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)verifiedAt=0;});
  window.addEventListener('online',()=>{if(unreachable&&!busy){retries=0;verifiedUser().then(afterSignIn);}});
  ready.then(async()=>{
    await verifiedUser();
    // The SDK leaves a lone «#» in the address after reading the access.
    if(!location.hash&&location.href.endsWith('#'))history.replaceState(history.state,'',location.pathname+location.search);
    if(location.hash.includes('error=')){open('signin');message('Este enlace ya se ha usado o ha caducado. Prueba a entrar con tu correo y tu contraseña. Si te falta confirmar la cuenta, pide otro correo aquí abajo.',true);resend.hidden=false;history.replaceState(null,'',location.pathname);}
    else if(location.hash==='#registro' && !user){history.replaceState(null,'',location.pathname);open('signup');}
    else await afterSignIn();
  });
})();
