// Compare the actual renderer against a prior unpacked preview at the
// identical viewport, orbit and film state. All images stay in test output.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chapters} from '../../src/guide/lessons.mjs'

const wk=process.env.WK==='1'
const engine=wk?'webkit':'chrome'
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
const dest=resolve(process.env.XR||'.test-output','appearance-'+engine)
const errors=[],report=[],prior=process.env.REFERENCE
mkdirSync(dest,{recursive:true})
try{
 const compare=await browser.newPage()
 const frames=new Map()
 for(const old of prior?[true,false]:[false]){
  const p=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'})
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
      if(this.tagName==='AUDIO')this.muted=true
      return play.apply(this,args)
    }
  })
  await p.goto(pathToFileURL(resolve(old?prior:'preview','index.html')).href)
  // Moving the transparent viewport for the test otherwise puts the
  // header and controls directly behind the camera. Isolate the camera
  // against the same opaque page colour in both versions.
  await p.addStyleTag({content:'#visualPort{position:fixed!important;left:0!important;top:0!important;width:354px!important;height:436px!important;min-height:0!important;max-height:none!important;border-radius:0!important;z-index:9!important;background-color:var(--black)!important}'})
  const click=sel=>p.locator(sel).evaluate(e=>e.click())
  if(old)await click('#model')
  await p.waitForSelector('#visualPort[data-state=ready]')
  await click('#parts [data-view=body]')
  await p.waitForFunction(()=>document.querySelector('#visualPort img').hidden)
  const snap=async id=>{
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
    assert.ok(await p.locator('#visualPort canvas').isVisible(),id+' camera hidden')
    const data=await p.screenshot({path:resolve(dest,(old?'ref-':'new-')+id+'.png'),scale:'css',clip:{x:0,y:0,width:354,height:436}})
    if(old){frames.set(id,data.toString('base64'));return}
    if(!prior)return
    const diff=await compare.evaluate(async pair=>{
      const [a,b]=await Promise.all(pair.map(async str=>{
        const im=new Image()
        im.src='data:image/png;base64,'+str
        await im.decode()
        const c=document.createElement('canvas')
        c.width=im.width;c.height=im.height
        const g=c.getContext('2d')
        g.drawImage(im,0,0)
        return g.getImageData(0,0,c.width,c.height).data
      }))
      let err=0,changed=0,total=0
      for(let j=0;j<a.length;j+=4){
        const r=Math.abs(a[j]-b[j]),g=Math.abs(a[j+1]-b[j+1]),d=Math.abs(a[j+2]-b[j+2])
        err+=r+g+d
        if(Math.max(r,g,d)>8)changed++
        total+=b[j+1]
      }
      const n=a.length/4
      return {mae:err/n/3,changed:changed/n,luma:total/n}
    },[frames.get(id),data.toString('base64')])
    report.push({id,...diff})
    console.log(id,diff.mae.toFixed(4),diff.changed.toFixed(5),diff.luma.toFixed(1))
  }
  for(const mode of ['body','glass','hood','crank','rear']){
    await click('#parts [data-view='+mode+']')
    await snap(mode)
  }
  await click('#manual')
  const stops=new Set(['0-2','0-5','1-3','1-6','2-4','3-6','4-5','4-6','4-7'])
  for(const [c,chapter] of chapters.entries()){
    await p.locator('#chapters').selectOption(String(c))
    for(const [k,step] of chapter.steps.entries()){
      const key=c+'-'+k
      await p.waitForSelector('#go:enabled')
      const title=await p.locator('#heading').textContent()
      assert.equal(title,step.title,key)
      if(stops.has(key))await snap(key)
      await click('#go')
    }
    await p.waitForSelector('#go:enabled')
  }
  await p.close()
 }
 assert.deepEqual(errors,[])
 writeFileSync(resolve(dest,'report.json'),JSON.stringify(report,null,2))
 assert.deepEqual(report.filter(v=>v.luma<5),[])
 const changed=report.filter(v=>v.mae>.45||v.changed>.004).map(v=>v.id)
 // The 1.0.6 guide deliberately shows the cocking roller from its own
 // side and frames the detached lens board and swung clip in full.
 if(prior&&process.env.REFERENCE_VERSION==='1.0.5'){
   assert.deepEqual(changed,['2-4','4-5','4-6'])
 }else assert.deepEqual(changed,[])
 console.log('PASS',engine,report.length)
}finally{await browser.close()}
