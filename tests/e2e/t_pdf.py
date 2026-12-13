import asyncio,json,sys
import gen
from playwright.async_api import async_playwright
from t_all import CONTENT
gen.BASE='http://localhost:8765/'
async def run(pdf,label,expect_ocr):
    async with async_playwright() as p:
        pg=await gen.page(p,'admin',db={'content/g10_math':CONTENT})
        await pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://localhost') or r.request.url.startswith('blob:') or r.request.url.startswith('data:') else r.abort())
        pg.on('console',lambda m:print('   console:',m.text[:140]) if m.type in('error',) else None)
        await pg.evaluate("CONTENT['g10_math']="+json.dumps(CONTENT))
        await pg.evaluate("go('dash');ADM.tab='books';render()");await pg.wait_for_timeout(500)
        await pg.set_input_files('#bif',pdf);await pg.wait_for_timeout(3500)
        print(label,'panel:',await pg.evaluate("BKP.n+' pages, thumbs:'+Object.keys(BKP.thumbs).length+', doc:'+!!BKP.doc"),'msg:',await pg.evaluate("BKI.msg"))
        await pg.screenshot(path=f'pdf_{label}.png')
        await pg.click('[data-act=pdfExtract]')
        for _ in range(120):
            await pg.wait_for_timeout(1000)
            if not await pg.evaluate("BKP.busy"):break
        txt=await pg.evaluate("document.getElementById('bit').value")
        print(label,'msg:',await pg.evaluate("BKI.msg"),'| ocr pages:',await pg.evaluate("Object.keys(BKP.ocrd).join(',')"))
        print('--- extracted ---');print(txt[:700]);print('-----------')
        await pg.click('[data-act=bookParse]');await pg.wait_for_timeout(300)
        print('tree:',await pg.evaluate("JSON.stringify(BKI.units&&BKI.units.map(u=>[u.title,u.lessons.map(l=>l.title+' ('+l.paras.length+')')]))"))
        print('errors',pg.errs);await pg.b.close()
which=sys.argv[1]
import os
FX=os.path.join(os.path.dirname(os.path.abspath(__file__)),'fixtures')
asyncio.run(run(os.path.join(FX,'book_text.pdf' if which=='text' else 'book_scan.pdf'),which,which!='text'))
