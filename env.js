/* اختيار بيئة Firebase حسب العنوان. لا توجد أسرار هنا: مفاتيح الويب علنية بطبيعتها والحماية في قواعد Firestore.
   القاعدة الأمنية: لا تنزلق بيئة المعاينة أو التطوير إلى مشروع الإنتاج أبداً. */
window.DUROSI_ENVS={
 prod:{name:'prod',label:'',adminEmail:'aboabd366@gmail.com',siteUrl:'https://hameed366.github.io/durusi/',
  firebase:{apiKey:"AIzaSyCB7sxDa-QwEiOOL-4SyOBYLRuRHJzzkdU",authDomain:"durusi-8ad89.firebaseapp.com",projectId:"durusi-8ad89",storageBucket:"durusi-8ad89.firebasestorage.app",messagingSenderId:"248966453604",appId:"1:248966453604:web:0257f1985a16c3ad2dc271"}},
 /* يُملأ من إعداد مشروع durusi-preview بعد إنشائه. ما دام apiKey فارغاً تظهر شاشة «المعاينة غير مهيأة». */
 preview:{name:'preview',label:'معاينة',adminEmail:'aboabd366+preview@gmail.com',siteUrl:'https://durusi-preview.web.app/',
  firebase:{apiKey:"",authDomain:"",projectId:"",storageBucket:"",messagingSenderId:"",appId:""}},
 dev:{name:'dev',label:'تطوير',adminEmail:'admin@dev.test',siteUrl:'http://localhost:5000/',emulator:true,
  firebase:{apiKey:"demo",authDomain:"localhost",projectId:"demo-durusi"}}
};
window.DUROSI_ENV=(function(){
 const E=window.DUROSI_ENVS,h=location.hostname,q=new URLSearchParams(location.search).get('env');
 if(h==='hameed366.github.io')return E.prod;           /* الموقع الأصلي: إنتاج دائماً، ولا يقبل ?env */
 if(h==='localhost'||h==='127.0.0.1'||h===''||h.endsWith('.localhost'))return q==='preview'?E.preview:E.dev;
 if(/preview/.test(h)||h.endsWith('.web.app')||h.endsWith('.firebaseapp.com'))return E.preview;
 return E.dev;                                            /* أي نطاق مجهول: تطوير (بدون بيانات حقيقية) */
})();
