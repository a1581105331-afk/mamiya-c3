// Send real pointer events around a projected circle at the leather face.
// The two ends of the common shaft turn in opposite directions on screen.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import * as T from 'three'
import {wheelY,wheelZ,focusRadiansPerMM,maxDraw} from '../../src/camera/dimensions.mjs'
import {wheelDrag} from '../../src/ui/focus-input.mjs'

function view(s,{width:w,height:h},yaw=1.048,pitch=.273){
 const eye=new T.PerspectiveCamera(15,w/h,2,900),angle=yaw*s
 const target=new T.Vector3(s*52.8,wheelY+2.18,wheelZ-.95)
 const top=105,bottom=w<=800?85:94
 const span=Math.max(49*h/(h-top-bottom),46*h/w)
 eye.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch))
 eye.position.multiplyScalar(span/(2*Math.tan(Math.PI/24))).add(target)
 eye.lookAt(target);eye.setViewOffset(w,h,0,-(top-bottom)/2,w,h)
 eye.updateMatrixWorld()
 return eye
}
const polar=(s,t)=>new T.Vector3(s*59.018,wheelY+10*Math.cos(t),wheelZ+10*Math.sin(t))
function project(eye,box,p){
 const point=p.clone().project(eye)
 return [box.left+box.width*(1+point.x)/2,box.top+box.height*(1-point.y)/2]
}
const rect={width:1024,height:740,left:72,top:108}
for(const side of [1,-1])for(const mm of [80,105]){
 for(const yaw of [.76,1.38,1.91]){
   const eye=view(side,rect,yaw),pos=t=>project(eye,rect,polar(side,t))
   const move=wheelDrag(polar(side,2.8),eye,rect,0,mm)
   for(let i=0;i<=144;i++){
     const phase=1-Math.abs(1-i/72),angle=phase*maxDraw[mm]*focusRadiansPerMM
     assert.ok(Math.abs(move(...pos(2.8+angle))-phase)<1e-5)
   }
   for(const i of [-.1,-.28,-.49])assert.equal(move(...pos(2.8+i)),0)
   assert.ok(move(...pos(2.8-.42))>0,'A reversal must take effect immediately')
 }
 const eye=view(side,rect,.034,.026)
 const start=polar(side,Math.PI/2),tangent=start.clone().add(new T.Vector3(0,-3,0))
 const read=wheelDrag(start,eye,rect,0,mm)
 assert.ok(read(...project(eye,rect,tangent))>.03)
}
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:868},reducedMotion:'reduce',hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 page.setDefaultTimeout(18000)
 await page.goto(pathToFileURL(resolve('.lab/展厅.html')).href+'#wheel')
 const option=k=>page.locator('[data-option='+k+']')
 await option('wheelSide').waitFor()
 const wait=()=>page.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(()=>f()))))
 const touch=await page.context().newCDPSession(page)
 const value=async()=>Number(await page.locator('#focus').inputValue())/1000
 for(const width of [1366,390,320]){
   await page.setViewportSize({width,height:width===1366?868:width===390?844:704})
   await wait()
   const box=await page.locator('#viewport').evaluate(o=>o.getBoundingClientRect().toJSON())
   for(const s of [1,-1]){
     const eye=view(s,box),pos=t=>project(eye,box,polar(s,t))
     const pointer=async(type,[x,y])=>{
       if(width===1366){
         if(type==='start'){await page.mouse.move(x,y);await page.mouse.down()}
         if(type==='move')await page.mouse.move(x,y)
         if(type==='end')await page.mouse.up()
       }else await touch.send('Input.dispatchTouchEvent',{type:{start:'touchStart',move:'touchMove',end:'touchEnd'}[type],touchPoints:type==='end'?[]:[{x,y}]})
     }
     const initial=await value()
     await pointer('start',pos(2.815))
     for(let i=1;i<=8;i++)await pointer('move',pos(2.815+i*.219))
     await wait()
     const extended=await value()
     assert.ok(Math.abs(extended-initial-1.752/(.108*60))<.014,[width,s,initial,extended])
     for(let i=7;i>=-1;i--)await pointer('move',pos(2.815+i*.219))
     await pointer('end',pos(2.596))
     await wait()
     assert.equal(await value(),0)
     await option('wheelSide').click();await wait()
   }
   await option('wheelJournal').click()
   await option('seeRail').click()
   const inside=await page.locator('#extra button').evaluateAll(buttons=>buttons.every(b=>{
     const box=b.getBoundingClientRect()
     return document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)===b&&box.left>=0&&box.right<=innerWidth
   }))
   assert.ok(inside,'Focus controls outside the viewport')
   await option('seeWheel').click();await wait()
   console.log(width,'both focus wheels, direction, end stops and shoulder view passed')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
