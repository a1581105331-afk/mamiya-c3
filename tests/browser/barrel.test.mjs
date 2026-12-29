// End-to-end checks against the shipped file, including the actual depth
// pick on narrow moving controls. Coordinates are CSS pixels in a repeatable
// product view. Require the correct physical control before every gesture.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
try{
  const page=await browser.newPage({viewport:{width:1366,height:868},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  const option=key=>page.locator('[data-option="'+key+'"]')
  const value=key=>page.locator('#'+key).inputValue()
  const text=selector=>page.locator(selector).textContent()
  async function drag(x,y,dx,dy,hit){
    await page.mouse.move(x,y)
    await settle()
    assert.match(await text('#hit'),hit,'Pick at '+x+','+y)
    await page.mouse.down()
    await page.mouse.move(x+dx,y+dy,{steps:4})
    await page.mouse.up()
    await settle()
  }
  await page.goto(pathToFileURL(resolve('.lab/展厅.html')).href+'#exposure')
  await settle()
  assert.equal(await value('aperture'),'5.6')
  assert.equal(await value('speed'),'125')
  await drag(636,417,0,75,/调光圈/)
  assert.equal(await value('aperture'),'8')
  await drag(709,414,1,-89,/调快门速度/)
  assert.equal(await value('speed'),'250')
  await drag(804,497,0,-122,/同步/)
  assert.equal(await text('#partAction'),'切到 X 同步')
  await drag(704,354,22,409,/上弦拨杆/)
  assert.equal(await text('#cock span'),'已上弦')
  assert.equal(await value('speed'),'250')
  assert.equal(await value('aperture'),'8')
  await option('speedUp').focus()
  await page.keyboard.press('Enter')
  assert.equal(await value('speed'),'500')
  assert.ok(await option('speedUp').isDisabled())
  assert.ok(await option('speedDown').evaluate(o=>o===document.activeElement))
  for(let i=0;i<10;i++)await page.keyboard.press('Enter')
  assert.equal(await value('speed'),'B')
  assert.ok(await option('speedDown').isDisabled())
  for(const [width,height] of [[390,844],[320,704]]){
    await page.setViewportSize({width,height})
    await settle()
    for(const key of ['irisSide','apertureDown','apertureUp','speedUp','speedDown']){
      const control=option(key)
      const a=await control.boundingBox()
      assert.ok(a&&a.x>=0&&a.y>0&&a.x+a.width<=width+1&&a.y+a.height<height,key+' clipped on '+width)
      assert.ok(await control.evaluate(b=>{
        const r=b.getBoundingClientRect()
        return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
      }),key+' occluded')
      await control.click()
    }
  }
  assert.equal(await value('speed'),'B')
  assert.equal(await value('aperture'),'8')
  assert.deepEqual(errors,[])
  console.log('Barrel passed · physical drags, MX lever, cock, end stops, keyboard, 320 and 390 px layouts')
}finally{await browser.close()}
