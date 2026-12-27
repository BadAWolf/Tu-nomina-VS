(function () {
  'use strict';
  const key='vigilante_cookie_preferences_v1', maxAge=180*24*60*60*1000;
  let preferences=null;
  try{preferences=JSON.parse(localStorage.getItem(key));}catch(_){}
  if(!preferences || preferences.version!==1 || typeof preferences.analytics!=='boolean' || !Number.isFinite(preferences.savedAt) || preferences.savedAt>Date.now() || Date.now()-preferences.savedAt>maxAge)preferences=null;
  let analyticsLoaded=false;
  let appPageRecorded=false;
  // Ad consent is separate. This only lets its dialog wait until the existing
  // analytics dialog has closed, regardless of whether analytics was accepted.
  window.VigilantePrivacy=Object.freeze({hasAnalyticsChoice:()=>Boolean(preferences)});
  const production = location.protocol === 'https:' && ['calculadoravigilante.com','www.calculadoravigilante.com'].includes(location.hostname) && new URLSearchParams(location.search).get('fc')!=='alwaysshow';
  // entrada.js has already cleaned the address: NVEntrada says this visit comes back from signing in.
  const authCallback=()=>Boolean(window.NVEntrada)||/access_token=|refresh_token=|error_description=|type=recovery|[?&]code=|unsubscribe=/.test(location.hash+location.search);
  function pageData(){
    let referrer='';
    try{referrer=new URL(document.referrer).origin+'/';}catch(_){}
    return {page_location:location.origin+location.pathname,page_referrer:referrer,page_title:document.title};
  }
  function loadAnalytics(){
    if(!production || authCallback() || analyticsLoaded || !preferences || !preferences.analytics)return;
    analyticsLoaded=true;
    window.dataLayer=window.dataLayer||[];
    window.gtag=function(){window.dataLayer.push(arguments);};
    window.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
    window.gtag('js',new Date());
    window.gtag('config','G-NMM3MRRZ6B',{allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:15552000,cookie_update:false,send_page_view:false,...pageData()});
    window.gtag('event','page_view',pageData());
    const script=document.createElement('script');script.async=true;
    script.src='https://www.googletagmanager.com/gtag/js?id=G-NMM3MRRZ6B';document.head.appendChild(script);
  }
  const sections=Object.freeze({
    '/':'calculadora','/index.html':'calculadora',
    '/sindicatos.html':'sindicatos','/formacion.html':'formacion','/material.html':'material',
    '/comunidad.html':'comunidad','/convenio-2026.html':'convenio','/derechos-vigilante.html':'derechos',
    '/guia-nomina-vigilante.html':'guia_nomina',
    '/permisos-vigilante.html':'permisos','/baja-medica-vigilante.html':'baja_medica',
    '/finiquito-vigilante.html':'finiquito','/subrogacion-vigilante.html':'subrogacion',
    '/preguntas-frecuentes.html':'preguntas_frecuentes',
    '/contacto.html':'contacto','/privacidad.html':'privacidad','/condiciones.html':'condiciones'
  });
  const placements=['menu','recursos','cabecera','pie','contenido'];
  // Only fixed event names and enumerated, non-personal fields can leave the calculator.
  // No email, account ID, salary, calendar, free text or historical event queue.
  window.VigilanteAnalytics = Object.freeze({track(name, details={}){
    if(!['navigation_click','menu_open','contact_click','community_open','sign_up_start','sign_up','login','calculation_complete','pdf_export','pwa_install','pwa_open','marketing_own_opt_in','marketing_partner_opt_in','marketing_own_opt_out','marketing_partner_opt_out'].includes(name) || !production || authCallback() || !preferences?.analytics)return false;
    loadAnalytics();
    if(!analyticsLoaded)return false;
    const params=pageData();
    if(['Google','Email','Share','Download'].includes(details.method))params.method=details.method;
    if(['navigation_click','contact_click'].includes(name)){
      if(Object.values(sections).includes(details.section))params.section=details.section;
      if(placements.includes(details.placement))params.placement=details.placement;
    }
    if(name==='calculation_complete'&&['nomina','paga','finiquito','baja'].includes(details.calculator_type)){
      params.calculator_type=details.calculator_type;
      if(details.calculator_type==='nomina'&&['manual','cuadrante'].includes(details.calculation_mode))params.calculation_mode=details.calculation_mode;
    }
    window.gtag('event',name,params);
    return true;
  }});
  function linkPlacement(link){
    if(link.closest('#menu-panel'))return 'menu';
    if(link.closest('#sector-resources'))return 'recursos';
    if(link.closest('.topbar'))return 'cabecera';
    if(link.closest('.legal-footer'))return 'pie';
    return 'contenido';
  }
  // One delegated listener covers icons, keyboard activation and new tab clicks.
  // Never read form values, link text, invitation URLs or mail subject/body into GA.
  function recordNavigation(event){
    if(event.defaultPrevented || (event.type==='click'&&event.button!==0) || (event.type==='auxclick'&&event.button!==1))return;
    const target=event.target instanceof Element?event.target:null;
    if(!target)return;
    if(event.type==='click'&&target.closest('#menu-btn[aria-expanded="true"]')){
      window.VigilanteAnalytics.track('menu_open');return;
    }
    const link=target.closest('a[href]');
    if(!link)return;
    let url;
    try{url=new URL(link.getAttribute('href'),location.href);}catch(_){return;}
    const placement=linkPlacement(link);
    if(url.protocol==='mailto:'&&url.pathname.toLowerCase()==='badawolfprivado@gmail.com'){
      if(link.closest('.partner-contact')||location.pathname==='/contacto.html')
        window.VigilanteAnalytics.track('contact_click',{section:sections[location.pathname],placement});
      return;
    }
    if(url.origin!==location.origin||url.search||url.hash||!Object.hasOwn(sections,url.pathname))return;
    if(sections[url.pathname]===sections[location.pathname])return;
    window.VigilanteAnalytics.track('navigation_click',{section:sections[url.pathname],placement});
  }
  document.addEventListener('click',recordNavigation);
  document.addEventListener('auxclick',recordNavigation);
  // Observe the current app window, never the "Ya la tengo" button or a saved
  // installation flag. iOS exposes standalone, but not appinstalled.
  function recordAppPage(){
    const inApp=navigator.standalone===true||Boolean(window.matchMedia?.('(display-mode: standalone)').matches);
    if(appPageRecorded||!inApp||document.visibilityState==='hidden')return;
    if(window.VigilanteAnalytics.track('pwa_open'))appPageRecorded=true;
  }
  // An installation that preceded consent is discarded, not replayed later.
  window.addEventListener('appinstalled',()=>window.VigilanteAnalytics.track('pwa_install'),{once:true});
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change',recordAppPage);
  document.addEventListener('visibilitychange',recordAppPage);
  window.addEventListener('pageshow',recordAppPage);
  function save(analytics){
    const wasActive=Boolean(preferences&&preferences.analytics);
    preferences={version:1,analytics:Boolean(analytics),savedAt:Date.now()};
    try{localStorage.setItem(key,JSON.stringify(preferences));}catch(_){}
    document.getElementById('cookie-banner').hidden=true;
    if(wasActive&&!analytics){
      if(window.gtag)window.gtag('consent','update',{analytics_storage:'denied'});
      document.cookie.split(';').forEach(part=>{
        const name=part.trim().split('=')[0];
        if(!/^_ga($|_)/.test(name))return;
        document.cookie=name+'=; Max-Age=0; path=/';
        const host=location.hostname.split('.');
        for(let i=0;i<host.length-1;i++)document.cookie=name+'=; Max-Age=0; path=/; domain=.'+host.slice(i).join('.');
      });
      location.reload();
    }else {loadAnalytics();recordAppPage();}
    window.dispatchEvent(new Event('vigilante:analytics-choice'));
  }
  window.acceptCookies=()=>save(true);
  window.rejectCookies=()=>save(false);
  window.openCookieSettings=()=>{document.getElementById('cookie-banner').hidden=false;document.getElementById('cookie-reject').focus();};
  function init(){
    const banner=document.getElementById('cookie-banner');
    if(!banner)return;
    banner.removeAttribute('style');banner.hidden=Boolean(preferences);
    document.querySelectorAll('[data-cookie-settings]').forEach(button=>button.addEventListener('click',window.openCookieSettings));
    document.querySelectorAll('[data-cookie-choice]').forEach(button=>button.addEventListener('click',()=>save(button.dataset.cookieChoice==='accept')));
    loadAnalytics();
    recordAppPage();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
