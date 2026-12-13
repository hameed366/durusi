import asyncio,json,gen
from playwright.async_api import async_playwright
async def main():
    import os,subprocess,tempfile
    mp4=os.path.join(tempfile.mkdtemp(),'t.mp4')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i','testsrc=duration=30:size=640x360:rate=15','-f','lavfi','-i','sine=frequency=440:duration=30','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-c:a','aac','-shortest',mp4],check=True)
    async with async_playwright() as p:
        pg=await gen.page(p,'student',args=['--autoplay-policy=no-user-gesture-required'])
        await pg.evaluate("""MP4=>{const U='file://'+MP4;CONTENT['g10_math']={grade:10,sid:'math',s1:[{id:'u1',title:'وحدة',free:true,lessons:[{id:'l1',title:'درس أول',type:'video',dur:'30 ث',url:U},{id:'l2',title:'درس ثان',type:'video',dur:'30 ث',url:U}]}],s2:[]};go('lesson',{subj:'math',lesson:'l1'})}""",mp4)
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
        print('errors',pg.errs);await pg.b.close()
asyncio.run(main())
