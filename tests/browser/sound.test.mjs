// Browser smoke test. Inspect the buffers handed to the real audio device,
// including gapless offsets. No instrumentation is shipped with the site.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {cues} from '../../src/audio/cues.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const wk=process.env.USE_WEBKIT==='1'
const url=new URL(process.env.C3_URL||pathToFileURL(resolve('展厅.html')))
url.searchParams.set('lang','zh')
const browser=wk?await webkit.launch():await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
 const p=await browser.newPage({viewport:wk?{width:390,height:844}:{width:1366,height:868},hasTouch:wk,isMobile:wk})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,100))})
 await p.addInitScript(marks=>{
   window.notes=[];window.stages=[]
   // A previous visit must not override the silent opening.
   try{localStorage.setItem('mamiya.c3.muted','0')}catch{}
   const decode=AudioContext.prototype.decodeAudioData
   AudioContext.prototype.decodeAudioData=function(...args){
     const result=decode.apply(this,args)
     result.then(buffer=>{if(buffer.duration>20)window.soundReady=true})
     return result
   }
   const a=AudioBufferSourceNode.prototype
   const start=a.start
   a.start=function(t,offset,...rest){
     const v=start.call(this,t,offset,...rest)
     if(this.buffer.duration<20)return v
     const [name,[left,len]]=Object.entries(marks).find(([, [l,d]])=>offset>=l&&offset<l+d)||['?', [0,0]]
     const b=this.buffer,data=b.getChannelData(0)
     let peak=0
     for(let i=Math.ceil(left*b.sampleRate);i<(left+len)*b.sampleRate;i++)peak=Math.max(peak,Math.abs(data[i]))
     notes.push([name,+peak.toFixed(3),this.context.state])
     return v
   }
   new MutationObserver(()=>{
     const n=document.getElementById('opening')
     if(n&&stages.at(-1)!==(n.dataset.stage||'1'))stages.push(n.dataset.stage||'1')
   }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-stage']})
 },cues)
 const q=s=>p.locator(s),click=s=>q(s)[wk?'tap':'click']()
 const seen=()=>p.evaluate(()=>window.notes.map(x=>x[0]))
 p.setDefaultTimeout(35000)
 await p.goto(url.href,{waitUntil:'domcontentloaded'})
 if(process.env.PROGRESS&&await q('#opening').isVisible())await p.screenshot({path:process.env.PROGRESS})
 await q('body[data-page=show]:not(.preparing)').waitFor()
 assert.deepEqual(await seen(),[])
 assert.deepEqual(await p.evaluate(()=>window.stages),['1','2','3','4','5'])
 assert.equal(await q('#sound').getAttribute('aria-pressed'),'false')
 await click('[data-shot=crank]')
 assert.equal(await p.evaluate(()=>!!window.soundReady),false)
 await click('#sound')
 await p.waitForFunction(()=>window.soundReady)
 assert.equal(await q('#sound').getAttribute('aria-pressed'),'true')
 await p.evaluate(()=>notes.length=0)
 for(let i=0;i<4;i++)await click('#operate [data-trigger=wind]:visible')
 assert.deepEqual(await seen(),['handle','tail','reverse','fold'])
 await click('#shootRoll')
 await q('#sceneLoading').waitFor({state:'hidden'})
 await click('#fire')
 assert.equal((await seen()).length,4)
 await click('#sound')
 await click('#cock')
 assert.equal((await seen()).length,4)
 await click('#sound')
 await q('#speed').selectOption('4')
 await click('#fire')
 await click('#wind')
 const log=await p.evaluate(()=>window.notes)
 console.log(wk?'WebKit':'Chrome',JSON.stringify(log))
 assert.deepEqual(log.slice(-4).map(x=>x[0]),['aperture','speed','fire4','frame'])
 for(const [name,peak] of log)assert.ok(peak>.1&&peak<1,name+' '+peak)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
