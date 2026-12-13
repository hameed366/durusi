import asyncio,json,gen
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        pg=await gen.page(p,'student',accept=True)
        await pg.evaluate("""()=>{CONTENT['g10_math']={grade:10,sid:'math',s1:[{id:'u1',title:'وحدة',free:true,lessons:[{id:'l1',title:'مجدول',type:'video',dur:'5',url:'https://youtu.be/abcdefghijk',publishAt:new Date(Date.now()+86400000).toISOString()},{id:'l2',title:'منشور',type:'video',dur:'5',url:'https://youtu.be/abcdefghijk',publishAt:new Date(Date.now()-86400000).toISOString()}]}],s2:[]};go('lesson',{subj:'math',lesson:'l1'})}""")
        await pg.wait_for_timeout(500)
        print('scheduled student sees iframe?',await pg.evaluate("!!document.querySelector('iframe')"),'| msg',await pg.evaluate("document.querySelector('.player').innerText.replace(/\\n/g,' ')"))
        await pg.evaluate("go('lesson',{subj:'math',lesson:'l2'})");await pg.wait_for_timeout(500)
        print('published iframe?',await pg.evaluate("!!document.querySelector('iframe')"))
        # staff sees it
        await pg.evaluate("ME.role='teacher';go('lesson',{subj:'math',lesson:'l1'})");await pg.wait_for_timeout(400)
        print('admin iframe?',await pg.evaluate("!!document.querySelector('iframe')"))
        await pg.evaluate("ME.role='student';S.done['10|l9']=1;S.marks['10|l8']=1;S.pos['10|l7']=33;go('account')");await pg.wait_for_timeout(400)
        async with pg.expect_download() as d: await pg.click('[data-act=sbExport]')
        dl=await d.value;await dl.save_as('bk.json');print('exported',open('bk.json').read()[:120])
        await pg.evaluate("S.done={};S.marks={};S.pos={}");
        await pg.set_input_files('#sbFile','bk.json');await pg.wait_for_timeout(500)
        print('restored',await pg.evaluate("JSON.stringify([S.done,S.marks,S.pos])"))
        open('bad.json','w').write('{"app":"x"}');await pg.set_input_files('#sbFile','bad.json');await pg.wait_for_timeout(300)
        await pg.evaluate("S.done={};S.marks={}")
        import json as J
        d=J.load(open('bk.json'));d['owner']='someone-else';open('other.json','w').write(J.dumps(d))
        await pg.set_input_files('#sbFile','other.json');await pg.wait_for_timeout(300)
        print('other-account msg:',await pg.evaluate("document.getElementById('sbMsg').textContent"),'| done after:',await pg.evaluate("JSON.stringify(S.done)"))
        d=J.load(open('bk.json'));d['done']['10|hack']=1;open('tamper.json','w').write(J.dumps(d))
        await pg.set_input_files('#sbFile','tamper.json');await pg.wait_for_timeout(300)
        print('tampered msg:',await pg.evaluate("document.getElementById('sbMsg').textContent"),'| done after:',await pg.evaluate("JSON.stringify(S.done)"))
        print('bad msg:',await pg.evaluate("document.getElementById('sbMsg').textContent"))
        print('errors',pg.errs);await pg.b.close()
asyncio.run(main())
