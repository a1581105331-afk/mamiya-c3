// The host may rasterise at any stage and may omit WebGL. Compare the
// visible 3:4 area in each case, without drawing or imitating host controls.
import {chromium,webkit} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const wk=process.env.WK==='1'
const out=resolve(process.env.XR||'.test-output',wk?'note-webkit':'note-chrome')
mkdirSync(out,{recursive:true})
const browser=wk?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const errors=[]
try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,reducedMotion:'reduce',
    viewport:{width:393,height:852},deviceScaleFactor:3})
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const info={windowWidth:393,windowHeight:852,safeArea:{left:0,top:48,right:393,bottom:818},
      menuButtons:{capsule:{left:291,top:52,right:381,bottom:86,width:90,height:34}}}
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560077,windowInfo:info}},
      miniTool:{getWindowInfo:async()=>info}}
    const append=Node.prototype.appendChild
    Node.prototype.appendChild=function(node){
      if(node.nodeName==='SCRIPT'&&node.src.endsWith('/studio.js')){
        window.startGPU=()=>append.call(this,node)
        return node
      }
      return append.call(this,node)
    }
    window.played=0
    HTMLMediaElement.prototype.play=async function(){if(this.nodeName==='AUDIO')window.played++}
  })
  await p.goto(pathToFileURL(resolve('preview/index.html')).href)
  await p.waitForFunction(()=>!!window.startGPU)
  await p.locator('#poster').evaluate(el=>el.decode())
  const clip={x:0,y:0,width:393,height:524}
  const card=name=>p.screenshot({clip,path:resolve(out,name+'.png')})
  const before=await card('early')
  const layout=await p.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect()
    const image=document.getElementById('poster')
    return {top:box('header').bottom,body:box('#stillFrame').top,
      base:box('#stillFrame').bottom,stock:box('#stock').top,waiting:box('#modelState').top,
      parts:box('#parts').top,pixels:[image.naturalWidth,image.naturalHeight]}
  })
  assert.ok(layout.top<=layout.body&&layout.base<=393*1.14+1)
  assert.ok(Math.min(layout.stock,layout.waiting,layout.parts)>=524)
  assert.deepEqual(layout.pixels,[1328,1992])
  assert.ok(before.length>100000,'empty cover')
  await p.evaluate(()=>{startGPU()})
  await p.waitForSelector('#visualPort[data-state=ready] canvas')
  const ready=await card('ready')
  const sheet=await p.addStyleTag({content:'#visualPort canvas{display:none!important}'})
  const still=await card('no-canvas')
  assert.ok(ready.equals(before)&&still.equals(ready),'capture depends on GPU layer or stage')
  await sheet.evaluate(el=>el.remove())
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false')
  const mark=()=>p.locator('#sound path[data-waves]').getAttribute('d')
  const muted=await mark()
  assert.equal(await p.locator('#sound path').count(),2)
  const settle=()=>p.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(f)))))
  const whole=p.locator('#parts [data-view=body]')
  const scene=async label=>{
    await settle()
    return p.locator('#visualPort').screenshot({path:resolve(out,label+'.png'),scale:'css'})
  }
  await whole.tap()
  await p.waitForSelector('#poster',{state:'hidden'})
  const original=await scene('body')
  await p.screenshot({path:resolve(out,'interactive.png')})
  await p.mouse.move(180,316)
  await p.mouse.down()
  await p.mouse.move(239,359,{steps:5})
  await p.mouse.up()
  // A mobile WebKit page receives two contacts for zoom, never a wheel.
  await p.locator('#visualPort canvas').evaluate(el=>{
    const point=(type,id,x)=>el.dispatchEvent(new PointerEvent(type,{
      bubbles:true,pointerId:id,pointerType:'touch',clientX:x,clientY:300}))
    point('pointerdown',3,155);point('pointerdown',4,245)
    point('pointermove',4,275)
    point('pointerup',4,275);point('pointerup',3,155)
  })
  const moved=await scene('moved')
  assert.ok(!original.equals(moved),'drag and zoom did not move camera')
  await whole.tap()
  assert.ok(original.equals(await scene('reset')),'whole button did not restore opening pose')
  assert.equal(await p.evaluate(()=>window.played),0)
  await p.locator('#sound').tap()
  assert.notEqual(await mark(),muted)
  assert.equal(await p.evaluate(()=>window.played),1)
  await p.locator('#sound').tap()
  assert.equal(await mark(),muted)
  assert.deepEqual(errors,[])
  console.log('PASS',wk?'WebKit':'Chrome',layout)
}finally{await browser.close()}
