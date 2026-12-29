// The offline engineering sheet must remain outside the public UI.
// Interacting with it in a separate page leaves the active roll untouched.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
 const errors=[]
 const context=await browser.newContext({viewport:{width:1350,height:880},hasTouch:true,reducedMotion:'reduce'})
 const pg=await context.newPage()
 context.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push(r.url().slice(0,160))})
 context.on('weberror',e=>errors.push(e.error().message))
 pg.setDefaultTimeout(15000)
 await pg.goto(pathToFileURL(resolve('展厅.html')).href+'?lang=zh#e100')
 await pg.locator('#sceneLoading').waitFor({state:'hidden'})
 await pg.locator('#cock').tap()
 for(const width of [1350,390,320]){
   await pg.setViewportSize({width,height:width>430?880:744})
   assert.equal(await pg.locator('[data-option=dimensions],#explode,#partAudit,#dock').count(),0)
   assert.equal(await pg.locator('#primary button').count(),3)
 }
 const view=await context.newPage()
 await view.goto(pathToFileURL(resolve('尺寸核对.html')).href)
 await view.locator('body[data-ready=true]').waitFor()
 await view.setViewportSize({width:390,height:844})
 const depth=async n=>{
   await view.waitForFunction(t=>document.querySelector('#depth').textContent.includes(t),(119.51+n).toFixed(1))
   assert.ok((await view.locator('#depth').textContent()).includes((111+n).toFixed(1)))
 }
 await depth(0)
 const label=await view.locator('#wh').textContent()
 for(const n of ['119','168','50'])assert.ok(label.includes(n+' mm'))
 await view.locator('#extension').fill('27')
 await depth(27)
 await view.locator('#max').tap()
 await depth(60)
 await view.locator('#min').tap()
 await depth(0)
 await view.locator('#lines').tap()
 assert.equal(await view.locator('#lines').getAttribute('aria-checked'),'false')
 await view.close()
 assert.equal(await pg.locator('#number').textContent(),'01')
 assert.equal(await pg.locator('#cock span').textContent(),'已上弦')
 assert.deepEqual(errors,[])
 console.log('80 mm orthographic view passed: offline navigation, 119 × 168, 50 pitch, two depths, 0/27/60 mm, touch.')
}finally{await browser.close()}
