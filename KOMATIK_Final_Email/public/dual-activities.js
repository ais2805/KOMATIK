import {esc} from './core.js';

const patterns = [
  {id:'pot', title:'Pola Membesar', unit:'pot', place:'baris', values:[6,10,14], guesses:[16,18,20], changes:['Bertambah 2','Berkurang 4','Bertambah 4'], rules:['Tambah 4 pot','Tambah 2 pot','Kurangi 4 pot'], cards:[22,16,18,20], demo:'Pasangkan pot'},
  {id:'pita', title:'Pola Mengecil', unit:'pita', place:'hari', values:[35,30,25], guesses:[20,15,30], changes:['Berkurang 5','Bertambah 5','Berkurang 10'], rules:['Tambah 5 pita','Kurangi 10 pita','Kurangi 5 pita'], cards:[15,30,10,20], demo:'Bandingkan pita'}
];
function icons(p,n,from=n){
  return Array.from({length:n},(_,i)=>`<i aria-hidden="true" class="obj ${p.id} ${i>=from?'different':''}"></i>`).join('');
}
function options(p,key,values,d,images=false){
  return `<div class="dual-options">${values.map(v=>`<label class="dual-choice"><input type="radio" name="${p.id}-${key}" value="${v}" ${String(v)===d[key]?'checked':''}>${images?`<span class="mini-objects">${icons(p,v)}</span>`:''}<span>${v}${images?' '+p.unit:''}</span></label>`).join('')}</div>`;
}
function question(label,content){return `<fieldset><legend>${label}</legend>${content}</fieldset>`;}
function written(p,label,d){
  return `<label>${label}<textarea name="${p.id}-reason" maxlength="1500" rows="2">${esc(d.reason||'')}</textarea></label>`;
}
function pairs(p,d){
  const comparisons=p.values.slice(0,2).map((a,i)=>{
    const b=p.values[i+1],smaller=Math.min(a,b);
    return `<div class="dual-pair"><strong>${p.place} ${i+1} dan ${i+2}</strong>${[a,b].map(n=>`<div class="obj-row"><b>${n}</b><span class="objects">${icons(p,n,smaller)}</span></div>`).join('')}</div>`;
  }).join('');
  return `<div class="dual-demo">${comparisons}<button type="button" class="btn soft" data-dual-demo aria-pressed="false">${p.demo}</button><span class="demo-hint" role="status"></span></div>`+
    question('Bagaimana banyak '+(p.id==='pot'?'pot':'pita yang tersisa')+' berubah?',options(p,'choice',p.changes,d))+
    question('Tandai dua pasangan yang menjadi buktimu.',`<div class="dual-options">${[[0,1],[0,2],[1,2]].map(([i,j])=>{
      const v=p.values[i]+' → '+p.values[j];
      return `<label class="dual-choice"><input type="checkbox" name="${p.id}-evidence" value="${v}" ${d.evidence?.includes(v)?'checked':''}>${v}</label>`;
    }).join('')}</div>`);
}
function panel(stage,p,d){
  const sequence=p.values.map((n,i)=>`<div><b>${p.place} ${i+1} · ${n} ${p.unit}</b><span class="objects">${icons(p,n)}</span></div>`).join('');
  let body;
  if(stage==='a1')body=sequence+question('Pilih dugaanmu untuk '+p.place+' keempat.',options(p,'choice',p.guesses,d,true))+written(p,'Apa yang membuatmu memilih gambar itu?',d);
  if(stage==='a2')body=pairs(p,d);
  if(stage==='a3')body=`<p>${p.values.join(' → ')} ${p.unit}</p>`+question('Aturan mana yang cocok untuk setiap '+p.place+' berikutnya?',options(p,'choice',p.rules,d))+written(p,(p.id==='pot'?'Berapa banyak pot di baris keenam?':'Berapa banyak pita yang tersisa pada hari keenam?')+' Gunakan aturanmu dan jelaskan mengapa aturan itu cocok.',d);
  if(stage==='a4')body=`<p>Pada ${p.place} ketiga ${p.id==='pot'?'ada':'tersisa'} <b>${p.values[2]} ${p.unit}</b>. Pilih satu kartu untuk setiap posisi. Ketuk kartu lain untuk mengganti pilihanmu.</p>`+
    ['keempat','kelima'].map((position,i)=>question(p.place+' '+position+' · '+(d['slot'+i]||'…'),options(p,'slot'+i,p.cards,d))).join('')+
    `<label>Jadi, ${p.id==='pot'?'baris kelima berisi':'pada hari kelima tersisa'} <input type="number" min="0" max="100" name="${p.id}-conclusion" value="${esc(d.conclusion||'')}" aria-label="Kesimpulan banyak ${p.unit}"> ${p.unit}.</label>`;
  return `<section class="dual-panel"><h2>${p.title}</h2><p>${p.id==='pot'?'Taman pot':'Persediaan pita'} Si KOMA</p>${body}</section>`;
}
export function dualBody(stage,data={}){
  return `<form id="dual-activity" novalidate><div class="dual-grid">${patterns.map(p=>panel(stage,p,data[p.id]||{})).join('')}</div><details><summary>Bantuan Si KOMA</summary><p>${stage==='a4'?'Mulailah dari posisi ketiga. Hitung satu perubahan untuk setiap posisi berikutnya.':'Bandingkan dua bilangan yang berurutan. Periksa apakah perubahan yang sama terlihat pada pasangan berikutnya.'}</p></details><p role="alert" class="dual-error"></p><button class="btn" type="submit">Simpan dan lanjutkan</button></form>`;
}
export function readDual(form){
  const fd=new FormData(form);
  return Object.fromEntries(patterns.map(p=>{
    const data={};
    for(const key of ['choice','reason','slot0','slot1','conclusion'])if(fd.has(p.id+'-'+key))data[key]=String(fd.get(p.id+'-'+key)).trim();
    if(form.elements.namedItem(p.id+'-evidence'))data.evidence=fd.getAll(p.id+'-evidence');
    return [p.id,data];
  }));
}
export function missingDual(stage,data){
  for(const p of patterns){
    const d=data?.[p.id]||{};
    const choices={a1:p.guesses,a2:p.changes,a3:p.rules};
    if(choices[stage]&&!choices[stage].map(String).includes(d.choice))return [p.id+'-choice','Pilih '+({a1:'dugaan',a2:'perubahan',a3:'aturan'}[stage])+' untuk pola '+p.unit+' terlebih dahulu.'];
    if(['a1','a3'].includes(stage)&&(typeof d.reason!=='string'||!d.reason.trim()||d.reason.length>1500))return [p.id+'-reason','Tuliskan alasanmu untuk pola '+p.unit+'.'];
    if(stage==='a2'&&(!Array.isArray(d.evidence)||new Set(d.evidence).size!==2||d.evidence.length!==2||!d.evidence.every(v=>[[0,1],[0,2],[1,2]].some(([i,j])=>v===p.values[i]+' → '+p.values[j]))))return [p.id+'-evidence','Tandai tepat dua pasangan sebagai bukti untuk pola '+p.unit+'.'];
    if(stage==='a4'){
      for(const [i,pos] of ['keempat','kelima'].entries())if(!p.cards.map(String).includes(d['slot'+i]))return [p.id+'-slot'+i,'Pilih kartu untuk '+p.place+' '+pos+'.'];
      if(!/^\d{1,3}$/.test(d.conclusion||'')||Number(d.conclusion)>100)return [p.id+'-conclusion','Lengkapi kesimpulan jumlah '+p.unit+' dengan bilangan cacah sampai 100.'];
    }
  }
  return null;
}
export function dualHistory(data){
  return patterns.map(p=>{
    const d=data[p.id]||{};
    const rows=[['Pilihan',d.choice],['Alasan dan jawaban',d.reason],['Pasangan bukti',d.evidence?.join(', ')],['Urutan',d.slot0&&[p.values[2],d.slot0,d.slot1].join(' → ')],['Kesimpulan',d.conclusion&&d.conclusion+' '+p.unit]];
    return `<h5>${p.title} · ${p.unit}</h5>${rows.filter(([,v])=>v).map(([k,v])=>`<p><b>${k}</b> · ${esc(v)}</p>`).join('')}`;
  }).join('');
}
