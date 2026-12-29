// A sleeping GPU clears render-target pixels even if the camera model
// remains in memory. Compare what the user sees across a restoration.
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({
 executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
 ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const errors=[]
try{
 const page=await b.newPage({viewport:{width:958,height:723},reducedMotion:'reduce'})
 page.setDefaultTimeout(22000)
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(resolve('.lab/展厅.html')).href+'#film')
 const next=page.locator('#partAction')
 const shot=async()=>{
   await page.mouse.move(5,5)
   await page.locator('#note').waitFor({state:'hidden'})
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   return (await page.screenshot({clip:{x:131,y:98,width:700,height:505}})).toString('base64')
 }
 async function check(name){
   const label=await next.innerText()
   const before=await shot()
   await page.evaluate(async()=>{
     const canvas=document.querySelector('#viewport canvas')
     const gl=canvas.getContext('webgl2')
     const loss=gl.getExtension('WEBGL_lose_context')
     if(!loss)throw Error('Context loss extension unavailable')
     const once=type=>new Promise(resolve=>canvas.addEventListener(type,resolve,{once:true}))
     const lost=once('webglcontextlost')
     loss.loseContext()
     await lost
     await new Promise(r=>setTimeout(r,140))
     const restored=once('webglcontextrestored')
     loss.restoreContext()
     await Promise.race([restored,new Promise((_,reject)=>setTimeout(()=>reject(Error('WebGL did not recover')),13000))])
   })
   const after=await shot()
   assert.equal(await next.innerText(),label)
   const result=await page.evaluate(async frames=>{
     const pixels=await Promise.all(frames.map(async src=>{
       const image=new Image()
       image.src='data:image/png;base64,'+src
       await image.decode()
       const ctx=document.createElement('canvas').getContext('2d')
       ctx.canvas.width=image.width;ctx.canvas.height=image.height
       ctx.drawImage(image,0,0)
       return ctx.getImageData(0,0,image.width,image.height).data
     }))
     let changed=0,err=0,energy=0
     for(let i=0;i<pixels[0].length;i+=4){
       const d=[0,1,2].map(j=>Math.abs(pixels[0][i+j]-pixels[1][i+j]))
       if(Math.max(...d)>9)changed++
       energy+=pixels[0][i+1]
       err+=d[0]+d[1]+d[2]
     }
     const n=pixels[0].length/4
     return {changed:changed/n,mae:err/(3*n),mean:energy/n}
   },[before,after])
   console.log('Restored',name,label,result)
   assert.deepEqual(errors,[])
   assert.ok(result.mean>19&&result.changed<.006&&result.mae<.5,name+' did not recover')
 }
 // The paper is threaded but the start marks have yet to be aligned.
 for(const s of ['空轴移上仓','下仓装新卷','穿入背纸']){
   assert.equal(await next.innerText(),s)
   await next.click()
 }
 assert.equal(await next.innerText(),'摇至红点')
 await check('paper')
 for(const s of ['摇至红点','合上后盖','锁紧后盖','顺转过片','逆转复位','折回摇柄']){
   assert.equal(await next.innerText(),s)
   await next.click()
 }
 await page.evaluate(()=>location.hash='viewer')
 await page.locator('[data-option=seeGlass]').waitFor()
 if((await next.innerText())==='展开取景罩')await next.click()
 await check('viewing lens')
 assert.equal(await page.locator('#number').textContent(),'01')
 await page.evaluate(()=>location.hash='wheel')
 await page.locator('[data-option=wheelJournal]').waitFor()
 await next.click()
 await check('focus wheel')
 assert.equal(await page.locator('#number').textContent(),'01')
 await page.locator('[data-option=wheelJournal]').click()
 assert.deepEqual(errors,[])
}finally{await b.close()}
