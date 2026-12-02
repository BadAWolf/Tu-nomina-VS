const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const {detect}=require('../admin/check-secrets.cjs');

test('Every public page pins scripts and has an explicit resource fallback',()=>{
 for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){
  const w=new JSDOM(read(file)).window;try{
   const d=w.document,policy=d.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
   const directives=policy.split(';').map(p=>p.trim().split(' ')[0]);assert.equal(new Set(directives).size,directives.length,file);
   assert.match(policy,/default-src 'self'/,file);assert.match(policy,/manifest-src 'self'/,file);
   assert.match(policy,/'strict-dynamic'/,file);assert.match(policy,/upgrade-insecure-requests/,file);
   if(!d.querySelector('script[src^="adsense.js"]')){
    assert.doesNotMatch(policy,/unsafe-eval/,file);
    const scripts=policy.split(';').find(p=>p.trim().startsWith('script-src '));
    assert.doesNotMatch(scripts,/'self'|https?:/,file);
   }
   for(const script of d.querySelectorAll('script[src]')){
    const hash='sha256-'+crypto.createHash('sha256').update(fs.readFileSync(path.join(root,script.getAttribute('src').split('?')[0]))).digest('base64');
    assert.equal(script.integrity||script.getAttribute('integrity'),hash,file);assert.ok(policy.includes("'"+hash+"'"),file);
   }
  }finally{w.close();}
 }
});

test('Secret guard distinguishes publishable configuration from privileged keys without logging values',()=>{
 const jwt=role=>Buffer.from('{"alg":"HS256"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.'+'x'.repeat(43);
 assert.deepEqual(detect(jwt('anon')),[]);assert.deepEqual(detect(jwt('service_role')),['service-role JWT']);
 assert.deepEqual(detect('sb_publishable_'+'x'.repeat(40)),[]);
 for(const prefix of ['sb_secret_','xkeysib-','ghp_'])assert.equal(detect(prefix+'x'.repeat(64)).length,1);
 assert.deepEqual(detect(read('auth-config.js')),[]);
});
