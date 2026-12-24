"""Test the served preview and the shell contract in Chromium, without publishing."""
import functools, http.server, os, threading, mimetypes, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
WEB=ROOT/'web'
OUT=Path(os.environ.get('QA_DIR',str(ROOT/'qa')))
OUT.mkdir(exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(WEB)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:%s/' % server.server_port
errors=[]
def check(page):
 page.on('pageerror', lambda e:errors.append(str(e)))
 page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
 page.set_default_timeout(4500)
def audit(page):
 if not os.getenv('AXE'):return
 page.route('**/qa-axe.js', lambda r:r.fulfill(path=os.getenv('AXE'),content_type='text/javascript'))
 page.add_script_tag(url='/qa-axe.js')
 print('axe',page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(x=>[x.id,x.nodes.slice(0,4).map(y=>y.target)])"""),flush=True)
def snap(page,name):
 page.screenshot(path=OUT/(name+'.png'),animations='disabled')
def button(page,name):
 page.locator('[data-do="'+name+'"]').first.click()
def test():
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROME') or None)
  page=browser.new_page(timezone_id='Asia/Kolkata')
  check(page)
  for width,height in [] if os.getenv('QUICK') else [(360,800),(390,844),(430,932),(768,1024),(1024,768),(1440,900),(1920,1080)]:
   page.set_viewport_size({'width':width,'height':height})
   page.goto(base)
   page.evaluate("document.fonts.ready")
   page.wait_for_selector('.flight .face')
   page.evaluate("document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).forEach(a=>a.finish())")
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert page.evaluate('window.scrollY===0')
   snap(page,'landing-'+str(width))
   page.evaluate("document.querySelector('#tour').scrollIntoView({behavior:'instant'})")
   page.wait_for_timeout(100)
   page.locator('#clear').click()
   frame=page.frames[1]
   frame.wait_for_selector('.search')
   assert frame.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.search').offsetWidth<=innerWidth")
   page.wait_for_timeout(100)
   snap(page,'tour-'+str(width))
   if width==1440:
    audit(page)
    page.locator('#clear').click()
    page.wait_for_timeout(650)
    rect=page.locator('#ice').bounding_box()
    page.mouse.move(rect['x']+rect['width']*.55,rect['y']+rect['height']*.38)
    page.wait_for_timeout(100)
    assert 'url' in page.locator('#ice').evaluate('e=>e.style.maskImage')
    snap(page,'frost')
    page.mouse.move(rect['x']+10,rect['y']+22,steps=24)
    page.mouse.move(rect['x']+600,rect['y']+90,steps=12)
    assert page.locator('.window.clear').count()
   page.goto(base+'guide/')
   page.evaluate('document.fonts.ready')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert page.locator('#protection').count()==1
   assert page.evaluate("""[...document.querySelectorAll('nav a')].every(a=>document.querySelector(a.hash))""")
   if width in (390,1440):snap(page,'guide-'+str(width))
   if width==1440:audit(page)
   assert (WEB/'README.md').read_bytes()==(ROOT/'README.md').read_bytes()
   print('passed',width,flush=True)
  page.set_viewport_size({'width':1440,'height':900})
  page.goto(base)
  page.wait_for_timeout(1300)
  page.locator('.flight .pip').click()
  assert page.evaluate("document.querySelector('.flight .pip svg').getAnimations().some(a=>a.playState==='running'&&a.effect.getTiming().duration===760)")
  for k in ['notes','spaces','timer','privacy','brief','pilot','memory','lens','split']:
   page.evaluate("(key)=>document.querySelector('[data-show='+key+']').click()",k)
   page.wait_for_timeout(150)
   assert page.frames[1].locator('.split article' if k=='split' else '#drawer h2').count()
   if k in ('pilot','memory','lens'):
    assert page.frames[1].locator('.labNav .selected').get_attribute('data-lab')==k
  page.evaluate('scrollTo({top:0,behavior:"instant"})')
  with page.expect_download() as data:
   page.locator('.cta').first.click()
  assert data.value.path().read_bytes()==(WEB/'Piplo-Setup.exe').read_bytes()
  page.locator('summary').first.click()
  assert page.locator('details[open]').count()
  page.goto(base+'app/')
  page.evaluate("localStorage.clear()");page.reload()
  page.wait_for_selector('.hello .face')
  snap(page,'browser')
  audit(page)
  button(page,'privacy')
  page.fill('#targetDomain','https://ads.doubleclick.net/banner')
  page.press('#targetDomain','Enter')
  page.get_by_text('Listed under doubleclick.net.',exact=False).wait_for()
  page.fill('#targetDomain','notdoubleclick.net')
  page.press('#targetDomain','Enter')
  page.get_by_text('No match for notdoubleclick.net',exact=False).wait_for()
  assert page.evaluate("performance.getEntriesByType('resource').every(r=>!r.name.includes('doubleclick.net'))")
  page.fill('#dirty','https://example.org/news?utm_source=x&section=1&section=2&gclid=abc#details')
  assert page.input_value('#clean')=='https://example.org/news?section=1&section=2#details'
  snap(page,'privacy')
  button(page,'brief')
  page.fill('[data-source="0"]','Local notes stay on your computer. Notes can be exported as text.')
  page.fill('[data-source="1"]','Shared notes require syncing. These notes have references.')
  button(page,'extract')
  assert '[2]' in page.inner_text('.result')
  snap(page,'research')
  button(page,'clipBrief')
  assert 'Shared terms' in page.input_value('#note')
  page.fill('#note','A note for this space')
  with page.expect_download() as data:button(page,'export')
  assert data.value.path().read_text()=='A note for this space'
  button(page,'spaces')
  page.fill('#create input','Fieldwork')
  page.press('#create input','Enter')
  button(page,'notes')
  assert page.input_value('#note')==''
  button(page,'spaces');button(page,'space')
  button(page,'notes')
  assert page.input_value('#note')=='A note for this space'
  page.reload()
  button(page,'notes');assert page.input_value('#note')=='A note for this space'
  snap(page,'notes')
  button(page,'dismiss');button(page,'tasks')
  page.fill('#task','Read a paper');page.press('#task','Enter')
  button(page,'done');assert page.locator('.done').count()==1
  button(page,'deleteTask')
  button(page,'timer');button(page,'startTimer');page.wait_for_timeout(2150)
  assert page.inner_text('#drawer .time')!='25:00'
  button(page,'reset')
  button(page,'split');button(page,'along')
  assert page.locator('article').count()==2
  snap(page,'split')
  page.keyboard.press('Control+w')
  assert page.locator('article').count()==1
  def mock_sources(tab):
   tab.route("https://api.mwmbl.org/**",lambda r:r.fulfill(json=[{"url":"https://example.org/field","title":[{"value":"<b>Birds of India</b>"}],"extract":[{"value":"A field guide to birds with habitat information and notes on migration."}]},{"url":"javascript:alert(1)","title":[{"value":"malicious"}]}],headers={'Access-Control-Allow-Origin':'*'}))
   tab.route("https://en.wikipedia.org/**",lambda r:r.fulfill(json={"query":{"pages":[{"index":1,"title":"Birds","extract":"Birds have feathers."}]}},headers={'Access-Control-Allow-Origin':'*'}))
  mock_sources(page)
  page.evaluate("state.engine='Google';delete state.searchVersion;save()")
  page.reload()
  page.wait_for_selector('.search')
  assert page.evaluate("state.engine==='Piplo'")
  page.evaluate("window.open=(url)=>window.opened=url")
  page.fill('.search input','a book about birds');page.press('.search input','Enter')
  page.wait_for_selector('.askResults')
  assert page.evaluate('!window.opened') and page.locator('.hit').count()==2
  assert page.input_value('#addr')=='a book about birds'
  assert page.locator('.hit b').count()==0 and '<b>' in page.locator('.hit').first.inner_text()
  page.fill('.askResults input','What about migration?')
  page.press('.askResults input','Enter')
  page.get_by_text('Closest source passage',exact=False).wait_for()
  snap(page,'search')
  page.click('[data-find=save]')
  assert 'https://example.org/field' in page.input_value('#note')
  button(page,'dismiss')
  page.locator('.hit button').first.click()
  assert page.evaluate('window.opened')=='https://example.org/field'
  page.keyboard.press('Control+d')
  button(page,'saved');assert page.locator('.entry').count()==1
  button(page,'history');assert page.locator('.entry').count()==1
  button(page,'clearHistory');page.keyboard.press('Escape')
  assert page.locator('.entry').count()==1
  button(page,'clearHistory');page.click('dialog [value=yes]')
  page.locator('.entry').first.wait_for(state='detached')
  assert not page.locator('.entry').count()
  page.keyboard.press('Control+w');page.keyboard.press('Control+Shift+t')
  assert page.input_value('#addr')=='a book about birds'
  assert page.get_by_text('Run this saved search',exact=False).count()==1
  page.keyboard.press('Control+t');button(page,'theme');snap(page,'night')
  for _ in range(7):
   page.keyboard.press('Control+t');page.keyboard.press('Control+w')
  assert page.evaluate("toUrl('javascript:alert(1)')===''&&toUrl('file:///tmp/test')===''&&toUrl('https://a:b@example.org')===''&&toUrl('example.org')==='https://example.org/'")
  print('passed tasks, note export and persistence, spaces, timer, search, shortcuts, downloads and dialog',flush=True)
  mobile=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
  check(mobile);mobile.goto(base)
  mobile.evaluate("document.querySelector('#tour').scrollIntoView({behavior:'instant'})")
  mobile.tap('#ice')
  mobile.frames[1].tap('[data-do=notes]')
  mobile.frames[1].fill('#note','Touch')
  assert mobile.frames[1].input_value('#note')=='Touch'
  mobile.emulate_media(reduced_motion='reduce')
  mobile.reload();mobile.wait_for_selector('.window.clear')
  assert mobile.evaluate("document.getAnimations().length===0")
  print('passed touch and reduced motion',flush=True)
  shell=browser.new_page()
  check(shell)
  def serve(route):
   path=WEB/'app'/route.request.url.split('.invalid/')[1].split('?')[0]
   route.fulfill(path=path,content_type=mimetypes.guess_type(path)[0])
  shell.route('https://piplo.invalid/**',serve)
  shell.add_init_script("window.events=[];window.chrome=window.chrome||{};window.chrome.webview={postMessage:m=>events.push(m),addEventListener:(k,f)=>window.reply=data=>f({data})}")
  shell.goto('https://piplo.invalid/index.html')
  mock_sources(shell)
  shell.fill('#addr','birds');shell.press('#addr','Enter')
  shell.wait_for_selector('.askResults')
  assert not shell.evaluate("events.some(e=>e.op==='navigate')")
  shell.evaluate("state.model='test'")
  shell.fill('.askResults input','What are these sources?')
  shell.press('.askResults input','Enter')
  assert shell.evaluate("events.at(-1).op==='searchAsk' && events.at(-1).excerpts.includes('feathers')")
  shell.evaluate("reply({type:'searchAnswer',ticket:events.at(-1).ticket,id:active().id,url:active().url,body:'Birds have feathers [2].'})")
  assert shell.locator('.answer button').inner_text()=='[2]'
  shell.fill('#addr','example.com');shell.press('#addr','Enter')
  assert shell.evaluate("events.some(e=>e.op==='navigate'&&e.url==='https://example.com/')&&events.some(e=>e.op==='bounds'&&e.w>400&&e.y>=30)")
  shell.evaluate("""reply({type:'loaded',id:active().id,url:active().url,title:'<b>Page</b>',back:true})""")
  assert shell.locator('.tab b').count()==0
  button(shell,'reader')
  shell.evaluate("reply({type:'article',ticket:events.at(-1).ticket,id:active().id,url:active().url,body:'Text for review. <b>No markup</b>'})")
  assert shell.locator('.prose b').count()==0 and shell.locator('.surface').count()==0
  button(shell,'fontUp')
  assert shell.locator('.prose.size3').count()
  snap(shell,'reader-controls')
  button(shell,'exitReader')
  assert shell.locator('.surface').count()==1
  button(shell,'brief');button(shell,'extract')
  assert shell.evaluate("events.at(-1).op==='brief'")
  shell.evaluate("reply({type:'extract',ticket:events.at(-1).ticket,id:active().id,url:active().url,body:'A pipit is a bird. An eagle is another bird.'})")
  assert 'pipit' in shell.inner_text('.result')
  button(shell,'split');button(shell,'along')
  shell.fill('#addr','example.net');shell.press('#addr','Enter')
  assert shell.locator('.surface').count()==2
  assert shell.evaluate("events.filter(e=>e.op==='bounds'&&e.on).slice(-2).every(e=>e.w>100&&e.w<600)")
  shell.evaluate("reply({type:'privacy',id:active().id,site:'example.net',count:2,enabled:true,domains:['test.invalid']})")
  button(shell,'privacy')
  assert shell.inner_text('.count')=='2'
  button(shell,'strict')
  assert shell.evaluate("events.some(e=>e.op==='filter'&&e.strict&&e.on)")
  shell.fill('#dirty','https://example.net/keep?utm_source=demo')
  shell.evaluate("reply({type:'privacy',id:active().id,site:'example.net',rules:103306,count:4,frames:1,enabled:true,strict:true,domains:['test.invalid']})")
  assert shell.inner_text('.count')=='4'
  assert shell.input_value('#clean')=='https://example.net/keep'
  assert shell.locator('[data-do=strict]').get_attribute('aria-pressed')=='true'
  button(shell,'toggleFilter')
  assert shell.evaluate("events.some(e=>e.op==='filter'&&!e.on&&e.url==='example.net')")
  button(shell,'private')
  assert shell.evaluate("events.some(e=>e.op==='private')")
  shell.evaluate("reply({type:'loaded',id:active().id,url:active().url,title:'Second'})")
  button(shell,'brief')
  shell.select_option('#peer',index=1);button(shell,'extract')
  assert shell.evaluate("!!events.at(-1).second")
  shell.evaluate("reply({type:'extract',ticket:events.at(-1).ticket,id:active().id,url:active().url,body:'First page.',other:'Second page.'})")
  assert 'Second page.' in shell.inner_text('.result') and shell.locator('[data-do=source]').count()==2
  button(shell,'dismiss')
  shell.evaluate("reply({type:'failed',id:active().id,reason:'DNS'})")
  button(shell,'retry')
  assert shell.locator('.surface').count()==2
  shell.evaluate("reply({type:'key',id:active().id,key:'w'})")
  assert shell.evaluate("events.some(e=>e.op==='close')")
  saved=shell.evaluate("localStorage.getItem('piplo-1')")
  shell.goto('https://piplo.invalid/index.html?private=1')
  button(shell,'notes')
  shell.fill('#note','Private only')
  assert shell.evaluate("localStorage.getItem('piplo-1')")==saved and shell.locator('.tab').count()==1
  print('passed simulated desktop message contract (no Windows runtime)',flush=True)
  fixture=browser.new_page()
  check(fixture)
  fixture.set_content('<article><h1>Read this</h1><p>Ordinary text</p><div class="ad-slot">Advert</div><p class="address">123 Main Street</p></article>')
  fixture.evaluate((WEB/'app/filters/strict.js').read_text())
  assert not fixture.is_visible('.ad-slot') and fixture.is_visible('.address')
  fixture.evaluate('''document.body.insertAdjacentHTML("beforeend",'<div data-ad-slot="inline">Later</div>')''')
  assert not fixture.is_visible('[data-ad-slot]')
  story=fixture.evaluate((WEB/'app/filters/reader.js').read_text())
  assert 'Advert' not in story and 'Ordinary text' in story
  print('passed DOM ad-slot rules, delayed slots, article extraction and privacy controls',flush=True)
  assert not errors,errors
  browser.close()
if __name__=='__main__':test()
