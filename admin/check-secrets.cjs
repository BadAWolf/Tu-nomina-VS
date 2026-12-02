'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
// High-confidence patterns. Report only file names/types, never the matched value.
// This is an extra guard, not a substitute for provider-side secret scanning.
function detect(text){
 const found=new Set();
 const patterns=[
  ['private key',/-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/],
  ['GitHub token',/\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ['Supabase secret key',/\bsb_secret_[A-Za-z0-9_-]{20,}\b/],
  ['Supabase access token',/\bsbp_[a-f0-9]{40}\b/i],
  ['Brevo API key',/\bxkeysib-[A-Za-z0-9_-]{40,}\b/],
  ['AWS access key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
 ];
 for(const [name,pattern]of patterns)if(pattern.test(text))found.add(name);
 for(const match of text.matchAll(/\beyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]{16,}\b/g)){
  try{const p=JSON.parse(Buffer.from(match[1],'base64url').toString('utf8'));if(p.role==='service_role')found.add('service-role JWT');}catch{}
 }
 return [...found];
}
function scan(){
 const files=execFileSync('git',['-c','safe.directory='+root.replace(/\\/g,'/'),'ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 const findings=[];
 for(const file of files){
  if(/(?:^|\/)\.env(?:$|\.)/.test(file)&&!file.endsWith('.example'))findings.push({file,type:'environment file'});
  if(!/\.(?:[cm]?js|ts|json|html|sql|ya?ml|md|txt|toml|env)$/.test(file))continue;
  for(const type of detect(fs.readFileSync(path.join(root,file),'utf8')))findings.push({file,type});
 }
 return findings;
}
module.exports={detect,scan};
if(require.main===module){const findings=scan();if(findings.length){console.error(JSON.stringify(findings,null,2));process.exitCode=1;}else console.log('No known private-key/token patterns in tracked files.');}
