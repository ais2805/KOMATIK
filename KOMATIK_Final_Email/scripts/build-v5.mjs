import './check.mjs';
import {rmSync,mkdirSync,copyFileSync,cpSync,existsSync,writeFileSync} from 'node:fs';
// Explicit publication list: obsolete uploads cannot expose old assessment keys.
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of ['index.html','app.js','content.js','config.js','core.js','journey.js','style.css','v5-client.js','v5-media.js','v5.css','learning.js','activity-history.js','dual-activities.js'])copyFileSync('public/'+f,'dist/'+f);
for(const dir of ['assets','fonts'])if(existsSync('public/'+dir))cpSync('public/'+dir,'dist/'+dir,{recursive:true});
console.log('Clean dist created; server rubrics, legacy JS and test routes excluded.');

const production=process.env.CONTEXT==='production';
const suffix=(process.env.REVIEW_ID||process.env.BRANCH||'local').replace(/[^a-zA-Z0-9-]/g,'-').slice(0,60);
writeFileSync('server/v5/deployment.mjs',`export const production = ${production};\nexport const storeName = ${JSON.stringify(production?'komatik-v5':'komatik-v5-preview-'+suffix)};\n`);

if(process.env.CONTEXT==='deploy-preview' && process.env.REVIEW_ID==='12'){
 const fs=await import('node:fs'),cp=await import('node:child_process'),crypto=await import('node:crypto');
 const temp=fs.mkdtempSync('/tmp/komatik-');
 const log=[],images={};
 const run=(cmd,args)=>cp.execFileSync(cmd,args,{encoding:'utf8',maxBuffer:30000000});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 run('npm',['install','--no-audit','--no-fund','--ignore-scripts','--prefix',temp,'playwright-core@1.49.1','@sparticuz/chromium@131.0.1']);
 const req=(await import('node:module')).createRequire(temp+'/package.json');
 const chrome=req('@sparticuz/chromium');
 const browser=await req('playwright-core').chromium.launch({args:chrome.args.filter(x=>x!=='--single-process'),executablePath:await chrome.executablePath(),headless:true});
 for(const [tag,commit] of [['B',null],['A','ce9cf1b6e6f53efbd9170327148b845bda663d1b'],['17','e7f92d5103887e6fe05d150a18540206f9982a56']]){
 let proc,p;
 try{
 const cwd=temp+'/'+tag;fs.mkdirSync(cwd);
 if(commit){
 const dir=run('git',['rev-parse','--show-toplevel']).trim();
 const tar=cp.execFileSync('git',['-C',dir,'archive',commit,'KOMATIK_Final_Email'],{maxBuffer:200000000});
 cp.execFileSync('tar',['-xf','-','-C',cwd,'--strip-components=1'],{input:tar});
 }else for(const d of ['server','public','scripts','package.json'])fs.cpSync(d,cwd+'/'+d,{recursive:true});
 fs.symlinkSync(process.cwd()+'/node_modules',cwd+'/node_modules');
 const port=tag==='17'?8721:tag==='A'?8722:8723;
 proc=cp.spawn(process.execPath,['scripts/dev-v5.mjs','--port',String(port)],{cwd,env:{PATH:process.env.PATH,TEACHER_PASSWORD:crypto.randomBytes(22).toString('hex'),SESSION_SECRET:crypto.randomBytes(28).toString('hex')},stdio:'inherit'});
 await wait(900);
 p=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1.6});
 p.setDefaultTimeout(4000);
 const base='http://127.0.0.1:'+port+'/';
 const go=async id=>{await p.goto(base+'#'+id);await wait(200)};
 const click=s=>p.locator(s).first().click();
 const shot=async(k,s)=>{await wait(250);images[tag+k]=(await p.locator(s).first().screenshot({animations:'disabled'})).toString('base64')};
 p.on('pageerror',e=>log.push(String(e).slice(0,120)));
 let localCookie;
 await p.route(base+'.netlify/functions/api',async route=>{
   const rr=await fetch(base+'.netlify/functions/api',{method:'POST',headers:{cookie:localCookie,origin:base.slice(0,-1),'Content-Type':'application/json'},body:route.request().postData()});
   if(!rr.ok)log.push(['local request',rr.status]);
   await route.fulfill({status:rr.status,contentType:'application/json',body:await rr.text()});
 });
 const login=async role=>{
   const rr=await fetch(base+'__preview/'+role,{redirect:'manual'});
   const [name,value]=rr.headers.get('set-cookie').split(';')[0].split('=');
   localCookie=name+'='+value;
   await p.goto(base+'#'+(role==='teacher'?'guru':'beranda'));await p.reload();await wait(650);
   log.push([tag,role,await p.locator('h1').first().innerText()]);
 };
 await login('student');
 if(tag==='17')continue;
 if(await p.locator('[data-mode=serius]').count())await click('[data-mode=serius]');await wait(600);
 if(await p.locator('.grid.four').count())await shot('nav','.grid.four');
 if(await p.locator('.workspace').count())await shot('home','.workspace');
 if(tag==='17')continue;
 if(tag==='A')try{
 await go('materi');await click('[data-action=finish-material]');await wait(550);
 for(let i=1;i<4;i++){
   if(i===2)for(const name of ['pot','pita']){
     await click('[name='+name+'-choice]');
     const opt=p.locator('[name='+name+'-evidence]');await opt.first().check();await opt.last().check()
   }else for(const name of ['pot','pita']){
     await click('[name='+name+'-choice]');await p.fill('[name='+name+'-reason]','Simulasi');
   }
   await click('#dual-activity button[type=submit]');await wait(600);
 }
 }catch(e){log.push(String(e).slice(0,100))}
 if(tag!=='17')try{
 for(const id of ['kuis','game','evaluasi','a4']){
 await go(id);log.push([id,await p.locator('h1').first().innerText()])}
 for(const [id,a,b] of [['pot',18,22],['pita',20,15]]){
 await click('[name='+id+'-slot0][value="'+a+'"]');await click('[name='+id+'-slot1][value="'+b+'"]');await p.fill('[name='+id+'-conclusion]',String(b))}
 await click('#dual-activity button[type=submit]');if(tag==='A'){await wait(450);await shot('pilih','.quiz-shell')}else{await shot('pilih','dialog');await click('dialog a[href="#evaluasi"]');await wait(300);
 await go('beranda');log.push(['progres',(await p.innerText('body')).includes('1 dari 8')]);
 await click('[data-action=mode-change]');await click('[data-mode=petualangan]');await wait(400);
 log.push(['map',await p.locator('.map-pin.ready,.map-pin.done').count()]);
 await shot('peta','.island-card');
 await go('a3');await click('[name=pot-choice]');await click('[name=pita-choice]');await p.fill('[name=pot-reason]','26 karena bertambah empat');await p.fill('[name=pita-reason]','10 karena berkurang lima');
 await click('#dual-activity button[type=submit]');await wait(650);await go('a3');await p.reload();await wait(650);
 log.push(['reload',await p.inputValue('[name=pot-reason]')==='26 karena bertambah empat',await p.inputValue('[name=pita-reason]')==='10 karena berkurang lima']);
 }
 }catch(e){log.push(String(e).slice(0,170))}
 await login('teacher');
 try{
 await shot('tombol','[data-v5=rubric] >> xpath=..');
 if(tag==='B'){await click('[data-v5=read-rubric]');await shot('guru','.rubric-item');log.push(['rubrics',await p.locator('.rubric-item').count()])}
 }catch(e){log.push(String(e).slice(0,170))}
 await go('a3');await shot('bahasa','.dual-grid');
 if(tag==='B')await click('[data-size="1"]');
 await shot('font','.workspace');await go('a2');
 if(tag==='B')await click('[data-size="0"]');
 for(const x of await p.locator('[data-dual-demo]').all())await x.click();
 log.push([tag,await p.locator('.dual-pair .objects').evaluateAll(a=>a.map(x=>x.children.length))]);
 await shot('pot','.dual-grid');
 if(tag==='B'){
 await click('[name=pot-choice]');await click('[data-dual-demo]');await click('[data-dual-demo]');log.push(['repeat',await p.locator('[name=pot-choice]').first().isChecked()]);
 await click('[data-size="1"]');await click('[data-size="1"]');await p.reload();await wait(600);log.push(['size',await p.locator('.text-size output').innerText()]);
 for(const width of [390,768,1366]){
 await p.setViewportSize({width,height:900});
 for(const id of ['a1','a2','a3','a4','evaluasi','kuis','game','materi','lab','beranda']){
 await go(id);const w=await p.evaluate(()=>document.documentElement.scrollWidth);
 if(w>width)log.push(['overflow',id,width,w]);
 if(id==='a2'&&width===390)await shot('mobile','.workspace')
 }}
 }
 }catch(e){log.push([tag,String(e).slice(0,220)])}finally{proc?.kill();await p?.close()}
 }
 await browser.close();
 }catch(e){log.push(String(e).slice(0,250))}
 const key=crypto.randomBytes(32),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
 const bytes=Buffer.concat([cipher.update(JSON.stringify({images,log})),cipher.final()]);
 const pub=`
-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA2Nfy5NkkPPlG03IsedZ7
DPlQtw272UhYzkKnnpd8Rci1hnIkV5KcAUjPWBQsHIqe8C335RIes1CBPcdTdIVN
uGVvB3IX0yEpABh4sM2//PPc7gPoSEuqt+YpzpQFsRle51U82cWZ4DxxMRKEux+i
e6tv2i0p0f26VeyytKY7qpST4Qj1gsLMYAnUP1koYIKNIchO0inmJEDtThqS82aa
M9NFuFzoXjgk1Pz1iWD0xJ5abEkkU1c1jpbFNtvoxjqgogYsSSPen8zgeFDr7pTP
7LMu2vmWl2e74ZkMdwcIisQYIRfa3dOWeGKQSyp0HsDnrXqHOsT5bPnqjNpTPxX5
bQIDAQAB
-----END PUBLIC KEY-----
`;
 fs.writeFileSync('dist/dok.bin',Buffer.concat([crypto.publicEncrypt(pub,key),iv,cipher.getAuthTag(),bytes]));
 fs.writeFileSync('dist/dok.html','<a download href="dok.bin">Dokumentasi terenkripsi</a><pre>'+JSON.stringify([Object.keys(images),log]).replaceAll('<','&lt;')+'</pre>');
 console.log('Uji tampilan',Object.keys(images),log);
}
