import asyncio,json
from playwright.async_api import async_playwright
async def main():
    user={'uid':'u1','email':'s@x.com','emailVerified':True}
    prof={'name':'طالب','email':'s@x.com','grade':10,'role':'student','active':True}
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);pg=await b.new_page(viewport={'width':390,'height':800})
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        async def f(r):
            u=r.request.url
            if 'gstatic.com/firebasejs' in u: await r.fulfill(body='',content_type='application/javascript');return
            if u.startswith('file://'): await r.continue_();return
            await r.abort()
        await pg.route('**/*',f)
        await pg.add_init_script('window.__MOCK='+json.dumps({'user':user,'profile':prof}))
        await pg.add_init_script(open('/home/claude/work/mock/fb.js').read())
        await pg.goto('file:///home/claude/durusi/index.html');await pg.wait_for_timeout(500)
        await pg.evaluate("""()=>{const U='file:///home/claude/work/t.mp4';CONTENT['g10_math']={grade:10,sid:'math',s1:[{id:'u1',title:'وحدة',free:true,lessons:[{id:'l1',title:'درس أول',type:'video',dur:'30 ث',url:U},{id:'l2',title:'درس ثان',type:'video',dur:'30 ث',url:U}]}],s2:[]};go('lesson',{subj:'math',lesson:'l1'})}""")
        await pg.wait_for_timeout(1200)
        print('has vbar',await pg.evaluate("!!document.getElementById('vbar')"),'duration',await pg.evaluate("document.getElementById('vid').duration"))
        await pg.select_option('#vrate','1.5');print('rate',await pg.evaluate("document.getElementById('vid').playbackRate"))
        await pg.evaluate("document.getElementById('vid').currentTime=12");await pg.wait_for_timeout(300)
        await pg.click('[data-act=vseek][data-v="10"]');await pg.wait_for_timeout(300)
        print('after +10s',round(await pg.evaluate("document.getElementById('vid').currentTime")))
        await pg.evaluate("document.getElementById('vid').pause()");await pg.wait_for_timeout(300)
        print('saved pos',await pg.evaluate("JSON.stringify(S.pos)"))
        # leave and return -> resume
        await pg.evaluate("go('subject',{subj:'math'})");await pg.wait_for_timeout(300)
        await pg.evaluate("go('lesson',{subj:'math',lesson:'l1'})");await pg.wait_for_timeout(1200)
        print('resumed at',round(await pg.evaluate("document.getElementById('vid').currentTime")))
        # complete at 90%
        await pg.evaluate("S.autoNext=true;const v=document.getElementById('vid');v.currentTime=27.5;v.play()");await pg.wait_for_timeout(400)
        await pg.evaluate("document.getElementById('vid').pause()");await pg.wait_for_timeout(300)
        print('done flag',await pg.evaluate("JSON.stringify(S.done)"))
        # end -> auto next
        await pg.evaluate("document.getElementById('vid').currentTime=29.9;document.getElementById('vid').play()");await pg.wait_for_timeout(1500)
        print('after end lesson =',await pg.evaluate("V.lesson"))
        await pg.screenshot(path='v1.png')
        print('errors',errs);await b.close()
asyncio.run(main())
