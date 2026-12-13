import asyncio,json
from playwright.async_api import async_playwright
from gen import page
CONTENT={'grade':10,'sid':'math','s1':[{'id':'math-s1-u0','title':'وحدة أولى','free':True,'lessons':[{'id':'math-s1-u0-l0','title':'درس أول','type':'video','dur':'5','url':'','publishAt':''}]}],'s2':[]}
Q=lambda i,**k:dict({'q':f'سؤال {i}','options':['أ','ب','ج','د'],'answer':1,'difficulty':'easy','explain':'ت','country':'KW','curriculum':'MOE','grade':10,'subject':'math','semester':1,'unit':'math-s1-u0','lesson':'math-s1-u0-l0'},**k)
async def main():
    C="CONTENT['g10_math']="+json.dumps(CONTENT)
    async with async_playwright() as p:
        # --- student lesson quiz button
        db={'content/g10_math':CONTENT,'content/g10_math/bank/q1':Q(1),'content/g10_math/lessons/math-s1-u0-l0':{'url':''}}
        pg=await page(p,'student',db=db);await pg.evaluate(C)
        await pg.evaluate("go('lesson',{subj:'math',lesson:'math-s1-u0-l0'})");await pg.wait_for_timeout(900)
        print('lesson quiz btn:',await pg.evaluate("!!document.querySelector('[data-act=qzLesson]')"));await pg.b.close()
        # --- teacher
        db={'content/g10_math':CONTENT,'content/g10_math/bank/q1':Q(1),
            'users/u1':{'name':'طالب 1','email':'s1@x.com','grade':10,'role':'student','active':True},
            'progress/u1':{'done':{'10|math-s1-u0-l0':1,'10|arabic-s1-u0-l0':1},'pos':{'10|math-s1-u0-l9':30},'practiceLog':[{'grade':10,'subject':'math','score':2,'total':4,'at':'x'}],'updatedAt':None}}
        pg=await page(p,'teacher',db=db);await pg.evaluate(C);await pg.evaluate("window.__DB['progress/u1'].updatedAt={toMillis:()=>Date.now()}")
        await pg.evaluate("go('dash')");await pg.wait_for_timeout(700)
        print('teacher tabs:',await pg.evaluate("[...document.querySelectorAll('.tabs button')].map(b=>b.innerText).join(',')"))
        for t in ['bank','stats','books','students']:
            await pg.evaluate(f"ADM.tab='{t}';render()");await pg.wait_for_timeout(400)
            ov=await pg.evaluate("document.documentElement.scrollWidth>innerWidth+1")
            print(' tab',t,'overflow',ov,'text:',(await pg.evaluate("document.getElementById('app').innerText.replace(/\\n/g,' ').slice(0,170)")))
            if t=='stats':await pg.screenshot(path='stats.png')
        # stats scoped: teacher teaches only math => arabic lesson excluded
        print('scoped stats:',await pg.evaluate("JSON.stringify(buildStats(ADM.users,ADM.progress,statsScope()).rows.map(r=>[r.done,r.started,r.attempts,r.avg]))"))
        # bank add via form
        await pg.evaluate("ADM.tab='bank';render()");await pg.click('[data-act=bkAdd]')
        await pg.fill('#bq','ما ناتج ٣+٣؟');await pg.fill('#bo0','٥');await pg.fill('#bo1','٦');await pg.select_option('#ba','2');await pg.click('#bkF button')
        await pg.wait_for_timeout(400);print('bank after add:',await pg.evaluate("Object.keys(window.__DB).filter(k=>k.includes('/bank/')).length"))
        # invalid answer
        await pg.click('[data-act=bkAdd]');await pg.fill('#bq','x');await pg.fill('#bo0','a');await pg.fill('#bo1','b');await pg.select_option('#ba','4');await pg.click('#bkF button');await pg.wait_for_timeout(200)
        print('invalid msg:',await pg.evaluate("document.getElementById('bkerr').textContent"))
        # bulk
        await pg.evaluate("closeSheet()");await pg.click('[data-act=bkBulk]')
        await pg.fill('#bkt','س1 | أ | ب | ج | 2 | سهل | تفسير\nسطر خاطئ\nس2 | أ | ب | 1 | صعب');await pg.click('#bkB button');await pg.wait_for_timeout(500)
        print('bank after bulk:',await pg.evaluate("Object.keys(window.__DB).filter(k=>k.includes('/bank/')).length"))
        # books
        await pg.evaluate("closeSheet();ADM.tab='books';render()")
        await pg.fill('#bit','# الوحدة الأولى\n## الدرس الأول\nفقرة ١ سطر أ\nسطر ب\n\nفقرة ٢\n## الدرس الثاني\nنص\n# الوحدة الثانية\nمقدمة بلا درس');await pg.click('[data-act=bookParse]');await pg.wait_for_timeout(300)
        print('book review:',await pg.evaluate("document.querySelector('.card b').innerText"))
        await pg.fill('[data-bl="0.0"]','عنوان معدّل');await pg.click('[data-act=bookCommit]');await pg.wait_for_timeout(700)
        print('content units now:',await pg.evaluate("JSON.stringify(window.__DB['content/g10_math'].s1.map(u=>[u.title,u.lessons.map(l=>l.title+':'+l.type)]))"))
        print('errors',pg.errs);await pg.b.close()
        # --- admin platform
        pg=await page(p,'admin',db={'content/g10_math':CONTENT})
        await pg.evaluate("go('dash');ADM.tab='platform';render()");await pg.wait_for_timeout(500)
        print('admin tabs:',await pg.evaluate("[...document.querySelectorAll('.tabs button')].map(b=>b.innerText).join(',')"))
        await pg.click('[data-act=platMode][data-v=free]');await pg.wait_for_timeout(300)
        print('mode saved:',await pg.evaluate("JSON.stringify(window.__DB['settings/platform'])"),'PLAT',await pg.evaluate("PLAT.mode"),'paid disabled:',await pg.evaluate("document.querySelector('[data-v=paid]').disabled"))
        await pg.fill('#pn','فصل');await pg.fill('#pp','12.5');await pg.click('#planF button');await pg.wait_for_timeout(300)
        print('plans:',await pg.evaluate("JSON.stringify(window.__DB['settings/plans'])"))
        await pg.screenshot(path='plat.png');print('errors',pg.errs);await pg.b.close()
        # --- parent flow
        db={'users/u1':{'name':'ابني','email':'s@x.com','grade':10,'role':'student','active':False},
            'progress/u1':{'done':{'10|math-s1-u0-l0':1},'pos':{'10|math-s1-u0-l7':20},'practiceLog':[{'grade':10,'subject':'math','score':3,'total':4,'at':'2026-12-01'}]},
            'parentCodes/u1.ABCD2345':{'studentUid':'u1','used':False,'usedBy':None,'expires':{'toDate':'x'}},'content/g10_math':CONTENT}
        pg=await page(p,'parent',db=db);await pg.evaluate(C)
        await pg.evaluate("window.__DB['parentCodes/u1.ABCD2345'].expires={toDate:()=>new Date(Date.now()+3600e3)}")
        print('parent view:',await pg.evaluate("V.view"),'nav:',await pg.evaluate("[...document.querySelectorAll('#nav button')].map(b=>b.innerText.trim()).join(',')"))
        await pg.click('[data-act=famLink]');await pg.fill('#fc','u1.ABCD2345');await pg.click('#famF button');await pg.wait_for_timeout(900)
        print('link doc:',await pg.evaluate("JSON.stringify(Object.keys(window.__DB).filter(k=>k.startsWith('links/')))"),'code used:',await pg.evaluate("window.__DB['parentCodes/u1.ABCD2345'].used"))
        print('report:',await pg.evaluate("document.getElementById('app').innerText.replace(/\\n/g,' ').slice(0,260)"))
        await pg.screenshot(path='fam.png')
        await pg.fill('#fc','ZZZZZZZZ') if False else None
        print('errors',pg.errs);await pg.b.close()
        # --- student generates code
        pg=await page(p,'student',db={'content/g10_math':CONTENT});await pg.evaluate(C)
        await pg.evaluate("go('account')");await pg.wait_for_timeout(300);await pg.click('[data-act=pcGen]');await pg.wait_for_timeout(300)
        print('gen code:',await pg.evaluate("Object.keys(window.__DB).filter(k=>k.startsWith('parentCodes/')).map(k=>k.split('/')[1]+' '+JSON.stringify(window.__DB[k].studentUid))"))
        print('errors',pg.errs);await pg.b.close()
if __name__=="__main__": asyncio.run(main())
