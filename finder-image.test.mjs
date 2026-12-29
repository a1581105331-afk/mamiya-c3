// Regress the actual mesh, the magnifier and the hidden canvas texture
// through the same route. A grey texture can pass a 2D-only test.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,webkit} from 'playwright-core'
const wk=process.env.USE_WEBKIT==='1'
const browser=wk?await webkit.launch():await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1420,height:920},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{
   if(m.type()==='error'||/GL_INVALID|INVALID_(VALUE|ENUM|OPERATION)|Field (optics|rendering):/.test(m.text()))
     errors.push(m.text().slice(0,350))
 })
 const flush=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const click=async s=>{await p.locator(s).click();await flush()}
 async function sample(clip){
   const pic=await p.screenshot({type:'png',clip})
   return p.evaluate(async src=>{
     const im=new Image()
     im.src='data:image/png;base64,'+src
     await im.decode()
     const c=document.createElement('canvas')
     c.width=c.height=64
     const g=c.getContext('2d')
     g.drawImage(im,0,0,64,64)
     const buf=g.getImageData(0,0,64,64).data
     let mean=0,sq=0,dye=0
     for(let i=0;i<buf.length;i+=4){
       const y=buf[i+1]
       mean+=y/4096;sq+=y*y/4096
       dye+=Math.abs(buf[i]-buf[i+2])/4096
     }
     return [Math.round(Math.sqrt(sq-mean*mean)),Math.round(dye)]
   },pic.toString('base64'))
 }
 const check=async (id,clip)=>{
    const [contrast,colour]=await sample(clip)
    console.log(id,contrast,colour)
    assert.ok(contrast>16&&colour>7,'No projected image in '+id)
 }
 await p.goto(pathToFileURL(resolve(process.env.C3_PAGE||'.lab/展厅.html')).href+'#viewer')
 await click('#partAction')
 await click('[data-option=viewScreen]')
 await p.locator('#sceneLoading').waitFor({state:'hidden'})
 const glass={x:565,y:327,width:290,height:290}
 await check('ground glass',glass)
 await click('#shootRoll')
 await click('#optical')
 await click('#loupe')
 const b=await p.locator('#square').boundingBox()
 const circle={x:b.x+b.width*.27,y:b.y+b.width*.27,width:b.width*.46,height:b.width*.46}
 await check('loupe',circle)
 await p.locator('#focus').fill('43')
 await p.waitForTimeout(280);await flush()
 await check('loupe after focusing',circle)
 await click('#proof')
 await click('#outside')
 await p.evaluate(()=>location.hash='hood')
 await click('[data-option=screenView]')
 await check('return to ground glass',glass)
 assert.deepEqual(errors,[])
 console.log('PASS · ground image survives zoom, focus drag, proof and body transitions')
}finally{await browser.close()}
