// Offline display, scene switching, local import, B hold and contact sheet.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readFile} from 'node:fs/promises'
const chrome=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const app=pathToFileURL(resolve('.lab/展厅.html')).href
try{
 const page=await chrome.newPage({viewport:{width:1300,height:870},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240))})
 page.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push(r.url().slice(0,90))})
 page.setDefaultTimeout(8900)
 const target=s=>page.locator(s),click=s=>target(s).click()
 const photo=async()=>{await page.waitForTimeout(110);return page.screenshot({clip:{x:415,y:165,width:470,height:515}})}
 await page.goto(app)
 const black=await photo()
 for(const name of ['white','film','black']){
   await click('#light');await click('button[data-studio='+name+']')
   assert.equal(await target('body').getAttribute('data-studio'),name)
   if(name!=='black')assert.ok(!black.equals(await photo()))
 }
 await click('#explode')
 const expanded=await photo()
 await click('#partAction')
 assert.ok(!expanded.equals(await photo()))
 await click('#explode')
 await click('#macro')
 await page.mouse.click(679,355)
 assert.equal(await target('#macro').getAttribute('aria-pressed'),'true')
 assert.ok(!black.equals(await photo()))
 await click('#macro')
 await click('#exhibit')
 await click('#inside')
 const screen=()=>target('#screen').evaluate(s=>s.toDataURL())
 const lake=await screen()
 await click('#sceneButton');await click('[data-scene=still]');await click('#startShooting')
 await target('#sceneLoading').waitFor({state:'hidden'})
 const close=await screen()
 assert.notEqual(close===lake,true)
 await target('#focus').fill('182')
 assert.notEqual(close===await screen(),true)
 await click('#sceneButton')
 // Use a generated test pattern so no user photos are ever required.
 const source=await page.evaluate(()=>{
   const c=document.createElement('canvas')
   c.width=128;c.height=88
   const g=c.getContext('2d');g.fillStyle='#ff0112';g.fillRect(0,0,64,88);g.fillStyle='#1458ea';g.fillRect(64,0,64,88)
   return c.toDataURL().split(',')[1]
 })
 await target('#photoFile').setInputFiles({name:'two-colours.png',mimeType:'image/png',buffer:Buffer.from(source,'base64')})
 await target('#replacePhoto').waitFor()
 await click('#startShooting')
 const blueOnLeft=await target('#screen').evaluate(s=>{const a=s.getContext('2d').getImageData(201,410,1,1).data;return a[2]>a[0]})
 assert.ok(blueOnLeft,'Waist-level screen reverses the photograph')
 await click('#wind')
 await target('#speed').selectOption('B')
 await target('#aperture').selectOption('32')
 await click('#cock')
 const r=await target('#fire').boundingBox()
 await page.mouse.move(r.x+r.width/2,r.y+r.height/2)
 await page.mouse.down()
 await page.waitForTimeout(235)
 assert.equal(await target('body').evaluate(el=>el.classList.contains('exposing')),true)
 assert.equal(await target('#photoCount').textContent(),'00')
 await page.mouse.move(30,90);await page.mouse.up()
 assert.equal(await target('#photoCount').textContent(),'01')
 await click('#photos')
 const caption=await target('figcaption').textContent()
 assert.ok(Number(caption.match(/B ([0-9.]+)s/)[1])>=.21,caption)
 const [file]=await Promise.all([page.waitForEvent('download'),click('#sheets button:first-child')])
 assert.equal(file.suggestedFilename(),'C3-R01-contact.jpg')
 const sheet=await readFile(await file.path())
 assert.equal(sheet.readUInt16BE(0),0xffd8)
 await page.goto(app+'?example=1#unload')
 assert.equal(await target('#partAction').textContent(),'取出上仓成卷')
 await click('#partAction')
 assert.equal(await target('#partAction').textContent(),'空轴移上仓')
 assert.deepEqual(errors,[])
 console.log('Studio passed: lights, assembly, macro, still life, local photo orientation, B exposure, contact JPEG, exposed roll.')
}finally{await chrome.close()}
