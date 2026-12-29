import {chromium,webkit} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {develop} from '../src/slide.mjs'
import {meter} from '../../src/film/e100.mjs'
import {reference} from '../src/film.mjs'

const wk=process.env.WK==='1'
const browser=wk?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args:['--enable-gpu','--enable-unsafe-swiftshader']
})
try{
  for(const fallback of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true})
    page.setDefaultTimeout(10000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(!/^(data|file|blob):/.test(r.url()))errors.push(r.url())})
    await page.addInitScript(disable=>{
      window.sounds=[]
      let tapping=false
      addEventListener('click',()=>{tapping=true},true)
      addEventListener('click',()=>{tapping=false})
      HTMLAudioElement.prototype.play=function(){
        window.sounds.push([this.getAttribute('src'),tapping])
        return Promise.resolve()
      }
      const append=Node.prototype.appendChild
      Node.prototype.appendChild=function(el){
        if(el.nodeName==='SCRIPT'&&el.src.endsWith('/studio.js'))return el
        return append.call(this,el)
      }
      const context=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(name,...a){
        if(disable&&this.id==='liveView'&&name==='webgl2')return null
        return context.call(this,name,...a)
      }
      const reads=window.reads=[]
      const c=CanvasRenderingContext2D.prototype,read=c.getImageData
      c.getImageData=function(x,y,w,h,...opts){
        if(this.canvas.id!=='test')reads.push([this.canvas.id,w,h])
        return read.call(this,x,y,w,h,...opts)
      }
      window.count=0
      const put=c.putImageData
      c.putImageData=function(...args){
        if(this.canvas.id==='screen')window.count++
        return put.apply(this,args)
      }
      if(window.WebGL2RenderingContext){
        const gl=WebGL2RenderingContext.prototype,draw=gl.drawArrays
        gl.drawArrays=function(...args){
          draw.apply(this,args)
          if(this.canvas.id==='liveView'){
            window.count++
            if(window.take){const fn=window.take;window.take=null;fn(this.canvas)}
          }
        }
      }
    },fallback)
    const $=id=>page.locator('#'+id),tap=id=>$(id).tap()
    await page.goto(pathToFileURL(resolve('preview/index.html')).href)
    await page.evaluate(()=>{
      const c=document.createElement('canvas')
      c.width=1200;c.height=900
      const g=c.getContext('2d',{alpha:false})
      const colours=['#8c4621','#c79274','#1c754e','#292783','#cbb97b','#75a2dd','#242126','#929292']
      function paint(){
        if(window.empty){
          g.fillStyle=window.empty
          g.fillRect(0,0,c.width,c.height)
          return
        }
        for(let y=0;y<6;y++)for(let x=0;x<8;x++){
          g.fillStyle=colours[(x+3*y)%colours.length]
          g.fillRect(x*150,y*150,150,150)
        }
      }
      paint()
      window.clock=setInterval(paint,40)
      const stream=c.captureStream(25)
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>stream}})
    })
    await tap('return')
    await page.waitForFunction(()=>window.count>=5)
    const active=await $('liveView').isVisible()
    assert.equal(active,!fallback,'unexpected live rendering path')
    const more=async n=>{
      const start=await page.evaluate(()=>window.count)
      await page.waitForFunction(end=>window.count>=end,start+n)
    }
    await page.evaluate(()=>{window.reads.length=0})
    await more(7)
    const reads=await page.evaluate(()=>window.reads)
    if(!fallback)assert.deepEqual(reads,[])
    else assert.ok(reads.every(([id,w,h])=>id==='screen'&&w===h&&w<=648))
    async function compare(lens,aperture,speed){
      const result=await page.evaluate(async lens=>{
        const layer=document.getElementById('liveView'),video=document.getElementById('sensor')
        const n=layer.width
        function canvas(){
          const c=document.createElement('canvas')
          c.width=c.height=n;c.id='test'
          return c.getContext('2d',{alpha:false,willReadFrequently:true})
        }
        const actual=canvas(),raw=canvas(),side=video.videoHeight*80/lens
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('missing GPU frame')),2600)
          window.take=source=>{
            actual.drawImage(source,0,0)
            raw.drawImage(video,(video.videoWidth-side)/2,(video.videoHeight-side)/2,side,side,0,0,n,n)
            clearTimeout(timer);resolve()
          }
        })
        const points=[]
        for(let y=0;y<6;y++)for(let x=1;x<7;x++){
          const u=Math.floor((.5+((x+.5)*150-600)/side)*n)
          const v=Math.floor((.5+((y+.5)*150-450)/side)*n)
          if(u<2||v<2||u>=n-2||v>=n-2)continue
          const rgb=g=>Array.from(g.getImageData(u,v,1,1).data.slice(0,3))
          points.push([(v*n+u)*4,rgb(raw),rgb(actual)])
        }
        return {n,points}
      },lens)
      const {n,points}=result,data=new Uint8ClampedArray(n*n*4)
      const s={lens,aperture,speed,focus:0,light:{ev:reference}}
      for(const [i,p] of points)data.set(p,i)
      develop({width:n,data},s,meter(s).exposure)
      const errors=points.flatMap(([i,,p])=>p.map((v,j)=>Math.abs(v-data[i+j])))
      const max=Math.max(...errors),mean=errors.reduce((s,x)=>s+x,0)/errors.length
      console.log('live / CPU colour check',lens,aperture,speed,n,points.length,{max,mean})
      assert.ok(max<=7&&mean<2.5,'unexpected colour error')
    }
    if(!fallback)await compare(80,5.6,125)
    await tap('optical')
    await page.waitForSelector('#gate.direct.mirror')
    assert.equal(await $('sensor').evaluate(v=>getComputedStyle(v).opacity),'1')
    assert.equal(await $('liveView').isVisible(),false)
    const start=await page.evaluate(()=>window.count)
    await page.waitForTimeout(220)
    assert.equal(await page.evaluate(()=>window.count),start,'drawing under native video')
    await tap('proof');await more(2)
    const box=await $('screen').boundingBox()
    await page.mouse.move(box.x+box.width*.57,box.y+box.height*.5)
    await page.mouse.down()
    await page.waitForSelector('#gate.direct:not(.mirror)')
    await page.mouse.up();await more(2)
    await tap('practice')
    await page.evaluate(()=>{window.reads.length=0})
    await page.waitForTimeout(800)
    const manual=await page.evaluate(()=>window.reads)
    if(!fallback)assert.ok(manual.length>=1&&manual.length<=6&&manual.every(([,w,h])=>w===144&&h===144))
    await tap('screen')
    assert.ok(await $('point').isVisible())
    await $('speed').selectOption('250')
    if(!fallback)await compare(80,5.6,250)
    await page.locator('[data-lens="105"]').tap()
    await $('speed').selectOption('60')
    await more(4)
    if(!fallback)await compare(105,5.6,60)
    await $('aperture').selectOption('11')
    await tap('quick')
    await more(3)
    if(!fallback)await compare(105,5.6,125)
    await tap('advance')
    for(const empty of ['#000','#fff']){
      await page.evaluate(c=>{window.empty=c},empty)
      await more(6)
      await tap('fire')
      await page.waitForTimeout(100)
      assert.ok(await $('review').isHidden())
      assert.equal(await $('fire').getAttribute('aria-disabled'),'false')
      assert.ok((await $('counter').textContent()).includes('01'))
    }
    await page.evaluate(()=>{window.empty=null})
    await more(6)
    if(!fallback){
      const lost=await $('liveView').evaluate(c=>{
        const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context')
        ext?.loseContext()
        return !!ext
      })
      if(lost){
        await page.waitForFunction(()=>document.getElementById('liveView').hidden&&document.getElementById('screen').width>1)
        await tap('practice')
        await more(3)
        await tap('quick')
      }
    }
    await tap('fire')
    await $('review').waitFor()
    assert.equal(await $('review').evaluate(c=>c.width),1080)
    assert.deepEqual(await page.evaluate(()=>window.sounds),[])
    await tap('advance')
    await more(3)
    await tap('advance')
    await tap('sound')
    await page.evaluate(()=>{window.sounds.length=0;window.empty='#000'})
    await more(6)
    await tap('fire')
    assert.deepEqual(await page.evaluate(()=>window.sounds),[])
    assert.ok(await $('review').isHidden())
    await page.evaluate(()=>{window.empty=null})
    await more(6)
    await tap('fire')
    await $('review').waitFor()
    const audio=await page.evaluate(()=>window.sounds)
    assert.equal(audio.length,1)
    assert.ok(audio[0][0].endsWith('.mp3')&&audio[0][1],'sound was outside click')
    await tap('logo')
    assert.ok(await $('sensor').evaluate(v=>!v.srcObject))
    await page.evaluate(()=>clearInterval(window.clock))
    assert.deepEqual(errors,[])
    await page.close()
    console.log('PASS',browser.version(),fallback?'fallback':'WebGL2','live preview, meter, optical, comparison, shutter')
  }
}finally{await browser.close()}
