import {gateView,teacherView,monitor} from './assess.js';
import {activityHistoryHTML} from './activity-history.js';
import {dualBody,readDual,missingDual} from './dual-activities.js';
import {C,api,boot,changed,flush,loginHTML,modeHTML,syncHTML,teacherHTML} from './v5-client.js';
import {musicToggle,musicVolume,musicControls,icon} from './v5-media.js';
import {stops, chartedMap, scene, journalData, journalMarkup, bridgeMarkup} from './journey.js';
import {CONFIG} from './config.js';
import {validQuizOrder,CLASS_FORMAT,COMPACT_FORMAT,LEGACY_FORMAT,existingQuizFormat} from './learning.js';
import {stages,quiz,classQuiz,compactQuiz,evaluation,activityMeta,missions} from './content.js';
import {uuid,esc,sequence,normalize,unlocked,newState,evaluationCSV,csvCell,coreComplete} from './core.js';
let S=newState();
let labBaseline=null;
let route=location.hash.slice(1)||'beranda',tab='baca',lab={start:5,step:3,count:5,shown:3},labTimer=null,activeMission=null,evalReview=false,teacherData=null,backend={available:false,email:false},pendingStart=null;
const root=document.querySelector('#app'),dialog=document.querySelector('#dialog');
const iconKoma='<img src="assets/koma-3d.webp" class="koma" alt="Si KOMA, robot penjelajah">';
const button=(label,action,cls='',extra='')=>`<button class="btn ${cls}" data-action="${action}" ${extra}>${label}</button>`;
const nums=(arr,step)=>`<div class="numbers">${arr.map((n,i)=>`${i&&step!==undefined?`<span class="change">${step>0?'+':''}${step}</span>`:''}<span class="num ${i===arr.length-1?'new':''}">${esc(n)}</span>`).join('')}</div>`;
let teachKey='',classRows=[],classFilter='',activeServerReport=null;
function save(){if(C.role==='student'){S.lastRoute=route;changed(S);}return true;}
function recordSync(){save();}
function clearTeacher(){}
function toast(t){const e=document.querySelector('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.timer);toast.timer=setTimeout(()=>e.style.display='none',5000);}
function mark(id){if(!S.done.includes(id))S.done.push(id);save();}
let size=100;
try{size=Number(localStorage.getItem('komatik-font'))}catch{}
function applySize(n){
 size=[100,115,130].includes(n)?n:100;
 document.documentElement.style.setProperty('--scale',size/100);
 const out=document.querySelector('.text-size output');
 if(out)out.textContent=size+'%';
}
applySize(size);
document.addEventListener('click',e=>{
 const control=e.target.closest('[data-size]');
 if(!control)return;
 const delta=Number(control.dataset.size);
 applySize(delta?Math.min(130,Math.max(100,size+delta*15)):100);
 try{localStorage.setItem('komatik-font',String(size))}catch{}
});
function next(id){const i=stages.findIndex(x=>x.id===id);return stages[i+1]?.id||'beranda';}
function go(id){if(labTimer){clearInterval(labTimer);labTimer=null;}activeMission=null;location.hash=id;if(route===id)render();}
function showModal(html){dialog.innerHTML=`<button class="close-dialog" aria-label="Tutup" data-action="close">×</button>${html}`;if(!dialog.open)dialog.showModal();}
let previewState;
const teacherPreview=()=>C.role==='teacher' && previewState===S;
const stageOpen=id=>teacherPreview() || unlocked(id,S,stages,CONFIG.sequential);
function canPractice(){return C.role==='student'||teacherPreview();}
const teacherBanner='<div class="card"><strong>Pratinjau guru</strong> · Semua tahap terbuka. Jawaban sementara tidak disimpan atau dikirim.<div class="button-row"><a class="btn secondary" href="#beranda">Pilih tahap</a><a class="btn secondary" href="#guru">Kembali ke Ruang Guru</a></div></div>';
function head(title,sub,pill='KELAS IV · FASE B'){return `<div class="page-head"><div><div class="eyebrow">PULAU POLA / ${esc(route==='beranda'?'SELAMAT DATANG':title)}</div><h1>${title}</h1><p class="muted">${sub}</p></div><span class="pill">${pill}</span></div>`;}
function iconForNav(id){return icon(id);}
function navLink(id,title,icon){const active=route===id||(id==='aktivitas'&&/^a[1-4]$/.test(route));return `<a href="#${id}" class="nav-link ${active?'active':''}" ${active?'aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${iconForNav(id)}</span>${title}</a>`;}
function render(){
 closeIslandFullscreen();
 route=location.hash.slice(1).replace(/^\//,'')||'beranda';
 if(!C.role){root.innerHTML=loginHTML(route==='guru');
   if(route==='guru')root.querySelector('form')?.insertAdjacentHTML('beforebegin','<p>Masuk untuk membuka Ruang Guru dan mencoba semua aktivitas tanpa mengikuti urutan tahap. </p>');
   return;}
 if(C.role==='teacher'){
   if(route==='asesmen'){teacherView(root);return}
   if(route==='guru'||!location.hash){
     previewState=null;
     root.innerHTML=teacherHTML();
     root.querySelector('h1')?.insertAdjacentHTML('afterend','<a class="btn secondary" href="#asesmen">Asesmen Awal dan Akhir</a>');
     root.querySelector('h1')?.insertAdjacentHTML('afterend','<a class="btn" href="#beranda">Pratinjau semua aktivitas</a>');
     return;
   }
   if(!previewState || C.state!==previewState){
     previewState=newState();
     previewState.student={name:'Guru',className:'Pratinjau',code:'—'};
     previewState.mode='serius';
     C.state=S=previewState;
     evalReview=false;activeMission=null;tab='baca';
     labBaseline=null;
     lab={start:5,step:3,count:5,shown:3};
   }
 }
 if(route==='guru'){root.innerHTML='<main id="main" class="mode-screen"><h1>Ruang Guru</h1><p>Keluar dari akun siswa dahulu untuk masuk sebagai guru.</p><button class="btn" data-v5="logout">Keluar dari akun siswa</button><p><a href="#beranda">Kembali belajar</a></p></main>';return;}
 if(C.role==='student'&&C.gate&&!C.gate.learn){
   gateView(root,route,()=>chartedMap(stages,S,()=>false),profile);return
 }
 if(!S.mode){root.innerHTML=modeHTML();if(teacherPreview())root.querySelector('main').insertAdjacentHTML('afterbegin',teacherBanner);return;}

 if(route==='guru'&&(location.hash.slice(1)||'beranda')!=='guru')clearTeacher();
 document.body.classList.toggle('no-motion',!S.settings.motion);
 root.innerHTML=`<aside class="sidebar" aria-label="Navigasi utama"><a class="brand" href="#beranda"><img src="assets/koma-3d.webp" alt=""><span><strong>KOMATIK</strong><small>Temukan pola. Ceritakan caramu.</small></span></a><div class="nav-label">RUANG BELAJAR</div><nav>${navLink('beranda','Beranda','⌂')}${navLink('materi','Materi','▤')}${navLink('aktivitas','Aktivitas','◈')}${navLink('kuis','Kuis','☆')}${navLink('game','Games','⚑')}${navLink('evaluasi','Evaluasi','✎')}${navLink('lab','Laboratorium Pola','lab')}${navLink('profil','Profil Developer','◉')}</nav><div class="sidebar-bottom"><strong>Pelan-pelan juga boleh.</strong><p>Ceritakan bagaimana kamu menemukan jawabannya.</p>${button('Cara menggunakan','help','soft small')}<a href="#guru" class="micro" style="display:block;margin-top:10px">Ruang guru</a></div></aside><div class="workspace"><header class="topbar"><button class="icon-btn mobile-menu" data-action="menu" aria-label="Buka menu">☰</button><span>Matematika interaktif & komputasional</span><div class="top-actions"><div class="text-size" role="group" aria-label="Ukuran tulisan"><button data-size="-1" aria-label="Perkecil tulisan">A−</button><button data-size="0" aria-label="Ukuran standar">A</button><button data-size="1" aria-label="Perbesar tulisan">A+</button><output>${size}%</output></div><button class="icon-btn" data-action="settings" aria-label="Pengaturan aksesibilitas">⚙</button><div class="user-chip"><span class="avatar">${S.student?'IV':'K'}</span><span><strong>${esc(S.student?.name||'Penjelajah baru')}</strong><small style="display:block">${esc(S.student?.className||'Siap belajar hari ini?')}</small></span><button class="icon-btn" data-action="session" aria-label="Kelola sesi siswa">⋯</button></div></div></header><main id="main" tabindex="-1">${page()}</main></div>`;
 if(C.role==='student'&&C.gate){
   root.querySelector('.sidebar nav a[href="#beranda"]')?.insertAdjacentHTML('afterend','<span class="nav-link">✓ Tes Awal</span>')
   root.querySelector('.sidebar nav a[href="#profil"]')?.insertAdjacentHTML('beforebegin','<span class="nav-link">'+(C.gate.post?'✓':'🔒')+' Tes Akhir</span>')
 }
 if(C.role==='student'&&C.gate)root.querySelector('main').insertAdjacentHTML('afterbegin','<div class="exam-strip">Tes Awal ✓ &nbsp; · &nbsp; Pembelajaran dibuka &nbsp; · &nbsp; Tes Akhir '+(C.gate.post?'✓':'🔒')+'</div>')
 document.querySelector('main').dataset.page=route;
 if(route==='lab'||route==='materi'&&tab==='lab')renderLab();
 document.querySelector('#main').insertAdjacentHTML(teacherPreview()?'afterbegin':'beforeend',teacherPreview()?teacherBanner:syncHTML());document.querySelector('.top-actions').insertAdjacentHTML('afterbegin',musicControls());
 if(route==='game'&&document.querySelector('.island-map'))drawPlayer();
}
function page(){
 if(route==='lab')return head('Laboratorium Pola','Coba ganti bilangan awal. Perhatikan apa yang berubah.')+laboratory();

 if((/^a[1-4]$/.test(route)||route==='kuis'||route==='game')&&!teacherPreview()&&!C.settings.activities)return head('Aktivitas sedang ditutup guru','Jawabanmu tetap tersimpan. Sambil menunggu, buka Materi atau Laboratorium Pola.');
 if(route==='evaluasi'&&!teacherPreview()&&!C.settings.evaluation&&!S.evaluation.submission)return head('Evaluasi belum dibuka','Tunggu petunjuk gurumu. Draf yang sudah tersimpan tetap tersedia.');
 if(stages.some(x=>x.id===route)&&!stageOpen(route))return locked();
 if(route==='beranda')return home();if(route==='materi')return material();if(route==='aktivitas')return activities();if(/^a[1-4]$/.test(route))return activity(Number(route[1])-1);if(route==='kuis')return quizPage();if(route==='game')return game();if(route==='evaluasi')return evaluationPage();if(route==='profil')return profile();return `${head('Halaman tidak ditemukan','Mari kembali ke peta perjalanan.')}<a class="btn" href="#beranda">Ke beranda</a>`;
}
function locked(){const first=stages.find(x=>!S.done.includes(x.id));return `${head('Satu langkah demi satu langkah','Selesaikan dulu kegiatan sebelumnya.')}<div class="guide">${iconKoma}<div><strong>Selesaikan ${first.label} · ${first.name} terlebih dahulu.</strong><p>Kamu tidak harus selalu benar. Simpan jawaban, periksa, lalu lanjutkan.</p></div></div><p></p><a class="btn" href="#${first.id}">Buka ${first.name} →</a>`;}
function stageCard(st,i){const done=S.done.includes(st.id),open=stageOpen(st.id);return `<a class="stage-card ${open?'':'locked'}" href="#${st.id}"><span class="tile-icon ${st.color}">${icon(st.id)}</span><span class="card-arrow">${done?'✓':open?'↗':'○'}</span><small>${String(i+1).padStart(2,'0')} / ${st.label.toUpperCase()}</small><h3>${st.name}</h3><span class="micro">${done?'Selesai · boleh kunjungi lagi':open?(['kuis','game'].includes(st.id)?'Boleh dilewati':S.drafts['dua-'+st.id]?'Sedang dikerjakan':'Belum dikerjakan'):'Selesaikan tahap sebelumnya'}</span></a>`;}
function home(){
 const open=id=>stageOpen(id);
 return `${head(S.student?`Halo, ${esc(S.student.name)}!`:'Halo, Penjelajah!',S.mode==='serius'?'Pilih tahap untuk belajar pola bilangan bersama Si KOMA.':'Pilih tujuan di peta untuk belajar pola bilangan bersama Si KOMA.')}
 ${S.mode==='petualangan'?chartedMap(stages,S,open):`<div class="card"><h2>Daftar tahap belajar</h2><p>Mulailah dari Materi dan empat aktivitas. Kuis dan Games boleh dilewati. Kerjakan Evaluasi sesuai arahan guru.</p>${coreComplete(S)?'':button('Lanjutkan belajar →','start')}</div>`}<p><a class="btn secondary" href="#lab">Laboratorium Pola · selalu tersedia</a> ${button('Ganti mode','mode-change','soft')}</p><p>${coreComplete(S)?'<strong>Kegiatan inti selesai</strong> · ':''}${S.done.length} dari 8 tahap selesai · Poin motivasi ${Object.values(S.points||{}).reduce((a,b)=>a+b,0)} · Lencana ${(S.awards||[]).length}</p>${(S.awards||[]).length?`<div class="guide"><img src="assets/koma-3d-praise.webp" alt="Si KOMA memberikan apresiasi" width="80"><div><strong>Terima kasih sudah tekun mencoba!</strong><p>${S.awards.map(a=>"🏅 "+esc(stages.find(s=>s.id===a.stage)?.name||a.stage)).join(" · ")}</p></div></div>`:""}${S.mode==='petualangan'?'':`<div class="section-title"><h2>Daftar tahap</h2><span class="micro">Kamu boleh membuka lagi kegiatan yang sudah selesai.</span></div>
 <div class="grid four">${stages.map(stageCard).join('')}</div>`}${coreComplete(S)?'<div class="card"><strong>Kegiatan inti selesai</strong><p>Kamu boleh mencoba Kuis atau Games. Kerjakan Evaluasi jika diminta guru.</p><div class="button-row"><a class="btn secondary" href="#game">Games (pilihan)</a><a class="btn" href="#evaluasi">Buka Evaluasi</a></div></div>':''}${S.records.a4?journalMarkup(S.records):''}`;
}
function material(){return `${head('Bekal penjelajah','Lihat contoh pola membesar dan mengecil. Jika sudah siap, lanjutkan ke Aktivitas 1.')}${scene('lab')}<div class="tabs" role="tablist">${[['baca','▤ Baca & pahami'],['video','▷ Tonton'],['lab','⚗ Laboratorium pola']].map(([id,label])=>`<button role="tab" aria-selected="${tab===id}" class="tab ${tab===id?'selected':''}" data-action="tab" data-tab="${id}">${label}</button>`).join('')}</div>${tab==='baca'?reading():tab==='video'?video():laboratory()}<div class="button-row" style="margin-top:25px">${button('Bekalku siap, lanjutkan penjelajahan','finish-material')}${button('Dengarkan petunjuk','speak','secondary')}</div>`;}
function reading(){return `<p>Perhatikan contoh di bawah ini. Ada bilangan yang makin besar dan ada yang makin kecil. Kita memakai bilangan dari 0 sampai 100.</p><div class="grid two"><article class="card article"><h2>Pola membesar</h2>${nums([4,7,10,13],3)}<p>Dari 4 ke 7 bertambah 3. Dari 7 ke 10 juga bertambah 3. Setelah 13, kita tambah 3 lagi. Hasilnya 16.</p></article><article class="card article"><h2>Pola mengecil</h2>${nums([28,24,20,16],-4)}<p>Dari 28 ke 24 berkurang 4. Dari 24 ke 20 juga berkurang 4. Setelah 16, kita kurangi 4 lagi. Hasilnya 12.</p></article></div><details class="card" style="margin-top:20px"><summary>Materi lengkap dan tujuan pembelajaran</summary><h3>Bilangan yang hilang</h3>${nums([6,11,'?',21],5)}<p>Bilangan yang hilang adalah 16. Coba periksa. 11 + 5 = 16 dan 16 + 5 = 21.</p><p>Pada pola ini, kita selalu menambah atau mengurangi dengan bilangan yang sama. Kita akan memperkirakan jawaban, mencari pola, menjelaskan alasan, membuat aturan, dan menulis kesimpulan.</p><p class="micro">CP Fase B, elemen Aljabar: pola bilangan membesar dan mengecil melalui penjumlahan dan pengurangan bilangan cacah sampai 100. Acuan: Panduan Mata Pelajaran Matematika BSKAP 2025 dan Buku Panduan Guru Matematika kelas IV.</p></details>`;}
function video(){return `<div class="card"><div class="eyebrow">TONTON & AMATI</div><h2>Dua cara bilangan berubah</h2><p>Kamu boleh menonton kedua video atau langsung ke Aktivitas 1.</p>${['membesar','mengecil'].map(kind=>`<section><h3>Pola ${kind}</h3><div class="film-example"><video controls preload="none" playsinline class="local-film" poster="assets/pola-${kind}.png" aria-label="Video contoh pola ${kind}"><source src="assets/pola-${kind}.mp4" type="video/mp4"></video><p>${kind==='membesar'?'Baris pertama berisi 3 balok, baris kedua 6 balok, dan baris ketiga 9 balok. Dari 3 ke 6 dan dari 6 ke 9, selalu bertambah 3 balok. Jadi, polanya membesar.':'Baris pertama berisi 14 balok, baris kedua 11 balok, dan baris ketiga 8 balok. Dari 14 ke 11 dan dari 11 ke 8, selalu berkurang 3 balok. Jadi, polanya mengecil.'}</p></div></section>`).join('')}<details><summary>Pengayaan YouTube</summary><div id="video-slot" class="video-placeholder">${CONFIG.videos.filter(v=>v.id).map(v=>button('Putar '+esc(v.title),'load-video','secondary',`data-video="${esc(v.id)}"`)).join(' ')}</div><small>Sumber pengayaan: Lintang Berseri. Pemutar ini memerlukan internet.</small></details></div>`;}
function labControl(id,min,max,value){
 const options=Array.from({length:max-min+1},(_,i)=>min+i);
 return `<select id="${id}">${options.map(n=>`<option ${n===value?'selected':''}>${n}</option>`).join('')}</select>`;
}
function laboratory(){return `<div class="card"><div class="page-head"><div><h2>Mesin Pola Si KOMA</h2><p>Pilih bilangan awal. Pilih “Tambah” atau “Kurang”, lalu tekan “Terapkan”.</p></div><span class="pill">COBA LANGSUNG</span></div><div class="controls"><div><label for="lab-start">Bilangan awal</label>${labControl('lab-start',0,100,lab.start)}</div><div><label for="lab-mode">Perubahan</label><select id="lab-mode"><option value="1" ${lab.step>0?'selected':''}>Tambah</option><option value="-1" ${lab.step<0?'selected':''}>Kurang</option></select></div><div><label for="lab-step">Sebanyak</label>${labControl('lab-step',1,10,Math.abs(lab.step))}</div><div><label for="lab-count">Banyak bilangan</label>${labControl('lab-count',3,8,lab.count)}</div></div><div class="button-row" style="margin-top:20px">${button('Terapkan','lab-apply')}${button('Lihat bilangan berikutnya','lab-step','secondary')}${button(labTimer?'Jeda':'Putar pelan','lab-play','secondary')}${button('Ulangi','lab-reset','soft')}${button('Simpan pola untuk dibandingkan','lab-compare','secondary')}</div><div id="lab-output" class="lab-output" aria-live="polite"></div>${labBaseline?`<section class="card"><h3>Bandingkan kedua pola</h3><p>Pola tersimpan: ${labBaseline.join(", ")}</p><p>Pola sekarang: ${sequence(lab.start,lab.step,lab.count).join(", ")}</p><p>Apakah kedua pola dimulai dari bilangan yang sama? Apakah keduanya bertambah atau berkurang sama banyak?</p></section>`:""}</div>`;}
function renderLab(){let a;try{a=sequence(lab.start,lab.step,lab.count);}catch(e){document.querySelector('#lab-output').textContent=e.message;return;}const shown=lab.shown;const visible=a.slice(0,shown);document.querySelector('#lab-output').innerHTML=`${nums(visible,lab.step)}<div class="grid two"><div>${visible.map((n,i)=>`<div class="pot-row"><span class="pot-label">Posisi ${i+1}<br><strong>${n}</strong></span><span class="objects">${Array.from({length:n},(_,j)=>`<i class="dot ${i&&lab.step>0&&j>=visible[i-1]?'extra':''}"></i>`).join('')}</span></div>`).join('')}</div><div><table class="mini-table"><thead><tr><th>Posisi</th><th>Bilangan</th></tr></thead><tbody>${visible.map((n,i)=>`<tr><td>${i+1}</td><td>${n}</td></tr>`).join('')}</tbody></table><p class="micro">Setiap langkah ${lab.step>0?'bertambah':'berkurang'} ${Math.abs(lab.step)}. Tiap kotak mewakili satu benda.</p></div></div>`;}
function activities(){return `${head('Empat kegiatan bersama Si KOMA','Amati pot dan pita. Cari polanya, lalu jelaskan caramu.')}<div class="grid two">${stages.slice(1,5).map((s,i)=>stageCard(s,i)).join('')}</div><div class="guide" style="margin-top:25px">${iconKoma}<p>Kita mulai dari dugaan. Setelah menemukan pola, kamu boleh memperbaiki dugaanmu. Itu bagian dari belajar!</p></div>`;}
const story='Si KOMA menata pot di taman. Baris pertama berisi 6 pot, baris kedua 10 pot, dan baris ketiga 14 pot. Setiap baris baru berisi lebih banyak pot daripada baris sebelumnya. Banyak pot tambahannya selalu sama. Berapa pot yang perlu ia siapkan untuk baris kelima?';
function pots(extra=false,color=false){return [6,10,14].map((n,i)=>`<div class="pot-row"><span class="pot-label">Baris ${i+1}<br><strong>${n} pot</strong></span><div class="objects" style="max-width:none;gap:8px">${Array.from({length:n},(_,j)=>`<i class="plant ${extra&&i&&j>=[6,10][i-1]?'extra':''}" ${color?`style="filter:hue-rotate(${j%3*65}deg)"`:''}></i>`).join('')}</div></div>`).join('');}
function orderMarkup(items,order,namespace){return `<ol class="order-list">${order.map((idx,pos)=>`<li><span class="step-num">${pos+1}</span><span>${esc(items[idx])}</span><button type="button" data-action="move" data-ns="${namespace}" data-pos="${pos}" data-dir="-1" ${pos===0?'disabled':''} aria-label="Naikkan langkah ${pos+1}">↑</button><button type="button" data-action="move" data-ns="${namespace}" data-pos="${pos}" data-dir="1" ${pos===order.length-1?'disabled':''} aria-label="Turunkan langkah ${pos+1}">↓</button></li>`).join('')}</ol>`;}
function activity(i){
 const stage=stages[i+1].id;
 const rec=S.records[stage],last=rec?.revisions?.at(-1)||rec?.initial;
 const draft=S.drafts['dua-'+stage]||last?.data.patterns||{};
 const oldDraft=S.drafts['kelas-'+stage]?.response;
 const previous=last&&!last.data.patterns ? activityHistoryHTML({[stage]:rec}) : '';
 const oldNote=oldDraft&&!last?'<details><summary>Draf tugas sebelumnya</summary><p>'+esc(oldDraft)+'</p></details>':'';
 return head(activityMeta[i].title,'Kerjakan kedua pola, lalu tekan “Simpan dan lanjutkan”.','Aktivitas '+(i+1)+' dari 4')+previous+oldNote+dualBody(stage,draft);
}
function quizItems(){const format=existingQuizFormat(S);return format===COMPACT_FORMAT?compactQuiz:format===LEGACY_FORMAT?quiz:classQuiz;}
let quizBusy=false;
function quizPage(){
 const qz=S.quiz,items=quizItems(),compact=items!==quiz;
 if(compact)qz.format=items===classQuiz?CLASS_FORMAT:COMPACT_FORMAT;
 const length=items.length;
 if(qz.i>=length){const score=items.reduce((n,q,i)=>n+(qz.attempts[i]?.[0]?.correct?1:0),0);
 return `${head('Kuis selesai','Periksa kembali hasil latihanmu.')}<div class="card quiz-shell"><h2>Hasil latihan</h2><p>Benar pada percobaan pertama: ${score} dari ${length}.</p><p>Terpecahkan: ${Object.values(qz.attempts).filter(a=>a.some(x=>x.correct)).length} dari ${length}.</p><p class="micro">Hasil latihan, bukan nilai akhir penalaran.</p>${!compact&&qz.reflection?`<details><summary>Catatan refleksi lama</summary><p>${esc(qz.reflection)}</p></details>`:''}<div class="button-row">${S.done.includes('kuis')?'<a class="btn" href="#evaluasi">Lanjut ke Evaluasi</a> <a class="btn secondary" href="#game">Games (pilihan)</a>':button('Simpan hasil kuis →','finish-quiz')}${button('Lihat pembahasan','quiz-review','secondary')}</div></div>`;}
 const i=qz.i,q=items[i],attempts=qz.attempts[i]||[],last=attempts.at(-1),finished=items===classQuiz&&attempts.length===1||last?.correct||attempts.length>=2;
 return `${head('Tantangan Bintang Pola',compact?'Pilih satu jawaban yang tepat.':'Lanjutkan kuis versi yang sudah kamu mulai.')}<div class="quiz-shell card"><div class="quiz-top"><span class="pill">SOAL ${i+1} DARI ${length}</span></div><div class="progress-line"><span style="width:${i/length*100}%"></span></div><h2 class="question-big">${q.q}</h2>${q.pattern?`<div class="math-display">${q.pattern}</div>`:''}${q.type==='order'?orderMarkup(q.items,qz.order,'quiz'):q.options.map((x,k)=>`<button class="option ${qz.selected===k?'selected':''}" data-action="quiz-select" data-index="${k}" ${finished||quizBusy?'disabled':''}><span class="letter">${'ABCD'[k]}</span>${x}</button>`).join('')}${last?`<div class="feedback ${last.correct?'':'warn'}" role="status"><strong>${last.correct?'Sesuai!':'Ayo periksa kembali.'}</strong><br>${finished?q.why:'Lihat dua bilangan yang berurutan. Bertambah atau berkurang berapa? Coba pilih lagi.'}</div>`:''}<div class="button-row" style="margin-top:22px">${finished?button(i===length-1?'Lihat hasil →':'Soal berikutnya →','quiz-next'):compact?'':button('Periksa jawaban','quiz-check')}</div></div>`;
}
function game(){return `${head('Games · Boleh dilewati','Kamu boleh bermain atau langsung membuka Evaluasi.')}<div class="button-row" style="margin-bottom:16px"><span class="pill">${S.game.done.filter(n=>n<4).length}/4 KEPING KUNCI</span>${button('Cara bermain','game-help','secondary small')}${button('Simpan & keluar','game-exit','soft small')}</div><div class="game-map-scroll"><div class="island-map game-landscape" tabindex="0" role="region" aria-label="Peta petualangan. Gunakan panah untuk bergerak, Enter untuk pos terdekat, atau klik tombol pos."><span class="map-water">PULAU POLA · LAUT IDE</span><div class="map-land"></div><div class="map-path"></div>${missions.map((m,i)=>`<button class="station ${S.game.done.includes(i)?'done':''}" data-action="mission" data-index="${i}" style="left:${m.x}%;top:${m.y}%" aria-label="Pos ${i+1}: ${m.title}"><img src="assets/${m.title.toLowerCase().replaceAll(' ','-')}-3d.webp" width="52" height="52" alt=""><small>${m.title}</small></button>`).join('')}<img class="player" src="assets/koma-3d.webp" alt="Posisi Si KOMA"></div></div><div class="map-legend"><span><span class="keycap">↑ ↓ ← →</span> bergerak</span><span><span class="keycap">Enter</span> buka pos terdekat</span><span>Atau klik langsung nama pos</span></div><div class="button-row">${missions.map((m,i)=>`<button class="btn secondary small" data-action="mission" data-index="${i}">${i+1}. ${m.title}</button>`).join('')}</div><div id="mission-slot"></div>${S.game.done.length===5?`<div class="feedback"><h2>Mercusuar menyala! ✦</h2><p>Semua misi selesai. Alasanmu sudah tersimpan. Guru akan membacanya.</p>${button('Lanjut ke evaluasi →','finish-game')}</div>`:''}`;}
function drawPlayer(){const el=document.querySelector('.player');if(el){el.style.left=S.game.x+'%';el.style.top=S.game.y+'%';}}
function openMission(i){if(i>0&&!S.game.done.includes(i-1)){toast('Kunjungi pos sebelumnya lebih dulu.');return;}activeMission=i;
  document.querySelectorAll('.game-landscape .station').forEach((el,k)=>el.classList.toggle('current',k===i));
  const m=missions[i];S.game.x=m.x;S.game.y=Math.min(90,m.y+15);save();drawPlayer();const prev=S.game.records[i]?.at(-1);const finished=S.game.done.includes(i);document.querySelector('#mission-slot').innerHTML=`<form id="mission-form" class="card mission-panel"><div class="eyebrow">POS ${i+1} · ${m.title}</div><h2>${m.q}</h2><label for="mission-answer">${m.key?'Jawaban akhir (angka)':'Hasil misi yang kamu pilih'}</label><input id="mission-answer" name="answer" required maxlength="200" value="${esc(prev?.answer||'')}" placeholder="${i===1?'Contoh format: 12, 17':'Tuliskan jawabanmu'}"><label for="mission-reason">${i===0?'Apa yang kamu ketahui? Apa yang dicari? Jelaskan alasanmu.':i===3?'Bagaimana caramu menghitung dan memeriksa hasilnya?':'Aturan, alasan, atau kesimpulanmu'}</label><textarea id="mission-reason" name="reason" required maxlength="2000">${esc(prev?.reason||'')}</textarea><div class="button-row" style="margin-top:18px"><button type="submit" class="btn" ${finished?'disabled':''}>${finished?'Misi telah selesai':'Periksa misi'}</button>${prev?button('Petunjuk','mission-hint','secondary','type="button"'):''}</div><div id="mission-feedback">${prev?`<div class="feedback">${prev.correct?'Hasil angka sesuai. ':''}${esc(finished?m.guide:m.hint)}<br>Penjelasan tersimpan untuk ditinjau guru.</div>`:''}</div></form>`;document.querySelector('#mission-slot').scrollIntoView({behavior:S.settings.motion?'smooth':'auto',block:'nearest'});}
function evaluationPage(){const e=S.evaluation;if(e.submission)return submitted();if(evalReview)return review();const i=e.i,a=e.answers[i];return `${head('Tunjukkan cara berpikirmu','Tuliskan jawaban dan alasan singkat dengan bahasamu sendiri.')}<div class="quiz-shell"><div class="q-dots">${evaluation.map((_,j)=>`<button data-action="eval-jump" data-index="${j}" class="q-dot ${e.answers[j].answer&&e.answers[j].reason?'filled':''} ${i===j?'active':''}" aria-label="Soal ${j+1}${e.answers[j].answer?' sudah diisi':''}">${j+1}</button>`).join('')}</div><form id="eval-form" class="card"><span class="pill">SOAL ${i+1} / 10</span><h2 class="question-big">${evaluation[i][1]}</h2><p class="micro">Pada setiap pola, bilangan bertambah atau berkurang sama banyak. Tulis alasanmu dalam 1–3 kalimat.</p><label for="eval-answer">Jawaban akhir</label><input id="eval-answer" name="answer" maxlength="300" value="${esc(a.answer)}" autocomplete="off"><label for="eval-reason">Alasan atau langkahku</label><textarea id="eval-reason" name="reason" maxlength="2500" placeholder="Aku menemukan … karena …">${esc(a.reason)}</textarea><p class="save-note">Jawabanmu belum dikumpulkan. Lihat bagian bawah halaman untuk mengecek apakah jawaban sudah tersimpan.</p><div class="button-row">${i?button('← Sebelumnya','eval-prev','secondary','type="button"'):''}${button(i===9?'Tinjau jawaban →':'Berikutnya →','eval-next','','type="button"')}</div></form></div>`;}
function review(){return `${head('Periksa sebelum mengumpulkan','Setelah dikumpulkan, jawabanmu tidak bisa diubah lagi.')}<div class="card quiz-shell">${evaluation.map((q,i)=>{const a=S.evaluation.answers[i];return `<div class="review-item"><strong>${i+1}. ${q[1]}</strong><p>${esc(a.answer||'(Jawaban masih kosong)')}<br>${esc(a.reason||'(Penjelasan masih kosong)')}</p><button class="btn soft small" data-action="eval-jump" data-index="${i}">Ubah jawaban nomor ${i+1}</button></div>`;}).join('')}<div class="button-row" style="margin-top:22px">${teacherPreview()?'':button('Kirim Evaluasi ke Guru','eval-submit')}${button('Unduh draf CSV','eval-draft-download','secondary')}</div><p class="save-note">Periksa semua jawaban sebelum mengirim. Tunggu sampai muncul pesan bahwa jawaban sudah diterima.</p></div>`;}
function makePayload(){return {sessionId:S.sessionId,version:CONFIG.version,id:uuid(),createdAt:new Date().toISOString(),student:S.student,answers:evaluation.map((q,i)=>({indicator:q[0],question:q[1],...S.evaluation.answers[i]})),learning:{journal:journalData(S.records),activities:S.records,quiz:S.quiz,game:S.game.records,experiments:S.records.lab||[]}};}
function submitted(){const sub=S.evaluation.submission;return `${head('Terima kasih sudah berpikir!','Jawabanmu sudah diterima dan tidak bisa diubah lagi.')}<div class="card"><img class="koma" src="assets/koma-3d-praise.webp" alt="Si KOMA memberi apresiasi"><h2>${esc(S.student.name)}</h2><p>Pengumpulan diterima server pada ${new Date(sub.payload.createdAt).toLocaleString('id-ID')}.</p><p id="submission-status">${esc(sub.emailMessage||'Guru dapat membuka dan mencetak jawaban dari Ruang Guru.')}</p><p>Nilai penalaran diperiksa guru secara manual. Poin latihan tidak menjadi nilai evaluasi.</p>${button('Lihat jawaban asli','eval-view','secondary')} ${button('Coba kirim email ke guru','eval-retry','secondary')}<p><a class="btn soft" href="#beranda">Kembali ke beranda</a></p></div>`;}
function copyrightCard(){
 const dir='assets/hak-cipta/';
 const fields=[
 ['Judul Ciptaan','KOMATIK: Konten Matematika Interaktif dan Komputasional'],
 ['Jenis Ciptaan','Program Komputer'],['Nomor Pencatatan','001707732'],
 ['Nomor Permohonan','EC002026270831'],['Tanggal Permohonan','11 Desember 2026'],
 ['Tanggal Pengumuman Pertama','9 Desember 2026'],['Tempat Pengumuman Pertama','Kota Malang']];
 return `<section class="card rights" aria-labelledby="rights-title">
 <header>
 <svg width="58" height="68" viewBox="0 0 64 76" aria-hidden="true">
 <defs><linearGradient id="medal" x2=".8" y2="1"><stop stop-color="#af6417"/><stop offset=".28" stop-color="#fff6b0"/><stop offset=".55" stop-color="#d89022"/><stop offset=".82" stop-color="#ffe99b"/><stop offset="1" stop-color="#93510d"/></linearGradient>
 <radialGradient id="enamel" cx=".32" cy=".22" r=".82"><stop stop-color="#44b8a2"/><stop offset="1" stop-color="#004941"/></radialGradient></defs>
 <path d="M17 39L5 73l13-6 7 9 7-29 8 29 7-9 13 6-13-34" fill="url(#enamel)" stroke="#d2a353"/>
 <circle cx="32" cy="30" r="29" fill="url(#medal)"/><circle cx="32" cy="30" r="25" fill="none" stroke="#945816" stroke-dasharray="1 2"/>
 <circle cx="32" cy="30" r="21" fill="url(#enamel)" stroke="#ffefae" stroke-width="2"/>
 <path d="M32 14l4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z" fill="url(#medal)"/></svg>
 <h2 id="rights-title">Hak Cipta KOMATIK</h2><span>✓ Hak Cipta Tercatat</span></header>
 <div class="rights-grid"><div>
 <button class="rights-cover" type="button" data-cert="open" aria-label="Buka pratinjau sertifikat"><img src="${dir}halaman-1.webp" alt="Surat Pencatatan Ciptaan KOMATIK"></button>
 <small>Salinan publik · 2 halaman<br>Alamat dan kode QR disamarkan.</small></div>
 <div><p>KOMATIK telah tercatat sebagai ciptaan berupa program komputer pada Direktorat Jenderal Kekayaan Intelektual, Kementerian Hukum Republik Indonesia.</p>
 <dl>${fields.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
 <strong>Pencipta dan Pemegang Hak Cipta</strong>
 <ol><li>Nurul Azizah</li><li>Prof. Dr. Toto Nusantara, M.Si.</li><li>Dr. Sri Rahayuningsih, M.Pd.</li></ol>
 <div class="rights-actions"><button type="button" class="btn" data-cert="open">Lihat Sertifikat</button>
 <a class="btn secondary" href="${dir}Sertifikat_Hak_Cipta_KOMATIK.pdf" download="Sertifikat_Hak_Cipta_KOMATIK.pdf">Unduh Sertifikat</a></div></div></div>
 <dialog id="cert-view" aria-label="Sertifikat Hak Cipta KOMATIK">
 <div class="rights-actions"><button data-cert="prev" aria-label="Halaman sebelumnya">←</button>
 <span aria-live="polite"></span><button data-cert="next" aria-label="Halaman berikutnya">→</button>
 <button data-cert="out" aria-label="Perkecil">−</button><button data-cert="in" aria-label="Perbesar">+</button>
 <button data-cert="close" autofocus>Tutup ×</button></div>
 <div class="cert-scroll" tabindex="0"><img alt=""></div></dialog>
 </section>`;
}
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-cert]')?.dataset.cert;
 if(!action)return;
 const modal=document.querySelector('#cert-view'), frame=modal.querySelector('.cert-scroll'), img=frame.querySelector('img');
 if(action==='close')return modal.close();
 let page=Number(modal.dataset.page),zoom=Number(modal.dataset.zoom);
 if(action==='open'){page=1;modal.showModal()}
 if(action==='prev')page--;
 if(action==='next')page++;
 if(action==='in'||action==='out')zoom+=action==='in'?1:-1;
 else {zoom=0;img.src='assets/hak-cipta/halaman-'+page+'.webp';img.alt='Salinan publik, halaman '+page;frame.scrollTo(0,0)}
 modal.dataset.page=page;modal.dataset.zoom=zoom;
 img.style.width=(100+zoom*50)+'%';
 modal.querySelector('span').textContent=page+' / 2';
 for(const [key,disabled] of Object.entries({prev:page===1,next:page===2,out:zoom===0,in:zoom===5}))
  modal.querySelector('[data-cert="'+key+'"]').disabled=disabled;
});
function profile(){const d=CONFIG.developer;return `${head('Di balik KOMATIK','Dikembangkan untuk menemani murid memahami matematika.')}<article class="card profile"><div><img class="profile-photo" src="${esc(d.photo)}" alt="Foto ${esc(d.name)}"><p class="micro" style="margin-top:15px">Pengembang KOMATIK · ${esc(d.year)}</p></div><div><div class="eyebrow">PROFIL DEVELOPER</div><h1>${esc(d.name)}</h1><p>${esc(d.program)}<br>${esc(d.institution)}</p><dl><dt>Email</dt><dd><a href="mailto:${esc(d.email)}">${esc(d.email)}</a></dd><dt>WhatsApp</dt><dd>${esc(d.whatsapp)}</dd><dt>Pembimbing 1</dt><dd>${esc(d.supervisors[0])}</dd><dt>Pembimbing 2</dt><dd>${esc(d.supervisors[1])}</dd></dl><hr style="border:0;border-top:1px solid var(--line);margin:25px 0"><p>KOMATIK memadukan konten matematika interaktif dengan kegiatan berpikir komputasional untuk memfasilitasi penalaran matematis murid kelas IV SD.</p></div></article>${copyrightCard()}<a href="#beranda" class="btn secondary">← Kembali ke beranda</a>`;}
function download(name,text,type='application/json'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),3000);}
function captureForm(form){const data=Object.fromEntries(new FormData(form));form.querySelectorAll('[type=checkbox]').forEach(x=>data[x.name]=x.checked);return data;}
function snapshotActivity(data){const id=route;const item={at:new Date().toISOString(),data:structuredClone(data)};S.records[id]??={initial:item,revisions:[],hints:[...(data.helpLog||[])]};if(S.records[id].initial!==item)S.records[id].revisions.push(item);save();}
async function sendEvaluation(){if(C.role!=='student')return;try{const r=await api('email');S.evaluation.submission.emailMessage=r.sent?'Layanan email menerima laporan untuk dikirim ke guru.':r.message;toast(S.evaluation.submission.emailMessage);}catch(e){toast(e.message)}if(route==='evaluasi')render();}
function speak(){if(!S.settings.sound){toast('Aktifkan suara di Pengaturan terlebih dahulu.');return;}if(!('speechSynthesis' in window)){toast('Browser ini tidak menyediakan pembaca suara.');return;}speechSynthesis.cancel();const nodes=document.querySelectorAll('#main .page-head p, #main .dual-panel h2, #main .dual-panel > p, #main .dual-panel legend, #main .dual-panel > label, #main .question-big, #main .dual-error, #main .dual-demo .demo-hint, #main #dual-activity details[open] p, #main #eval-form .micro');
const text=Array.from(nodes,n=>n.innerText.trim()).filter(Boolean).join(' ')||'Ayo amati pola dan jelaskan alasanmu.';const utterance=new SpeechSynthesisUtterance(text);utterance.lang='id-ID';utterance.rate=.88;speechSynthesis.speak(utterance);}
window.addEventListener('hashchange',()=>{dialog.close();clearInterval(labTimer);labTimer=null;render();window.scrollTo(0,0);document.querySelector('#main')?.focus({preventScroll:true});});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='music-volume')musicVolume(Number(t.value));const form=t.closest('#dual-activity');if(form){S.drafts['dua-'+route]=readDual(form);if(/-slot[01]$/.test(t.name)){const legend=t.closest('fieldset').querySelector('legend');legend.textContent=legend.textContent.split(' · ')[0]+' · '+t.value;}save();}if(t.closest('#eval-form')){S.evaluation.answers[S.evaluation.i]=captureForm(t.closest('form'));save();}if(t.id==='quiz-reflection'){S.quiz.reflection=t.value;save();}if(t.hasAttribute('data-note')&&teacherData){teacherData.notes??=[];teacherData.notes[Number(t.dataset.note)]=t.value;}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id.startsWith('v5-'))return;e.preventDefault();
if(f.id==='dual-activity'){
 const stage=route,patterns=readDual(f);
 if(!canPractice()||!stageOpen(stage))return;
 const issue=missingDual(stage,patterns);
 if(issue){f.querySelector('.dual-error').textContent=issue[1];f.querySelector('[name="'+issue[0]+'"]').focus();return;}
 const submit=f.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;
 const rec=S.records[stage],last=rec?.revisions.at(-1)||rec?.initial;
 if(JSON.stringify(last?.data.patterns)!==JSON.stringify(patterns))snapshotActivity({format:CLASS_FORMAT,patterns,response:'Dua pola'});
 mark(stage);
 try{
   await flush();
   if(route===stage){
     const recap={a1:'Dugaanmu sudah tersimpan. Ayo periksa pola pot dan pita!',a2:'Setiap baris bertambah 4 pot. Setiap hari, Si KOMA memakai 5 pita.',a3:'Baris ke-6 berisi 26 pot. Pada hari ke-6 tersisa 10 pita.',a4:'Baris ke-3 sampai ke-5 berisi 14, 18, dan 22 pot. Sisa pita pada hari ke-3 sampai ke-5 adalah 25, 20, dan 15 pita.'};
     toast(recap[stage]);
     if(stage==='a4')showModal(`<h2>Langkahmu tersimpan!</h2><p>Kamu boleh memilih latihan atau langsung mengerjakan Evaluasi sesuai arahan guru.</p><div class="button-row"><a class="btn" href="#kuis">Kerjakan Kuis</a><a class="btn" href="#game">Main Games</a><a class="btn" href="#evaluasi">Kerjakan Evaluasi</a><a class="btn secondary" href="#beranda">Kembali ke Beranda</a></div>`);
     else go(next(stage));
   }
 }catch{toast(C.msg);submit.disabled=false;}
}
if(f.id==='mission-form'){if(!canPractice())return;const i=activeMission,m=missions[i],d=captureForm(f);if(S.game.done.includes(i))return;if(!d.answer.trim()||!d.reason.trim()){toast('Tuliskan jawaban dan alasanmu.');return;}const correct=m.key===null||normalize(d.answer)===normalize(m.key);S.game.records[i]??=[];S.game.records[i].push({...d,correct,at:new Date().toISOString()});const attempts=S.game.records[i].length;const canFinish=correct||attempts>=2;if(canFinish&&!S.game.done.includes(i))S.game.done.push(i);if(S.game.done.length===5)mark('game');save();try{await flush();}catch{toast(C.msg);return;}const feedback=`<div class="feedback ${correct?'':'warn'}"><strong>${correct?(m.key?'Angka yang kamu tulis sudah tepat!':'Kesimpulan tersimpan.'):'Ayo periksa sekali lagi.'}</strong><br>${correct||attempts>=2?m.guide:m.hint}<br>Alasanmu sudah tersimpan. Guru akan membacanya.${canFinish?'<p>Pos ini selesai. Kamu boleh melanjutkan.</p>':''}</div>`;document.querySelector('#mission-feedback').innerHTML=feedback;if(canFinish){const slot=document.querySelector('#mission-feedback');slot.innerHTML+=button(i===4?'Selesaikan petualangan →':'Kembali ke peta →',i===4?'finish-game':'map-return','soft','type="button"');}}
});
function resetIslandFullscreen() {
 const card=document.querySelector('.island-card.is-expanded');
 card?.classList.remove('is-expanded');
 document.body.classList.remove('island-expanded');
 const toggle=card?.querySelector('[data-action="island-fullscreen"]');
 if(toggle){toggle.textContent='⛶ Layar penuh';toggle.setAttribute('aria-pressed','false');toggle.focus({preventScroll:true});}
}
function closeIslandFullscreen() {
 if(document.fullscreenElement?.classList.contains('island-card'))document.exitFullscreen().catch(()=>{});
 resetIslandFullscreen();
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)resetIslandFullscreen();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeIslandFullscreen();});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action;
if(a==='island-fullscreen'){
 const card=el.closest('.island-card');
 if(card.classList.contains('is-expanded')){closeIslandFullscreen();return;}
 card.classList.add('is-expanded');document.body.classList.add('island-expanded');
 el.textContent='⛶ Keluar layar penuh';el.setAttribute('aria-pressed','true');
 try{if(card.requestFullscreen)await card.requestFullscreen();}catch{/* Expanded view remains available when native fullscreen is unsupported. */}
 return;
}

if(a==='close'){dialog.close();return;}if(a==='menu'){document.querySelector('.sidebar').classList.toggle('open');return;}
if(a==='start'){const id=coreComplete(S)?'beranda':stages.slice(0,6).find(s=>!S.done.includes(s.id))?.id||'materi';if(canPractice(id)){dialog.close();go(id)};return;}
if(a==='help')showModal(`<div class="eyebrow">TIGA LANGKAH MUDAH</div><h2>Siap menjelajah?</h2><div class="waypoint"><span class="tile-icon mint">1</span><p>Baca materi dan coba Mesin Pola.</p></div><div class="waypoint"><span class="tile-icon yellow">2</span><p>Kerjakan empat misi. Tulis jawaban dan alasanmu, lalu periksa.</p></div><div class="waypoint"><span class="tile-icon peach">3</span><p>Kuis dan Games boleh dilewati. Kerjakan Evaluasi sesuai arahan guru.</p></div><p style="margin-top:18px">Gunakan kartu akses dari guru. Pilih mode Petualangan atau Biasa; progresnya sama. Laboratorium selalu tersedia. Pilih kegiatan sesuai kebutuhanmu. Evaluasi final diperiksa guru. Saat kembali, masuk dengan kartu yang sama lalu pilih Lanjutkan Belajar.</p>${button('Mulai belajar →','start')}`);
if(a==='music'){musicToggle();render();return;}
if(a==='settings')showModal(`<h2>Nyaman untukmu</h2><div class="button-row">${button(S.settings.sound?'Suara: aktif':'Suara: nonaktif','toggle-sound','secondary')}${button(S.settings.motion?'Animasi: aktif':'Animasi: nonaktif','toggle-motion','secondary')}</div><p class="micro" style="margin-top:20px">Aktifkan suara, lalu tekan “Dengarkan petunjuk”. Kamu juga bisa memperbesar tulisan di bagian atas halaman.</p>${button('Dengarkan petunjuk','speak','soft')}`);
if(a==='toggle-sound'){S.settings.sound=!S.settings.sound;save();dialog.close();toast(S.settings.sound?'Suara diaktifkan.':'Suara dinonaktifkan.');}
if(a==='toggle-motion'){S.settings.motion=!S.settings.motion;save();dialog.close();render();}
if(a==='speak')speak();
if(a==='mode-change'){S.mode=null;C.state=S;render();return;}
if(a==='session')showModal(`<h2>Paspor penjelajah</h2><p>${esc(S.student.name)} · ${esc(S.student.code)} · ${esc(S.student.className)}</p><p>Simpan dulu sebelum keluar. Gunakan kartu yang sama untuk melanjutkan belajar di perangkat lain.</p><button class="btn" data-v5="sync">Simpan sekarang</button> <button class="btn secondary" data-v5="logout">Keluar</button>`);
if(a==='tab'){tab=el.dataset.tab;if(labTimer){clearInterval(labTimer);labTimer=null;}render();}
if(a==='load-video'){const v=CONFIG.videos.find(v=>v.id===el.dataset.video)||CONFIG.videos[0];document.querySelector('#video-slot').outerHTML=`<iframe class="video-frame" title="${esc(v.title)}" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?rel=0" allow="fullscreen; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;}
if(a==='finish-material'){if(canPractice()){mark('materi');try{await flush();go('a1');}catch{toast(C.msg);}}}
if(a==='lab-compare'){labBaseline=sequence(lab.start,lab.step,lab.count);render();}
if(a==='lab-apply'){try{const start=Number(document.querySelector('#lab-start').value),step=Number(document.querySelector('#lab-step').value)*Number(document.querySelector('#lab-mode').value),count=Number(document.querySelector('#lab-count').value);sequence(start,step,count);lab={...lab,start,step,count,shown:3};render();}catch(err){toast(err.message);}}
if(a==='lab-step'){lab.shown=Math.min(lab.count,lab.shown+1);renderLab();}
if(a==='lab-play'){if(labTimer){clearInterval(labTimer);labTimer=null;el.textContent='Putar pelan';}else{el.textContent='Jeda';labTimer=setInterval(()=>{lab.shown=Math.min(lab.count,lab.shown+1);renderLab();if(lab.shown>=lab.count){clearInterval(labTimer);labTimer=null;el.textContent='Putar pelan';}},1200);}}
if(a==='lab-reset'){clearInterval(labTimer);labTimer=null;lab.shown=3;render();}

if(a==='move'&&el.dataset.ns==='quiz'){
 const q=S.quiz;if(q.attempts[q.i]?.at(-1)?.correct||q.attempts[q.i]?.length>=2)return;
 const from=Number(el.dataset.pos),to=from+Number(el.dataset.dir);
 if(to<0||to>=q.order.length)return;
 [q.order[from],q.order[to]]=[q.order[to],q.order[from]];save();render();
}
if(a==='quiz-select'){
 if(!canPractice()||quizBusy)return;
 const qz=S.quiz,i=qz.i,q=quizItems()[i],choice=Number(el.dataset.index);
 if(!q||q.type==='order'||!Number.isInteger(choice)||choice<0||choice>=q.options.length||qz.attempts[i]?.at(-1)?.correct||qz.attempts[i]?.length>=(quizItems()===classQuiz?1:2))return;
 qz.selected=choice;
 if(quizItems()===quiz){save();render();return;}
 quizBusy=true;el.disabled=true;qz.format=quizItems()===classQuiz?CLASS_FORMAT:COMPACT_FORMAT;
 qz.attempts[i]??=[];qz.attempts[i].push({response:choice,correct:choice===q.key,at:new Date().toISOString()});
 if(quizItems()===classQuiz&&i===classQuiz.length-1)mark('kuis');
 save();try{await flush();}catch{toast(C.msg);}finally{quizBusy=false;render();}
}
if(a==='quiz-check'){if(!canPractice()||quizItems()!==quiz)return;const i=S.quiz.i,q=quiz[i];if(S.quiz.attempts[i]?.at(-1)?.correct||S.quiz.attempts[i]?.length>=2)return;if(q.type!=='order'&&typeof S.quiz.selected!=='number'){toast('Pilih jawabanmu dahulu.');return;}const response=q.type==='order'?[...S.quiz.order]:S.quiz.selected,correct=q.type==='order'?validQuizOrder(response):response===q.key;S.quiz.attempts[i]??=[];S.quiz.attempts[i].push({response,correct,at:new Date().toISOString()});save();try{await flush();render();}catch{toast(C.msg);}}
if(a==='quiz-next'){const tries=S.quiz.attempts[S.quiz.i]||[];if(!(quizItems()===classQuiz&&tries.length===1)&&!tries.at(-1)?.correct&&tries.length<2)return;S.quiz.i++;delete S.quiz.selected;save();render();}
if(a==='finish-quiz'){if(!quizItems().every((q,i)=>S.quiz.attempts[i]?.at(-1)?.correct||S.quiz.attempts[i]?.length===2))return;mark('kuis');try{await flush();go('beranda');}catch{toast(C.msg);}}
if(a==='quiz-review')showModal(`<h2>Pembahasan kuis</h2>${quizItems().map((q,i)=>`<p><strong>${i+1}.</strong> ${q.why}</p>`).join('')}`);
if(a==='mission')openMission(Number(el.dataset.index));
if(a==='mission-hint'){toast(missions[activeMission].hint);S.game.records[activeMission].at(-1).hintOpened=true;save();}
if(a==='map-return'){render();window.scrollTo({top:0,behavior:'smooth'});}
if(a==='game-help')showModal(`<h2>Jelajahi lima pos</h2><p>Klik pos untuk langsung bergerak, atau gunakan tombol panah di peta dan Enter pada pos terdekat.</p><p>Jawab pertanyaan dan jelaskan alasanmu. Jika belum tepat, baca petunjuk dan coba lagi. Tidak ada nyawa yang hilang.</p><p>Setelah empat keping terkumpul, tulis kesimpulan di mercusuar.</p>`);
if(a==='game-exit'){save();go('beranda');}
if(a==='finish-game'){if(S.game.done.length<5){toast('Selesaikan semua pos terlebih dahulu.');return;}mark('game');try{await flush();go('beranda');}catch{toast(C.msg);}}
if(a==='eval-jump'){evalReview=false;S.evaluation.i=Number(el.dataset.index);save();render();}
if(a==='eval-prev'){S.evaluation.i=Math.max(0,S.evaluation.i-1);save();render();}
if(a==='eval-next'){if(S.evaluation.i===9)evalReview=true;else S.evaluation.i++;save();render();}
if(a==='eval-submit'){if(C.role!=='student')return;const empty=S.evaluation.answers.map((x,i)=>!x.answer.trim()||!x.reason.trim()?i+1:null).filter(Boolean);if(!confirm(empty.length?`Nomor ${empty.join(', ')} belum lengkap. Tetap kumpulkan jawaban asli?`:'Kumpulkan sekarang? Setelah diterima, jawabanmu tidak bisa diubah lagi.'))return;el.disabled=true;try{await flush();const r=await api('submit',{data:S,rev:C.rev});C.rev=r.rev;C.state=r.data;S=r.data;C.dirty=false;changed(S);await flush();render();await sendEvaluation();}catch(e){toast(e.message);el.disabled=false;}}
if(a==='eval-retry')await sendEvaluation();
if(a==='eval-download'||a==='eval-draft-download'){if(!S.student){canPractice();return;}const p=S.evaluation.submission?.payload||makePayload();download(`KOMATIK-evaluasi-${p.id}.csv`,evaluationCSV(p),'text/csv;charset=utf-8');}
if(a==='eval-json')download(`KOMATIK-laporan-${S.evaluation.submission.payload.id}.json`,JSON.stringify(S.evaluation.submission.payload,null,2));
if(a==='eval-view')showModal(`<h2>Jawaban awalmu</h2>${S.evaluation.submission.payload.answers.map((x,i)=>`<div class="review-item"><strong>${i+1}. ${esc(x.question)}</strong><p>${esc(x.answer)}<br>${esc(x.reason)}</p></div>`).join('')}`);
});
document.addEventListener('keydown',e=>{if(route!=='game'||!e.target.closest('.island-map')||e.target.closest('button'))return;const moves={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-4],ArrowDown:[0,4]};if(moves[e.key]){e.preventDefault();const [x,y]=moves[e.key];S.game.x=Math.max(5,Math.min(95,S.game.x+x));S.game.y=Math.max(10,Math.min(90,S.game.y+y));drawPlayer();save();}if(e.key==='Enter'){e.preventDefault();let closest=0,best=Infinity;missions.forEach((m,i)=>{const d=Math.hypot(m.x-S.game.x,m.y-S.game.y);if(d<best){best=d;closest=i;}});if(best<24)openMission(closest);else toast('Dekati salah satu pos, atau klik langsung posnya.');}});
C.setState=data=>{S=data;};C.draw=render;C.notify=message=>{for(const el of document.querySelectorAll('.sync-strip'))el.outerHTML=syncHTML();if(message)toast(message);};
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();document.querySelector('#main')?.focus();});
await boot();

document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-dual-demo]');if(!btn)return;
 const box=btn.closest('.dual-demo'),active=box.classList.toggle('active');
 btn.setAttribute('aria-pressed',String(active));
 box.querySelector('.demo-hint').textContent=active?(btn.textContent==='Pasangkan pot'?'Hitung pot bertanda +. Apakah kedua gambar menunjukkan tambahan yang sama?':'Pita yang dicoret sudah dipakai. Hitung pita yang dicoret pada tiap gambar.'):'';
});

monitor()
