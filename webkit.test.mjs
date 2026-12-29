// macOS WebKit at a phone-sized viewport. This does not exercise iOS
// memory pressure, an iPhone GPU, physical gestures or the Safari chrome.
import {webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await webkit.launch()
const errors=[]
try{
 const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:440,height:956},deviceScaleFactor:2,reducedMotion:'reduce'})
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,600))})
 p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url().slice(0,122))})
 const app=pathToFileURL(resolve('.lab/展厅.html')).href
 const el=s=>p.locator(s)
 const tap=s=>el(s).tap()
 async function frame(name){
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const stats=await p.evaluate(()=>{
     const c=document.querySelector('#viewport canvas'),gl=c?.getContext('webgl2')
     return {width:c?.width,height:c?.height,error:gl?.getError(),overflow:document.documentElement.scrollWidth-innerWidth}
   })
   console.log(name,stats)
   assert.ok(stats.width>=440&&stats.height>=956)
   assert.equal(stats.error,0)
   assert.equal(stats.overflow,0)
   assert.deepEqual(errors,[])
 }
 await p.goto(app,{timeout:75000})
 await frame('body')
 await p.evaluate(()=>location.hash='wheel')
 await el('[data-option=wheelJournal]').waitFor()
 await tap('#light')
 await el('#lamp').fill('-83')
 assert.equal(await el('body').getAttribute('data-studio'),'film')
 await frame('wheel')
 await tap('#light')
 await tap('#partAction')
 await tap('[data-option=wheelJournal]')
 await frame('journal')
 await tap('[data-option=wheelSide]')
 await tap('#partAction')
 await p.evaluate(()=>location.hash='viewer')
 await el('[data-option=seeGlass]').waitFor()
 await tap('#partAction')
 await frame('viewing lens')
 await tap('[data-option=magnifier]')
 await tap('[data-option=viewScreen]')
 await frame('loupe')
 // Changing the query as well as the hash starts a new, empty body.
 await p.goto(app+'?start=empty#film',{timeout:75000})
 const next=el('#partAction')
 for(const text of ['空轴移上仓','下仓装新卷','穿入背纸','摇至红点','合上后盖','锁紧后盖','顺转过片','逆转复位','折回摇柄']){
   assert.equal(await next.innerText(),text)
   if(text==='合上后盖')await frame('roll')
   await tap('#partAction')
 }
 assert.equal(await el('#number').textContent(),'01')
 assert.equal(await next.innerText(),'去上弦')
 await frame('advance')
 console.log('WebKit',browser.version(),'mobile layout, touch and offline film loading passed')
}finally{await browser.close()}
