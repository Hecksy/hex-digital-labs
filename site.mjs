/* node site.mjs SETUP_BYTES ZIP_BYTES -> _site, ready to deploy: the page, the update file and the game file updates download */
import fs from'fs';import crypto from'crypto';const r=JSON.parse(fs.readFileSync('release.json','utf8')),V=r.version,O='_site',esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),mb=n=>Math.round(n/1048576);
fs.rmSync(O,{recursive:true,force:true});fs.cpSync('site',O,{recursive:true});fs.mkdirSync(O+'/files');const a=fs.readFileSync('payload/slack-tide.asar');if(a.length>24e6)throw Error('too big for one Cloudflare file');fs.writeFileSync(`${O}/files/slack-tide-${V}.asar`,a);
fs.writeFileSync(O+'/update.json',JSON.stringify({version:V,shell:r.shell,date:r.date,size:a.length,sha256:crypto.createHash('sha256').update(a).digest('hex'),notes:r.notes}));
const base=`https://github.com/Hecksy/hex-digital-labs/releases/download/slack-tide-v${V}/`,d=new Date(r.date+'T12:00:00Z').toLocaleDateString('en-CA',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
const F={SETUP:base+`Slack-Tide-Setup-${V}.exe`,ZIP:base+`Slack-Tide-${V}-Windows.zip`,VERSION:V,SETUPMB:mb(+process.argv[2]),ZIPMB:mb(+process.argv[3]),NOTES:r.notes.map(n=>`<li>${esc(n)}</li>`).join(''),DATE:d};
fs.writeFileSync(O+'/index.html',fs.readFileSync('site/index.html','utf8').replace('<!--LOGO-->',fs.readFileSync('desktop/logo.svg','utf8')).replace(/\{\{(\w+)\}\}/g,(_,k)=>{if(!(k in F))throw Error(k);return F[k]}));
fs.writeFileSync(O+'/_redirects',`/download ${F.SETUP} 302\n`);console.log(fs.readFileSync(O+'/update.json','utf8'));
