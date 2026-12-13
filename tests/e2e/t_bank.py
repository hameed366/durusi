import asyncio
from playwright.async_api import async_playwright
from gen import page
Q=lambda i,**k:dict({'q':f'سؤال {i}','options':['أ','ب','ج','د'],'answer':1,'difficulty':'easy','explain':f'تفسير {i}','country':'KW','curriculum':'MOE','grade':10,'subject':'math','semester':1,'unit':'math-s1-u0','lesson':'math-s1-u0-l0'},**k)
async def main():
    db={f'content/g10_math/bank/q{i}':Q(i,difficulty=['easy','medium','hard'][i%3]) for i in range(6)}
    async with async_playwright() as p:
        pg=await page(p,'student',db=db)
        await pg.evaluate("go('tests')");await pg.wait_for_timeout(500)
        print('math card:',await pg.evaluate("[...document.querySelectorAll('[data-act=qzCfg]')].find(b=>b.innerText.includes('الرياضيات')).innerText.replace(/\\n/g,' ')"))
        await pg.evaluate("[...document.querySelectorAll('[data-act=qzCfg]')].find(b=>b.dataset.s==='math').click()");await pg.wait_for_timeout(400)
        print('count msg:',await pg.evaluate("document.getElementById('qcc').textContent"))
        await pg.select_option('#qcd','easy');await pg.wait_for_timeout(200);print('easy:',await pg.evaluate("document.getElementById('qcc').textContent"))
        await pg.select_option('#qcd','');await pg.click('[data-act=qzStart]');await pg.wait_for_timeout(300)
        right=wrong=0
        for i in range(6):
            q=await pg.evaluate("V.qs.list[V.qs.i]")
            # answer correctly on even, wrong on odd
            idx=q['answer'] if i%2==0 else (q['answer']+1)%4
            await pg.click(f'[data-act=qzPick][data-i="{idx}"]');await pg.wait_for_timeout(100)
            fb=await pg.evaluate("document.querySelector('.fb').innerText.replace(/\\n/g,' ')");
            if i<2:print('  feedback',fb)
            await pg.click('[data-act=qzNext]');await pg.wait_for_timeout(100)
        print('result:',await pg.evaluate("document.querySelector('.sheet').innerText.replace(/\\n/g,' ').slice(0,200)"))
        print('log:',await pg.evaluate("JSON.stringify(S.practiceLog.slice(-1)[0])"))
        await pg.screenshot(path='q1.png')
        await pg.evaluate("closeSheet();V._bankRendered=0;go('tests')");await pg.wait_for_timeout(500)
        print('history rows:',await pg.evaluate("document.body.innerText.includes('3/6')"),' weak:',await pg.evaluate("document.body.innerText.includes('دروس تحتاج مراجعة')"))
        # lesson button
        await pg.evaluate("go('lesson',{subj:'math',lesson:'math-s1-u0-l0'})");await pg.wait_for_timeout(800)
        print('lesson quiz btn:',await pg.evaluate("!!document.querySelector('[data-act=qzLesson]')"))
        print('errors',pg.errs);await pg.b.close()
asyncio.run(main())
