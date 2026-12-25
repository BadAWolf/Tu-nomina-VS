// Static hosting: authorize exact first-party script bytes, then propagate trust
// to scripts they create. Never publish a fixed, reusable CSP nonce.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const pages=fs.readdirSync(root).filter(file=>file.endsWith('.html')).sort();
function build(){
 for(const page of pages){
  const file=path.join(root,page);let html=fs.readFileSync(file,'utf8');const hashes=[];
  const advertising=/<script\b[^>]*\bsrc="adsense\.js(?:\?[^"]*)?"/.test(html);
  html=html.replace(/<script\b([^>]*\bsrc="([^"]+)"[^>]*)>/g,(_,attrs,src)=>{
   const relative=src.split('?')[0];
   if(!/^(?:[a-z0-9-]+\.js|vendor\/supabase\.iife\.js)$/.test(relative))throw Error('Unexpected script in public page: '+src);
   const hash='sha256-'+crypto.createHash('sha256').update(fs.readFileSync(path.join(root,relative))).digest('base64');
   hashes.push("'"+hash+"'");attrs=attrs.replace(/\s+integrity="[^"]*"/g,'');
   return '<script'+attrs+' integrity="'+hash+'">';
  });
  // Script execution is limited to these exact files and their dependency tree.
  // AdSense needs dynamic cross-origin resources; legal pages do not load it.
  // All ad pages need a restrictive fallback too, not only the calculator.
  // Keep Google's dynamic resource/eval requirements confined to ad pages.
  const generated=new Set(['script-src','script-src-attr','object-src','base-uri','form-action','manifest-src','upgrade-insecure-requests']);
  const resources=advertising?"default-src 'self'; connect-src 'self' https:; img-src 'self' https: data:; style-src 'self' 'unsafe-inline' https:; font-src 'self' https: data:; frame-src https:; ":JSON.parse(fs.readFileSync(path.join(root,'security-policy.json'),'utf8')).csp.split(';').map(s=>s.trim()).filter(s=>s&&!generated.has(s.split(' ')[0])).join('; ')+'; ';
  const policy=resources+"script-src "+[...new Set(hashes)].join(' ')+" 'strict-dynamic'"+(advertising?" 'unsafe-eval'":'')+"; script-src-attr 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; manifest-src 'self'; upgrade-insecure-requests";
  html=html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/,(_,a,b)=>a+policy+b);
  fs.writeFileSync(file,html);
 }
}
module.exports=build;
if(require.main===module)build();
