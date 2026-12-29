// Release guards and timed exposures through real DOM events on the offline page.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,webkit} from 'playwright-core'
const useWebKit=process.env.USE_WEBKIT==='1'
const b=useWebKit?await webkit.launch():await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1420,height:940},reducedMotion:'reduce'})
 p.setDefaultTimeout(20000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/Field (optics|rendering):|Exposure failed/.test(m.text()))errors.push(m.text().slice(0,320))})
 const go=key=>p.goto(pathToFileURL(resolve(process.env.C3_PAGE||'.lab/展厅.html')).href+'?test='+key+'#'+key)
 const find=s=>p.locator(s),txt=s=>find(s).textContent()
 const click=s=>find(s).click(),ready=()=>find('#sceneLoading').waitFor({state:'hidden'})
 const select=(s,val)=>find(s).selectOption(String(val))
 const status=async()=>[+(await txt('#number')),+(await txt('#photoCount')),await txt('#cock span')]
 const hold=async()=>{
   const r=await find('#fire').boundingBox()
   await p.mouse.move(r.x+r.width/2,r.y+r.height/2)
   await p.mouse.down()
 }
 const luminance=()=>find('#screen').evaluate(c=>{
   const t=document.createElement('canvas')
   t.width=t.height=32
   const g=t.getContext('2d')
   g.drawImage(c,0,0,32,32)
   const p=g.getImageData(0,0,32,32).data
   let y=0
   for(let i=1;i<p.length;i+=4)y+=p[i]
   return y/1024
 })
 await go('unit')
 await click('[data-option=cap]')
 await click('#shootRoll')
 assert.equal(await txt('#partAction'),'取下镜头盖')
 assert.ok(await find('#finder').isHidden())
 await click('#partAction')
 await click('#shootRoll')
 await ready()
 assert.deepEqual(await status(),[1,0,'上弦'])
 // A completely unrecordable uniform field must not change the counter,
 // locking pin, saved files, or shutter state.
 const flat=async color=>{
   await click('#sceneButton')
   const png=await p.evaluate(col=>{
     const c=document.createElement('canvas')
     c.width=c.height=100
     const g=c.getContext('2d');g.fillStyle=col;g.fillRect(0,0,100,100)
     return c.toDataURL().split(',')[1]
   },color)
   await find('#photoFile').setInputFiles({name:'plate.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
   await find('#replacePhoto').waitFor()
   await p.waitForFunction(()=>document.querySelector('#photoFile').value==='')
   await click('#startShooting')
   await ready()
 }
 await flat('#000')
 await select('#aperture',32)
 await select('#speed',500)
 await click('#cock')
 await click('#fire')
 assert.match(await txt('#note'),/全黑/)
 assert.deepEqual(await status(),[1,0,'已上弦'])
 await flat('#fff')
 await select('#aperture',2.8)
 await select('#speed',1)
 await click('#fire')
 assert.match(await txt('#note'),/全白/)
 assert.deepEqual(await status(),[1,0,'已上弦'])
 await select('#speed','B')
 await hold();await p.waitForTimeout(170);await p.mouse.up()
 assert.match(await txt('#note'),/全白/)
 assert.deepEqual(await status(),[1,0,'已上弦'])
 await click('#sceneButton')
 await click('[data-scene=still]')
 await click('#startShooting');await ready()
 await select('#aperture',22)
 await hold()
 await p.waitForTimeout(175)
 const early=await luminance()
 console.log('B starts',early,await txt('#note'),await txt('#deviation'))
 await p.mouse.move(20,80)
 await p.waitForTimeout(605)
 const late=await luminance()
 console.log('B holds',late,await txt('#note'),await txt('#deviation'))
 assert.ok(late-early>18,'Rising time integral')
 assert.equal(+(await txt('#photoCount')),0)
 await p.mouse.up()
 assert.deepEqual(await status(),[1,1,'上弦'])
 console.log('Live B, sampled levels',early,late,await txt('#note'))
 await click('#wind');await click('#cock')
 await find('#fire').focus();await p.keyboard.down('Space')
 await p.waitForTimeout(245)
 await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
 await p.keyboard.up('Space')
 assert.deepEqual(await status(),[2,2,'上弦'])
 assert.ok(!await find('body').evaluate(el=>el.classList.contains('exposing')))
 await click('#fire')
 assert.deepEqual(await status(),[2,2,'上弦'])
 await click('#photos')
 assert.equal(await find('#rolls figure').count(),2)
 assert.match(await find('#rolls figure:first-child figcaption').textContent(),/B [0-9.]+s/)
 assert.deepEqual(errors,[])
 console.log('PASS · cap guard, blank frame and B rollback, integral, out-of-bounds, blur, no double fire')
}finally{await b.close()}
