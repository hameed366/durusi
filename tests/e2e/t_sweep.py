import asyncio,json,os
from playwright.async_api import async_playwright
from gen import page
from t_all import CONTENT,Q
async def main():
    C="CONTENT['g10_math']="+json.dumps(CONTENT);bad=[];n=0
    db={'content/g10_math/bank/q1':Q(1),'users/u1':{'name':'Student','email':'s1@x.com','grade':10,'role':'student','active':True},'progress/u1':{'done':{'10|math-s1-u0-l0':1},'pos':{},'practiceLog':[{'grade':10,'subject':'math','score':2,'total':4,'at':'2026-12-01'}]}}
    plan={'student':["go('home')","go('subjects')","go('tests')","go('library')","go('account')","go('schedule')","go('lesson',{subj:'math',lesson:'math-s1-u0-l0'})"],
     'parent':["go('family')","go('account')"],
     'admin':["go('dash');ADM.tab='students'","ADM.tab='codes';render()","ADM.tab='bank';render()","ADM.tab='books';render()","ADM.tab='stats';render()","ADM.tab='platform';render()","ADM.tab='teachers';render()"]}
    async with async_playwright() as p:
        for lang in [None,'en']:
          for w,h in ([(390,844),(768,1024)] if os.environ.get('E2E_QUICK') else [(320,640),(390,844),(768,1024),(1280,800)]):
            for role,steps in plan.items():
                pg=await page(p,role,w=w,h=h,db=db,lang=lang);await pg.evaluate(C)
                for s in steps:
                    await pg.evaluate(s);await pg.wait_for_timeout(250);n+=1
                    ov=await pg.evaluate("document.documentElement.scrollWidth-innerWidth")
                    if ov>1:bad.append((lang,w,role,s,ov,await pg.evaluate("(()=>{const o=[];document.querySelectorAll('#app *').forEach(e=>{const r=e.getBoundingClientRect();if(r.right>innerWidth+1||r.left<-1)o.push(e.tagName+'.'+e.className+':'+Math.round(r.right))});return o.slice(0,3)})()")))
                if pg.errs:bad.append((lang,w,role,'ERR',pg.errs[:2]))
                await pg.b.close()
    print('checked',n,'screens; issues:',len(bad))
    for b in bad[:25]:print(b)
asyncio.run(main())
