// Tap the actual built canvas on a phone-sized viewport. Positions are
// read from visible parts in screenshots, independent of the picking code.
// Several are just outside the silhouette of a small button or roller.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {chapters} from '../../src/guide/lessons.mjs'
const wk=process.env.WK==='1',engine=wk?'WebKit':'Chrome'
const browser=wk?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const dir=resolve(process.env.XR||'.test-output','taps-'+engine)
mkdirSync(dir,{recursive:true})
const errors=[]
const p=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:3,
  viewport:{width:393,height:852},reducedMotion:'reduce'})
p.setDefaultTimeout(45000)
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
const $=id=>p.locator('#'+id)
const tap=(x,y)=>p.touchscreen.tap(x,y)
const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const shot=key=>p.screenshot({path:resolve(dir,key+'.png'),scale:'css'})
const ready=async()=>{await p.waitForSelector('#modelAction:enabled');await settle()}
const preset=async name=>{await p.locator('#parts [data-view='+name+']').tap();await ready()}
const feedback=async value=>{
  await ready()
  const msg=await $('partLabel').innerText()
  assert.ok(msg.includes(value),JSON.stringify({value,msg}))
}
const option=async (part,match,selection)=>{
  await $('partList').tap()
  const b=p.locator('#controlsSheet [data-part="'+part+'"]')
  if(selection!=null)await b.selectOption(String(selection))
  else await b.tap()
  await feedback(match)
}
const panel=()=>p.locator('#controlsSheet')
try{
  await p.addInitScript(()=>{
    const info={windowWidth:393,windowHeight:852,safeArea:{left:0,top:48,right:393,bottom:818},
      menuButtons:{capsule:{left:291,top:52,right:381,bottom:86,width:90,height:34}}}
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560077,windowInfo:info}},miniTool:{getWindowInfo:async()=>info}}
    window.requests=0;window.audio=0
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
      getUserMedia:async()=>{requests++;throw Error('Unexpected camera request')}
    }})
    HTMLMediaElement.prototype.play=async function(){if(this.tagName==='AUDIO')audio++}
  })
  await p.goto(pathToFileURL(resolve(process.env.PACKAGE_DIR||'preview','index.html')).href)
  await p.waitForSelector('#visualPort[data-state=ready] canvas')
  await settle()
  await shot('cover')
  if(!process.env.ONLY_PANEL){
    const taps=[
      [[172,254],[184,241],[189,366],[200,446],[225,258],[196,326]],
      [[229,346],[220,248],[174,248],[194,431],[193,430],[192,240],[263,326],[195,493],[197,251],[150,343],[150,343],[150,343]],
      [[170,227],[192,355],[211,344],[229,347],[281,307],[81,345],[150,343],[150,343],[150,343],[150,343]],
      [[150,343],[150,343],[150,343],[150,343],[196,249],[196,249],[196,230]],
      [[184,423],[211,382],[271,280],[304,215],[196,284],[314,270],[61,236],[222,379]]
    ]
    let steps=0
    await $('manual').tap()
    for(const [i,c] of chapters.entries()){
      await $('chapters').selectOption(String(i))
      assert.equal(c.steps.length,taps[i].length)
      for(const [j,step] of c.steps.entries()){
        const key=i+'-'+j
        await p.waitForSelector('#go:enabled')
        await settle()
        assert.equal(await $('heading').textContent(),step.title,key)
        if(['2-4','4-2','4-5','4-6'].includes(key))await shot(key)
        if(key==='1-1'||key==='2-4'){
          // The red window must not open the back. The lens face must
          // not advance a step which requires the short cocking lever.
          await tap(...(i===1?[196,378]:[175,349]))
          await p.waitForTimeout(125)
          assert.equal(await $('heading').textContent(),step.title,'wrong step advanced '+key)
        }
        await tap(...taps[i][j])
        await p.waitForSelector('#go:enabled')
        assert.notEqual(await $('heading').textContent(),step.title,'missed step '+key+' '+step.title)
        steps++
      }
      console.log(engine,'chapter',i,c.steps.length,'canvas taps')
    }
    assert.equal(steps,43)
    await tap(214,374)
    assert.equal(await $('shell').getAttribute('data-view'),'guide')
    await $('model').tap()
    await ready()
  }
  // A modest drift while pressing the hood is a tap. A drag, a pinch
  // and cancelled contacts are independently covered in touch.mjs.
  await $('visualPort').locator('canvas').evaluate(el=>{
    for(const [name,x,y] of [['pointerdown',197,164],['pointermove',205,170],['pointerup',207,170]]){
      el.dispatchEvent(new PointerEvent(name,{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true}))
    }
  })
  await feedback('取景罩已展开')
  await $('modelAction').tap();await feedback('取景罩已合上')
  await preset('crank')
  await tap(211,295);await feedback('计数窗')
  await tap(236,368);await feedback('多重曝光')
  await tap(213,367);await feedback('单次曝光')
  await tap(76,462);await feedback('顺时针转到底')
  for(const label of ['逆时针转到底','折回摇柄','上弦']){
    await tap(157,361);await feedback(label)
  }
  await tap(254,379);await feedback('请先给快门上弦')
  assert.equal(await $('modelAction').textContent(),'上弦')
  await preset('glass')
  await tap(270,348);await feedback('已上弦')
  await preset('crank')
  await tap(254,379);await feedback('已曝光')
  await preset('rear')
  await shot('free-back')
  await tap(88,279);await feedback('卷轴锁销')
  await tap(195,521);await feedback('后盖铰链')
  assert.equal(await $('modelAction').textContent(),'解锁后盖')
  await tap(219,396);await feedback('红窗已打开')
  await tap(196,397);await feedback('红窗已盖住')
  await tap(151,311);await feedback('后盖已锁紧')
  await option('load','后盖已解锁')
  assert.equal(await $('modelAction').textContent(),'开盖并归零')
  await tap(151,311);await feedback('后盖已解锁')
  assert.equal(await $('modelAction').textContent(),'开盖并归零')
  await option('door','后盖已锁紧')
  assert.equal(await $('shell').getAttribute('data-view'),'model')
  assert.ok(await $('lesson').isHidden())
  await preset('body')
  await shot('body')
  for(const lang of ['zh','en','ja']){
    await $('lang').selectOption(lang)
    await $('partList').tap()
    await shot('controls-'+lang)
    const sizes=await panel().locator('button, label').evaluateAll(nodes=>
      nodes.map(n=>[n.textContent,n.offsetWidth,n.offsetHeight,n.scrollWidth]))
    assert.equal(sizes.length,23)
    assert.deepEqual(sizes.filter(([,w,h,s])=>w<44||h<44||s>w+1),[])
    await $('close').tap()
  }
  await $('lang').selectOption('zh')
  await option('aperture','ƒ/11',11)
  await shot('rings')
  await option('speed','1/500 s',500)
  await tap(214,344);await feedback('光圈')
  await tap(237,344);await feedback('快门')
  await option('asa','ASA 400',400)
  await option('focus','已调焦到近处')
  await option('unlock','请先调至无限远')
  assert.equal(await $('modelAction').textContent(),'对焦到无限远')
  await option('focus','无限远')
  await option('toggleFlash','闪光灯已装好')
  await shot('flash')
  await option('toggleCable','快门线已接上')
  await shot('accessories')
  await option('unlock','拆下闪光灯')
  await option('toggleFlash','闪光灯已拆下')
  await option('toggleCable','快门线已取下')
  await option('mx','闪光同步 · M')
  await option('safety','请先转到 UNLOCK')
  await option('unlock','已解锁')
  await option('catch','前推保险钮')
  await option('safety','保险已推开')
  await option('catch','固定卡已打开')
  await option('lift','镜组已取下')
  await shot('lift')
  await option('swap','105 mm')
  assert.equal(await $('modelAction').textContent(),'扣紧固定卡')
  await $('modelAction').tap();await feedback('转回 LOCK')
  assert.equal(await $('modelAction').textContent(),'锁紧镜组')
  await $('modelAction').tap();await feedback('镜组已锁紧')
  await option('hood','取景罩已展开')
  await option('magnifier','放大镜已翻起')
  await option('magnifier','放大镜已收回')
  await option('ground','查看对焦屏')
  await option('hood','取景罩已合上')
  await option('sports','打开运动取景窗')
  await option('sports','合上运动取景窗')
  // Working from the large controls also stays in the free model.
  await option('multi','多重曝光')
  await option('load','后盖已解锁')
  await option('load','后盖已打开')
  assert.equal(await $('modelAction').textContent(),'转到 ROLL FILM')
  await option('load','单次曝光')
  await option('fire','移到上仓')
  for(const status of ['空轴已移到上仓','已装入 120 胶卷','背纸已穿入','起始标记已对齐','后盖已合上','后盖已锁紧']){
    await option('load',status)
    assert.equal(await $('shell').getAttribute('data-view'),'model')
    assert.ok(await $('lesson').isHidden())
  }
  assert.equal(await $('modelAction').textContent(),'顺时针转到底')
  assert.deepEqual(await p.evaluate(()=>[requests,audio]),[0,0])
  assert.deepEqual(errors,[])
  console.log('PASS',engine,'off-centre taps, sheet targets, interlocks, accessories, lens swap, mute and camera isolation')
}catch(e){
  console.error(await $('partLabel').textContent(),errors)
  await shot('failure')
  throw e
}finally{await browser.close()}
