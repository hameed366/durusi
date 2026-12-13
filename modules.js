/* دروسي – ملحقات: مشغّل متقدّم، بنك الأسئلة، الاختبارات، أولياء الأمور، التقارير، وضع المنصة، استيراد الكتب
   تُحمَّل بعد app.js وتشاركه المتغيّرات العامة. */

/* ================= مصفوفة قدرات المزوّدين (لا نعد إلا بما ننفّذه) =================
   file  : mp4/webm  — تحكّم كامل عبر عنصر video (سرعة، تقديم، استئناف، ملء شاشة، ترجمة VTT، جودات يدوية، فصول)
   yt    : YouTube   — سرعة/تقديم/استئناف/فصول عبر IFrame API؛ الجودة والترجمة من قائمة يوتيوب نفسها (لا نتحكّم بهما)
   vm    : Vimeo     — سرعة/تقديم/استئناف/فصول عبر postMessage؛ الجودة والترجمة من قائمة Vimeo نفسها
   drive : Drive     — معاينة فقط؛ لا تحكّم ولا استئناف */
const PCAPS={
 file:{rate:1,seek:1,resume:1,fs:1,cc:1,quality:1,chapters:1},
 yt:{rate:1,seek:1,resume:1,fs:1,cc:0,quality:0,chapters:1},
 vm:{rate:1,seek:1,resume:1,fs:1,cc:0,quality:0,chapters:1},
 drive:{rate:0,seek:0,resume:0,fs:0,cc:0,quality:0,chapters:0}
};
const toLatin=s=>String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
function parseChapters(txt){
 return String(txt||'').split(/\n/).map(x=>{const m=/^\s*(\d{1,2}(?::\d{1,2}){1,2})\s+(.{1,80})$/.exec(toLatin(x));if(!m)return null;
  const p=m[1].split(':').map(Number);const sec=p.length===3?p[0]*3600+p[1]*60+p[2]:p[0]*60+p[1];return{sec,title:m[2].trim()}}).filter(Boolean).sort((a,b)=>a.sec-b.sec)}
function parseQuals(txt){return String(txt||'').split(/\n/).map(x=>{const i=x.indexOf('=');if(i<1)return null;const label=x.slice(0,i).trim(),url=x.slice(i+1).trim();return /^https?:\/\//i.test(url)&&label?{label:label.slice(0,12),url}:null}).filter(Boolean)}
const fmtT2=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};
function chaptersBar(l,em){
 if(!l||!em||!(PCAPS[em.k]||{}).chapters)return '';const ch=parseChapters(l.chapters);if(!ch.length)return '';
 return `<div class="chaps" role="list" aria-label="الفصول الزمنية">${ch.map(c=>`<button class="chip" role="listitem" data-act="chap" data-t="${c.sec}">${fmtT2(c.sec)} · ${esc(c.title)}</button>`).join('')}</div>`}
function playerBar(em,l){
 const c=PCAPS[em.k]||{},qs=em.k==='file'?parseQuals(l&&l.quals):[];
 return `<div class="vbar" id="vbar"><button class="ghost" data-act="vseek" data-v="-10" aria-label="تأخير ١٠ ثوانٍ">−١٠ث</button><button class="ghost" data-act="vseek" data-v="10" aria-label="تقديم ١٠ ثوانٍ">+١٠ث</button>
 <label class="vrate">السرعة <select id="vrate" aria-label="سرعة التشغيل">${[0.75,1,1.25,1.5,2].map(r=>`<option value="${r}" ${r===1?'selected':''}>${r}×</option>`).join('')}</select></label>
 ${qs.length?`<label class="vrate">الجودة <select id="vqual" aria-label="جودة العرض"><option value="">الأصلية</option>${qs.map((q,i)=>`<option value="${i}">${esc(q.label)}</option>`).join('')}</select></label>`:''}
 ${em.k==='file'&&l&&l.cc?`<button class="ghost" data-act="vcc" aria-pressed="false">ترجمة</button>`:''}
 <button class="ghost" data-act="vfs" aria-label="ملء الشاشة">ملء الشاشة</button>
 <button class="ghost" id="vauto" data-act="vauto" aria-pressed="${!!S.autoNext}">الدرس التالي تلقائيًا</button><span class="vpos muted" id="vpos"></span></div>
 ${em.k!=='file'?`<div class="muted vnote">الجودة والترجمة لهذا المزوّد من قائمة المشغّل نفسه (⚙︎).</div>`:''}`}

/* Vimeo: بروتوكول player.js عبر postMessage (دالة نقيّة قابلة للاختبار) */
function vimeoHandle(P,d){
 if(!P||!d)return;
 if(d.event==='ready'){P.ready=true;['timeupdate','pause','ended','play'].forEach(ev=>P.post({method:'addEventListener',value:ev}));P.post({method:'getDuration'});if(P.resume>0)P.post({method:'setCurrentTime',value:P.resume});return}
 if(d.event==='timeupdate'&&d.data){P.t=+d.data.seconds||0;P.d=+d.data.duration||P.d;P.onTime&&P.onTime(P.t,P.d);return}
 if(d.event==='pause'){P.onPause&&P.onPause(P.t,P.d);return}
 if(d.event==='ended'){P.ended=true;P.onEnd&&P.onEnd();return}
 if(d.method==='getDuration'&&d.value){P.d=+d.value}
}
function initPlayer(){
 PL=null;try{const t=document.querySelector('.tabs.scroll [aria-selected=true]');if(t&&t.scrollIntoView)t.scrollIntoView({inline:'center',block:'nearest'})}catch(e){}
 if(V.view!=='lesson')return;
 const f=findLesson(V.subj,V.lesson),l=f&&f.lesson;if(!l)return;
 const v=document.getElementById('vid'),fr=document.querySelector('.player.embed iframe');const k=plKey();
 if(v){PL={kind:'file',el:v,t:0,d:0,lastSave:0,ended:false};
  const r=S.pos[k];v.addEventListener('loadedmetadata',()=>{PL.d=v.duration;if(r&&r<v.duration-5&&!PL.swap)v.currentTime=r;if(PL.swap){v.currentTime=PL.swap.t;if(!PL.swap.paused)v.play().catch(()=>{});PL.swap=null}plPos()});
  v.addEventListener('timeupdate',()=>{PL.t=v.currentTime;PL.d=v.duration||PL.d;plPos();if(Date.now()-PL.lastSave>5000)plSave(v.currentTime,v.duration)});
  v.addEventListener('pause',()=>{PL.forceNow=1;plSave(v.currentTime,v.duration);PL.forceNow=0});
  v.addEventListener('ended',()=>{PL.ended=true;plSave(v.duration,v.duration);plNext()});
  v.addEventListener('error',()=>{const b=document.getElementById('vbar');if(b&&!document.getElementById('verr'))b.insertAdjacentHTML('afterend','<div class="muted" id="verr" role="alert">تعذّر تشغيل الفيديو. تحقّق من الاتصال ثم <button class="ghost" data-act="vretry">أعد المحاولة</button></div>')});
  if(l.cc&&/^https?:\/\//i.test(l.cc)){v.crossOrigin='anonymous';const t=document.createElement('track');t.kind='subtitles';t.label='العربية';t.srclang='ar';t.src=l.cc;v.appendChild(t);if(v.textTracks[0])v.textTracks[0].mode='disabled'}
  return}
 if(fr&&/youtube/.test(fr.src)&&/enablejsapi=1/.test(fr.src)&&document.getElementById('vbar')){
  const boot=()=>{try{PL={kind:'yt',lastSave:0,t:0,d:0,ended:false};
   PL.yt=new YT.Player(fr,{events:{onReady:()=>{PL.d=PL.yt.getDuration();const r=S.pos[k];if(r&&r<PL.d-5)PL.yt.seekTo(r,true);PL.tick=setInterval(()=>{if(V.view!=='lesson'||!document.body.contains(fr)){clearInterval(PL.tick);return}try{PL.t=PL.yt.getCurrentTime();PL.d=PL.yt.getDuration()||PL.d;plPos();if(Date.now()-PL.lastSave>5000&&PL.yt.getPlayerState()===1)plSave(PL.t,PL.d)}catch(e){}},1000)},onStateChange:e=>{if(e.data===2){PL.forceNow=1;plSave(PL.yt.getCurrentTime(),PL.d);PL.forceNow=0}if(e.data===0){PL.ended=true;plSave(PL.d,PL.d);plNext()}}}})}catch(e){}};
  if(window.YT&&YT.Player)boot();else{window.onYouTubeIframeAPIReady=boot;if(!document.getElementById('ytapi')){const s=document.createElement('script');s.id='ytapi';s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s)}}
  return}
 if(fr&&/player\.vimeo\.com/.test(fr.src)&&document.getElementById('vbar')){
  PL={kind:'vm',lastSave:0,t:0,d:0,ended:false,resume:S.pos[k]||0,
   post:m=>{try{fr.contentWindow.postMessage(JSON.stringify(m),'https://player.vimeo.com')}catch(e){}},
   onTime:(t,d)=>{plPos();if(Date.now()-PL.lastSave>5000)plSave(t,d)},onPause:(t,d)=>{PL.forceNow=1;plSave(t,d);PL.forceNow=0},onEnd:()=>{plSave(PL.d,PL.d);plNext()}};
  fr.addEventListener('load',()=>{PL&&PL.post&&PL.post({method:'addEventListener',value:'ready'})});
  // قد يكون الإطار جاهزًا قبل إضافة المستمع
  setTimeout(()=>PL&&PL.post&&PL.post({method:'ping'}),300);
 }
}
window.addEventListener('message',e=>{if(e.origin!=='https://player.vimeo.com'||!PL||PL.kind!=='vm')return;let d=e.data;try{if(typeof d==='string')d=JSON.parse(d)}catch(x){return}vimeoHandle(PL,d)});
function plSeekTo(t){if(!PL)return;t=Math.max(0,t);if(PL.kind==='file')PL.el.currentTime=t;else if(PL.kind==='yt'&&PL.yt&&PL.yt.seekTo)PL.yt.seekTo(t,true);else if(PL.kind==='vm')PL.post({method:'setCurrentTime',value:t})}
function plCur(){return !PL?0:PL.kind==='file'?PL.el.currentTime:PL.kind==='yt'&&PL.yt?PL.yt.getCurrentTime():PL.t||0}
function plSeek(d){plSeekTo(plCur()+d)}
function plRate(r){if(!PL)return;if(PL.kind==='file')PL.el.playbackRate=r;else if(PL.kind==='yt'&&PL.yt&&PL.yt.setPlaybackRate)PL.yt.setPlaybackRate(r);else if(PL.kind==='vm')PL.post({method:'setPlaybackRate',value:r})}
function plFlush(){try{if(!PL)return;if(PL.kind==='file'&&PL.el)plSave(PL.el.currentTime,PL.el.duration);else if(PL.kind==='yt'&&PL.yt)plSave(PL.yt.getCurrentTime(),PL.d);else if(PL.kind==='vm')plSave(PL.t,PL.d)}catch(e){}}
function plFullscreen(){
 const box=document.querySelector('.player');if(!box)return;const v=document.getElementById('vid');
 try{if(document.fullscreenElement||document.webkitFullscreenElement){(document.exitFullscreen||document.webkitExitFullscreen).call(document);return}
  if(v&&v.webkitEnterFullscreen&&!box.requestFullscreen){v.webkitEnterFullscreen();return}          // iPhone Safari: عنصر video فقط
  const t=box.requestFullscreen?box:(box.webkitRequestFullscreen?box:null);
  if(t){(t.requestFullscreen||t.webkitRequestFullscreen).call(t);return}
  toast('الجهاز لا يدعم ملء الشاشة هنا؛ استخدم زر ملء الشاشة داخل المشغّل')}catch(e){toast('تعذّر ملء الشاشة؛ استخدم زر المشغّل نفسه')}}
document.addEventListener('change',e=>{
 if(e.target.id==='vrate')plRate(+e.target.value);
 if(e.target.id==='vqual'&&PL&&PL.kind==='file'){const f=findLesson(V.subj,V.lesson),qs=parseQuals(f&&f.lesson.quals),i=e.target.value,url=i===''?f.lesson.url:qs[+i].url;
  PL.swap={t:PL.el.currentTime,paused:PL.el.paused};PL.el.src=url;PL.el.load()}});
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;
 if(el.dataset.act==='vfs'){plFullscreen()}
 else if(el.dataset.act==='chap'){plSeekTo(+el.dataset.t);if(PL&&PL.kind==='file')PL.el.play().catch(()=>{})}
 else if(el.dataset.act==='vcc'&&PL&&PL.kind==='file'){const t=PL.el.textTracks[0];if(!t){toast('لا توجد ترجمة لهذا الدرس');return}const on=t.mode!=='showing';t.mode=on?'showing':'disabled';el.setAttribute('aria-pressed',on)}});

/* ================= بنك الأسئلة (Firestore: content/{ck}/bank/{id}) ================= */
const BANK={},BANK_LOAD={};
const DIFF={easy:'سهل',medium:'متوسط',hard:'صعب'};
async function loadBank(ck,force){
 if(!db)return BANK[ck]||[];if(BANK_LOAD[ck]&&!force)return BANK[ck]||[];BANK_LOAD[ck]=1;
 try{const q=await db.collection('content').doc(ck).collection('bank').limit(300).get();BANK[ck]=q.docs.map(d=>Object.assign({id:d.id},d.data()))}catch(e){BANK[ck]=BANK[ck]||[];BANK_LOAD[ck]=0}
 return BANK[ck]}
function validQuestion(d){
 if(!d||typeof d.q!=='string'||!d.q.trim()||d.q.length>1000)return 'نص السؤال مطلوب (حتى ١٠٠٠ حرف)';
 if(!Array.isArray(d.options)||d.options.length<2||d.options.length>6||d.options.some(o=>!String(o).trim()))return 'من خيارين إلى ٦ خيارات غير فارغة';
 if(!Number.isInteger(d.answer)||d.answer<0||d.answer>=d.options.length)return 'رقم الإجابة الصحيحة خارج الخيارات';
 if(!DIFF[d.difficulty])return 'مستوى الصعوبة غير صحيح';return ''}
/* استيراد جماعي: السؤال | خ١ | خ٢ | … | رقم الصحيح | easy/medium/hard أو سهل/متوسط/صعب | تفسير(اختياري) */
function parseBulk(text){
 const ok=[],errors=[];const dm={easy:'easy',medium:'medium',hard:'hard','سهل':'easy','متوسط':'medium','صعب':'hard'};
 String(text||'').split(/\n/).forEach((raw,i)=>{const line=raw.trim();if(!line)return;const p=line.split('|').map(x=>x.trim());
  // نبحث عن حقل الرقم (أول حقل رقمي بعد الخيارين الأولين) ثم الصعوبة
  let k=-1;for(let j=3;j<p.length;j++){if(/^[0-9٠-٩]{1,2}$/.test(p[j])&&dm[p[j+1]]){k=j;break}}
  if(k<0){errors.push({line:i+1,msg:'الصيغة: سؤال | خيار | خيار | … | رقم الصحيح | الصعوبة | تفسير'});return}
  const d={q:p[0],options:p.slice(1,k),answer:+toLatin(p[k])-1,difficulty:dm[p[k+1]],explain:(p[k+2]||'').slice(0,500)};
  const err=validQuestion(d);if(err)errors.push({line:i+1,msg:err});else ok.push(d)});
 return{ok,errors}}
/* تصفية بنك الأسئلة (دالة نقيّة) */
function filterBank(list,f){
 return list.filter(x=>(!f.sem||+x.semester===+f.sem)&&(!f.unit||x.unit===f.unit)&&(!f.lesson||x.lesson===f.lesson)&&(!f.diff||x.difficulty===f.diff)&&(!f.country||x.country===f.country)&&(!f.curriculum||x.curriculum===f.curriculum)&&(!f.q||String(x.q).includes(f.q)))}
function pickQuestions(list,n,rng=Math.random){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,n)}
function gradeAnswer(q,pick){return Number.isInteger(pick)&&pick===q.answer}
function feedbackFor(score,total){const p=total?score/total:0;return p===1?'ممتاز! أجبت كل الأسئلة صح 👏':p>=.8?'أداء قوي، راجع الأخطاء القليلة':p>=.5?'جيد، لكن راجع الدروس المذكورة أدناه ثم أعد المحاولة':'تحتاج مراجعة؛ ابدأ بالدروس المذكورة أدناه ثم جرّب مرة أخرى'}
function weakLessons(log,grade){const m={};(log||[]).filter(a=>a.grade===grade).slice(-30).forEach(a=>(a.wrongLessons||[]).forEach(id=>{m[a.subject+'|'+id]=(m[a.subject+'|'+id]||0)+1}));return Object.entries(m).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>({sid:k.split('|')[0],lesson:k.split('|')[1],n}))}

/* ---- واجهة الطالب: الاختبارات ---- */
function vTests(){
 const sids=subjectsFor(S.grade);   // لا نحمّل البنك هنا: يُحمَّل عند اختيار المادة فقط (يوفّر قراءات Spark)
 const log=(S.practiceLog||[]).filter(a=>a.grade===S.grade).slice(-8).reverse();
 const wk=weakLessons(S.practiceLog,S.grade);
 return `<section class="library-heading"><div class="journey-kicker">تدريب وتقييم</div><h1>اختباراتي</h1><p class="muted">تدريب من بنك الأسئلة الحالي مع تصحيح فوري. للتدريب الذاتي فقط، وليست اختبارات رسمية أو قياسًا معتمدًا للإتقان.</p></section>
 <h2 class="profile-section-title">ابدأ تدريبًا</h2>
 <div class="resource-index">${sids.map(s=>{const n=(BANK[ckey(s)]||[]).length;return `<button class="item" data-act="qzCfg" data-s="${s}"><span class="library-symbol">${ic('quiz')}</span><span class="t"><b>${SUBJ[s].name}</b><small>${n?n+' سؤالًا في البنك':'اضغط للبدء'}</small></span>${ic('chevL')}</button>`}).join('')}</div>
 ${wk.length?`<h2 class="profile-section-title">دروس تحتاج مراجعة</h2><div class="resource-index">${wk.map(w=>{const f=findLesson(w.sid,w.lesson);return f?`<button class="item" data-act="lesson" data-s="${w.sid}" data-id="${esc(w.lesson)}"><span class="library-symbol">${ic('notes')}</span><span class="t"><b>${esc(f.lesson.title)}</b><small>${SUBJ[w.sid].name} · أخطأت ${w.n} مرة</small></span>${ic('chevL')}</button>`:''}).join('')}</div>`:''}
 <h2 class="profile-section-title">سجل المحاولات</h2>
 ${log.length?`<div class="resource-index">${log.map(a=>`<div class="item"><span class="library-symbol">${ic('check')}</span><span class="t"><b>${SUBJ[a.subject]?SUBJ[a.subject].name:esc(a.subject)} · ${a.score}/${a.total}</b><small>${new Date(a.at).toLocaleDateString('ar-KW-u-nu-latn')}${a.diff?' · '+(DIFF[a.diff]||''):''}${a.src==='sample'?' · أسئلة نموذجية':''}</small></span></div>`).join('')}</div>`:'<p class="empty">لا توجد محاولات بعد. ابدأ بأي مادة.</p>'}`}
const LQ={};
async function loadLessonBank(ck,lid){const k=ck+'/'+lid;if(LQ[k]!==undefined||!db)return;LQ[k]=0;
 try{const q=await db.collection('content').doc(ck).collection('bank').where('lesson','==',lid).limit(30).get();const list=q.docs.map(d=>Object.assign({id:d.id},d.data()));
  BANK[ck]=(BANK[ck]||[]).filter(x=>x.lesson!==lid).concat(list);LQ[k]=list.length;if(V.view==='lesson')softRender()}catch(e){LQ[k]=0}}
function lessonQuizBtn(sid,l){
 const ck=ckey(sid);loadLessonBank(ck,l.id);
 const n=LQ[ck+'/'+l.id]||0;
 return n?`<div class="actions"><button class="btn primary" data-act="qzLesson" data-s="${sid}" data-id="${esc(l.id)}">اختبر نفسك في هذا الدرس (${n})</button></div>`:''}
function qzStartSession(sid,list,meta){
 V.qs=Object.assign({sid,list,i:0,score:0,pick:null,order:null,wrong:[],wrongLessons:[],t0:Date.now()},meta||{});qzDraw()}
function qzDraw(){
 const Q=V.qs;if(!Q)return;
 if(Q.i>=Q.list.length){
  if(!Q.recorded){Q.recorded=true;if(!Array.isArray(S.practiceLog))S.practiceLog=[];
   S.practiceLog.push({grade:S.grade,subject:Q.sid,score:Q.score,total:Q.list.length,at:new Date().toISOString(),diff:Q.diff||'',src:Q.src||'bank',wrong:Q.wrong.slice(0,30),wrongLessons:[...new Set(Q.wrongLessons)].slice(0,15),secs:Math.round((Date.now()-Q.t0)/1000)});S.practiceLog=S.practiceLog.slice(-100);save()}
  const rev=Q.list.map((q,i)=>({q,i})).filter(x=>Q.wrong.includes(x.q.id||('s'+x.i)));
  sheet(`<h2>النتيجة</h2><div style="text-align:center;padding:14px 0"><div style="font:800 48px var(--display)">${Q.score}/${Q.list.length}</div><p class="muted">${feedbackFor(Q.score,Q.list.length)}</p></div>
  ${rev.length?`<h3 style="font-size:16px">مراجعة الأخطاء</h3>${rev.map(x=>`<div class="card" dir="auto"><b>${esc(x.q.q)}</b><div class="muted" style="margin-top:6px">الصحيح: ${esc(x.q.options[x.q.answer])}</div>${x.q.explain?`<div style="margin-top:6px">${esc(x.q.explain)}</div>`:''}</div>`).join('')}`:''}
  <div class="actions"><button class="btn primary" data-act="qzAgain">إعادة</button><button class="btn" data-act="close">إغلاق</button></div>`);return}
 const q=Q.list[Q.i];if(!Q.order)Q.order=q.options.map((_,i)=>i).sort(()=>Math.random()-.5);
 sheet(`<div class="row" style="justify-content:space-between"><h2>${esc(Q.title||'تدريب')}</h2><span class="muted">${Q.i+1} / ${Q.list.length}</span></div>
 <p style="font-weight:700;font-size:18px;margin:10px 0" dir="auto">${esc(q.q)}</p>
 ${Q.order.map(i=>`<button class="opt ${Q.pick!=null?(i===q.answer?'right':i===Q.pick?'wrong':''):''}" data-act="qzPick" data-i="${i}" dir="auto" ${Q.pick!=null?'aria-disabled="true"':''}>${esc(q.options[i])}</button>`).join('')}
 ${Q.pick!=null?`<div class="fb ${Q.pick===q.answer?'ok':'no'}" role="status"><b>${Q.pick===q.answer?'إجابة صحيحة':'إجابة غير صحيحة'}</b>${q.explain?`<div dir="auto">${esc(q.explain)}</div>`:(Q.pick===q.answer?'':`<div dir="auto">الصحيح: ${esc(q.options[q.answer])}</div>`)}</div><button class="btn primary" style="width:100%;margin-top:14px" data-act="qzNext">${Q.i+1<Q.list.length?'السؤال التالي':'عرض النتيجة'}</button>`:''}`)}
function qzConfig(sid){
 const ck=ckey(sid),bank=BANK[ck]||[];V.qc=Object.assign({sid,unit:'',diff:'',n:10},V.qc&&V.qc.sid===sid?V.qc:{});
 if(!bank.length){
  if(Array.isArray(QB[sid])&&QB[sid].length){V.subj=sid;qzStartSession(sid,QB[sid].map((r,i)=>({id:'s'+i,q:r[0],options:r[1],answer:r[2],explain:''})),{title:'أسئلة نموذجية',src:'sample'});return}
  sheet(`<h2>${SUBJ[sid].name}</h2><p class="empty">لم يضف المعلم أسئلة لهذه المادة بعد.</p>`);return}
 const C=content(sid),units=[...C[1],...C[2]];
 sheet(`<h2>تدريب في ${SUBJ[sid].name}</h2><label for="qcu">الوحدة</label><select id="qcu"><option value="">كل الوحدات</option>${units.filter(u=>bank.some(x=>x.unit===u.id)).map(u=>`<option value="${esc(u.id)}" ${V.qc.unit===u.id?'selected':''}>${esc(u.title)}</option>`).join('')}</select>
 <label for="qcd">الصعوبة</label><select id="qcd"><option value="">كل المستويات</option>${Object.entries(DIFF).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
 <label for="qcn">عدد الأسئلة</label><select id="qcn">${[5,10,15,20].map(n=>`<option value="${n}" ${n===10?'selected':''}>${n}</option>`).join('')}</select>
 <p class="muted" id="qcc" style="margin-top:8px"></p><button class="btn primary" style="width:100%;margin-top:12px" data-act="qzStart">ابدأ</button>`);qzCount()}
function qzCount(){const c=document.getElementById('qcc');if(!c||!V.qc)return;const f={unit:document.getElementById('qcu').value,diff:document.getElementById('qcd').value};V.qc.unit=f.unit;V.qc.diff=f.diff;V.qc.n=+document.getElementById('qcn').value;c.textContent=filterBank(BANK[ckey(V.qc.sid)]||[],f).length+' سؤالًا متاحًا بهذه الخيارات'}
document.addEventListener('change',e=>{if(['qcu','qcd','qcn'].includes(e.target.id))qzCount()});
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='qzCfg'){V.subj=el.dataset.s;loadBank(ckey(el.dataset.s)).then(()=>qzConfig(el.dataset.s))}
 else if(a==='qzStart'){const sid=V.qc.sid,list=pickQuestions(filterBank(BANK[ckey(sid)]||[],{unit:V.qc.unit,diff:V.qc.diff}),V.qc.n);if(!list.length){toast('لا توجد أسئلة بهذه الخيارات');return}V.subj=sid;qzStartSession(sid,list,{title:'تدريب '+SUBJ[sid].name,diff:V.qc.diff,unit:V.qc.unit})}
 else if(a==='qzLesson'){const sid=el.dataset.s,id=el.dataset.id;const list=pickQuestions(filterBank(BANK[ckey(sid)]||[],{lesson:id}),10);V.subj=sid;qzStartSession(sid,list,{title:'اختبر نفسك',lessonId:id})}
 else if(a==='qzPick'){const Q=V.qs;if(!Q||Q.pick!=null)return;const q=Q.list[Q.i];Q.pick=+el.dataset.i;if(gradeAnswer(q,Q.pick)){Q.score++;burst(e.clientX,e.clientY,22)}else{Q.wrong.push(q.id||('s'+Q.i));if(q.lesson)Q.wrongLessons.push(q.lesson)}qzDraw()}
 else if(a==='qzNext'){const Q=V.qs;Q.i++;Q.pick=null;Q.order=null;qzDraw()}
 else if(a==='qzAgain'){const Q=V.qs;qzStartSession(Q.sid,pickQuestions(Q.list,Q.list.length),{title:Q.title,diff:Q.diff,src:Q.src})}});

/* ================= أولياء الأمور: ربط آمن بكود مؤقت + تقارير ================= */
const FAM={links:null,kids:{},busy:false,msg:''};
const PC_ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/* رمز الربط = معرّف الطالب + '.' + ٨ خانات عشوائية (≈٤٠ بت إنتروبيا + معرّف غير معلن): التخمين غير عملي */
function newParentCode(uid){const a=new Uint32Array(8);crypto.getRandomValues(a);return (uid||ME.uid)+'.'+Array.from(a,x=>PC_ALPHA[x%PC_ALPHA.length]).join('')}
function normPCode(v){let t=String(v||'').trim();const m=/[?&]pc=([^&#\s]+)/.exec(t);if(m)t=decodeURIComponent(m[1]);t=t.replace(/\s+/g,'');return /^[A-Za-z0-9]{2,40}\.[A-Z0-9]{8}$/.test(t)?t:''}
function subjOfLesson(id){return String(id).split('-')[0]}
/* تقرير طالب من وثيقة التقدّم (دالة نقيّة) */
function childReport(grade,prog,totals){
 const pre=grade+'|',done=Object.keys(prog.done||{}).filter(k=>k.startsWith(pre)).map(k=>k.slice(pre.length));
 const started=Object.keys(prog.pos||{}).filter(k=>k.startsWith(pre)).map(k=>k.slice(pre.length)).filter(id=>!done.includes(id));
 const by={};done.forEach(id=>{const s=subjOfLesson(id);by[s]=(by[s]||0)+1});
 const att=(prog.practiceLog||[]).filter(a=>a.grade===grade);
 const avg=att.length?Math.round(att.reduce((t,a)=>t+(a.total?a.score/a.total:0),0)/att.length*100):null;
 const pct={};Object.keys(totals||{}).forEach(s=>{pct[s]=totals[s]?Math.round((by[s]||0)/totals[s]*100):0});
 return{doneCount:done.length,startedCount:started.length,by,pct,attempts:att.length,avg,last:att.slice(-5).reverse()}}
async function loadFamily(force){
 if(!db||!isParent()||(FAM.busy)||(FAM.links&&!force))return;FAM.busy=true;
 try{const q=await db.collection('links').where('parent','==',ME.uid).get();FAM.links=q.docs.map(d=>Object.assign({id:d.id},d.data()));
  await Promise.all(FAM.links.map(async l=>{try{const [u,p]=await Promise.all([db.collection('users').doc(l.student).get(),db.collection('progress').doc(l.student).get()]);FAM.kids[l.student]={user:u.exists?u.data():{},prog:p.exists?p.data():{}};const g=(u.data()||{}).grade;if(g)watchGrade(g)}catch(e){FAM.kids[l.student]={user:{name:l.studentName||'—'},prog:{},err:1}}}))}
 catch(e){FAM.links=FAM.links||[];toast(errMsg(e))}
 FAM.busy=false;softRender()}
function vFamily(){
 loadFamily();
 if(FAM.busy&&!FAM.links)return '<div class="spin" style="margin-top:40px"></div>';
 const links=FAM.links||[];
 return `<div class="sec-head" style="margin-top:0"><div><h1 style="font-size:24px">أسرتي</h1><div class="muted">متابعة أبنائك: المشاهدة والإنجاز والاختبارات</div></div><button class="pill-btn" data-act="famLink">+ ربط</button></div>
 ${links.length?links.map(l=>{const k=FAM.kids[l.student]||{user:{},prog:{}},g=k.user.grade||10;
  const totals={};subjectsFor(g).forEach(sid=>{const C=contentG(g,sid);totals[sid]=[1,2].reduce((t,s)=>t+C[s].reduce((x,u)=>x+u.lessons.length,0),0)});
  const r=childReport(g,k.prog,totals),up=toDate(k.prog.updatedAt);
  return `<div class="card"><div class="row" style="justify-content:space-between"><b style="font-family:var(--display);font-size:18px">${esc(k.user.name||l.studentName||'—')}</b><span class="muted">الصف ${g}</span></div>
  <div class="stats" style="margin-top:10px"><div><b>${r.doneCount}</b><small>دروس مكتملة</small></div><div><b>${r.startedCount}</b><small>قيد المشاهدة</small></div><div><b>${r.avg==null?'—':r.avg+'%'}</b><small>متوسط الاختبارات</small></div></div>
  ${up?`<div class="muted" style="font-size:13px;margin-top:6px">آخر نشاط: ${fmtDate(up)}</div>`:''}
  <h3 style="font-size:15px;margin:12px 0 6px">الإنجاز حسب المادة</h3>
  ${subjectsFor(g).map(sid=>{const n=r.by[sid]||0,t=totals[sid];return `<div class="row" style="justify-content:space-between;gap:8px;font-size:14px"><span>${SUBJ[sid].name}</span><span class="muted">${n}${t?' من '+t:''}</span></div><div class="bar" aria-hidden="true"><i style="width:${t?Math.round(n/t*100):0}%;background:${SUBJ[sid].c}"></i></div>`}).join('')}
  <h3 style="font-size:15px;margin:12px 0 6px">آخر الاختبارات</h3>
  ${r.last.length?r.last.map(a=>`<div class="row" style="justify-content:space-between;font-size:14px"><span>${SUBJ[a.subject]?SUBJ[a.subject].name:esc(a.subject)}</span><b>${a.score}/${a.total}</b></div>`).join(''):'<div class="muted" style="font-size:14px">لا توجد محاولات.</div>'}
  <button class="btn" style="margin-top:12px;width:100%" data-act="famUnlink" data-id="${esc(l.id)}">${V.confirm==='u'+l.id?'اضغط للتأكيد':'فكّ الربط'}</button></div>`}).join(''):`<div class="card"><b>لم تربط أي حساب بعد</b><p class="muted">اطلب من ابنك/ابنتك فتح «حسابي» ثم «ولي الأمر» وتوليد كود ربط، ثم اضغط «+ ربط ابن/ابنة» وأدخل الكود.</p></div>`}`}
const _vAccountBase=window.vAccount;
window.vAccount=function(){
 let h=_vAccountBase();
 if(!isStaff()&&!isParent())h=h.replace(/(<div class="card"><b[^>]*>نسخة احتياطية لبياناتي)/,parentCard()+'$1');
 return h};
function parentCard(){
 loadMyLinks();
 const ls=MYL.links||[];
 return `<div class="card"><b style="font-family:var(--display)">ولي الأمر</b><div class="muted" style="font-size:14px;margin:4px 0 12px">ولّد كودًا مؤقتًا (٢٤ ساعة، يُستخدم مرة واحدة) وأعطه لولي أمرك ليتابع تقدّمك. يمكنك فكّ الربط في أي وقت.</div>
 ${MYL.code?`<div class="code" style="text-align:center;font-size:13px;word-break:break-all" dir="ltr">${esc(MYL.code)}</div>`:''}
 <div class="actions"><button class="btn" data-act="pcGen">توليد كود ربط</button>${MYL.code?`<button class="btn" data-act="pcCopy">${ic('copy','i sm')} نسخ الرمز</button><button class="btn" data-act="pcCopyLink">نسخ رابط الدعوة</button>`:''}</div>
 ${ls.length?`<div style="margin-top:10px">${ls.map(l=>`<div class="item"><div class="t"><b>${esc(l.parentName||'ولي أمر')}</b><small>مرتبط</small></div><button class="ghost" data-act="pcUnlink" data-id="${esc(l.id)}">${V.confirm==='p'+l.id?'تأكيد':'فكّ'}</button></div>`).join('')}</div>`:''}</div>`}
const MYL={links:null,code:'',busy:false};
async function loadMyLinks(force){if(!db||!ME||MYL.busy||(MYL.links&&!force))return;MYL.busy=true;
 try{const q=await db.collection('links').where('student','==',ME.uid).get();MYL.links=q.docs.map(d=>Object.assign({id:d.id},d.data()))}catch(e){MYL.links=[]}
 MYL.busy=false;if(V.view==='account')softRender()}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='pcGen'){try{const code=newParentCode(ME.uid);await db.collection('parentCodes').doc(code).set({studentUid:ME.uid,used:false,usedBy:null,createdAt:serverTs(),expires:firebase.firestore.Timestamp.fromMillis(Date.now()+24*3600e3)});MYL.code=code;render();toast('تم توليد الكود')}catch(x){toast(errMsg(x))}}
 else if(a==='pcCopy'){try{await navigator.clipboard.writeText(MYL.code);toast('تم النسخ')}catch(x){toast('انسخ الكود يدويًا')}}
 else if(a==='pcCopyLink'){const u=new URL(SITE_URL||location.href,location.href);u.searchParams.set('pc',MYL.code);try{await navigator.clipboard.writeText(u.href);toast('تم نسخ رابط الدعوة')}catch(x){toast('انسخ الرمز يدويًا')}}
 else if(a==='pcUnlink'){const id=el.dataset.id;if(V.confirm!=='p'+id){V.confirm='p'+id;render();return}V.confirm=null;try{await db.collection('links').doc(id).delete();MYL.links=(MYL.links||[]).filter(l=>l.id!==id);render();toast('تم فكّ الربط')}catch(x){toast(errMsg(x))}}
 else if(a==='famLink'){sheet(`<h2>ربط ابن/ابنة</h2><form id="famF"><label for="fc">رمز أو رابط الدعوة من حساب الطالب</label><input id="fc" dir="ltr" autocomplete="off" autocapitalize="off" required placeholder="…" value="${esc(V.pendingPc||'')}"><div class="muted" id="ferr" role="alert" style="color:#fecaca;margin-top:6px"></div><button class="btn primary" style="width:100%;margin-top:14px">ربط</button></form>`)}
 else if(a==='famUnlink'){const id=el.dataset.id;if(V.confirm!=='u'+id){V.confirm='u'+id;render();return}V.confirm=null;try{await db.collection('links').doc(id).delete();FAM.links=FAM.links.filter(l=>l.id!==id);render();toast('تم فكّ الربط')}catch(x){toast(errMsg(x))}}});
document.addEventListener('submit',async e=>{const f=e.target;if(f.id!=='famF')return;e.preventDefault();
 const err=m=>{const x=document.getElementById('ferr');if(x)x.textContent=m};const code=normPCode(document.getElementById('fc').value);if(!code){err('الرمز غير صحيح؛ الصقه كما وصلك كاملًا');return}
 busyBtn(f,true);
 try{const ref=db.collection('parentCodes').doc(code),d=await ref.get();if(!d.exists){err('الكود غير صحيح');busyBtn(f,false);return}
  const c=d.data();if(c.used){err('هذا الكود استُخدم من قبل');busyBtn(f,false);return}if(toDate(c.expires)<new Date()){err('انتهت صلاحية الكود؛ اطلب كودًا جديدًا');busyBtn(f,false);return}
  const b=db.batch();b.update(ref,{used:true,usedBy:ME.uid});b.set(db.collection('links').doc(ME.uid+'_'+c.studentUid),{parent:ME.uid,student:c.studentUid,code,parentName:ME.name||'',createdAt:serverTs()});await b.commit();
  closeSheet();FAM.links=null;await loadFamily(true);toast('تم الربط')}catch(x){err(errMsg(x));busyBtn(f,false)}});

/* ================= الإحصائيات والتقارير ================= */
/* scope: {grades:Set|null, subjects:Set|null} — المعلم محدود بصفوفه ومواده (دالة نقيّة) */
function buildStats(users,progress,scope,now=Date.now()){
 const sc=scope||{};const stu=(users||[]).filter(u=>(u.role||'student')==='student'&&(!sc.grades||sc.grades.has(u.grade)));
 const rows=stu.map(u=>{const p=(progress||{})[u.uid]||{},g=u.grade,pre=g+'|';
  const keep=id=>!sc.subjects||sc.subjects.has(subjOfLesson(id));
  const done=Object.keys(p.done||{}).filter(k=>k.startsWith(pre)&&keep(k.slice(pre.length)));
  const started=Object.keys(p.pos||{}).filter(k=>k.startsWith(pre)&&keep(k.slice(pre.length)));
  const att=(p.practiceLog||[]).filter(a=>a.grade===g&&(!sc.subjects||sc.subjects.has(a.subject)));
  const avg=att.length?Math.round(att.reduce((t,a)=>t+(a.total?a.score/a.total:0),0)/att.length*100):null;
  const up=p.updatedAt&&typeof p.updatedAt.toMillis==='function'?p.updatedAt.toMillis():(p.updatedAt&&p.updatedAt.seconds?p.updatedAt.seconds*1000:0);
  return{uid:u.uid,name:u.name||'',email:u.email||'',grade:g,subscribed:accessOf(u)==='on',done:done.length,doneIds:done.map(k=>k.slice(pre.length)),started:started.length,attempts:att.length,avg,last:up}});
 const active7=rows.filter(r=>r.last&&now-r.last<7*86400e3).length;
 const byGrade={};rows.forEach(r=>{const x=byGrade[r.grade]=byGrade[r.grade]||{n:0,done:0,att:0,avgSum:0,avgN:0};x.n++;x.done+=r.done;x.att+=r.attempts;if(r.avg!=null){x.avgSum+=r.avg;x.avgN++}});
 const bySubj={};rows.forEach(r=>r.doneIds.forEach(id=>{const s=subjOfLesson(id);bySubj[s]=(bySubj[s]||0)+1}));
 const lessonCount={};rows.forEach(r=>r.doneIds.forEach(id=>{lessonCount[r.grade+'|'+id]=(lessonCount[r.grade+'|'+id]||0)+1}));
 const top=Object.entries(lessonCount).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,n])=>({g:+k.split('|')[0],id:k.split('|')[1],n}));
 return{rows,total:rows.length,active7,byGrade,bySubj,top,attempts:rows.reduce((t,r)=>t+r.attempts,0),subscribed:rows.filter(r=>r.subscribed).length}}
function statsScope(){return isAdmin()?{}:{grades:new Set(teacherGrades()),subjects:new Set((ME.subjects||[]).map(ck=>parseCk(ck).sid))}}
const csvCell=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
function statsCsv(st){const head=['الاسم','البريد','الصف','مشترك','دروس مكتملة','قيد المشاهدة','محاولات','متوسط الاختبارات %','آخر نشاط'];
 return '﻿'+[head,...st.rows.map(r=>[r.name,r.email,r.grade,r.subscribed?'نعم':'لا',r.done,r.started,r.attempts,r.avg==null?'':r.avg,r.last?new Date(r.last).toISOString().slice(0,10):''])].map(r=>r.map(csvCell).join(',')).join('\r\n')}
function downloadText(name,text,type){const b=new Blob([text],{type:type||'text/csv;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function dashStats(){
 if(!ADM.progress)return '<div class="spin" style="margin-top:40px"></div>';
 const st=buildStats(ADM.users,ADM.progress,statsScope());
 const title=(g,id)=>{const f=(()=>{const C=contentG(g,subjOfLesson(id));for(const s of [1,2])for(const u of C[s]){const l=u.lessons.find(x=>x.id===id);if(l)return l}return null})();return f?f.title:id};
 return `<div class="stats"><div><b>${st.total}</b><small>طالب</small></div><div><b>${st.active7}</b><small>نشطون آخر ٧ أيام</small></div><div><b>${st.attempts}</b><small>محاولات اختبار</small></div></div>
 <div class="card"><b style="font-family:var(--display)">حسب الصف</b>${Object.keys(st.byGrade).sort((a,b)=>a-b).map(g=>{const x=st.byGrade[g];return `<div class="row" style="justify-content:space-between;font-size:14px;margin-top:8px"><span>الصف ${g} · ${x.n} طالب</span><span class="muted">${x.n?(x.done/x.n).toFixed(1):0} درس/طالب${x.avgN?' · اختبارات '+Math.round(x.avgSum/x.avgN)+'%':''}</span></div>`}).join('')||'<div class="muted">لا بيانات.</div>'}</div>
 <div class="card"><b style="font-family:var(--display)">حسب المادة (دروس مكتملة)</b>${Object.entries(st.bySubj).sort((a,b)=>b[1]-a[1]).map(([s,n])=>`<div class="row" style="justify-content:space-between;font-size:14px;margin-top:8px"><span>${SUBJ[s]?SUBJ[s].name:esc(s)}</span><b>${n}</b></div>`).join('')||'<div class="muted">لا بيانات.</div>'}</div>
 <div class="card"><b style="font-family:var(--display)">أكثر الدروس إنجازًا</b>${st.top.map(t=>`<div class="row" style="justify-content:space-between;font-size:14px;margin-top:8px"><span dir="auto">${esc(title(t.g,t.id))}</span><b>${t.n}</b></div>`).join('')||'<div class="muted">لا بيانات.</div>'}</div>
 <div class="actions"><button class="btn" data-act="statsCsv">${ic('file','i sm')} تصدير CSV (يفتح في Excel)</button><button class="btn" data-act="statsPrint">طباعة / حفظ PDF</button></div>
 <div class="muted" style="font-size:12px;margin-top:8px">الأرقام من تقدّم الطلاب المحفوظ على الخادم، وتُحدَّث عند مزامنة أجهزتهم.</div>`}

/* ================= بنك الأسئلة: لوحة المعلم ================= */
const BK={ck:'',sem:'',unit:'',diff:'',q:'',country:'',curriculum:''};
function staffCks(){return isAdmin()?GRADES.flatMap(g=>subjectsFor(g).map(s=>ckeyG(g,s))):(ME.subjects||[])}
function dashBank(){
 const cks=staffCks();if(!cks.length)return '<div class="empty">لم يحدد لك المدير مواد بعد</div>';
 if(!cks.includes(BK.ck))BK.ck=cks.find(c=>c===ckeyG(S.grade,'math'))||cks.find(c=>parseCk(c).g===S.grade)||cks[0];
 const p=parseCk(BK.ck);loadBank(BK.ck).then(()=>{if(V.view==='dash'&&ADM.tab==='bank'&&!BK._r){BK._r=BK.ck;softRender()}});if(BK._r&&BK._r!==BK.ck)BK._r=null;
 const C=contentG(p.g,p.sid),units=[...C[1],...C[2]],list=filterBank(BANK[BK.ck]||[],BK);
 const sel=(id,val,opts,all)=>`<select id="${id}" aria-label="${all}"><option value="">${all}</option>${opts.map(([k,n])=>`<option value="${esc(k)}" ${String(val)===String(k)?'selected':''}>${esc(n)}</option>`).join('')}</select>`;
 return `<div class="card"><label for="bkc" style="margin-top:0">الصف والمادة</label><select id="bkc">${cks.map(ck=>{const q=parseCk(ck);return `<option value="${ck}" ${ck===BK.ck?'selected':''}>الصف ${q.g} · ${SUBJ[q.sid]?SUBJ[q.sid].name:q.sid}</option>`}).join('')}</select>
 <div class="fgrid" style="margin-top:8px">${sel('bkS',BK.sem,[[1,'الفصل الأول'],[2,'الفصل الثاني']],'كل الفصول')}${sel('bkD',BK.diff,Object.entries(DIFF),'كل المستويات')}</div>
 <div class="fgrid" style="margin-top:8px">${sel('bkU',BK.unit,units.map(u=>[u.id,u.title]),'كل الوحدات')}${sel('bkCt',BK.country,[['KW','الكويت']],'كل الدول')}</div>
 <input id="bkQ" class="search" placeholder="بحث في نص السؤال" value="${esc(BK.q)}" style="margin-top:8px"></div>
 <div class="actions"><button class="btn primary" data-act="bkAdd">${ic('plus','i sm')} سؤال</button><button class="btn" data-act="bkBulk">استيراد جماعي</button><button class="btn" data-act="bkCsv">تصدير</button></div>
 <div class="muted" style="margin:8px 0">${list.length} من ${(BANK[BK.ck]||[]).length} سؤالًا</div>
 ${list.slice(0,60).map(x=>`<div class="item"><div class="t" dir="auto"><b>${esc(x.q)}</b><small>${DIFF[x.difficulty]||''} · الفصل ${x.semester||'—'}${x.unit?' · '+esc((units.find(u=>u.id===x.unit)||{}).title||''):''}</small></div><button class="iconbtn" style="width:40px;height:40px" data-act="bkEdit" data-id="${esc(x.id)}" aria-label="تعديل">${ic('edit')}</button><button class="iconbtn" style="width:40px;height:40px" data-act="bkDel" data-id="${esc(x.id)}" aria-label="حذف">${V.confirm==='q'+x.id?ic('check'):ic('trash')}</button></div>`).join('')||'<div class="empty">لا توجد أسئلة مطابقة</div>'}
 ${list.length>60?'<div class="muted">يُعرض أول ٦٠ سؤالًا؛ ضيّق التصفية.</div>':''}`}
function bankForm(x){
 const p=parseCk(BK.ck),C=contentG(p.g,p.sid),lessons=[1,2].flatMap(s=>C[s].map(u=>({sem:s,u})));x=x||{};const o=x.options||['','','',''];while(o.length<6)o.push('');
 sheet(`<h2>${x.id?'تعديل سؤال':'سؤال جديد'}</h2><form id="bkF"><label for="bq">نص السؤال</label><textarea id="bq" rows="3" dir="auto" required>${esc(x.q||'')}</textarea>
 ${[0,1,2,3,4,5].map(i=>`<label for="bo${i}">الخيار ${i+1}${i>1?' (اختياري)':''}</label><input id="bo${i}" dir="auto" value="${esc(o[i]||'')}" ${i<2?'required':''}>`).join('')}
 <div class="fgrid"><div><label for="ba">رقم الصحيح</label><select id="ba">${[1,2,3,4,5,6].map(i=>`<option value="${i}" ${(x.answer??0)+1===i?'selected':''}>${i}</option>`).join('')}</select></div><div><label for="bd">الصعوبة</label><select id="bd">${Object.entries(DIFF).map(([k,v])=>`<option value="${k}" ${(x.difficulty||'medium')===k?'selected':''}>${v}</option>`).join('')}</select></div></div>
 <label for="bl">الوحدة / الدرس</label><select id="bl"><option value="">غير مرتبط بدرس</option>${lessons.map(({sem,u})=>`<optgroup label="ف${sem} · ${esc(u.title)}"><option value="${sem}|${esc(u.id)}|" ${x.unit===u.id&&!x.lesson?'selected':''}>كل وحدة ${esc(u.title)}</option>${u.lessons.map(l=>`<option value="${sem}|${esc(u.id)}|${esc(l.id)}" ${x.lesson===l.id?'selected':''}>${esc(l.title)}</option>`).join('')}</optgroup>`).join('')}</select>
 <label for="be">تفسير يظهر للطالب بعد الإجابة (اختياري)</label><textarea id="be" rows="2" dir="auto">${esc(x.explain||'')}</textarea>
 <div class="muted" id="bkerr" role="alert" style="color:#fecaca"></div><button class="btn primary" style="width:100%;margin-top:14px">حفظ</button></form>`);
 V.bkEdit=x.id||null}
const bkNewId=()=>'q'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function bkDoc(d,loc){const p=parseCk(BK.ck);const [sem,unit,lesson]=(loc||'||').split('|');return Object.assign({},d,{country:'KW',curriculum:'MOE',grade:p.g,subject:p.sid,semester:+sem||0,unit:unit||'',lesson:lesson||'',createdBy:ME.uid,updatedAt:serverTs()})}
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='bkc'){BK.ck=t.value;BK.unit='';BK._r=null;softRender()}
 else if(['bkS','bkD','bkU','bkCt'].includes(t.id)){BK[{bkS:'sem',bkD:'diff',bkU:'unit',bkCt:'country'}[t.id]]=t.value;render()}});
document.addEventListener('input',e=>{if(e.target.id==='bkQ'){BK.q=e.target.value;clearTimeout(BK._t);BK._t=setTimeout(()=>{render();const i=document.getElementById('bkQ');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length)}},250)}});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='bkAdd')bankForm();
 else if(a==='bkEdit')bankForm((BANK[BK.ck]||[]).find(x=>x.id===el.dataset.id));
 else if(a==='bkDel'){const id=el.dataset.id;if(V.confirm!=='q'+id){V.confirm='q'+id;render();return}V.confirm=null;try{await db.collection('content').doc(BK.ck).collection('bank').doc(id).delete();BANK[BK.ck]=BANK[BK.ck].filter(x=>x.id!==id);render();toast('تم الحذف')}catch(x){toast(errMsg(x))}}
 else if(a==='bkBulk'){const p=parseCk(BK.ck),C=contentG(p.g,p.sid);sheet(`<h2>استيراد أسئلة</h2><p class="muted" style="font-size:13px">سطر لكل سؤال: <span dir="auto">السؤال | خيار | خيار | … | رقم الصحيح | سهل/متوسط/صعب | تفسير</span></p><form id="bkB"><label for="bkt">الأسئلة</label><textarea id="bkt" rows="8" dir="auto" required placeholder="ما ناتج ٢+٢؟ | ٣ | ٤ | ٥ | 2 | سهل | جمع بسيط"></textarea>
  <label for="bku">ربطها بـ</label><select id="bku"><option value="">بدون ربط</option>${[1,2].flatMap(s=>C[s].map(u=>`<option value="${s}|${esc(u.id)}|">ف${s} · ${esc(u.title)}</option>`)).join('')}</select><div class="muted" id="bkerr" role="alert" style="margin-top:8px"></div><button class="btn primary" style="width:100%;margin-top:14px">استيراد</button></form>`)}
 else if(a==='bkCsv'){const rows=(BANK[BK.ck]||[]);downloadText('question-bank-'+BK.ck+'.csv','﻿'+[['السؤال','الخيارات','الصحيح','الصعوبة','الفصل','التفسير'],...rows.map(x=>[x.q,x.options.join(' | '),x.answer+1,DIFF[x.difficulty],x.semester,x.explain||''])].map(r=>r.map(csvCell).join(',')).join('\r\n'))}
 else if(a==='statsCsv'){downloadText('durusi-report-'+new Date().toISOString().slice(0,10)+'.csv',statsCsv(buildStats(ADM.users,ADM.progress,statsScope())))}
 else if(a==='statsPrint'){window.print()}});
document.addEventListener('submit',async e=>{const f=e.target;
 if(f.id==='bkF'){e.preventDefault();const g=id=>document.getElementById(id).value.trim();const opts=[0,1,2,3,4,5].map(i=>g('bo'+i)).filter(Boolean);const ans=+g('ba')-1;
  const d={q:g('bq'),options:opts,answer:ans,difficulty:g('bd'),explain:g('be')};const err=validQuestion(d);if(err){document.getElementById('bkerr').textContent=err+(ans>=opts.length?' (الصحيح يشير إلى خيار فارغ)':'');return}
  busyBtn(f,true);const id=V.bkEdit||bkNewId();try{await db.collection('content').doc(BK.ck).collection('bank').doc(id).set(bkDoc(d,g('bl')));BANK[BK.ck]=(BANK[BK.ck]||[]).filter(x=>x.id!==id).concat([Object.assign({id},d,bkDoc(d,g('bl')))]);closeSheet();render();toast('تم حفظ السؤال')}catch(x){document.getElementById('bkerr').textContent=errMsg(x);busyBtn(f,false)}}
 else if(f.id==='bkB'){e.preventDefault();const r=parseBulk(document.getElementById('bkt').value),loc=document.getElementById('bku').value;
  if(!r.ok.length){document.getElementById('bkerr').textContent=r.errors.length?`لا أسئلة صالحة. أول خطأ: سطر ${r.errors[0].line}: ${r.errors[0].msg}`:'لا أسئلة';return}
  busyBtn(f,true);try{for(let i=0;i<r.ok.length;i+=400){const b=db.batch();r.ok.slice(i,i+400).forEach(d=>b.set(db.collection('content').doc(BK.ck).collection('bank').doc(bkNewId()),bkDoc(d,loc)));await b.commit()}
   await loadBank(BK.ck,true);closeSheet();render();toast(`تم استيراد ${r.ok.length} سؤالًا${r.errors.length?` وتخطّي ${r.errors.length}`:''}`)}catch(x){document.getElementById('bkerr').textContent=errMsg(x);busyBtn(f,false)}}});

/* ================= وضع المنصة والاشتراكات المستقبلية =================
   FREE: كل الدروس مجانية لكل مسجّل (الإطلاق).  HYBRID: وحدات مجانية + وحدات بكود تفعيل (السلوك الحالي).
   PAID: مُجهّز في التصميم لكنه مُعطّل عمدًا (يتطلب نقل روابط الوحدات المجانية إلى مستندات محمية).
   الدفع الفعلي غير مفعّل: لا بطاقات ولا بوابة دفع. الأكواد هي طريقة التفعيل الوحيدة. */
const PAYMENTS_ENABLED=false;
async function loadPlatform(){
 if(!db)return;
 try{const [d,p]=await Promise.all([db.collection('settings').doc('platform').get(),db.collection('settings').doc('plans').get()]);
  if(d.exists&&['free','hybrid'].includes(d.data().mode)&&d.data().mode!==PLAT.mode){PLAT.mode=d.data().mode;for(const k in URLS_LOADED)delete URLS_LOADED[k]}
  PLAT.plans=(p.exists&&p.data().items)||[];softRender()}catch(e){}}
const MODES={free:['مجاني للجميع','كل الدروس مفتوحة لكل المسجّلين. هذا وضع الإطلاق.'],hybrid:['مجاني + مدفوع بكود','الوحدات المجانية مفتوحة، وباقي الوحدات تحتاج كود تفعيل.'],paid:['مدفوع بالكامل','مُجهّز مستقبلًا وغير قابل للتفعيل الآن.']};
function dashPlatform(){
 if(!isAdmin())return '';
 const plans=PLAT.plans||[];
 return `<div class="card"><b style="font-family:var(--display)">وضع المنصة</b><div class="muted" style="font-size:14px;margin:4px 0 10px">الوضع الحالي: <b>${MODES[PLAT.mode][0]}</b></div>
 ${['free','hybrid','paid'].map(m=>`<button class="item" data-act="platMode" data-v="${m}" ${m==='paid'?'disabled aria-disabled="true"':''} style="${m==='paid'?'opacity:.5':''}"><div class="t"><b>${MODES[m][0]}${PLAT.mode===m?' ✓':''}</b><small>${MODES[m][1]}</small></div></button>`).join('')}</div>
 <div class="card"><b style="font-family:var(--display)">خطط الاشتراك المستقبلية (بالدينار الكويتي)</b><div class="muted" style="font-size:14px;margin:4px 0 10px">للعرض والتخطيط فقط. الدفع الإلكتروني غير مفعّل ولا تُحفظ أي بيانات بطاقات.</div>
 ${plans.map((p,i)=>`<div class="item"><div class="t"><b>${esc(p.name)}</b><small>${(+p.price).toFixed(3)} د.ك · ${+p.months} شهر</small></div><button class="ghost" data-act="planDel" data-i="${i}">حذف</button></div>`).join('')||'<div class="muted">لا خطط بعد.</div>'}
 <form id="planF" class="fgrid" style="margin-top:10px"><div><label for="pn">الاسم</label><input id="pn" required maxlength="40"></div><div><label for="pp">السعر (KWD)</label><input id="pp" type="number" step="0.001" min="0" inputmode="decimal" required></div><div><label for="pm">المدة بالأشهر</label><input id="pm" type="number" min="1" max="24" value="4" required></div><div style="align-self:end"><button class="btn primary" style="width:100%">إضافة</button></div></form></div>`}
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='platMode'&&isAdmin()){const m=el.dataset.v;if(!['free','hybrid'].includes(m))return;
  try{await db.collection('settings').doc('platform').set({mode:m,paymentsEnabled:false,updatedBy:ME.uid,updatedAt:serverTs()});PLAT.mode=m;for(const k in URLS_LOADED)delete URLS_LOADED[k];render();toast('تم تغيير وضع المنصة')}catch(x){toast(errMsg(x))}}
 else if(a==='planDel'&&isAdmin()){const plans=(PLAT.plans||[]).filter((_,i)=>i!==+el.dataset.i);try{await db.collection('settings').doc('plans').set({items:plans,updatedAt:serverTs()});PLAT.plans=plans;render()}catch(x){toast(errMsg(x))}}});
document.addEventListener('submit',async e=>{if(e.target.id!=='planF')return;e.preventDefault();const g=id=>document.getElementById(id).value.trim();
 const p={name:g('pn').slice(0,40),price:Math.max(0,+g('pp')||0),months:Math.min(24,Math.max(1,+g('pm')||1))};const plans=(PLAT.plans||[]).concat([p]).slice(0,12);
 try{await db.collection('settings').doc('plans').set({items:plans,updatedAt:serverTs()});PLAT.plans=plans;render()}catch(x){toast(errMsg(x))}});

/* ================= استيراد الكتب الدراسية (نص → وحدات ودروس وفقرات) ================= */
function parseBook(text){
 const units=[];let U=null,L=null,para=[];
 const flush=()=>{if(para.length&&L){L.paras.push(para.join(' ').trim())}para=[]};
 const ensureU=()=>{if(!U){U={title:'الوحدة '+(units.length+1),lessons:[]};units.push(U)}};
 const ensureL=()=>{ensureU();if(!L){L={title:'مقدمة',paras:[]};U.lessons.push(L)}};
 const UN=/^\s*(?:#\s+|(?:الوحدة|الباب|Unit|Chapter)(?=[\s:.\-]|$)[\s:.\-]*)/i,LN=/^\s*(?:##\s+|(?:الدرس|Lesson)(?=[\s:.\-]|$)[\s:.\-]*)/i;
 String(text||'').replace(/\r/g,'').split('\n').forEach(raw=>{const line=raw.trim();
  if(!line){flush();return}
  if(/^\s*##\s+/.test(raw)||LN.test(raw)&&!/^\s*#\s+/.test(raw)){flush();ensureU();L={title:line.replace(/^#+\s*/,'').slice(0,100),paras:[]};U.lessons.push(L);return}
  if(/^\s*#\s+/.test(raw)||UN.test(raw)){flush();U={title:line.replace(/^#+\s*/,'').slice(0,100),lessons:[]};units.push(U);L=null;return}
  ensureL();para.push(line)});
 flush();return units.filter(u=>u.lessons.length)}
const BKI={ck:'',units:null,msg:''};
function bookToContent(units,stamp){
 return units.map((u,i)=>({id:`${BKI.sid||'x'}-b${stamp}-u${i}`,title:u.title,free:true,lessons:u.lessons.map((l,j)=>{const body=l.paras.join('\n\n').slice(0,20000);return{id:`${BKI.sid||'x'}-b${stamp}-u${i}-l${j}`,title:l.title,type:'text',dur:Math.max(1,Math.round(body.split(/\s+/).length/150))+' د',url:'',body}})}))}
function dashBooks(){
 const cks=staffCks();if(!cks.length)return '<div class="empty">لم يحدد لك المدير مواد بعد</div>';if(!cks.includes(BKI.ck))BKI.ck=cks.find(c=>c===ckeyG(S.grade,'math'))||cks.find(c=>parseCk(c).g===S.grade)||cks[0];
 if(!BKI.units)return `<div class="card"><b style="font-family:var(--display)">استيراد كتاب دراسي</b><div class="muted" style="font-size:14px;margin:4px 0 10px">الصق نص الكتاب أو اختر ملفًا نصيًا (.txt / .md). العناوين: «# الوحدة…» أو «الوحدة …» للوحدات، و«## …» أو «الدرس …» للدروس، وما عداها فقرات. تأكد أنك تملك حق استخدام المحتوى. ملفات PDF تُقرأ محليًا على جهازك (لا تُرفع لأي خادم)، والكتب المصوّرة تُقرأ بالـ OCR.</div>
 <label for="bik" style="margin-top:0">الصف والمادة</label><select id="bik">${cks.map(ck=>{const q=parseCk(ck);return `<option value="${ck}" ${ck===BKI.ck?'selected':''}>الصف ${q.g} · ${SUBJ[q.sid]?SUBJ[q.sid].name:q.sid}</option>`}).join('')}</select>
 <label for="bit">النص</label><textarea id="bit" rows="8" dir="auto" placeholder="# الوحدة الأولى&#10;## الدرس الأول&#10;الفقرة الأولى…"></textarea><div class="muted" id="bimsg" role="alert" style="margin-top:6px">${esc(BKI.msg)}</div>
 ${typeof pdfPanel==='function'?pdfPanel():''}
 <div class="actions"><label class="btn" for="bif" style="cursor:pointer">اختيار ملف</label><input id="bif" type="file" accept=".txt,.md,.pdf,text/plain,application/pdf" hidden><button class="btn primary" data-act="bookParse">تقسيم</button></div></div>`;
 const n=BKI.units.reduce((t,u)=>t+u.lessons.length,0);
 return `<div class="card"><b style="font-family:var(--display)">مراجعة التقسيم: ${BKI.units.length} وحدة · ${n} درسًا</b><div class="muted" style="font-size:13px">عدّل العناوين والفقرات ثم أضفها إلى الفصل الذي تختاره. تُضاف كوحدات جديدة ولا تحذف شيئًا موجودًا.</div>
 ${BKI.units.map((u,i)=>`<div class="card" style="margin-top:10px"><div class="row"><input data-bu="${i}" value="${esc(u.title)}" aria-label="عنوان الوحدة" dir="auto" style="flex:1"><button class="iconbtn" style="width:40px;height:40px" data-act="bookDelU" data-i="${i}" aria-label="حذف الوحدة">${ic('trash')}</button></div>
 ${u.lessons.map((l,j)=>`<div style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><div class="row"><input data-bl="${i}.${j}" value="${esc(l.title)}" aria-label="عنوان الدرس" dir="auto" style="flex:1"><button class="iconbtn" style="width:40px;height:40px" data-act="bookDelL" data-i="${i}" data-j="${j}" aria-label="حذف الدرس">${ic('trash')}</button></div>
 <textarea data-bp="${i}.${j}" rows="3" dir="auto" aria-label="فقرات الدرس">${esc(l.paras.join('\n\n'))}</textarea><div class="muted" style="font-size:12px">${l.paras.length} فقرة</div></div>`).join('')}</div>`).join('')}
 <label for="bis">إضافة إلى</label><select id="bis"><option value="1">الفصل الأول</option><option value="2">الفصل الثاني</option></select>
 <div class="actions"><button class="btn primary" data-act="bookCommit">إضافة للمحتوى</button><button class="btn" data-act="bookReset">إلغاء</button></div></div>`}
document.addEventListener('change',async e=>{const t=e.target;
 if(t.id==='bik'){BKI.ck=t.value}
 else if(t.id==='bif'&&t.files[0]){const f=t.files[0];t.value='';if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){BKI.ck=document.getElementById('bik').value;pdfOpen(f);return}if(f.size>2e6){BKI.msg='الملف كبير (الحد ٢ م.ب)';render();return}document.getElementById('bit').value=await f.text()}});
document.addEventListener('input',e=>{const t=e.target;if(!BKI.units)return;
 if(t.dataset.bu!==undefined)BKI.units[+t.dataset.bu].title=t.value;
 else if(t.dataset.bl){const [i,j]=t.dataset.bl.split('.').map(Number);BKI.units[i].lessons[j].title=t.value}
 else if(t.dataset.bp){const [i,j]=t.dataset.bp.split('.').map(Number);BKI.units[i].lessons[j].paras=t.value.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean)}});
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=el.dataset.act;
 if(a==='bookParse'){const txt=document.getElementById('bit').value;BKI.ck=document.getElementById('bik').value;const u=parseBook(txt);if(!u.length){BKI.msg='لم أجد محتوى. تأكد من النص.';render();return}BKI.msg='';BKI.units=u;render()}
 else if(a==='bookDelU'){BKI.units.splice(+el.dataset.i,1);if(!BKI.units.length)BKI.units=null;render()}
 else if(a==='bookDelL'){const u=BKI.units[+el.dataset.i];u.lessons.splice(+el.dataset.j,1);if(!u.lessons.length)BKI.units.splice(+el.dataset.i,1);if(!BKI.units.length)BKI.units=null;render()}
 else if(a==='bookReset'){BKI.units=null;render()}
 else if(a==='bookCommit'){const p=parseCk(BKI.ck);if(!(isAdmin()||(ME.subjects||[]).includes(BKI.ck))){toast('ليست لديك صلاحية لهذه المادة');return}
  const sem=+document.getElementById('bis').value;S.grade=p.g;BKI.sid=p.sid;const C=editable(p.sid);C[sem]=C[sem].concat(bookToContent(BKI.units,Date.now().toString(36)));
  el.disabled=true;await commit(p.sid,C);BKI.units=null;BKI.msg='';toast('أُضيف الكتاب إلى المحتوى');render()}});

/* ================= لوحة التحكم الموسّعة ================= */
const DASH_TABS_ADMIN=[['students','الطلاب'],['teachers','المعلمون'],['codes','الأكواد'],['bank','الأسئلة'],['books','الكتب'],['stats','إحصائيات'],['platform','المنصة'],['data','البيانات']];
const DASH_TABS_TEACHER=[['students','طلابي'],['mysubj','موادي'],['bank','الأسئلة'],['books','الكتب'],['stats','إحصائيات']];
function vDash(){
 if(!isStaff())return '';loadDash();
 const tabs=isAdmin()?DASH_TABS_ADMIN:DASH_TABS_TEACHER;if(!tabs.some(t=>t[0]===ADM.tab))ADM.tab='students';
 const needUsers=['students','teachers','codes','data','stats'].includes(ADM.tab);
 let body='';
 if(needUsers&&ADM.busy&&!ADM.users)body='<div class="spin" style="margin-top:40px"></div>';
 else body=({students:dashStudents,teachers:dashTeachers,codes:dashCodes,data:dashData,mysubj:dashMySubj,bank:dashBank,books:dashBooks,stats:dashStats,platform:dashPlatform}[ADM.tab]||dashStudents)();
 return `<div class="sec-head" style="margin-top:0"><div><h1 style="font-size:24px">${isAdmin()?'لوحة الإدارة':'لوحة المعلم'}</h1><div class="muted">${isAdmin()?'المستخدمون والمحتوى والأسئلة والإحصائيات والمنصة':'طلابك وموادك وأسئلتك'}</div></div><button class="iconbtn" data-act="dashRefresh" aria-label="تحديث">${ic('refresh')}</button></div>
 <div class="tabs scroll" role="tablist">${tabs.map(([k,n])=>`<button role="tab" aria-selected="${ADM.tab===k}" data-act="dtab" data-v="${k}">${n}</button>`).join('')}</div>${body}`}

/* رابط دعوة ولي الأمر: ?pc=الرمز — يُحفظ ويُفتح نموذج الربط بعد تسجيل دخول ولي الأمر */
try{const q=new URLSearchParams(location.search).get('pc');if(q&&normPCode(q)){sessionStorage.setItem('durusi_pc',q);history.replaceState(null,'',location.pathname)}}catch(e){}
function pcPending(){try{return sessionStorage.getItem('durusi_pc')||''}catch(e){return ''}}
const _vFamilyBase=vFamily;
vFamily=function(){const p=pcPending();if(p&&!V._pcShown&&FAM.links){V._pcShown=1;V.pendingPc=p;try{sessionStorage.removeItem('durusi_pc')}catch(e){}setTimeout(()=>document.querySelector('[data-act=famLink]')&&document.querySelector('[data-act=famLink]').click(),50)}return _vFamilyBase()};
