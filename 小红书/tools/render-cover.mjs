// Run after node build.mjs when the opening camera or lighting changes.
// Render the same 166 x 199 mm frame as the live C3 and 50 mm of studio
// floor below it. Extend the camera frustum without stretching the body.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const hero=readFileSync('preview/index.html','utf8').match(/id="hero" src="([^"]+)"/)[1]
const out=await build({stdin:{resolveDir:resolve('.'),contents:`
 import {attach} from './src/studio.mjs'
 import {CameraC3} from '../src/camera/mechanics.mjs'
 window.cover=async src=>{
   const picture=new Image()
   picture.src=src
   await picture.decode()
   const port=document.createElement('div')
   port.style.cssText='width:2490px;height:3735px'
   const still=document.createElement('div')
   still.id='stillFrame'
   still.style.height='2985px'
   port.appendChild(still)
   port.setAttribute('data-cover','')
   document.body.appendChild(port)
   const state=new CameraC3()
   let yes,no
   const ready=new Promise((resolve,reject)=>{yes=resolve;no=reject})
   const camera=await attach(port,picture,{
     stage:()=>{},state:()=>state,draw:yes,fail:()=>no(Error('No frame'))
   })
   camera.set(state,'body',false,true)
   await ready
   const c=port.querySelector('canvas')
   if(c.width!==2490||c.height!==3735)throw Error('Opening aspect changed')
   return c.toDataURL('image/png')
 }`},bundle:true,write:false,define:{__STUDY__:'false'},
 plugins:[{name:'poster-pixels',setup(b){
   b.onLoad({filter:/studio\.mjs$/},({path})=>{
     const source=readFileSync(path,'utf8')
     assert(source.includes('Math.sqrt(900000/(w*h))'))
     return {contents:source.replace('Math.sqrt(900000/(w*h))','1').replace("powerPreference:'high-performance'","preserveDrawingBuffer:true,powerPreference:'high-performance'")}
   })
 }}]})
const errors=[]
const photo=process.argv.includes('--photo')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']})
try{
  const p=await browser.newPage({viewport:{width:2490,height:3735},deviceScaleFactor:1,reducedMotion:'reduce'})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
  await p.addScriptTag({content:out.outputFiles[0].text})
  const url=await p.evaluate(src=>window.cover(src),hero)
  const frame=Buffer.from(url.split(',')[1],'base64')
  assert.equal(frame.readUInt32BE(16),2490)
  assert.equal(frame.readUInt32BE(20),3735)
  assert.deepEqual(errors,[])
  if(photo){
    // Standalone product photograph. Use the live canvas at native density
    // and leave the note, navigation, QR code and simulator chrome out.
    mkdirSync('验收',{recursive:true})
    await p.addStyleTag({content:`
      body{margin:0;overflow:hidden;position:relative;width:2490px;height:3320px;
        background:radial-gradient(ellipse 59% 49% at 48% 45%,#49494d 0%,#232327 59%,#0b0b0d 100%)}
      canvas{position:absolute;left:54px;top:142px}
    `})
    const png=await p.screenshot({path:'验收/07-无字封面.png',clip:{x:0,y:0,width:2490,height:3320}})
    assert.equal(png.readUInt32BE(16),2490)
    assert.equal(png.readUInt32BE(20),3320)
    console.log('3:4 photograph',png.length,'bytes')
  }else{
    const webp=execFileSync('cwebp',['-quiet','-sharp_yuv','-q','93','-m','6','-resize','1328','1992','-o','-','--','-'],{input:frame,maxBuffer:8<<20})
    assert(webp.length>80000&&webp.length<650*1024)
    writeFileSync('src/camera.webp',webp)
    console.log('Opening pose',webp.length,'bytes')
  }
}finally{await browser.close()}
