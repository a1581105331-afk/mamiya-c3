// Keep camera position, light position and mechanical state independent.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
 const page=await browser.newPage({viewport:{width:1300,height:844},hasTouch:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(20000)
 const app=pathToFileURL(resolve('.lab/展厅.html')).href
 const slider=page.locator('#lamp'),open=page.locator('#light')
 const position=()=>slider.inputValue().then(Number)
 const settled=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const detail=async()=>{
   await settled()
   return page.screenshot({clip:{x:420,y:141,width:500,height:544}})
 }
 await page.goto(app+'?light=film&lamp=-58#wheel')
 assert.equal(await position(),-58)
 await open.click()
 const before=await detail()
 await slider.focus()
 await page.keyboard.press('ArrowRight')
 assert.equal(await position(),-57)
 assert.equal(await page.locator('#detail b').innerText(),'调焦轮')
 const box=await slider.boundingBox()
 const point=u=>[box.x+8+u*(box.width-16),box.y+box.height/2]
 await page.mouse.move(...point(.215))
 await page.mouse.down()
 await page.mouse.move(...point(.92),{steps:7})
 await page.mouse.up()
 assert.ok(await position()>68)
 const after=await detail()
 assert.ok(!before.equals(after),'A travelling emitter should change the wheel')
 await slider.fill('-58')
 const again=await detail()
 assert.ok(before.equals(again),'Returning to the same lamp position should reproduce the frame')
 await page.keyboard.press('Escape')
 assert.equal(await open.getAttribute('aria-expanded'),'false')
 assert.ok(await page.locator('body').evaluate(o=>o.classList.contains('cinema')))
 await open.click()
 await page.locator('button[data-studio=white]').click()
 const cdp=await page.context().newCDPSession(page)
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
 for(const [width,height] of [[390,844],[320,704],[667,320]]){
   await page.setViewportSize({width,height})
   await open.tap()
   const b=await slider.boundingBox(),y=b.y+b.height/2
   assert.ok(b.x>0&&b.x+b.width<width&&y>0&&y<height)
   if(height>width)assert.ok(y>height*.67)
   await touch('touchStart',b.x+16,y)
   await touch('touchMove',b.x+b.width*.52,y)
   await touch('touchMove',b.x+b.width-14,y)
   await touch('touchEnd')
   await settled()
   assert.ok(await position()>53)
   assert.equal(await page.locator('body').getAttribute('data-studio'),'film')
   assert.equal(await page.locator('#partAction').textContent(),'伸出皮腔')
   await open.tap()
 }
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.setViewportSize({width:1300,height:844})
 await page.locator('#move').click()
 await open.click()
 await slider.fill('17')
 await settled()
 assert.equal(await page.locator('#move').getAttribute('aria-pressed'),'false')
 assert.equal(await position(),17)
 await page.waitForTimeout(360)
 assert.equal(await position(),17)
 await page.locator('button[data-studio=film]').click()
 await open.click()
 await page.waitForFunction(()=>document.querySelector('#lamp').valueAsNumber!==17)
 assert.deepEqual(errors,[])
 console.log('Direct light position, fixed view, repeatability, keyboard, touch and auto-sweep passed.')
}finally{await browser.close()}
