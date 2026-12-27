const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),pages=fs.readdirSync(root).filter(f=>f.endsWith('.html'));
function open(saved){
 const w=new JSDOM('<html><body><nav class="menu-lista"><a href="index.html">Calculadora</a></nav></body></html>',{url:'https://calculadoravigilante.com/',runScripts:'outside-only'}).window;
 if(saved)w.localStorage.setItem('nv-tema',saved);w.eval(read('tema.js'));w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 return {w,root:w.document.documentElement,button:w.document.getElementById('menu-tema')};
}
test('Dark mode is off until someone turns it on in the menu, and then it is remembered',()=>{
 const {w,root,button}=open();try{
  assert.equal(root.classList.contains('nv-oscuro'),false);assert.equal(button.getAttribute('aria-checked'),'false');assert.equal(button.parentElement.lastElementChild,button);
  button.click();assert.equal(root.classList.contains('nv-oscuro'),true);assert.equal(button.getAttribute('aria-checked'),'true');assert.equal(w.localStorage.getItem('nv-tema'),'oscuro');
  button.click();assert.equal(root.classList.contains('nv-oscuro'),false);assert.equal(w.localStorage.getItem('nv-tema'),null);
 }finally{w.close();}
 const again=open('oscuro');try{assert.equal(again.root.classList.contains('nv-oscuro'),true);assert.equal(again.button.getAttribute('aria-checked'),'true');}finally{again.w.close();}
});
test('Every page sets the mode before painting, and its colors come last',()=>{
 for(const page of pages){
  const w=new JSDOM(read(page)).window;try{
   const scripts=[...w.document.querySelectorAll('script[src]')],styles=[...w.document.querySelectorAll('link[rel="stylesheet"]')];
   assert.match(scripts[0].getAttribute('src'),/^tema\.js/,page);assert.equal(scripts[0].defer||scripts[0].async,false,page);assert.match(styles.at(-1).getAttribute('href'),/^oscuro\.css/,page);
   assert.ok(w.document.querySelector('.menu-lista'),page);
  }finally{w.close();}
 }
});
test('Without dark mode its styles do nothing: every rule needs the class, except the menu button',()=>{
 const css=read('oscuro.css').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const [,selector]of css.matchAll(/([^{}]+)\{[^{}]*\}/g))for(const part of selector.split(/,(?![^(]*\))/))assert.match(part.trim(),/^(html\.nv-oscuro|\.menu-tema)/,part);
});
