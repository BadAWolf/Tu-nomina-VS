const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const tick=()=>new Promise(resolve=>setTimeout(resolve,20));
function setup(){
  const dom=new JSDOM(read('index.html'),{url:'http://localhost:4173/',runScripts:'outside-only'});
  const w=dom.window,d=w.document;
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
  w.eval(read('avatar.js'));
  return {w,d,a:w.VigilanteAvatar,$:id=>d.getElementById(id)};
}
const pick=(d,w,key,value)=>{const i=d.querySelector(`input[name=avatar-${key}][value="${value}"]`);i.checked=true;i.dispatchEvent(new w.Event('change',{bubbles:true}));};

test('Every combination of pieces draws a complete avatar',()=>{
  const {a}=setup();let n=0;const [p,s,c,u,f]=Object.values(a.PARTS).map(x=>x.values.map(v=>v[0]));
  for(const i of p)for(const j of s)for(const k of c)for(const l of u)for(const m of f){const svg=a.svg(i+j+k+l+m);n++;assert.match(svg,/^<svg [^>]*>.*<\/svg>$/);assert.doesNotMatch(svg,/undefined|NaN/);}
  assert.equal(n,2700);assert.equal(a.valid(a.FIRST),true);
});
test('A stored value outside the lists never reaches the page',()=>{
  const {a,$}=setup();
  for(const bad of [null,undefined,'','h121','h12121','x1212','h1272','<img>',{},['h','1','2','1','2'],'<svg/onload=1>']){
    assert.equal(a.valid(bad),false);assert.equal(a.svg(bad),'');
    a.setUser({email:'ana@example.test',user_metadata:{nv_avatar:bad}},async()=>({}));
    assert.equal($('account-avatar').innerHTML,'A');
  }
});
test('Guests cannot open it and members keep their initial until they choose',()=>{
  const {a,d,$}=setup();
  assert.equal($('avatar-edit').hidden,true);a.open();assert.equal($('avatar-dialog'),null);
  a.setUser({email:'carlos@example.test',user_metadata:{}},async()=>({}));
  assert.equal($('avatar-edit').hidden,false);assert.equal($('account-avatar').textContent,'C');assert.equal(d.querySelector('.topbar-avatar'),null);
});
test('Choosing, saving and removing the avatar',async()=>{
  const {w,d,a,$}=setup();const saved=[];const user={email:'ana@example.test',user_metadata:{keep:1}};
  a.setUser(user,async data=>{saved.push(data);return {error:null};});
  $('avatar-edit').click();assert.equal($('avatar-dialog').open,true);assert.equal($('avatar-clear').hidden,true);
  pick(d,w,'personaje','m');pick(d,w,'uniforme','2');pick(d,w,'fondo','3');$('avatar-save').click();await tick();
  assert.equal(saved[0].nv_avatar,'m1223');assert.equal($('avatar-dialog').open,false);
  assert.ok($('account-avatar').querySelector('svg'));assert.ok(d.querySelector('.topbar-member .topbar-avatar svg'));
  assert.equal(user.user_metadata.keep,1);assert.equal(user.user_metadata.nv_avatar,'m1223');
  a.setUser(user,async data=>{saved.push(data);return {error:null};});assert.ok($('account-avatar').querySelector('svg'));
  $('avatar-edit').click();assert.equal(d.querySelector('input[name=avatar-personaje]:checked').value,'m');
  $('avatar-clear').click();await tick();assert.equal(saved[1].nv_avatar,null);
  assert.equal($('account-avatar').textContent,'A');assert.equal(d.querySelector('.topbar-avatar'),null);
});
test('The shield hides skin and hair; a failed save keeps the window open',async()=>{
  const {w,d,a,$}=setup();a.setUser({email:'ana@example.test'},async()=>({error:new Error('offline')}));
  $('avatar-edit').click();pick(d,w,'personaje','e');
  assert.equal($('avatar-piel').hidden,true);assert.equal($('avatar-pelo').hidden,true);assert.equal($('avatar-uniforme').hidden,false);
  $('avatar-save').click();await tick();
  assert.equal($('avatar-dialog').open,true);assert.match($('avatar-status').textContent,/No se ha podido guardar/);
  assert.equal($('avatar-save').disabled,false);assert.equal($('account-avatar').textContent,'A');
});
test('Signing out removes the avatar from the page',()=>{
  const {a,d,$}=setup();a.setUser({email:'ana@example.test',user_metadata:{nv_avatar:'h1212'}},async()=>({}));
  assert.ok(d.querySelector('.topbar-avatar'));a.setUser(null,null);
  assert.equal(d.querySelector('.topbar-avatar'),null);assert.equal($('account-avatar').textContent,'');assert.equal($('avatar-edit').hidden,true);
});
