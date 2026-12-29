import {chromium,webkit} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const wk=process.env.WK==='1'
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const p=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  const errors=[]
  p.setDefaultTimeout(9000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!/^(data|file|blob):/.test(r.url()))errors.push(r.url())})
  await p.addInitScript(()=>{
    const append=Node.prototype.appendChild
    Node.prototype.appendChild=function(el){
      if(el.nodeName==='SCRIPT'&&el.src.endsWith('/studio.js'))return el
      return append.call(this,el)
    }
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560001}},miniTool:{
      saveImageToPhotosAlbum:async opts=>{
        window.savedSlide=opts.filePath===document.getElementById('positive').src
        return {errMsg:'saveImageToPhotosAlbum:ok'}
      }
    }}
  })
  const $=id=>p.locator('#'+id),tap=id=>$(id).tap()
  const hold=async id=>{
    const b=await $(id).boundingBox()
    await p.mouse.move(b.x+b.width*.5,b.y+b.height*.5)
    await p.mouse.down()
  }
  const pixels=id=>$(id).evaluate(c=>c.toDataURL('image/png'))
  await p.goto(pathToFileURL(resolve('preview/index.html')).href)
  await $('hero').evaluate(el=>el.decode())
  await tap('tips');await tap('trySample')
  assert.ok(await $('manualExposure').isHidden())
  await tap('screen')
  assert.ok(await $('point').isHidden())
  const before=await pixels('screen')
  await hold('screen')
  await $('message').waitFor()
  assert.notEqual(await pixels('screen'),before)
  await p.mouse.up()
  assert.equal(await pixels('screen'),before)
  await tap('practice')
  await tap('screen')
  assert.ok(await $('point').isVisible())
  await $('speed').selectOption('250')
  assert.notEqual(await pixels('screen'),before)
  await tap('quick')
  assert.equal(await pixels('screen'),before)
  await tap('advance')
  // JPEG encoding failures, including a valid input but an empty
  // toDataURL result, must never change the counter or lock the shutter.
  await $('review').evaluate(c=>{c.toDataURL=()=> 'data:,'})
  await tap('fire')
  await $('toast').waitFor()
  assert.ok(await $('review').isHidden())
  assert.equal(await $('fire').getAttribute('aria-disabled'),'false')
  assert.ok(await p.locator('#album img').isHidden())
  await $('review').evaluate(c=>{delete c.toDataURL})
  await tap('fire')
  await $('compare').waitFor()
  await hold('screen')
  assert.ok(await $('capture').isVisible())
  await p.mouse.up()
  assert.ok(await $('capture').isHidden())
  await hold('compare')
  assert.ok(await $('capture').isVisible())
  await p.mouse.move(2,5)
  await p.mouse.up()
  assert.ok(await $('capture').isHidden())
  await tap('album')
  assert.equal(await p.locator('#strip img').count(),1)
  await p.locator('#strip button').first().tap()
  await $('compareSlide').waitFor()
  await tap('positive')
  await hold('compareSlide')
  assert.ok(await $('original').isVisible())
  assert.deepEqual(await $('original').boundingBox(),await $('positive').boundingBox())
  await $('save').evaluate(b=>b.click())
  await p.waitForFunction(()=>window.savedSlide===true)
  await p.mouse.up()
  assert.ok(await $('original').isHidden())
  await tap('close')
  await tap('advance')
  await tap('practice')
  assert.equal(await $('speed').inputValue(),'250')
  assert.match(await $('counter').innerText(),/02/)
  assert.deepEqual(errors,[])
  console.log('PASS',browser.version(),'Quick/Manual, hold, release, failed encoding, zoom and correct save target')
}finally{await browser.close()}
