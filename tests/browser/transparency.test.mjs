// End-to-end through the exported, standalone entry point. No test hooks in the UI.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {unzipSync} from 'three/addons/libs/fflate.module.js'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
const wk=process.env.USE_WEBKIT==='1'
const dir=process.env.E100_PROOFS
const pageURL=process.env.C3_URL||pathToFileURL(resolve(process.env.C3_PAGE||'展厅.html')).href
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
const mobile=wk||process.env.MOBILE==='1'
try{
 const p=await browser.newPage({hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',deviceScaleFactor:mobile?2:1,viewport:mobile?{width:440,height:956}:{width:1440,height:940}})
 const errors=[]
 if(dir)await mkdir(dir,{recursive:true})
 const snap=async name=>{if(dir)await p.screenshot({path:join(dir,name+'.png')})}
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url().slice(0,100))})
 p.on('request',r=>{if(!/^(file:|blob:|data:)/.test(r.url())&&new URL(r.url()).origin!==new URL(pageURL).origin)errors.push('External '+r.url().slice(0,120))})
 p.on('console',m=>{if(m.type()==='error'||/Field (optics|rendering):/.test(m.text()))errors.push(m.text().slice(0,480))})
 const el=s=>p.locator(s)
 const txt=s=>el(s).textContent()
 const click=s=>el(s)[mobile?'tap':'click']()
 const change=(s,value)=>el(s).selectOption(String(value))
 const exp=async(f,s)=>{await change('#aperture',f);await change('#speed',s)}
 const ready=()=>el('#sceneLoading').waitFor({state:'hidden'})
 const ev=async()=>+(await txt('#reading')).split(' ')[1]
 const act=async()=>{await click('#cock');await click('#fire')}
 const frame=async()=>+(await txt('#number'))
 const count=async()=>+(await txt('#photoCount'))
 const wind=async()=>await click('#wind')
 const open=async name=>{
   await click('#sceneButton')
   await click('[data-scene='+name+']')
   await click('#startShooting')
   await ready()
 }
 const pixels=(id='#screen')=>el(id).evaluate(async image=>{
   if(image.tagName==='IMG')await image.decode()
   const c=document.createElement('canvas')
   // Bin by exact pixel area. GPU display filters are implementation
   // dependent and may alias at a 10:1 reduction on WebKit.
   const w=image.naturalWidth||image.width
   c.width=c.height=w
   const g=c.getContext('2d')
   g.drawImage(image,0,0)
   const raw=g.getImageData(0,0,w,w).data
   c.width=c.height=1
   const total=144
   const luma=new Array(total*total).fill(0),scale=total/w
   for(let y=0;y<w;y++){
     const top=y*scale,bottom=(y+1)*scale
     for(let x=0;x<w;x++){
       const left=x*scale,right=(x+1)*scale
       const i=4*(x+y*w)
       const light=(raw[i]+2*raw[i+1]+raw[i+2])*.25
       for(let sy=Math.floor(top);sy<bottom&&sy<total;sy++)
       for(let sx=Math.floor(left);sx<right&&sx<total;sx++){
         luma[sx+total*sy]+=light*(Math.min(sx+1,right)-Math.max(sx,left))*(Math.min(sy+1,bottom)-Math.max(sy,top))
       }
     }
   }
   let y=0,sq=0,ac=0,clipped=0
   for(let i=0;i<luma.length;i++){
     const v=luma[i]
     if(i>=144)ac+=Math.abs(v-luma[i-144])
     if(v>=250||v<5)clipped++
     y+=v;sq+=v*v
   }
   const len=luma.length
   return {level:y/len,variance:sq/len-(y/len)**2,edge:ac/len,clip:clipped/len,luma}
 })
 const diff=(a,b,flip=false)=>a.luma.reduce((v,y,i)=>v+Math.abs(y-b.luma[flip?i+143-2*(i%144):i]),0)/a.luma.length
 const aim=async()=>{
   const advice=(await txt('#advice')).match(/ƒ\/([.\d]+)\s+·\s+(?:1\/(\d+)|(1) s)/)
   assert.ok(advice,await txt('#advice'))
   await exp(advice[1],advice[2]||advice[3])
   assert.ok(Math.abs(parseFloat((await txt('#deviation')).match(/([+−-]?[0-9.]+)\s+EV$/)[1].replace('−','-')))<.61)
 }
 p.setDefaultTimeout(22500)
 await p.goto(pageURL+'#e100')
 const locale=await p.evaluate(()=>document.documentElement.lang)
 await ready()
 assert.equal(await frame(),1)
 assert.equal(await count(),0)
 const box=await el('#fire').boundingBox()
 assert.ok(box.y+box.height<=p.viewportSize().height,'Full release visible')
 const reference=await ev()
 // A spot measures the subject. It must not change the film exposure.
 const centre=await pixels()
 const pane=await el('#screen').boundingBox()
 const spot=async(x,y)=>{
   const position={x:x*pane.width,y:y*pane.height}
   await el('#screen')[mobile?'tap':'click']({position})
   assert.ok(await el('#spot').isVisible())
   assert.equal(await txt('#meterMode'),{'zh-CN':'点测光',ja:'スポット',en:'Spot'}[locale])
   return ev()
 }
 const paint=await spot(.42,.663),rubber=await spot(.598,.834)
 console.log('Yellow paint vs shadow',paint,rubber)
 assert.ok(paint-rubber>1.55)
 assert.ok(diff(centre,await pixels())<.01)
 await snap('spot')
 await click('#meterMode')
 assert.equal(await ev(),reference)
 assert.ok(await el('#spot').isHidden())
 await click('#fire')
 assert.equal(await count(),0)
 assert.equal(await frame(),1)
 await wind()
 assert.equal(await frame(),1)
 // Fixed aperture, manual 1 EV shutter brackets. Meter must stay put.
 await click('#optical')
 await exp(5.6,125)
 const ground=await pixels()
 await exp(16,500)
 const unaffected=await pixels()
 assert.ok(diff(ground,unaffected)<.01)
 await click('#proof')
 const bracket=[]
 for(const [i,s] of [500,250,125].entries()){
   await exp(5.6,s)
   const img=await pixels()
   console.log('Frame',i+1,'EV',reference,await txt('#deviation'),img.level.toFixed(1),img.edge.toFixed(1))
   assert.equal(reference,await ev())
   assert.ok(img.variance>340)
   if(i)assert.ok(img.level-bracket[i-1].level>15)
   bracket.push(img)
   if(i===1)await snap('meter')
   await act()
   assert.equal(await count(),i+1)
   await click('#fire');assert.equal(await count(),i+1)
   await wind()
   assert.equal(await frame(),i+2)
 }
 await click('#photos')
 assert.equal(await el('#rolls figure').count(),3)
 await snap('bracket')
 await click('#rolls figure:nth-child(2) button')
 const recorded=await pixels('#positive')
 const aligned=diff(bracket[1],recorded,true),wrong=diff(bracket[1],recorded)
 console.log('Preview and transparency difference',aligned.toFixed(2),'without mirror',wrong.toFixed(2))
 assert.ok(aligned<6&&wrong>4*aligned)
 await click('#slideImage')
 assert.ok(await el('#slideImage').evaluate(e=>e.clientWidth>e.parentNode.clientWidth))
 await click('#forwardOne')
 assert.match(await txt('#shotData'),/125/)
 await click('#slide [data-close]')
 await click('#gallery [data-close]')
 await open('meadow')
 await aim();await snap('meadow')
 const near=await pixels(),initialFocus=await el('#focus').inputValue()
 await el('#focus').fill('0');await p.waitForTimeout(250)
 const distant=await pixels()
 assert.ok(diff(near,distant)>7)
 await el('#focus').fill(initialFocus)
 await p.waitForTimeout(250)
 await aim()
 await act();await wind()
 await click('[data-mm="105"]')
 assert.match(await txt('#lensName'),/105/)
 await aim()
 const longer=await pixels()
 assert.ok(diff(near,longer)>14)
 await snap('long')
 await act();await wind()
 await click('[data-mm="80"]')
 await open('lake')
 const lake1=await ev()
 await aim();await act();await wind()
 await click('#sceneButton')
 await snap('places')
 await click('#nextLight');await click('#startShooting');await ready()
 assert.ok(Math.abs(lake1-await ev())>1.5)
 await aim();await act();await wind()
 for(const name of ['pond','harbour','arcade','night','still']){
   await open(name)
   await aim()
   console.log('Frame',await frame(),name,'EV',await ev(),await txt('#deviation'))
   const photo=await pixels()
   assert.ok(photo.level>28&&photo.level<224&&photo.variance>180,name)
   if(name==='night')await snap('night')
   await act()
   await wind()
 }
 assert.equal(await count(),12)
 assert.equal(await frame(),12)
 await el('#gallery').waitFor()
 assert.equal(await el('#rolls figure').count(),12)
 await snap('twelve')
 const [dl]=await Promise.all([p.waitForEvent('download'),click('#sheets button:last-child')])
 const bytes=await readFile(await dl.path())
 if(dir)await writeFile(join(dir,'roll.zip'),bytes)
 const files=unzipSync(bytes)
 assert.equal(Object.keys(files).length,14)
 assert.equal(Object.keys(files).filter(k=>k.endsWith('.jpg')).length,13)
 const csv=new TextDecoder().decode(files['exposures.csv'])
 assert.equal(csv.split('\r\n').length,13)
 assert.ok(csv.includes({'zh-CN':'卷号,格号',ja:'ロール,コマ',en:'Roll,Frame'}[locale]))
 assert.equal(csv.split('\r\n').every(row=>row.split(',').length===16),true)
 if(locale==='en')assert.doesNotMatch(csv,/[一-龥]/)
 console.log(csv.split('\r\n').slice(1,4).join('\n'))
 for(const [path,data] of Object.entries(files))if(path.endsWith('.jpg')){
   assert.equal(data[0],255);assert.equal(data[1],216)
   assert.ok(data.length>20000)
 }
 await click('#anotherRoll')
 await ready()
 assert.equal(await frame(),1)
 assert.equal(await count(),12)
 await open('street')
 await aim();await act()
 assert.equal(await count(),13)
 await click('#photos')
 assert.equal(await el('#rollSelect option').count(),2)
 assert.equal(await el('#rolls figure').count(),1)
 await change('#rollSelect',1)
 assert.equal(await el('#rolls figure').count(),12)
 assert.deepEqual(errors,[])
 console.log('PASS · 2 rolls, 12-slide table, ZIP bytes',bytes.length)
}finally{await browser.close()}
