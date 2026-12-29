import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const failures=[]
const app=pathToFileURL(resolve('.lab/展厅.html')).href
async function pageFor(reducedMotion,width,height){
 const pg=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion})
 pg.on('pageerror',e=>failures.push(e.message))
 pg.on('console',m=>{if(m.type()==='error')failures.push(m.text())})
 pg.setDefaultTimeout(7400)
 return pg
}
try{
 const mobile=await pageFor('reduce',320,700)
 await mobile.goto(app+'#film')
 const button=mobile.locator('#partAction')
 const option=key=>mobile.locator('[data-option='+key+']')
 const read=()=>button.textContent()
 const fits=async()=>assert.ok(await mobile.locator('#extra button,#partAction').evaluateAll(els=>els.every(el=>{
   const r=el.getBoundingClientRect()
   return r.left>=0&&r.right<=innerWidth&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===el
 })))
 await fits()
 await option('pressureView').tap()
 await option('fullBack').tap()
 await option('gateView').tap()
 await option('loadDemo').tap()
 await mobile.getByRole('button',{name:'下仓装新卷'}).waitFor()
 await option('loadDemo').tap()
 assert.equal(await option('loadDemo').textContent(),'继续演示')
 for(const text of ['下仓装新卷','穿入背纸','摇至红点','合上后盖','锁紧后盖','顺转过片','逆转复位','折回摇柄']){
   assert.equal(await read(),text)
   await fits()
   if(text==='顺转过片')assert.equal(await mobile.locator('#number').textContent(),'00')
   await button.tap()
 }
 assert.equal(await read(),'去上弦')
 assert.equal(await mobile.locator('#number').textContent(),'01')
 await mobile.close()
 const desktop=await pageFor('no-preference',1280,810)
 // Sample once per displayed frame so a label that never reached the
 // screen cannot pass the test just because a DOM mutation occurred.
 await desktop.addInitScript(()=>{
   window.filmPrompts=[]
   const tick=()=>{
     const btn=document.getElementById('partAction')
     if(btn&&btn.getClientRects().length&&btn.textContent!==window.filmPrompts.at(-1)?.label)
       window.filmPrompts.push({label:btn.textContent,at:performance.now()})
     requestAnimationFrame(tick)
   }
   requestAnimationFrame(tick)
 })
 await desktop.goto(app+'#film-demo')
 const action=desktop.locator('#partAction')
 await desktop.getByRole('button',{name:'摇至红点'}).waitFor({timeout:17000})
 await desktop.getByRole('button',{name:'锁紧后盖'}).waitFor({timeout:11000})
 assert.equal(await desktop.locator('#number').textContent(),'00')
 await desktop.getByRole('button',{name:'重播上卷'}).waitFor({timeout:16000})
 const prompts=await desktop.evaluate(()=>window.filmPrompts)
 const lock=prompts.findIndex(p=>p.label==='锁紧后盖')
 assert.ok(lock>0&&prompts[lock-1].label==='合上后盖',JSON.stringify(prompts))
 const visibleMs=prompts[lock+1]?.at-prompts[lock].at
 assert.ok(visibleMs>=1000,'Lock instruction lasted '+visibleMs+' ms')
 console.log('Lock prompt visible for',Math.round(visibleMs),'ms')
 assert.equal(await action.textContent(),'去上弦')
 assert.equal(await desktop.locator('#number').textContent(),'01')
 await desktop.locator('[data-option=replayFilm]').click()
 await desktop.locator('[data-option=loadDemo]').click()
 await desktop.getByRole('button',{name:'空轴移上仓'}).waitFor()
 assert.equal(await desktop.locator('#number').textContent(),'00')
 assert.deepEqual(failures,[])
 console.log('120 film OK: touch, manual takeover, guide, frame 1, independent shutter and replay.')
}finally{await browser.close()}
