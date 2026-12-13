(function(){
const DB={};const W={ts:()=>({toDate:()=>new Date(),seconds:1})};
const cfg=window.__MOCK||{};
function ref(path){return{path,id:path.split('/').pop(),
 get:async()=>snap(path),set:async(d,o)=>{DB[path]=o&&o.merge?Object.assign({},DB[path],d):d},update:async d=>{DB[path]=Object.assign({},DB[path],d)},delete:async()=>{delete DB[path]},
 onSnapshot:(cb)=>{setTimeout(()=>cb(snap(path)),0);return()=>{}},collection:n=>col(path+'/'+n)}}
function snap(p){const d=DB[p];return{exists:d!==undefined,id:p.split('/').pop(),data:()=>d,ref:ref(p)}}
function col(path,F){F=F||[];return{doc:id=>ref(path+'/'+(id||Math.random().toString(36).slice(2))),
 get:async()=>({docs:Object.keys(DB).filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(k=>snap(k)).filter(sn=>F.every(([f,o,v])=>(sn.data()||{})[f]===v)),forEach(f){this.docs.forEach(f)}}),
 orderBy:()=>col(path,F),limit:()=>col(path,F),where:(f,o,v)=>col(path,F.concat([[f,o,v]])),onSnapshot:(cb)=>{setTimeout(()=>cb({docs:[],forEach(){},docChanges:()=>[]}),0);return()=>{}}}}
const fs=()=>({collection:col,batch:()=>{const ops=[];return{set:(r,d,o)=>ops.push(()=>r.set(d,o)),update:(r,d)=>ops.push(()=>r.update(d)),delete:r=>ops.push(()=>r.delete()),commit:async()=>{ops.forEach(f=>f())}}},settings(){},enablePersistence:async()=>{}});
fs.FieldValue={serverTimestamp:W.ts};fs.Timestamp={fromDate:d=>({toDate:()=>d,toMillis:()=>+d}),fromMillis:m=>({toDate:()=>new Date(m),toMillis:()=>m})};
const user=cfg.user;let cbs=[];
const au=()=>({languageCode:'ar',currentUser:user,onAuthStateChanged:cb=>{setTimeout(()=>cb(user||null),0)},signOut:async()=>{}});
window.firebase={initializeApp(){},auth:au,firestore:fs};
if(cfg.profile)DB['users/'+user.uid]=cfg.profile;
if(user)user.reload=async()=>{};user&&(user.getIdTokenResult=async()=>({claims:{email_verified:true}}));user&&(user.getIdToken=async()=>'t');
})();
