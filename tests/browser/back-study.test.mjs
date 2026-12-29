// Browser gestures against the projected handles of the current model.
// Test bindings are injected into a private page, never the published HTML.
import {readFileSync as read} from 'node:fs'
import {build} from 'esbuild'
import {resolve} from 'node:path'
import {assetLoaders,layout} from '../../scripts/layout.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const harness=`
window.studyQA={
 open(){selectShot('backmount',false)},
 get frame(){return state.frame},
 get status(){return [backLesson.step,backLesson.travel]},
 get shot(){return shot},
 get stock(){return [state.loaded,state.frame,state.filmStep,state.cocked,state.doorOpen,state.latchUnlocked,state.aperture]},
 prepare(){Object.assign(state,{loaded:true,frame:8,filmStep:4,cocked:true,doorOpen:false,latchUnlocked:false,aperture:8});sync()},
 core(){Object.assign(state,{loaded:false,frame:0,filmStep:0,doorOpen:true,latchUnlocked:true,cocked:false});selectShot('rear',false);sync()},
 point({amount,side,lid}){
   const base=model.backMount
   base.pose(amount)
   let handle
   if(!lid){
     for(const p of base.fixed.children){
       if(!p.name.endsWith('sliding pin'))continue
       const link=p.getObjectByName('31 · Release lever')
       if(Math.sign(link.getWorldPosition(new T.Vector3()).x)===side)handle=link
     }
   }else handle=base.hinge
   const v=handle.localToWorld(lid?new T.Vector3(25,-.3,0):new T.Vector3(3.61,0,0)).project(cam)
   const r=area.getBoundingClientRect()
   base.reset()
   return [r.left+r.width*(1+v.x)/2,r.top+r.height*(1-v.y)/2]
 }
}`
const bundle=await build({stdin:{contents:read('src/main.mjs','utf8')+harness,resolveDir:resolve('src')},
 bundle:true,minify:true,write:false,loader:assetLoaders(),define:{__STUDY__:'true'},target:'es2020'})
const doc=layout(true)
 .replace('/*CODE*/',()=>bundle.outputFiles[0].text).replace('<body>','<body data-cinema>')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1192,height:764},reducedMotion:'reduce',hasTouch:true})
 page.setDefaultTimeout(9000)
 const {mouse}=page
 page.on('console',o=>{if(o.type()==='error')errors.push(o.text())})
 page.on('pageerror',e=>errors.push(e.message))
 const draw=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const stock=()=>page.evaluate(()=>window.studyQA.stock)
 const status=()=>page.evaluate(()=>window.studyQA.status)
 const nav=async id=>{await page.locator('[data-option='+id+']').click();await draw()}
 const fits=()=>page.locator('#extra button,#partAction').evaluateAll(a=>a.every(el=>{
   const b=el.getBoundingClientRect()
   return b.left>=0&&b.right<=innerWidth&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el
 }))
 const target=[0,.252,.512,1,.512]
 async function pull(step,side=1,ratio=1){
   const next=(step+1)%5,amount=target[step],lid=step===2||step===3
   const end=step===4?.252:target[next]
   const pos=t=>page.evaluate(arg=>window.studyQA.point(arg),{amount:t,side,lid})
   const [x,y]=await pos(amount),[X,Y]=await pos(end)
   const dist=Math.hypot(X-x,Y-y)
   const scale=Math.min(119,Math.max(31,dist*1.17))*ratio/dist
   await mouse.move(x,y)
   await mouse.down()
   await mouse.move(x+(X-x)*scale,y+(Y-y)*scale,{steps:6})
   const during=await status()
   await mouse.up()
   await draw()
   const after=await status()
   const name=step+' move '+[x,y,X,Y].map(Math.round)+' during '+during+' after '+after
   assert.ok(Math.abs(during[1]-amount)>.0001,name)
   assert.deepEqual(after,ratio>.5?[next,target[next]]:[step,amount],name)
   assert.ok(await fits(),name)
 }
 await page.setContent(doc,{waitUntil:'domcontentloaded',timeout:45000})
 await page.waitForFunction(()=>window.studyQA&&document.getElementById('loading').hidden,null,{timeout:45000})
 await page.evaluate(()=>{window.studyQA.prepare();window.studyQA.open()})
 await draw()
 const loaded=await stock()
 assert.equal(loaded[1],8)
 await pull(0,-1,.275)
 await pull(0,1)
 await nav('slotView')
 await pull(1)
 await nav('pinView')
 await pull(2)
 await pull(3)
 await pull(4,-1)
 await nav('seeRear')
 assert.deepEqual(await stock(),loaded)
 await page.setViewportSize({width:320,height:704})
 await page.evaluate(()=>window.studyQA.core())
 await draw()
 const empty=await stock()
 assert.ok(await fits())
 await nav('seeBackmount')
 assert.ok(await fits())
 for(let i=0;i<5;i++){
   await page.locator('#partAction').tap()
   await draw()
   assert.equal((await status())[0],(i+1)%5)
   assert.ok(await fits())
 }
 await nav('seeRear')
 assert.deepEqual(await stock(),empty)
 assert.deepEqual(errors,[])
 console.log('Two handles, incomplete travel, slot, removal, reseating, touch, frame 8 and empty core retained.')
}catch(e){
 if(errors.length)console.error(errors)
 throw e
}finally{await browser.close()}
