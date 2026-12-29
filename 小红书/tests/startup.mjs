// Exercise the packaged offline files, including stalled script, GPU loss,
// camera-first exit during assembly, and return to a partially built model.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'

const wk=process.env.WK==='1'
const engine=wk?'webkit':'chrome'
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
const uri=pathToFileURL(resolve('preview/index.html')).href
const dest=resolve(process.env.XR||'.test-output','startup-'+engine)
const options={hasTouch:true,isMobile:true,deviceScaleFactor:3,viewport:{width:390,height:844}}
const issues=[]
mkdirSync(dest,{recursive:true})
try{
  const page=async opts=>{
    const p=await browser.newPage({...options,...opts})
    p.setDefaultTimeout(45000)
    p.on('pageerror',e=>issues.push(e.message))
    p.on('request',r=>{if(!/^(data|file|blob):/.test(r.url()))issues.push('unexpected request')})
    return p
  }
  const screen=(p,name)=>p.screenshot({path:resolve(dest,name+'.png'),scale:'css'})
  const raw=await page({javaScriptEnabled:false})
  await raw.goto(uri)
  assert.ok(await raw.locator('#visual img').isVisible()&&await raw.locator('#modelState').isVisible())
  assert.ok(await raw.locator('#shoot').isHidden()&&await raw.locator('#hero').isHidden())
  await screen(raw,'static')
  await raw.close()
  const prepare=async config=>{
    const p=await page()
    await p.addInitScript(config=>{
      window.stages=[];window.requests=0;window.contexts=0;window.bundles=0
      window.gpu=config.gpu
      window.hostTest={top:94,bottom:34}
      window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560012}},miniTool:{getWindowInfo:async()=>{
        const {top,bottom}=window.hostTest
        return {windowWidth:innerWidth,windowHeight:innerHeight,safeArea:{top:top-38,left:0,right:innerWidth,bottom:innerHeight-bottom},menuButtons:{capsule:{left:innerWidth-110,top:top-34,bottom:top,right:innerWidth-10,width:100,height:34}}}
      }}}
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async opts=>{
        if(opts.audio!==false)throw Error('Unexpected microphone request')
        requests++
        throw new DOMException('Denied','NotAllowedError')
      }}})
      const ctx=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==='webgl2'){
          contexts++
          if(!gpu)return null
        }
        return ctx.call(this,type,...args)
      }
      const el=id=>document.getElementById(id)
      const append=Node.prototype.appendChild
      Node.prototype.appendChild=function(item){
        if(item.nodeName==='SCRIPT'&&item.src.endsWith('/studio.js')){
          bundles++
          if(config.pause&&bundles===1){window.releaseScript=()=>append.call(this,item);return item}
        }
        return append.call(this,item)
      }
      document.addEventListener('DOMContentLoaded',()=>{
        const log=()=>{
          const step=el('visualPort').dataset.state==='loading'?el('loadCount').textContent:el('visualPort').dataset.state
          if(stages.length&&stages[stages.length-1].step===step)return
          stages.push({step,ms:Math.round(performance.now()),canShoot:!el('return').disabled,body:!el('modelAction').disabled,parts:!!document.querySelector('#parts button:enabled'),hero:!el('hero').hidden})
          if(config.interrupt&&step==='03 / 05'&&!window.interrupted){
            window.interrupted=true
            el('return').click()
          }
          if(config.switchTab&&step==='05 / 05'&&!window.switched){
            window.switched=true
            el('manual').click()
          }
        }
        log()
        new MutationObserver(log).observe(el('visual'),{childList:true,subtree:true,attributes:true})
      })
    },config)
    await p.goto(uri)
    return p
  }
  const active=async p=>{
    await p.waitForSelector('#visualPort[data-state=ready] canvas')
    assert.equal(await p.locator('#visualPort canvas').count(),1)
    assert.ok(await p.locator('#modelState').isHidden())
    const atRest=await p.locator('#visualPort').evaluate(el=>el.hasAttribute('data-cover'))
    assert.equal(await p.locator('#poster').isVisible(),atRest)
    assert.equal(await p.locator('#visualPort canvas').evaluate(el=>getComputedStyle(el).opacity),atRest?'0':'1')
    assert.equal(await p.locator('#parts button:disabled').count(),0)
  }
  const p=await prepare({gpu:true,pause:true,interrupt:true,switchTab:true})
  assert.equal(await p.evaluate(()=>requests),0)
  await screen(p,'loading')
  await p.locator('#lang').selectOption('en')
  assert.equal(await p.locator('#loadTitle').innerText(),'Loading 3D camera')
  await screen(p,'waiting-en')
  await p.locator('#manual').tap()
  assert.ok(await p.locator('#go').isDisabled()&&await p.locator('#chapters').isDisabled())
  await p.locator('#logo').tap()
  await p.locator('#lang').selectOption('ja')
  await screen(p,'waiting-ja')
  await p.locator('#lang').selectOption('zh')
  await p.locator('#return').tap()
  await p.waitForFunction(()=>document.getElementById('headline').textContent.includes('未获得'))
  assert.equal(await p.evaluate(()=>requests),1)
  await p.evaluate(()=>{releaseScript()})
  await p.waitForFunction(()=>!!window.C3Studio)
  assert.equal(await p.evaluate(()=>contexts),0)
  await p.locator('#logo').tap()
  await p.waitForFunction(()=>requests===2)
  await screen(p,'early-shot')
  assert.ok(await p.locator('#shoot').isVisible()&&await p.locator('#hero').isHidden())
  assert.equal(await p.evaluate(()=>contexts),1)
  await p.locator('#model').tap()
  await p.waitForSelector('#shell[data-view=guide] #go:enabled')
  await p.locator('#model').tap()
  await active(p)
  const result=await p.evaluate(()=>({requests,bundles,contexts,stages}))
  console.log('Interrupted',engine,JSON.stringify(result))
  assert.equal(result.requests,2)
  assert.equal(result.bundles,1)
  assert.equal(result.contexts,1)
  assert.deepEqual(result.stages.map(x=>x.step),['01 / 05','02 / 05','03 / 05','04 / 05','05 / 05','ready'])
  assert.ok(result.stages.every(s=>s.canShoot&&!s.hero&&(s.step==='ready'?s.body&&s.parts:!s.body&&!s.parts)))
  await p.locator('#modelAction').tap()
  await p.waitForFunction(()=>document.getElementById('modelAction').textContent.includes('合上'))
  await p.waitForSelector('#modelAction:enabled')
  await p.locator('#modelAction').tap()
  await p.waitForSelector('#modelAction:enabled')
  const loss=await p.evaluate(()=>{
    const gl=document.querySelector('#visualPort canvas').getContext('webgl2')
    window.ext=gl.getExtension('WEBGL_lose_context')
    if(ext)ext.loseContext()
    return !!ext
  })
  if(loss){
    await p.waitForFunction(()=>document.querySelector('#visualPort').dataset.state!=='ready',null,{timeout:4500})
    assert.equal(await p.locator('#visualPort').getAttribute('aria-busy'),'true')
    await p.waitForTimeout(150)
    await screen(p,'restore')
    await p.evaluate(()=>ext.restoreContext())
    await active(p)
  }
  await p.close()
  const fallback=await prepare({gpu:false})
  await fallback.waitForSelector('#visualPort[data-state=still]')
  await screen(fallback,'still')
  assert.ok(await fallback.locator('#loadAgain').isVisible()&&await fallback.locator('#return').isEnabled())
  assert.ok(await fallback.locator('#modelAction').isHidden())
  assert.ok(await fallback.locator('#lesson').isHidden())
  await fallback.locator('#manual').tap()
  await fallback.waitForSelector('#go:enabled')
  await fallback.locator('#logo').tap()
  await fallback.evaluate(()=>window.gpu=true)
  await fallback.locator('#loadAgain').tap()
  await active(fallback)
  await screen(fallback,'recovered')
  await fallback.emulateMedia({reducedMotion:'reduce'})
  const camera=()=>fallback.locator('#visualPort canvas').screenshot({scale:'css'})
  const before=await camera()
  await fallback.locator('#modelAction').tap()
  await fallback.waitForSelector('#modelAction:enabled')
  await fallback.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  assert.ok(!before.equals(await camera()),'reduced-motion action must still redraw the camera')
  assert.equal(await fallback.evaluate(()=>requests),0)
  await fallback.close()
  assert.deepEqual(issues,[])
  writeFileSync(resolve(dest,'summary.json'),JSON.stringify({engine,result,loss,issues},null,2))
  console.log('PASS',engine,'restore',loss)
}finally{await browser.close()}
