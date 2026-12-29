// Public entry, without any debug hooks. The desktop clicks below are
// physical hits on the lens rings, lever, crank, hood and focusing knob.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const wk=process.env.USE_WEBKIT==='1'
const mobile=wk||process.env.MOBILE==='1'
const url=new URL(process.env.C3_URL||pathToFileURL(resolve(process.env.C3_PAGE||'展厅.html')))
url.searchParams.set('lang','zh')
const dest=process.env.C3_PROOFS
const browser=wk?await webkit.launch():await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
 const p=await browser.newPage({hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',
   deviceScaleFactor:mobile?2:1,viewport:mobile?{width:390,height:844}:{width:1420,height:920}})
 if(dest)await mkdir(dest,{recursive:true})
 const errors=[]
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,105))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
 p.on('request',r=>{
   if(!/^(file:|blob:|data:)/.test(r.url())&&new URL(r.url()).origin!==url.origin)errors.push('Unexpected external resource')
 })
 const at=s=>p.locator(s)
 const text=s=>at(s).textContent()
 const value=s=>at(s).inputValue()
 const click=async s=>{await at(s)[mobile?'tap':'click']()}
 const draw=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const photo=async title=>{if(dest){await draw();await p.screenshot({path:join(dest,title+'.png')})}}
 const ready=async mode=>{await at('body[data-page="'+mode+'"]:not(.preparing)').waitFor();await draw()}
 const tool=async key=>{
   const b='#operate button[data-trigger="'+key+'"]:visible'
   assert.ok(await at(b).count(),'Expected '+key+' in '+await at('#operate').innerText())
   await click(b)
 }
 const choose=async shot=>{await click('[data-shot='+shot+']');await draw()}
 const press=async(x,y,label,stroke=[])=>{
   await p.mouse.move(x,y)
   assert.equal(await at('#hit').isVisible(),true,label)
   assert.match(await text('#hit'),label)
   await p.mouse.down()
   for(const pos of stroke)await p.mouse.move(...pos)
   await p.mouse.up()
   await draw()
 }
 const setLanguage=async(key)=>{
   await at('#languageSelect').selectOption(key)
   assert.equal(await p.locator('html').getAttribute('lang'),key==='zh'?'zh-CN':key)
   await draw()
   await photo('lang-'+key)
   const bounds=await p.evaluate(()=>{
     const vw=innerWidth,page=document.documentElement.scrollWidth
     if(page<=vw)return
     return {vw,page,overflow:[...document.querySelectorAll('body *')].map(n=>{
        const r=n.getBoundingClientRect()
        return r.right>vw+.5?[n.id||n.className||n.localName,Math.round(r.right)]:null
     }).filter(Boolean).slice(0,25)}
   })
   assert.equal(bounds,undefined,JSON.stringify(bounds))
 }
 const finder=async()=>{
   await click('#shootRoll')
   await ready('shoot')
   await at('#sceneLoading').waitFor({state:'hidden'})
   assert.ok(await at('#screen').isVisible())
 }
 await p.goto(url.href)
 await ready('show')
 assert.equal(await at('#primary button').count(),3)
 assert.equal(await at('#partAudit,#dock,#macro,#explode,#lighting').count(),0)
 assert.equal(await at('#viewport canvas').count(),1)
 await photo('camera')
 // The same hand actions are available as larger mobile targets.
 if(mobile){
   await choose('hood')
   await tool('hood')
 }else{
   await press(589,144,/取景罩/)
   await choose('hood')
 }
 await at('#showExtra[data-trigger=magnifier]').waitFor()
 await photo('hood')
 await tool('magnifier')
 assert.match(await text('#showExtra'),/收起/)
 await tool('magnifier')
 await tool('hood')
 await choose('crank')
 if(mobile)await tool('wind')
 else await press(616,495,/摇柄/)
 assert.equal(await text('#partAction'),'顺转过片')
 for(const expected of ['逆转复位','折回摇柄','下拨上弦']){
   await tool('wind')
   assert.equal(await text('#partAction'),expected)
 }
 if(!mobile)await press(832,711,/调焦轮/,[[839,695],[857,689],[878,694],[893,703],[898,721]])
 await finder()
 if(!mobile)assert.ok(Number(await value('#focus'))>65,'wheel position survived navigation')
 assert.equal(await text('#number'),'01')
 await click('#fire')
 assert.equal(await text('#photoCount'),'00','no exposure before cocking')
 await click('#exhibit')
 await choose('glass')
 await tool('seeExposure')
 if(mobile){
   await tool('aperture');await tool('speed')
   await choose('glass');await tool('cock')
 }else{
   await p.setViewportSize({width:1366,height:868});await draw()
   await press(636,417,/调光圈/,[[636,454],[636,492]])
   await press(709,414,/调快门速度/,[[710,365],[710,325]])
   await press(704,354,/上弦拨杆/,[[705,462],[710,590],[726,763]])
 }
 await finder()
 assert.equal(await value('#speed'),'500')
 assert.equal(await value('#aperture'),'8')
 assert.equal(await text('#cock span'),'已上弦')
 await click('#exhibit')
 await tool('fire')
 await tool('gallery')
 assert.equal(await at('#rolls figure').count(),1)
 await click('#rolls figure button')
 await at('#slide').waitFor()
 await p.evaluate(()=>{location.hash='rear'})
 await at('#slide').waitFor({state:'hidden'})
 await at('#gallery').waitFor({state:'hidden'})
 await ready('show')
 assert.equal(await at('[data-shot=rear]').getAttribute('aria-pressed'),'true')
 await choose('rear')
 assert.equal(await at('#operate [data-trigger=latch]:visible').count(),0,'live roll protected')
 await tool('lesson')
 await ready('learn')
 assert.match(await at('#lesson').getAttribute('data-step'),/load-1/)
 await photo('guide')
 await click('#lessonGo')
 await at('#lesson[data-step="load-2"]').waitFor()
 await click('#lessonGo')
 await at('#lesson[data-step="load-3"]').waitFor()
 await photo('loading')
 await click('#atlas')
 assert.equal(await at('#partList option').count(),31)
 await at('#partList').selectOption('24')
 assert.match(await at('#sourcePage').getAttribute('href'),/mamiya_c3\.pdf#page=/)
 await click('#leaveAtlas')
 await finder()
 assert.equal(await text('#photoCount'),'01')
 assert.equal(await text('#number'),'01')
 assert.equal(await value('#speed'),'500')
 await setLanguage('en')
 await click('#exhibit')
 await choose('glass')
 await tool('seeMount')
 // Retract -> UNLOCK -> safety -> catch -> entire pair -> replacement.
 for(const key of ['focus','unlock','safety','catch','lift','swap','catch','unlock']){
   const actual=await at('#partAction').getAttribute('data-trigger')
   if(key==='focus'&&actual==='unlock')continue
   assert.equal(actual,key)
   assert.doesNotMatch(await at('#operate').innerText(),/[一-龥]/)
   await tool(key)
   if(key==='lift')await photo('pair')
 }
 await setLanguage('ja')
 await finder()
 assert.match(await text('#lensName'),/105 mm/)
 assert.equal(await text('#photoCount'),'01')
 await setLanguage('zh')
 await click('#wind')
 assert.equal(await text('#number'),'02')
 assert.equal(await text('#photoCount'),'01')
 assert.deepEqual(errors,[])
 console.log('PASS',mobile?'touch':'pointer','· direct controls, advance, shutter, roll guard, guide, 31 parts, language and 105 mm pair')
}finally{await browser.close()}
