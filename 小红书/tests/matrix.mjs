import {chromium,webkit} from 'playwright-core'
import {resolve} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const wk=process.env.WK==='1'
const browser=wk?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const out=resolve(process.env.XR||'.test-output',wk?'wk-matrix':'chrome-matrix')
mkdirSync(out,{recursive:true})
const devices=[
 [375,667,58,0],[375,812,88,34],[390,844,94,34],[393,812,86,34],[393,852,97,34],[402,874,100,34],
 [414,896,86,34],[428,926,92,34],[430,932,97,34],[440,956,100,34],
 [360,740,80,24],[360,800,72,28],[412,915,83,24],[384,854,81,30],[320,640,70,16],
 [667,375,45,0],[812,375,43,21],[844,390,44,21],[956,440,47,21],[800,360,42,21]]
const errors=[],rows=[]
try{
 const p=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:2,viewport:{width:390,height:844},reducedMotion:'reduce'})
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
   // Keep this test at the busy poster until layout checks complete.
   // smoke and startup tests exercise the actual GPU and the recovered UI.
   window.testBounds=[94,34]
   const original=Node.prototype.appendChild
   Node.prototype.appendChild=function(el){
     if(el.nodeName==='SCRIPT'&&el.src.endsWith('/studio.js')){window.pendingStudio=el;return el}
     return original.call(this,el)
   }
   window.xhs={launchOptions:{miniToolEnv:{buildVersion:'9560077'}},miniTool:{getWindowInfo:async()=>{
     const [t,b]=window.testBounds,l=innerWidth>innerHeight?45:0
     return {windowWidth:innerWidth,windowHeight:innerHeight,safeArea:{top:t-38,left:l,right:innerWidth-l,bottom:innerHeight-b},
        menuButtons:{capsule:{left:innerWidth-110,top:t-34,bottom:t,right:innerWidth-10,width:100,height:34}}}
   }}}
 })
 await p.goto(pathToFileURL(resolve('preview/index.html')).href)
 await p.waitForSelector('#return:enabled')
 await p.locator('#hero').evaluate(el=>el.decode())
 const click=id=>p.locator('#'+id).evaluate(el=>el.click())
 const sync=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))))
 for(const mode of ['body','ready','quick','shoot']){
 if(mode==='ready'){
   // Isolate layout and DOM hit testing from GPU speed. The real render
   // and real touch paths run in touch.mjs and part-taps.mjs.
   await p.evaluate(()=>{
     window.C3Studio={async attach(port,picture,hooks){
       requestAnimationFrame(hooks.draw)
       return {set(){},resize(){},suspend(){},resume(){}}
     }}
     pendingStudio.onload()
   })
   await p.waitForSelector('#partList:enabled')
 }
 if(mode==='quick'){await click('tips');await click('trySample')}
 if(mode==='shoot')await click('practice')
 for(const [width,height,top,bottom] of devices){
   await p.evaluate(d=>window.testBounds=d,[top,bottom])
   await p.setViewportSize({width,height})
   await sync()
   for(const lang of ['zh','en','ja']){
     await p.selectOption('#lang',lang)
     const row=await p.evaluate(([mode,lang,top,bottom])=>{
       const $=s=>document.querySelector(s)
       const rect=s=>$(s).getBoundingClientRect()
       const ceil=Math.ceil
       const model=mode==='body'||mode==='ready'
       const over=[...document.querySelectorAll(model?'nav button,#parts button,#alternatives button,#cameraActions button,.loadLine,#loadStep':'#controls button:not([hidden]),nav button,#flow button:not([hidden])')].filter(n=>n.scrollWidth>n.clientWidth+2).map(n=>n.id||n.innerText)
       const hit=[]
       if(!model&&$('#manualExposure').hidden!==(mode==='quick'))hit.push('exposure mode')
       for(let el of model?['#return','#sound','#lang','#tips','#snap','#pick','#manual']:['#fire','#advance','#album','#quick','#practice','#sound','#lang','#help','#optical','#proof',...(mode==='shoot'?['#speed','#aperture','#method','#advice']:[])]){
         const r=rect(el),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
         if(!$(el).contains(n))hit.push(el)
       }
       if(rect('#logo').right>rect('nav').left+1||rect('#sound').width<32||rect('#sound svg').width<12)hit.push('header')
       if(model){
         const state=rect('.loadCard'),view=rect($('#parts').hasAttribute('data-wait')?'#parts':'#visualPort')
         if(mode==='body'&&(state.bottom>view.bottom||state.top<view.top||state.left<view.left||state.right>view.right))hit.push('loading')
         if(innerWidth<innerHeight){
           const scene=rect('#visualPort')
           if(rect('header').bottom>scene.top||mode==='body'&&state.top<scene.bottom||rect('#stillFrame').bottom>innerWidth*1.14+1)hit.push('cover')
           if(rect('#parts').top<scene.bottom||rect('#stock').top<scene.bottom)hit.push('parts')
           if(innerHeight>=innerWidth*2.06&&rect('#stock').top<innerWidth*4/3)hit.push('note crop')
         }
         if(mode==='body'&&($('#poster').hidden||!$('#shoot').hidden||!$('#hero').hidden||!$('#modelAction').disabled||$('#parts button:enabled')))hit.push('premature controls')
         if(mode==='ready'){
           for(const el of document.querySelectorAll('#parts button,#modelAction,#return')){
             const r=el.getBoundingClientRect(),cx=r.x+r.width/2,cy=r.y+r.height/2
             const title=el.id||el.dataset.view
             if(el.disabled||r.width<44)hit.push('size '+title)
             for(const [dx,dy] of [[0,0],[0,21],[0,-21],[r.width/2-4,0],[4-r.width/2,0]]){
               if(!el.contains(document.elementFromPoint(cx+dx,cy+dy)))hit.push(title+' '+dx+','+dy)
             }
           }
         }
       }
       const crop=rect(model?'#visualPort':'#gate')
       return {mode,width:innerWidth,height:innerHeight,lang,gate:Math.round(crop.width),over,hit,
          host:Math.max(0,ceil(top-rect('#logo').top)),
          y:Math.max(0,ceil(rect(model?'#tips':'#fire').bottom+bottom-innerHeight)),
          x:Math.max(0,document.documentElement.scrollWidth-innerWidth),
          delta:$('#delta').innerText,exposure:$('#advice').innerText.replace(/^[^ƒ]*/,'')}
     },[mode,lang,top,bottom])
     rows.push(row)
     if(process.env.ALL_SCREENS||lang==='zh'&&[375,390,440,360,667,812,956].includes(width)||row.y||row.x||row.over.length){
        await p.screenshot({path:resolve(out,mode+'-'+width+'x'+height+'-'+lang+'.png'),scale:'css'})
     }
   }
 }
 }
 const problems=rows.filter(r=>r.x||r.y||r.host||r.over.length||r.hit.length)
 writeFileSync(resolve(out,'report.json'),JSON.stringify(rows,null,2))
 console.log(browser.version(),rows.length,'geometries & languages',problems.length,'layouts with issues')
 console.log(problems.slice(0,7))
 console.log('readings',Array.from(new Set(rows.filter(r=>r.mode==='shoot').map(r=>r.delta+' '+r.exposure))))
 assert.deepEqual(errors,[])
 assert.equal(problems.length,0)
}finally{await browser.close()}
