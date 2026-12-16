import test from 'node:test';import assert from 'node:assert/strict';import {createAPI} from '../server/v5/api.mjs';import {quiz,missions} from '../public/content.js';import {reportPDF,rubricPDF} from '../server/v5/reports.mjs';
class MemoryStore{map=new Map();seq=0;async get(k){return structuredClone(this.map.get(k)?.data??null)}async getWithMetadata(k){return structuredClone(this.map.get(k)??null)}async setJSON(k,data,o={}){const old=this.map.get(k);if(o.onlyIfNew&&old||o.onlyIfMatch&&old?.etag!==o.onlyIfMatch)return{modified:false};const etag=String(++this.seq);this.map.set(k,{data:structuredClone(data),etag});return{modified:true,etag}}async list({prefix=''}={}){return{blobs:[...this.map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}}}
function setup(){const store=new MemoryStore(),env={SESSION_SECRET:'test-session-secret-'.repeat(3),TEACHER_PASSWORD:'Test-Only-KOMATIK-92837'};let emails=0;const api=createAPI({store,env,pdf:reportPDF,rubricPDF,sendEmail:async()=>{emails++;return{sent:true,id:'test-mail'}}});async function call(body,cookie='',origin='https://komatik.test'){const r=await api(new Request('https://komatik.test/.netlify/functions/api',{method:'POST',headers:{origin,cookie},body:JSON.stringify(body)}));const bytes=Buffer.from(await r.arrayBuffer());return{status:r.status,body:r.headers.get('content-type')?.includes('json')?JSON.parse(bytes):bytes,cookie:r.headers.get('set-cookie')?.split(';')[0]||cookie}}return{store,env,call,emails:()=>emails}}
async function student(t,kode='S01'){const teacher=await t.call({action:'teacher-login',password:t.env.TEACHER_PASSWORD});const card=await t.call({action:'create-student',kode,kelas:'IV-A',nama:'Siswa '+kode},teacher.cookie);assert.equal(card.status,200,JSON.stringify(card.body));const login={action:'student-login',kode,kelas:'IV-A',nama:'Siswa '+kode,token:card.body.token};const s=await t.call(login);assert.equal(s.status,200,JSON.stringify(s.body));return{teacher,card,login,s}}
const answers={a1:{sort0:'diketahui',sort1:'diketahui',sort2:'diketahui',sort3:'diketahui',sort4:'ditanyakan',small:'Cari baris kelima',guess:'22',reason:'Tambah empat'},a2:{diff1:'4',diff2:'4',relation:'Sama tambah 4',row4:'18',row5:'22',fix:'15 menjadi 14 karena tambah4',down1:'5',down2:'5',down4:'20',down5:'15',downReason:'Keduanya kurang5'},a3:{info0:false,info1:false,info2:true,info3:true,info4:true,rule:'Tambah4',proof:'6+4=10 dan10+4=14',row6:'26',transfer:'Lanjut tiapbaris',compare:'Awalberbeda tambah sama'},a4:{order:[4,1,3,0,2],runIndex:5,debug:'Empat perpindahan',conclusion:'22pot',reflection:'Dugaan sesuai'}};
async function finish(t,s,overrides={}){let state=s.body;async function save(edit){const d=structuredClone(state.data);edit(d);const r=await t.call({action:'save',data:d,rev:state.rev},s.cookie);assert.equal(r.status,200,JSON.stringify(r.body));state=r.body;return state}await save(d=>d.done.push('materi'));for(const k of ['a1','a2','a3','a4'])await save(d=>{d.records[k]={initial:{data:overrides[k]||answers[k]},revisions:[],hints:overrides.hints||[]};d.done.push(k)});for(let i=0;i<8;i++)await save(d=>{d.quiz.attempts[i]=[{response:quiz[i].type==='order'?(overrides.quizOrder||quiz[i].answer):quiz[i].key}];d.quiz.i=i+1});await save(d=>d.done.push('kuis'));for(let i=0;i<5;i++)await save(d=>{d.game.records[i]=[{answer:missions[i].key||'Kesimpulan',reason:'Alasan uji'}]});await save(d=>d.done.push('game'));await save(d=>d.evaluation.answers=Array.from({length:10},()=>({answer:'Jawaban asli',reason:'Alasan asli'})));return{state,save}}
test('8-character tokens, identity validation, rate limiting, secret isolation, cross-account denial',async()=>{const t=setup(),{teacher,card,login,s}=await student(t);assert.match(card.body.token,/^[A-Z0-9]{8}$/);assert.match(card.body.token,/[A-Z]/);assert.match(card.body.token,/[0-9]/);assert.equal((await t.call({...login,nama:'Orang lain'})).status,401);assert.equal((await t.call({...login,token:'WRONG123'})).status,401);assert.equal((await t.call({action:'roster'},s.cookie)).status,403);const other=await student(t,'S02');assert.notEqual(card.body.token,other.card.body.token);assert.equal((await t.call({action:'student-detail',id:other.card.body.id},s.cookie)).status,403);assert.equal((await t.call({action:'pdf',id:card.body.id},s.cookie)).status,403);assert.equal((await t.call({action:'rubric'},s.cookie)).status,403);const r=await t.call({action:'roster'},teacher.cookie);assert.ok(!JSON.stringify(r.body).includes(card.body.token));assert.ok(!JSON.stringify(r.body).includes('tokenHash'));assert.equal((await t.call({action:'session'},s.cookie,'https://evil.test')).status,403);for(let i=0;i<16;i++)await t.call({...login,token:'BAD12345'});assert.equal((await t.call(login)).status,429)});
test('Cross-device drafts, mode consistency, stale revision protection and reset preserves work',async()=>{const t=setup(),{teacher,card,login,s}=await student(t);const device2=await t.call(login),d=s.body.data;d.mode='serius';d.drafts.a1={page:1,small:'Draf siswa'};const r=await t.call({action:'save',data:d,rev:s.body.rev},s.cookie);assert.equal(r.status,200);assert.equal((await t.call({action:'save',data:device2.body.data,rev:device2.body.rev},device2.cookie)).status,409);const resumed=await t.call(login);assert.equal(resumed.body.data.drafts.a1.small,'Draf siswa');assert.equal(resumed.body.data.mode,'serius');const reset=await t.call({action:'reset-token',id:card.body.id},teacher.cookie);assert.equal((await t.call({action:'session'},s.cookie)).status,401);assert.equal((await t.call(login)).status,401);const fresh=await t.call({...login,token:reset.body.token});assert.equal(fresh.body.data.drafts.a1.page,1);assert.ok([...t.store.map.keys()].some(k=>k.startsWith('backup/')))});
test('Server refuses fabricated completion, empty evaluation, score injection and closed sessions',async()=>{const t=setup(),{s,teacher}=await student(t);let d=structuredClone(s.body.data);d.done=['materi','a1','a2','a3','a4','kuis','game'];assert.equal((await t.call({action:'save',data:d,rev:s.body.rev},s.cookie)).status,400);assert.equal((await t.call({action:'submit',data:s.body.data,rev:s.body.rev},s.cookie)).status,400);d=structuredClone(s.body.data);d.points={quiz:999};let r=await t.call({action:'save',data:d,rev:s.body.rev},s.cookie);assert.equal(r.body.data.points.quiz,0);await t.call({action:'settings',activities:false,evaluation:false},teacher.cookie);d=structuredClone(r.body.data);d.evaluation.answers[0].answer='closed';assert.equal((await t.call({action:'save',data:d,rev:r.body.rev},s.cookie)).status,423)});
test('End-to-end original responses, manual 0–4, immutable final submission, idempotent email, PDF, backup',async()=>{const t=setup(),{teacher,card,s}=await student(t);const {state}=await finish(t,s);assert.equal(state.data.points.activity,40);assert.equal(state.data.points.quiz,80);assert.equal(state.data.points.game,40);assert.equal(state.data.awards.length,4);const sent=await t.call({action:'submit',data:state.data,rev:state.rev},s.cookie);assert.equal(sent.status,200,JSON.stringify(sent.body));const same=await t.call({action:'submit',data:state.data,rev:state.rev},s.cookie);assert.equal(same.body.data.evaluation.submission.payload.id,sent.body.data.evaluation.submission.payload.id);const d=structuredClone(sent.body.data);d.evaluation.answers[0].answer='changed';d.evaluation.submission=null;const r=await t.call({action:'save',data:d,rev:sent.body.rev},s.cookie);assert.equal(r.body.data.evaluation.submission.payload.answers[0].answer,'Jawaban asli');await t.call({action:'email'},s.cookie);await t.call({action:'email'},s.cookie);assert.equal(t.emails(),1);assert.equal((await t.call({action:'save-scores',id:card.body.id,scores:{grades:Array(10).fill(5),notes:Array(10).fill('')},scoreRev:null},teacher.cookie)).status,400);const scores={grades:Array(10).fill(3),notes:Array(10).fill('Komentar guru')};assert.equal((await t.call({action:'save-scores',id:card.body.id,scores,scoreRev:null},teacher.cookie)).status,200);assert.equal((await t.call({action:'save-scores',id:card.body.id,scores,scoreRev:null},teacher.cookie)).status,409);const pdf=await t.call({action:'pdf',id:card.body.id},teacher.cookie);assert.equal(pdf.status,200);assert.equal(pdf.body.subarray(0,4).toString(),'%PDF');const rubric=await t.call({action:'rubric'},teacher.cookie);assert.equal(rubric.body.subarray(0,4).toString(),'%PDF');const backup=await t.call({action:'backup'},teacher.cookie);assert.ok(!JSON.stringify(backup.body).includes('tokenHash'));assert.equal(backup.body.states.length,1)});
test('First wrong then second correct = 7, old attempts cannot be rewritten',async()=>{const t=setup(),{s}=await student(t);let data=s.body.data;data.done=['materi'];for(const k of ['a1','a2','a3','a4']){data.records[k]={initial:{data:answers[k]},revisions:[],hints:[]};data.done.push(k)}let r=await t.call({action:'save',data,rev:s.body.rev},s.cookie);assert.equal(r.status,200);data=r.body.data;data.quiz.attempts[0]=[{response:(quiz[0].key+1)%4,correct:true}];r=await t.call({action:'save',data,rev:r.body.rev},s.cookie);assert.equal(r.body.data.points.quiz,0);data=r.body.data;data.quiz.attempts[0].push({response:quiz[0].key});r=await t.call({action:'save',data,rev:r.body.rev},s.cookie);assert.equal(r.body.data.points.quiz,7);data=r.body.data;data.quiz.attempts[0][0].response=quiz[0].key;data.quiz.attempts[0][0].correct=true;r=await t.call({action:'save',data,rev:r.body.rev},s.cookie);assert.equal(r.body.data.points.quiz,7);data=r.body.data;data.quiz.attempts[0].push({response:quiz[0].key});assert.equal((await t.call({action:'save',data,rev:r.body.rev},s.cookie)).status,400)});
test('Deactivation and identity changes invalidate sessions without deleting submissions',async()=>{const t=setup(),{teacher,card,s}=await student(t);const update=await t.call({action:'update-student',id:card.body.id,kode:'NEW',kelas:'IV-B',nama:'Nama Baru',active:false},teacher.cookie);assert.equal(update.status,200);assert.equal((await t.call({action:'session'},s.cookie)).status,401);assert.ok(await t.store.get('state/'+card.body.id));const detail=await t.call({action:'student-detail',id:card.body.id},teacher.cookie);assert.equal(detail.body.profil.nama,'Nama Baru')});
test('Lost save response retries once, detects changed packet, and keeps future edits',async()=>{const t=setup(),{s}=await student(t);const data=structuredClone(s.body.data);data.mode='petualangan';const packet={action:'save',requestId:'retry-simulation-01',data,rev:s.body.rev};const first=await t.call(packet,s.cookie),retry=await t.call(packet,s.cookie);assert.equal(first.status,200);assert.equal(retry.status,200);assert.equal(first.body.rev,retry.body.rev);assert.equal([...t.store.map.keys()].filter(k=>k.startsWith('backup/')).length,1);data.mode='serius';assert.equal((await t.call({...packet,data},s.cookie)).status,409)});
test('Expired and tampered sessions are rejected',async()=>{const {createHmac}=await import('node:crypto');const t=setup(),{s}=await student(t);const raw=s.cookie.split('=')[1],payload=JSON.parse(Buffer.from(raw.split('.')[0],'base64url'));payload.exp=Date.now()-1;const p=Buffer.from(JSON.stringify(payload)).toString('base64url'),signed=p+'.'+createHmac('sha256',t.env.SESSION_SECRET).update(p).digest('base64url');assert.equal((await t.call({action:'session'},'komatik_v5_session='+signed)).status,401);assert.equal((await t.call({action:'session'},s.cookie+'tampered')).status,401)});
test('Released identity code can be reused without overwriting previous student work',async()=>{const t=setup(),{teacher,card}=await student(t);assert.equal((await t.call({action:'update-student',id:card.body.id,kode:'NEWCODE',kelas:'IV-A',nama:'Nama Baru',active:true},teacher.cookie)).status,200);const newCard=await t.call({action:'create-student',kode:'S01',kelas:'IV-A',nama:'Siswa Baru'},teacher.cookie);assert.equal(newCard.status,200);assert.notEqual(newCard.body.id,card.body.id);assert.equal((await t.call({action:'roster'},teacher.cookie)).body.students.length,2)});
test('V5 PDFs are deterministic for Resend retry keys and preserve long answers',async()=>{const t=setup(),{s}=await student(t);const {state}=await finish(t,s);const sub=await t.call({action:'submit',data:state.data,rev:state.rev},s.cookie);const a=await reportPDF(sub.body.data),b=await reportPDF(sub.body.data);assert.deepEqual(a,b);const long=structuredClone(sub.body.data);long.evaluation.submission.payload.answers[0].reason='Bukti pola bertambah empat. '.repeat(200)+'AKHIR-BUKTI';const bytes=await reportPDF(long);assert.ok(bytes.length>a.length);});

test('Attendance lookup, canonical creation, legacy zero padding and unchanged account progress',async()=>{const t=setup(),{teacher,card,s}=await student(t,'IV-A-01');const found=await t.call({action:'student-name',presensi:'1'});assert.deepEqual(found.body,{nama:'Siswa IV-A-01'});const login=await t.call({action:'student-login',presensi:'1',token:card.body.token});assert.equal(login.status,200);assert.equal(login.body.id,s.body.id);assert.equal(login.body.rev,s.body.rev);assert.equal((await t.call({action:'student-login',presensi:'1',token:'WRONG123'})).status,401);for(const presensi of ['0','36','1.5','-1','abc'])assert.equal((await t.call({action:'student-name',presensi})).status,400);assert.equal((await t.call({action:'student-name',presensi:'2'})).status,404);assert.equal((await t.call({action:'create-student',presensi:'1',nama:'Duplikat'},teacher.cookie)).status,409);const created=await t.call({action:'create-student',presensi:'35',nama:'Siswa Terakhir',kelas:'IV-B'},teacher.cookie);assert.equal(created.status,200);assert.deepEqual(created.body.profil,{kode:'IV-A-35',kelas:'IV-A',nama:'Siswa Terakhir'});assert.deepEqual((await t.call({action:'student-name',presensi:'35'})).body,{nama:'Siswa Terakhir'});await t.call({action:'update-student',id:card.body.id,kode:'IV-A-01',kelas:'IV-A',nama:'Siswa Lama',active:false},teacher.cookie);assert.equal((await t.call({action:'student-name',presensi:'1'})).status,404)});

test('Server awards equivalent algorithms consistently and preserves contextual help',async()=>{
 for(const quizOrder of [[1,2,3,0],[2,1,3,0],[2,3,1,0]]){
  const t=setup(),{s,login}=await student(t);
  const hints=[{at:'2026-11-27T01:00:00Z',type:'prompt',step:4,level:2,text:'Bandingkan 35 − 30 dan 30 − 25.'}];
  const {state}=await finish(t,s,{a4:{...answers.a4,order:[1,4,3,0,2]},quizOrder,hints});
  assert.equal(state.data.points.activity,40);assert.equal(state.data.points.quiz,80);
  assert.equal(state.data.records.a4.initial.correct,true);
  assert.equal(state.data.quiz.attempts[7][0].correct,true);
  const device2=await t.call(login);
  assert.deepEqual(device2.body.data.records.a2.hints,hints);
  assert.deepEqual(device2.body.data.records.a4.initial.data.order,[1,4,3,0,2]);
 }
});


test('Ringkas: save and resume, two modes, immutable answers, three quiz questions, optional Games, evaluation and manual grading',async()=>{
 const {COMPACT_FORMAT}=await import('../public/learning.js');
 const {compactQuiz,evaluation}=await import('../public/content.js');
 const t=setup(),{teacher,card,login,s}=await student(t);
 let state=s.body;
 const save=async edit=>{const d=structuredClone(state.data);edit(d);const r=await t.call({action:'save',data:d,rev:state.rev},s.cookie);assert.equal(r.status,200,JSON.stringify(r.body));state=r.body;return state;};
 await save(d=>{d.mode='petualangan';d.done.push('materi');d.drafts.a1={format:COMPACT_FORMAT,guess:'21',reason:'Dugaan awal'}});
 const resumed=await t.call(login);assert.equal(resumed.body.data.drafts.a1.guess,'21');
 await save(d=>{d.records.a1={initial:{data:{...d.drafts.a1}},revisions:[],hints:[]};d.done.push('a1')});
 await save(d=>{d.mode='serius';d.records.a1.initial.data.guess='99';d.records.a1.revisions.push({data:{format:COMPACT_FORMAT,guess:'22',reason:'Revisi'}})});
 assert.equal(state.data.records.a1.initial.data.guess,'21');assert.equal(state.data.records.a1.revisions[0].data.guess,'22');
 const compactAnswers={a2:{relation:'6 ke 10 dan 10 ke 14 tambah 4',downReason:'35 ke 30 dan 30 ke 25 kurang 5'},a3:{rule:'Mulai 6, tambah 4: 6+4=10, 10+4=14, lanjut 18, 22, 26',row6:'26'},a4:{conclusion:'Mulai 6, tambah 4 empat kali, jadi 22 pot'}};
 for(const stage of ['a2','a3','a4'])await save(d=>{d.records[stage]={initial:{data:{format:COMPACT_FORMAT,...compactAnswers[stage]}},revisions:[],hints:[]};d.done.push(stage)});
 assert.equal(compactQuiz.length,3);
 for(let i=0;i<compactQuiz.length;i++)await save(d=>{d.quiz.format=COMPACT_FORMAT;d.quiz.attempts[i]=[{response:compactQuiz[i].key}];d.quiz.i=i+1});
 await save(d=>d.done.push('kuis'));
 assert.deepEqual(state.data.done,['materi','a1','a2','a3','a4','kuis']);
 assert.equal(state.data.points.quiz,30);
 await save(d=>d.evaluation.answers=Array.from({length:10},()=>({answer:'Jawaban asli uji',reason:'Alasan asli uji'})));
 const result=await t.call({action:'submit',data:state.data,rev:state.rev},s.cookie);
 assert.equal(result.status,200,JSON.stringify(result.body));state=result.body;
 assert.equal(state.data.done.length,7);assert.ok(!state.data.done.includes('game'));
 assert.deepEqual(state.data.evaluation.submission.payload.answers.map(a=>a.question),evaluation.map(a=>a[1]));
 const email=await t.call({action:'email'},s.cookie);assert.equal(email.status,200);assert.equal(t.emails(),1);
 const detail=await t.call({action:'student-detail',id:card.body.id},teacher.cookie);
 assert.equal(detail.status,200);assert.equal(detail.body.data.evaluation.submission.payload.answers[0].answer,'Jawaban asli uji');
 const grade=await t.call({action:'save-scores',id:card.body.id,scoreRev:detail.body.scoreRev,scores:{grades:Array(10).fill(3),notes:Array(10).fill('Uji')}},teacher.cookie);
 assert.equal(grade.status,200,JSON.stringify(grade.body));
 for(let i=0;i<5;i++)await save(d=>{d.game.records[i]=[{answer:missions[i].key||'Kesimpulan',reason:'Uji pengayaan'}]});
 await save(d=>d.done.push('game'));assert.equal(state.data.done.length,8);
 assert.equal(state.data.evaluation.submission.payload.answers[0].answer,'Jawaban asli uji');
});
test('Ringkas: a legacy draft cannot be converted, and an existing quiz keeps all original questions',async()=>{
 const {COMPACT_FORMAT}=await import('../public/learning.js');
 const t=setup(),{s}=await student(t);let d=structuredClone(s.body.data);d.done.push('materi');d.drafts.a1={small:'Draf asli',guess:'20'};
 let r=await t.call({action:'save',data:d,rev:s.body.rev},s.cookie);assert.equal(r.status,200);
 d=structuredClone(r.body.data);d.drafts.a1={format:COMPACT_FORMAT,guess:'22',reason:'Bukan draf asli'};
 const rejected=await t.call({action:'save',data:d,rev:r.body.rev},s.cookie);assert.equal(rejected.status,400);
 d=structuredClone(r.body.data);d.records.a1={initial:{data:answers.a1},revisions:[],hints:[]};d.done.push('a1');
 for(const k of ['a2','a3','a4']){d.records[k]={initial:{data:answers[k]},revisions:[],hints:[]};d.done.push(k)}
 r=await t.call({action:'save',data:d,rev:r.body.rev},s.cookie);assert.equal(r.status,200);
 d=structuredClone(r.body.data);d.quiz.attempts[0]=[{response:quiz[0].key}];d.quiz.i=1;
 r=await t.call({action:'save',data:d,rev:r.body.rev},s.cookie);assert.equal(r.status,200);
 d=structuredClone(r.body.data);d.quiz.format=COMPACT_FORMAT;
 assert.equal((await t.call({action:'save',data:d,rev:r.body.rev},s.cookie)).status,400);
 assert.equal(r.body.data.quiz.attempts[0][0].correct,true);
});

test('Rubrik khusus guru dan pengumpulan Evaluasi langsung tanpa penyelesaian semu',async()=>{
 const t=setup(),{s,teacher}=await student(t);
 assert.equal((await t.call({action:'rubric-items'},s.cookie)).status,403);
 const rub=await t.call({action:'rubric-items'},teacher.cookie);
 assert.equal(rub.body.items.length,10);
 rub.body.items.forEach((x,i)=>{assert.equal(x.no,i+1);assert.equal(x.levels.length,5)});
 const {data,rev}=s.body;
 data.evaluation.answers[0]={answer:'17',reason:'Tambah 4'};
 const r=await t.call({action:'submit',data,rev},s.cookie);
 assert.equal(r.status,200);
 assert.deepEqual(r.body.data.done,['evaluasi']);
});
test('Urutan bebas, dua pola, pilihan pengayaan dan riwayat tetap utuh',async()=>{
 const t=setup(),{s}=await student(t);
 let state=s.body;
 const save=async change=>{
  const d=structuredClone(state.data);change(d);
  const r=await t.call({action:'save',data:d,rev:state.rev},s.cookie);
  assert.equal(r.status,200,JSON.stringify(r.body));state=r.body;
 };
 const format='kelas-2026-12';
 await save(d=>{d.game.records[0]=[{answer:missions[0].key,reason:'Uji'}]});
 await save(d=>{d.quiz.format=format;d.quiz.attempts[0]=[{response:0}]});
 assert.deepEqual(state.data.done,[]);
 const patterns={a4:[{slot0:'18',slot1:'22',conclusion:'22'},{slot0:'20',slot1:'15',conclusion:'15'}],
 a3:[{choice:'Tambah 4 pot',reason:'26 karena tambah 4'},{choice:'Kurangi 5 pita',reason:'10 karena berkurang 5'}],
 a2:[{choice:'Bertambah 4',evidence:['6 → 10','10 → 14']},{choice:'Berkurang 5',evidence:['35 → 30','30 → 25']}],
 a1:[{choice:'18',reason:'tambah empat'},{choice:'20',reason:'kurang lima'}]};
 for(const [stage,[pot,pita]] of Object.entries(patterns)){
   const data={format,patterns:{pot,pita},response:'Dua pola'};
   await save(d=>{d.records[stage]={initial:{data},revisions:[]};d.done.push(stage)});
   assert.deepEqual(state.data.records[stage].initial.data.patterns,{pot,pita});
 }
 await save(d=>{const data=structuredClone(d.records.a1.initial.data);data.patterns.pita.reason='35 ke 30 berkurang lima';d.records.a1.revisions.push({data})});
 assert.equal(state.data.records.a1.initial.data.patterns.pita.reason,'kurang lima');
 assert.equal(state.data.records.a1.revisions.length,1);
 assert.deepEqual(state.data.done,['a4','a3','a2','a1']);
});
