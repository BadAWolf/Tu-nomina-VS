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
  // Whoever accepted an earlier version keeps every tool and is asked for the new one on entering.
  const legalVersion = '2026-12-27', earlierVersions = ['2026-09-15'], laterKey = 'nv-condiciones';
  const pendingKey = 'nv_pending_signup';
  let client = null, user = null, accepted = false, outdated = false, pending = null;
  let mode = 'signup', recovery = false, revision = 0, ready, busy = false;
  let verificationTask=null, verifiedAt=0;
  // sessionUser: owner of the stored session. unreachable: the last check failed for lack of connection, not of account.
  let sessionUser=null, unreachable=false, retries=0, activation=null;
  // entering: a sign-in that has just arrived is being checked. waiting: Google is open in its own window.
  // unavailable: the accounts file did not arrive, so no button can do its work.
  let entering=false, waiting=false, failedEntry=false, unavailable=false;
  const OFFLINE='No se ha podido cargar el acceso a las cuentas. Recarga la página y vuelve a intentarlo.';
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
  const titles = {signup:'Crea tu cuenta gratis',signin:'Te damos la bienvenida',reset:'Recupera tu contraseña',recovery:'Elige una contraseña nueva',consent:'Último paso',update:'Hemos actualizado las condiciones'};
  const buttons = {signup:'Crear mi cuenta',signin:'Entrar',reset:'Enviar enlace de recuperación',recovery:'Guardar contraseña',consent:'Activar mi cuenta',update:'Aceptar y seguir'};
  const intros = {
    signup:'Para descargar el PDF y usar las vacaciones, la paga extra, el finiquito, la baja y las guías.',
    signin:'Entra para usar todas tus herramientas.',
    reset:'Te enviaremos un enlace para elegir una nueva contraseña.',
    recovery:'Usa al menos 12 caracteres y una contraseña que no utilices en otras webs.',
    consent:'Acepta las condiciones para activar tu cuenta. Si quieres, elige también qué correos recibir.',
    update:'Tu cuenta y tus avisos por correo siguen igual. Esto es lo principal:'
  };
  const still = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function message(text, error) {
    status.textContent = text; status.dataset.error = String(Boolean(error));
    // The notice is under the button, and what it offers under the notice: bring them into view.
    const body = dialog.querySelector('.auth-body'), last = resend.hidden ? status : resend;
    const below = text ? last.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom : 0;
    if (below > 0) body.scrollBy({top: below + 16, behavior: still() ? 'auto' : 'smooth'});
  }
  /* One email a minute to each address, and every new one cancels the link of the one before.
     The button counts down, so nobody asks twice by accident and then opens a link that no longer works. */
  const MAIL_WAIT=60000;let mail={address:'',at:0},paceTimer=0;
  const address=()=>email.value.trim().toLowerCase();
  function mailed(){mail={address:address(),at:Date.now()};}
  function pace(){
    clearTimeout(paceTimer);
    const left=mail.address&&mail.address===address()?Math.ceil((mail.at+MAIL_WAIT-Date.now())/1000):0,holds=left>0;
    resend.disabled=busy||holds;resend.textContent=holds?'Podrás pedir otro correo en '+left+' s':'Reenviar el correo de verificación';
    if(mode==='reset'){submit.disabled=busy||holds;submit.textContent=holds?'Enviado. Podrás pedir otro en '+left+' s':buttons.reset;}
    if(holds&&dialog.open)paceTimer=setTimeout(pace,1000);
  }
  email.addEventListener('input',pace);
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
  // The check has an answer: stop showing the state guessed by entrada.js.
  function settle() { document.documentElement.classList.remove('nv-session-pending','nv-session-returning'); }
  function render(nextUser) {
    user = nextUser && nextUser.email_confirmed_at && !nextUser.is_anonymous ? nextUser : null;
    const member = Boolean(user && accepted && !recovery);
    const place = accountSection?.getBoundingClientRect(), enters = member && !document.documentElement.classList.contains('nv-member');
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
    // Whoever enters from the account card, further down the page, finds the new card in the same place.
    // Not when leaving: the visitor card is taller, and its buttons would end up below the screen.
    if (enters && place && place.top < innerHeight && place.bottom > 0) {
      const from = Math.max(place.top, 90), by = accountSection.getBoundingClientRect().top - from;
      if (Math.abs(by) > 1) window.scrollBy({top: by, behavior: 'instant'});
    }
    document.dispatchEvent(new CustomEvent('vigilante:account', {detail: {member, signedIn: Boolean(user)}}));
  }
  function open(nextMode) {
    if (busy) return;
    const already = dialog.open, tabs = $('auth-tabs').hidden, parts = Array.from(dialog.querySelectorAll('.auth-body [id][hidden]'));
    window.VigilanteAuthUI?.stay(dialog);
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
    $('auth-news').hidden = mode !== 'update';
    terms.disabled = !showMarketing; terms.checked = false;
    if(mode === 'signup') window.VigilanteAnalytics?.track('sign_up_start');
    $('auth-provider-options').hidden = !['signup','signin'].includes(mode);
    $('auth-tabs').hidden = !['signup','signin','reset'].includes(mode);
    $('auth-tabs').querySelectorAll('[data-auth-open]').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.authOpen === mode)));
    // Only offered when a verification email is actually pending.
    resend.hidden = true;
    submit.textContent = buttons[mode];
    password.value = ''; showPasswordText(false);
    message(''); submit.disabled = false; pace(); googleNote();
    if (!already) dialog.showModal();
    window.VigilanteCaptcha?.show(mode);
    // On a phone the keyboard would jump up and cover the Google button: wait until a field is tapped.
    const touch = window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
    (touch || mode === 'update' ? $('auth-title') : showEmail ? email : showPassword ? password : terms).focus({preventScroll:true});
    const body = dialog.querySelector('.auth-body');
    body.scrollTop = 0;
    // Between steps the window keeps its size and place. What stays does not blink; what is new fades in.
    if (already && dialog.animate && !still())
      for (const part of tabs !== $('auth-tabs').hidden ? [body] : [$('auth-title'), $('auth-intro'), ...parts.filter(part => !part.hidden)])
        part.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: 'ease-out'});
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
      const acceptance = id => client.from('legal_acceptances').select('version').eq('user_id',id).in('version',[legalVersion,...earlierVersions]);
      // With a known session both questions travel together: half the wait.
      const known = sessionUser, early = known ? Promise.resolve(acceptance(known)).catch(error => ({error})) : null;
      let {data,error} = await client.auth.getUser();
      // Signed in from another tab: the news can arrive before the stored session can be read here.
      for (let tries = 0; known && error?.name === 'AuthSessionMissingError' && request === revision && tries < 6; tries++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        ({data,error} = await client.auth.getUser());
      }
      if (request !== revision) return newer();
      if (temporary(error)) { unreachable=true; throw error; }
      if (error || !data.user) { unreachable=false;accepted=false; settle();render(null);if(!error)verifiedAt=Date.now(); return null; }
      const result = await (early && data.user.id === known ? early : acceptance(data.user.id));
      if (request !== revision) return newer();
      if (result.error) { unreachable=true; throw result.error; }
      unreachable = false; retries = 0;
      const versions = (result.data || []).map(row => row.version);
      accepted = versions.length > 0; outdated = accepted && !versions.includes(legalVersion);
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
  async function finish(text = 'Tu cuenta está lista. Ya tienes acceso a todas las herramientas.') {
    const action = pending; pending = null;
    // Written in the card before the window goes, so that nothing moves once it is gone.
    if ($('account-notice')) $('account-notice').textContent = text;
    await window.VigilanteAuthUI?.leave(dialog);
    notice(text);
    if(action) action(); else offerUpdate();
  }
  // New terms: a question on entering, never in the middle of something, and at most once a day.
  function offerUpdate() {
    if (!user || !accepted || !outdated || busy || recovery || document.querySelector('dialog[open]')) return;
    try { if (Date.now() - Number(localStorage.getItem(laterKey)) < 86400000) return; } catch (_) {}
    open('update');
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
    if(!accepted || outdated) throw new Error(unreachable?'verification':'acceptance');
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
      // The account is ready: the optional choice is saved while the person goes on.
      await finish('Correo confirmado. Tu cuenta está lista.');
      await saveMarketing(saved);
      client.auth.updateUser({data:{nv_signup:null}}).catch(()=>{});
      return true;
    } catch (_) { window.VigilanteMarketing?.releaseChoice(); return false; }
  }
  async function afterSignIn() {
    if (recovery || !user) return;
    if (accepted) {
      // The access was completed elsewhere, for example by opening the email link in another tab.
      if (dialog.open && !busy && ['signup','signin','consent'].includes(mode)) await finish('Has iniciado sesión.');
      else offerUpdate();
      return;
    }
    if (await completeEmailSignup()) return;
    // The window may still be showing the form that was used to reach Google.
    if (!accepted && (!dialog.open || ['signup','signin'].includes(mode))) open('consent');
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
  $('auth-close').addEventListener('click',()=>window.VigilanteAuthUI.leave(dialog));
  dialog.addEventListener('close',()=>{if(mode==='update'&&outdated)store(laterKey,String(Date.now()));pending=null;password.value='';showPasswordText(false);window.VigilanteCaptcha?.close();});
  reveal.addEventListener('click',()=>{showPasswordText(password.type==='password');password.focus();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy)return;
    if(!form.reportValidity()) return;
    await ready;
    if(busy)return;
    if(!client){message(OFFLINE,true);return;}
    // A password written by the browser itself skips the length check of the field.
    if(['signup','recovery'].includes(mode)&&password.value.length<12){message('La contraseña debe tener al menos 12 caracteres.',true);password.focus();return;}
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
        writePending(null);
        await finish();
        saveMarketing(choice);
        return;
      }
      if(currentMode==='update'){
        await recordAcceptance(true);
        store(laterKey,null);
        await finish('Gracias. Ya tienes las condiciones al día.');
        return;
      }
      if(currentMode==='reset'){
        const result=await client.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:config.redirectTo,captchaToken:verification});
        if(result.error) throw result.error;
        mailed();
        message('Si hay una cuenta con ese correo, te llegará un enlace en un minuto. Mira también en el spam. Si pides otro, el anterior deja de servir.'); return;
      }
      if(currentMode==='recovery'){
        const result=await client.auth.updateUser({password:password.value});
        // Writing the one they already had is not a mistake: they have remembered it, and it stays.
        const same=result.error?.code==='same_password';
        if(result.error&&!same) throw result.error;
        recovery=false; password.value='';
        await verifiedUser(true); busy=false;
        if(accepted) await finish(same?'Esa ya era tu contraseña. Has iniciado sesión.':'Contraseña actualizada.'); else open('consent');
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
          await recordAcceptance(true);await finish();saveMarketing(choice);
        }
        else {mailed();resend.hidden=false;message('¡Casi está! Te hemos enviado un correo: pulsa el enlace para confirmar tu cuenta. Puede tardar un minuto; mira también en el spam. Si ya tenías cuenta con ese correo no te llegará nada: pulsa «Entrar» o «Continuar con Google».');}
        return;
      }
      const result=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value,options:{captchaToken:verification}});
      if(result.error) throw result.error;
      password.value=''; await verifiedUser(true);
      if(!user) throw new Error('verification');
      window.VigilanteAnalytics?.track('login',{method:'Email'});
      busy=false;
      if(accepted) await finish('Has iniciado sesión.');
      else if(!(await completeEmailSignup())) open('consent');
    } catch(error){
      window.VigilanteMarketing?.releaseChoice();
      if(['email_not_confirmed','over_email_send_rate_limit'].includes(error.code)&&currentMode!=='reset')resend.hidden=false;
      if(error.code==='over_email_send_rate_limit')mailed();
      message(error.code==='captcha_required' ? 'Completa la comprobación de seguridad antes de continuar.'
        : error.code==='captcha_failed' ? 'La comprobación de seguridad no es válida. Reinténtalo.'
        : error.code==='over_email_send_rate_limit' ? 'Acabamos de enviarte un correo a esa dirección. Míralo, también en el spam, o espera un minuto para pedir otro.'
        : error.status===429 ? 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.'
        : error.code==='email_not_confirmed' ? 'Confirma primero tu correo: abre el último mensaje que te hayamos enviado. Si no lo encuentras, pide otro aquí abajo.'
        : error.code==='weak_password' ? 'La contraseña debe tener al menos 12 caracteres.'
        : error.message==='acceptance' ? 'Marca la casilla de las condiciones para continuar.'
        : temporary(error)||error.message==='verification' ? 'No hemos podido conectar. Revisa la conexión y vuelve a intentarlo.'
        : currentMode==='signin' ? 'El correo o la contraseña no coinciden. Si creaste la cuenta con Google, pulsa «Continuar con Google».'
        : 'No se pudo completar la operación. Inténtalo más tarde.',true);
    } finally {busy=false;submit.disabled=false;google.disabled=!config.googleEnabled;pace();window.VigilanteCaptcha?.reset();}
  });
  resend.addEventListener('click',async()=>{
    if(!email.reportValidity()||busy)return;
    await ready;if(!client||busy)return;
    busy=true;resend.disabled=true;
    try{
      const result=await client.auth.resend({type:'signup',email:email.value.trim(),options:{emailRedirectTo:config.redirectTo,captchaToken:await captchaToken()}});
      if(result.error)throw result.error;
      mailed();
      message('Te hemos enviado otro correo. Abre el último que te llegue: los anteriores ya no sirven.');
    }catch(error){
      if(error.code==='over_email_send_rate_limit')mailed();
      message(error.code==='captcha_required'?'Completa la comprobación de seguridad antes de reenviar el correo.':'No se pudo reenviar el correo. Espera un minuto e inténtalo de nuevo.',true);
    }
    finally{busy=false;pace();window.VigilanteCaptcha?.reset();}
  });
  google.disabled=!config.googleEnabled;
  /* Google opens in a window of its own (a tab on phones and tablets), so this page is never
     loaded again: nothing is painted twice and whatever was typed stays. entrada.js, at the other
     end, leaves the answer in ANSWER and closes the window. */
  const ANSWER='nv-entrada', OPENED='nv-ventana', googleLabel=google.textContent;
  // wholePage: the window came to nothing here, so the next press goes to Google and back with this page.
  let googleWindow=null, backTimer=0, wholePage=false;
  function store(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);return true;}catch(_){return false;}}
  function readAnswer(){try{return JSON.parse(localStorage.getItem(ANSWER)||'null');}catch(_){return null;}}
  function takeAnswer(){
    const answer=readAnswer();if(!answer)return null;
    store(ANSWER,null);
    return Date.now()-answer.at<120000?answer:null;
  }
  function restoreGoogle(){google.textContent=googleLabel;google.disabled=!config.googleEnabled;}
  /* Google refuses to sign anyone in from the browser that TikTok, Instagram or Facebook carry inside.
     The Google app does allow it, but may send a new window to another browser: there the page itself goes. */
  const INSIDE=/; wv\)|FBA[NV]\/|FB_IAB|Instagram|BytedanceWebview|musical_ly|TikTok|Snapchat|Pinterest\/|LinkedInApp/i.test(navigator.userAgent), ONE_PAGE=/GSA\//.test(navigator.userAgent);
  function googleNote(text=config.googleEnabled?'':'Disponible próximamente.'){const note=$('auth-google-note');note.textContent=text;note.hidden=!text;}
  // Browsers only allow a new window at the very moment of the click, so its address is written
  // here instead of asking the SDK. The installed app has no windows.
  function openWindow(){
    if(wholePage||ONE_PAGE||window.navigator.standalone||window.matchMedia?.('(display-mode: standalone)').matches||!store(OPENED,String(Date.now())))return false;
    const url=config.url+'/auth/v1/authorize?provider=google&redirect_to='+encodeURIComponent(config.windowRedirect);
    const width=480,height=680,middle=(start,size,own)=>Math.max(0,Math.round((start||0)+((size||own)-own)/2));
    try{googleWindow=window.open(url,'nv-google','popup,width='+width+',height='+height+',left='+middle(window.screenX,window.outerWidth,width)+',top='+middle(window.screenY,window.outerHeight,height));}catch(_){googleWindow=null;}
    if(!googleWindow){store(OPENED,null);return false;}
    waiting=true;giveUp(6000);
    return true;
  }
  // Nothing has come back while this page is in view: offer the button again.
  function giveUp(delay){
    clearTimeout(backTimer);
    backTimer=setTimeout(()=>{if(waiting&&!busy&&!document.hidden&&!readAnswer()){wholePage=true;restoreGoogle();}},delay);
  }
  // The answer is checked with the server before it becomes a session.
  async function enter(answer){
    entering=true;
    if(answer.type==='recovery'){accepted=false;recovery=true;}
    try{
      const result=await client.auth.setSession({access_token:answer.access_token,refresh_token:answer.refresh_token});
      if(result.error||!result.data?.session)throw result.error||new Error('session');
      return true;
    }catch(_){recovery=false;return false;}
    finally{entering=false;}
  }
  async function receive(){
    const answer=takeAnswer();
    if(!answer)return;
    waiting=false;wholePage=false;clearTimeout(backTimer);
    try{googleWindow?.close();}catch(_){}
    googleWindow=null;
    // Google was closed or refused: the form is still here, just as it was.
    if(answer.error||!answer.access_token||busy)return restoreGoogle();
    busy=true;google.textContent='Entrando…';google.disabled=true;submit.disabled=true;
    await ready;
    const entered=Boolean(client)&&await enter(answer);
    if(entered)await verifiedUser(true);
    busy=false;submit.disabled=false;
    if(!entered||!user){
      if(dialog.open)message('No hemos podido conectar. Revisa la conexión y vuelve a intentarlo.',true);
      else notice('No hemos podido completar la entrada. Vuelve a intentarlo.');
    }
    else if(accepted&&!dialog.open)notice('Has iniciado sesión.');
    else await afterSignIn();
    restoreGoogle();
  }
  window.addEventListener('storage',event=>{if(waiting&&event.key===ANSWER&&event.newValue)receive();});
  // Back on this page: collect the answer if it is here; if not, it may still be on its way.
  function back(){
    if(!waiting||document.hidden)return;
    if(readAnswer())receive();else giveUp(900);
  }
  window.addEventListener('focus',back);
  document.addEventListener('visibilitychange',back);
  window.addEventListener('pagehide',()=>{if(waiting){waiting=false;store(OPENED,null);}});
  window.addEventListener('pageshow',event=>{if(event.persisted)restoreGoogle();});
  google.addEventListener('click',async()=>{
    if(busy||!config.googleEnabled)return;
    // Never a button that does nothing, nor one that ends in an error page.
    if(unavailable){message(OFFLINE,true);return;}
    if(INSIDE){googleNote('Google no deja entrar desde dentro de otras aplicaciones, como TikTok o Facebook. Abre esta página en Chrome o Safari (suele estar en el menú de los tres puntos) o entra con tu correo.');return;}
    google.disabled=true;google.textContent='Abriendo Google…';
    // Keep any choice already ticked, to show it again in the last step after Google.
    if(mode==='signup')writePending(window.VigilanteAuthUI?.read('signup'));
    if(openWindow())return;
    busy=true;
    try{
      await ready;if(!client)throw new Error('offline');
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
      // Coming back from Google or from an email link: entrada.js kept the answer and cleaned the address.
      const arrived=window.NVEntrada||takeAnswer();
      entering=Boolean(arrived?.access_token);
      client.auth.onAuthStateChange((event,session)=>{
        const id=session?.user?.id||null;
        // Nobody has entered yet, but someone is about to: do not draw the page for a visitor.
        if(entering&&!id)return;
        // Renewing the session of the same person must not discard a check in progress.
        if(id&&id===sessionUser&&event!=='PASSWORD_RECOVERY')verifiedAt=0;else invalidate();
        sessionUser=id;
        if(event==='PASSWORD_RECOVERY'||(recovery&&entering&&event==='SIGNED_IN')){accepted=false;recovery=true;setTimeout(()=>open('recovery'),0);return;}
        if(event==='SIGNED_OUT'||!session){accepted=false;recovery=false;pending=null;settle();render(null);return;}
        // Return before any async Auth operation, to avoid the SDK's internal lock.
        if(event==='SIGNED_IN'||!user) setTimeout(async()=>{
          if(busy)return;
          await verifiedUser();
          await afterSignIn();
        },0);
      });
      if(entering)failedEntry=!(await enter(arrived));
    }catch(_){client=null;unavailable=true;entering=false;settle();render(null);notice('El acceso a cuentas no está disponible ahora mismo. Puedes seguir calculando tu nómina.');}
  })();
  document.addEventListener('visibilitychange',()=>{if(document.hidden)verifiedAt=0;});
  window.addEventListener('online',()=>{if(unreachable&&!busy){retries=0;verifiedUser().then(afterSignIn);}});
  ready.then(async()=>{
    await verifiedUser();
    // The SDK leaves a lone «#» in the address after reading the access.
    if(!location.hash&&location.href.endsWith('#'))history.replaceState(history.state,'',location.pathname+location.search);
    const problem=new URLSearchParams(location.hash.slice(1));
    if(problem.get('error')){
      const link=/otp|link/i.test(problem.get('error_code')+' '+problem.get('error_description'));
      open('signin');resend.hidden=!link;
      message(link?'Este enlace ya no sirve. Si has pedido varios correos, abre el último que te haya llegado. También puedes entrar con tu contraseña o pedir otro aquí abajo.'
        :'No se ha completado la entrada con Google. Inténtalo de nuevo o entra con tu correo.',true);
      history.replaceState(null,'',location.pathname);
    }
    else if(failedEntry&&!user){open('signin');message('No hemos podido completar la entrada. Revisa la conexión y vuelve a intentarlo.',true);}
    else if(location.hash==='#registro' && !user){history.replaceState(null,'',location.pathname);open('signup');}
    else await afterSignIn();
  });
})();
