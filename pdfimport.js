/* دروسي – استيراد الكتب من PDF محليًا (PDF.js) + OCR محلي (tesseract.js) للكتب المصوّرة.
   كل شيء يعمل في المتصفح: لا رفع ملفات لأي خادم ولا خدمات مدفوعة. المكتبات في vendor/ وتُحمَّل عند الحاجة فقط.
   أمان: isEvalSupported:false (إغلاق ثغرة تنفيذ الخطوط في PDF.js القديمة)، حدّ حجم وعدد صفحات. */
const PDFLIM={bytes:80e6,pages:500,ocrPages:60};
const BKP={name:'',doc:null,n:0,sel:null,thumbs:{},texts:{},ocrd:{},prog:'',busy:false,preview:0,autoOcr:true};
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('تعذّر تحميل '+src));document.head.appendChild(s)});
async function pdfLib(){
 if(window.pdfjsLib&&pdfjsLib.getDocument){return pdfjsLib}
 await loadScript(siteLink('vendor/pdfjs/pdf.min.js'));pdfjsLib.GlobalWorkerOptions.workerSrc=siteLink('vendor/pdfjs/pdf.worker.min.js');return pdfjsLib}

/* ---- إعادة بناء الأسطر من عناصر النص (دوال نقيّة قابلة للاختبار) ---- */
const AR_RE=/[؀-ۿﭐ-﷿ﹰ-﻿]/g;
const normPdfText=s=>String(s).normalize('NFKC').replace(/[‎‏‪-‮⁦-⁩]/g,'').replace(/\s+/g,' ').replace(/ ([\u064B-\u065F\u0670])/g,'$1');
function median(a){if(!a.length)return 0;const b=a.slice().sort((x,y)=>x-y);return b[Math.floor(b.length/2)]}
function pdfRows(items,H){
 const it=items.map(x=>({s:x.str,x:x.transform[4],y:x.transform[5],h:Math.abs(x.height||x.transform[3]||0),w:x.width||0})).filter(x=>x.s&&x.s.trim());
 it.sort((a,b)=>b.y-a.y);const rows=[];
 for(const t of it){const r=rows.find(r=>Math.abs(r.y-t.y)<=Math.max(2,Math.min(r.h,t.h)*.45));if(r){r.items.push(t);r.h=Math.max(r.h,t.h)}else rows.push({y:t.y,h:t.h,items:[t]})}
 rows.sort((a,b)=>b.y-a.y);
 return rows.map(r=>{const raw=r.items.map(i=>i.s).join('');const ar=(raw.match(AR_RE)||[]).length>raw.replace(/\s/g,'').length*.3;
  r.items.sort(ar?(a,b)=>b.x-a.x:(a,b)=>a.x-b.x);let out='',prev=null;
  for(const i of r.items){if(prev){const gap=ar?prev.x-(i.x+i.w):i.x-(prev.x+prev.w);if(gap>Math.max(1,r.h*.18)&&!/\s$/.test(out)&&!/^\s/.test(i.s))out+=' '}out+=i.s;prev=i}
  return{y:r.y,h:r.h,text:normPdfText(out).trim(),ar}}).filter(r=>r.text);
}
/* يحوّل صفحات من صفوف إلى نص بعلامات: # وحدة، ## درس، سطر فارغ بين الفقرات */
function rowsToMarkup(pages,opts){
 opts=opts||{};const hs=pages.flatMap(p=>p.rows.map(r=>r.h)).filter(h=>h>0),med=median(hs)||10;const out=[];
 const levels=[...new Set(hs.filter(h=>h>=med*1.25).map(h=>Math.round(h/2)))],top=Math.max(0,...hs);
 for(const p of pages){let prevY=null;
  for(const r of p.rows){
   if(p.H&&(r.y<p.H*.05||r.y>p.H*.95)&&/^[\d٠-٩۰-۹\s\-–.|]+$/.test(r.text))continue;                     // أرقام الصفحات
   let line=r.text;const cand=r.h>=med*1.25&&line.length<=90&&!/[.؟?!]$/.test(line);
   if(cand){const lv=/^(?:الوحدة|الباب|Unit|Chapter)(?=[\s:.\-]|$)/i.test(line)?1:/^(?:الدرس|Lesson)(?=[\s:.\-]|$)/i.test(line)?2:(levels.length>1&&r.h>=top*.85?1:2);line=(lv===1?'# ':'## ')+line}
   if(prevY!==null&&prevY-r.y>r.h*1.9&&out.length)out.push('');
   out.push(line);prevY=r.y}
  out.push('')}
 return out.join('\n').replace(/\n{3,}/g,'\n\n').trim()}
/* هل النص المستخرج مشبوه؟ (مسحوب ضوئيًا/فارغ، أو بأشكال عرض عربية مفككة) */
function pdfTextQuality(text){
 const t=String(text||'').replace(/\s/g,'');if(t.length<25)return 'empty';
 const pres=(t.match(/[ﭐ-﷿ﹰ-﻿]/g)||[]).length;return pres>t.length*.2?'visual':'ok'}

async function pdfOpen(file){
 if(file.size>PDFLIM.bytes){BKI.msg='الملف كبير (الحد '+PDFLIM.bytes/1e6+' م.ب)';render();return}
 Object.assign(BKP,{name:file.name,doc:null,n:0,sel:null,thumbs:{},texts:{},ocrd:{},prog:'جارٍ فتح الملف…',busy:true,preview:0});render();
 try{const lib=await pdfLib();const buf=await file.arrayBuffer();
  const doc=await lib.getDocument({data:buf,isEvalSupported:false,enableXfa:false,disableFontFace:false}).promise;
  if(doc.numPages>PDFLIM.pages)throw new Error('عدد الصفحات يتجاوز '+PDFLIM.pages);
  BKP.doc=doc;BKP.n=doc.numPages;BKP.sel=new Set(Array.from({length:doc.numPages},(_,i)=>i+1));BKP.prog='';BKP.busy=false;render();pdfThumbs()}
 catch(e){BKP.doc=null;BKP.busy=false;BKP.prog='';BKI.msg='تعذّر فتح PDF: '+(e&&e.name==='PasswordException'?'الملف محمي بكلمة مرور':(e.message||'ملف غير صالح'));render()}}
async function pdfThumbs(){
 const doc=BKP.doc;for(let i=1;i<=BKP.n&&BKP.doc===doc;i++){if(BKP.thumbs[i])continue;
  try{const p=await doc.getPage(i),v=p.getViewport({scale:.28}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;BKP.thumbs[i]=c.toDataURL('image/jpeg',.6);p.cleanup()}catch(e){BKP.thumbs[i]=''}
  const el=document.querySelector(`[data-pg="${i}"] img`);if(el)el.src=BKP.thumbs[i];else if(i%8===0&&V.view==='dash'&&ADM.tab==='books')render()}
 if(V.view==='dash'&&ADM.tab==='books')render()}
async function pdfPageImage(i,scale){const p=await BKP.doc.getPage(i),v=p.getViewport({scale}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;return c}
async function pdfPageRows(i){const p=await BKP.doc.getPage(i),H=p.view[3],tc=await p.getTextContent({normalizeWhitespace:false});const rows=pdfRows(tc.items,H);p.cleanup();return{rows,H}}

let OCRW=null;
async function ocrWorker(){
 if(OCRW)return OCRW;await loadScript(siteLink('vendor/tesseract/tesseract.min.js'));
 const base=new URL(siteLink('vendor/tesseract/'),location.href).href;
 OCRW=await Tesseract.createWorker('ara+eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base+'lang',gzip:false,workerBlobURL:false,logger:m=>{if(m.status==='recognizing text'){BKP.prog='OCR… '+Math.round(m.progress*100)+'%';const e=document.getElementById('pdfprog');if(e)e.textContent=BKP.prog}}});
 return OCRW}
async function pdfOcrPage(i){const w=await ocrWorker();const c=await pdfPageImage(i,2);const r=await w.recognize(c);c.width=c.height=0;return normPdfText(r.data.text.replace(/\n{2,}/g,'\u0001').replace(/\n/g,' ')).replace(/\u0001/g,'\n\n').replace(/ ?\n\n ?/g,'\n\n')}

async function pdfExtract(){
 if(!BKP.doc||BKP.busy)return;BKP.busy=true;const pages=[],md=[];let ocrN=0,sus=0;
 try{const sel=[...BKP.sel].sort((a,b)=>a-b);
  for(let k=0;k<sel.length;k++){const i=sel[k];BKP.prog=`استخراج الصفحة ${i} (${k+1}/${sel.length})`;const e=document.getElementById('pdfprog');if(e)e.textContent=BKP.prog;
   let {rows,H}=await pdfPageRows(i);const txt=rows.map(r=>r.text).join(' ');const q=pdfTextQuality(txt);
   if(q!=='ok'&&BKP.autoOcr){
    if(ocrN>=PDFLIM.ocrPages){sus++;BKP.texts[i]=q==='empty'?'':txt;pages.push({rows,H});md.push({page:{rows,H}});continue}
    try{const t=await pdfOcrPage(i);ocrN++;BKP.ocrd[i]=1;md.push('\n'+t+'\n');BKP.texts[i]=t;continue}catch(x){BKI.msg='تعذّر OCR: '+x.message;sus++}}
   BKP.texts[i]=txt;pages.push({rows,H});
   // نمرّر الصفحات النصية بالتتابع للحفاظ على الترتيب
   md.push({page:{rows,H}})}
  // تجميع بالترتيب: صفحات نصية → markup، صفحات OCR → نص خام
  const parts=[];let buf=[];const flush=()=>{if(buf.length){parts.push(rowsToMarkup(buf));buf=[]}};
  for(const m of md){if(typeof m==='string'){flush();parts.push(m.trim())}else buf.push(m.page)}flush();
  const text=parts.filter(Boolean).join('\n\n');
  BKP.prog='';BKP.busy=false;BKI.msg=text.trim()?`تم استخراج النص من ${sel.length} صفحة${ocrN?` (OCR لـ ${ocrN})`:''}${sus?`. تحذير: ${sus} صفحة تحتاج مراجعة يدوية`:''}. راجع النص ثم اضغط «تقسيم».`:'لم أستخرج نصًا. جرّب تفعيل OCR.';
  BKI.rawText=text;render();return text}
 catch(e){BKP.busy=false;BKP.prog='';BKI.msg='فشل الاستخراج: '+e.message;render()}}

function pdfPanel(){
 if(!BKP.name)return '';
 if(BKP.busy&&!BKP.doc)return `<div class="card" role="status"><b>${esc(BKP.name)}</b><div class="muted" id="pdfprog">${esc(BKP.prog)}</div></div>`;
 if(!BKP.doc)return '';
 const sel=BKP.sel;
 return `<div class="card"><div class="row" style="justify-content:space-between"><b dir="auto">${esc(BKP.name)}</b><span class="muted">${BKP.n} صفحة · المحدد ${sel.size}</span></div>
 <div class="muted" style="font-size:13px;margin:6px 0">اختر الصفحات (أزل الغلاف والفهرس مثلًا). اضغط على الصورة للمعاينة الكبيرة.</div>
 <div class="pgrid">${Array.from({length:BKP.n},(_,k)=>k+1).map(i=>`<div class="pg ${sel.has(i)?'on':''}" data-pg="${i}"><button class="pgimg" data-act="pdfView" data-i="${i}" aria-label="معاينة الصفحة ${i}">${BKP.thumbs[i]?`<img alt="" src="${BKP.thumbs[i]}">`:'<img alt="" src="">'}</button><label><input type="checkbox" data-pgsel="${i}" ${sel.has(i)?'checked':''}> ${i}${BKP.ocrd[i]?' · OCR':''}</label></div>`).join('')}</div>
 <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="ghost" data-act="pdfAll">تحديد الكل</button><button class="ghost" data-act="pdfNone">إلغاء التحديد</button><label class="row" style="gap:6px"><input type="checkbox" id="pdfocr" ${BKP.autoOcr?'checked':''}> OCR تلقائي للصفحات المصوّرة (بطيء، أول مرة يحمّل ~٦ م.ب)</label></div>
 <div class="muted" id="pdfprog" role="status" style="margin-top:6px">${esc(BKP.prog)}</div>
 <div class="actions"><button class="btn primary" data-act="pdfExtract" ${BKP.busy?'disabled':''}>استخراج النص</button><button class="btn" data-act="pdfClose">إغلاق الملف</button></div></div>`}
function pdfClose(){try{BKP.doc&&BKP.doc.destroy()}catch(e){}Object.assign(BKP,{name:'',doc:null,n:0,sel:null,thumbs:{},texts:{},ocrd:{},prog:'',busy:false})}
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset&&t.dataset.pgsel){const i=+t.dataset.pgsel;t.checked?BKP.sel.add(i):BKP.sel.delete(i);const b=t.closest('.pg');if(b)b.classList.toggle('on',t.checked)}
 else if(t.id==='pdfocr')BKP.autoOcr=t.checked});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='pdfAll'){BKP.sel=new Set(Array.from({length:BKP.n},(_,i)=>i+1));render()}
 else if(a==='pdfNone'){BKP.sel=new Set();render()}
 else if(a==='pdfClose'){pdfClose();render()}
 else if(a==='pdfExtract'){const t=document.getElementById('bit');await pdfExtract();const x=document.getElementById('bit');if(x&&BKI.rawText)x.value=BKI.rawText}
 else if(a==='pdfView'){const i=+el.dataset.i;sheet(`<h2>صفحة ${i}</h2><div id="pvbox" style="text-align:center"><div class="spin"></div></div><div class="actions"><button class="btn" data-act="pdfOcrOne" data-i="${i}">OCR لهذه الصفحة</button><button class="btn" data-act="close">إغلاق</button></div><div id="pvtxt" class="card" dir="auto" style="margin-top:10px;max-height:30vh;overflow:auto;white-space:pre-wrap"></div>`);
  try{const c=await pdfPageImage(i,1.2);const box=document.getElementById('pvbox');if(box){box.innerHTML='';c.style.maxWidth='100%';c.style.height='auto';box.appendChild(c)}
   const {rows}=await pdfPageRows(i);const tx=document.getElementById('pvtxt');if(tx)tx.textContent=BKP.texts[i]||rows.map(r=>r.text).join('\n')||'(لا نص قابل للاستخراج في هذه الصفحة؛ جرّب OCR)'}catch(x){}}
 else if(a==='pdfOcrOne'){const i=+el.dataset.i,tx=document.getElementById('pvtxt');if(tx)tx.textContent='OCR جارٍ…';try{const t=await pdfOcrPage(i);BKP.texts[i]=t;BKP.ocrd[i]=1;if(tx)tx.textContent=t||'(لم يُتعرَّف على نص)'}catch(x){if(tx)tx.textContent='تعذّر OCR: '+x.message}}});
