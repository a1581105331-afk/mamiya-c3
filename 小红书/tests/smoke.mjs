import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
const wk=process.env.WK==='1'
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']})
const name=(wk?'webkit':'chrome')
const dest=resolve(process.env.XR||'.test-output',name)
const file=pathToFileURL(resolve('preview/index.html')).href
mkdirSync(dest,{recursive:true})
const errors=[]
try{
 const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:440,height:956},deviceScaleFactor:2,reducedMotion:'reduce'})
 p.setDefaultTimeout(22000)
 const $=id=>p.locator('#'+id)
 const tap=id=>$(id).tap()
 const shot=title=>p.screenshot({path:resolve(dest,title+'.png'),scale:'css'})
 p.on('pageerror',e=>{console.log('JS error',e.message.slice(0,260));errors.push(e.message)})
 p.on('console',e=>{if(e.type()==='error'){console.log('console',e.text().slice(0,210));errors.push(e.text().slice(0,140))}})
 p.on('request',r=>{if(!r.url().match(/^(data|file|blob):/))errors.push(r.url())})
 await p.addInitScript(()=>{
   const play=HTMLMediaElement.prototype.play
   HTMLMediaElement.prototype.play=function(...args){
     if(this.tagName==='AUDIO')this.muted=true
     return play.apply(this,args)
   }
 })
 await p.goto(file)
 await p.waitForSelector('#return:enabled')
 assert.ok(await $('visual').isVisible()&&await $('shoot').isHidden()&&await $('hero').isHidden())
 assert.ok(await $('return').isVisible())
 await $('hero').evaluate(el=>el.decode())
 await shot('home')
 await $('photoFile').setInputFiles({name:'street.webp',mimeType:'image/webp',buffer:Buffer.from(await $('hero').evaluate(el=>el.src.split(',')[1]),'base64')})
 await $('screen').waitFor()
 assert.ok(await $('manualExposure').isHidden())
 await shot('quick')
 await tap('practice')
 assert.ok(await $('manualExposure').isVisible())
 await tap('advance')
 await shot('camera')
 await tap('fire')
 await p.waitForSelector('#album img:visible')
 await tap('album')
 await shot('roll')
 await p.locator('#strip button').first().tap()
 await shot('positive')
 await tap('leave')
 await tap('contact')
 await $('reader').waitFor()
 await shot('contact')
 await tap('close')
 await tap('advance')
 await tap('optical')
 await tap('screen')
 await shot('optic')
 await $('screen').evaluate(el=>{
   const r=el.getBoundingClientRect(),opts={pointerId:7,pointerType:'touch',clientX:r.left+r.width/2,clientY:r.top+r.height/2}
   for(const event of ['pointerdown','pointerup'])el.dispatchEvent(new PointerEvent(event,opts))
 })
 console.log(name,'spot',await $('point').evaluate(e=>[e.style.left,e.style.top]),await $('delta').innerText())
 await tap('proof')
 console.log(name,'still',await $('counter').innerText(),await $('delta').innerText())
 if(!wk){
   await tap('sources')
   await tap('start')
   await p.waitForSelector('#shoot[data-mode=live]')
   await tap('advance')
   await tap('fire')
   await p.waitForFunction(()=>document.getElementById('advance').innerText.includes('过片'))
   await shot('video')
   console.log('video',await $('sensor').evaluate(v=>[v.videoWidth,v.videoHeight,v.srcObject.getVideoTracks().length]))
 }
 if(!process.env.SKIP3D){
  await tap('model')
  await p.waitForSelector('#visualPort[data-state=ready]',{timeout:90000})
  assert.ok(await $('modelAction').isEnabled())
  await shot('model')
  console.log('3d',await $('visualPort').getAttribute('data-state'),await p.locator('#visualPort canvas').count())
  await tap('manual')
  await $('chapters').selectOption('1')
  await tap('go');await p.waitForSelector('#go:enabled')
  await tap('go');await p.waitForSelector('#go:enabled')
  await tap('go');await p.waitForSelector('#go:enabled')
  await shot('guide')
  console.log('lesson',await $('heading').textContent())
  await tap('logo')
 }
 assert.deepEqual(errors,[])
 console.log('passed',browser.version())
}finally{await browser.close()}
