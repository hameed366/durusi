import asyncio,json,sys,os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
BASE='file://'+ROOT+'/'
BROWSER=os.environ.get('E2E_BROWSER','chromium');DEVICE=os.environ.get('E2E_DEVICE','')
from playwright.async_api import async_playwright
# usage helper imported by tests
async def page(p,role='student',w=390,h=800,extra_user=None,db=None,lang=None,accept=False,args=None):
    users={'student':({'uid':'u1','email':'s@x.com','emailVerified':True},{'name':'طالب','email':'s@x.com','grade':10,'role':'student','active':False}),
     'admin':({'uid':'a1','email':'admin@dev.test','emailVerified':True},{'name':'مدير','email':'admin@dev.test','grade':10,'role':'student','active':True}),
     'teacher':({'uid':'t1','email':'t@x.com','emailVerified':True},{'name':'معلم','email':'t@x.com','grade':10,'role':'teacher','active':True,'subjects':['g10_math']}),
     'parent':({'uid':'par1','email':'p@x.com','emailVerified':True},{'name':'ولي أمر','email':'p@x.com','grade':10,'role':'parent','active':False})}
    u,pr=users[role]
    b=await getattr(p,BROWSER).launch(args=(args or []) if BROWSER=='chromium' else [])
    ctxo=dict(p.devices[DEVICE]) if DEVICE else {'viewport':{'width':w,'height':h}}
    if accept: ctxo['accept_downloads']=True
    pg=await (await b.new_context(**ctxo)).new_page();pg.errs=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    async def f(r):
        x=r.request.url
        if 'gstatic.com/firebasejs' in x: await r.fulfill(body='',content_type='application/javascript');return
        if x.startswith(('file://','http://localhost','blob:','data:')): await r.continue_();return
        await r.abort()
    await pg.route('**/*',f)
    await pg.add_init_script('window.__MOCK='+json.dumps({'user':u,'profile':pr}))
    seed=''.join("DB[%s]=%s;"%(json.dumps(k),json.dumps(v)) for k,v in (db or {}).items())
    mock=open(''+__import__('os').path.join(__import__('os').path.dirname(__file__),'fb-mock.js')+'').read().replace("if(cfg.profile)","window.__DB=DB;"+seed+"if(cfg.profile)")
    await pg.add_init_script(mock)
    if lang: await pg.add_init_script("localStorage.setItem('durusi_lang','%s')"%lang)
    await pg.goto(BASE+'index.html');await pg.wait_for_timeout(600)
    pg.b=b;return pg
