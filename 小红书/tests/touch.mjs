// Exercise the packaged C3 with real browser touchscreen taps. Only the
// multi-contact, cancelled and interrupted sequences use synthetic pointers.
import {chromium,webkit} from 'playwright-core'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const wk=process.env.WK==='1'
const browser=wk?await webkit.launch():await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--enable-gpu']
})
const errors=[]
try{
  const p=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:3,
    viewport:{width:393,height:852},reducedMotion:'reduce'})
  p.setDefaultTimeout(50000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const info={windowWidth:393,windowHeight:852,safeArea:{left:0,top:48,right:393,bottom:818},
      menuButtons:{capsule:{left:291,top:52,right:381,bottom:86,width:90,height:34}}}
    window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560077,windowInfo:info}},
      miniTool:{getWindowInfo:async()=>info}}
    window.calls=[];window.requests=0
    HTMLMediaElement.prototype.play=async function(){
      if(this.tagName==='AUDIO')calls.push(this.getAttribute('src').split('/').pop())
    }
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
      getUserMedia:async()=>{requests++;throw Error('Unexpected camera request')}
    }})
  })
  const canvas=p.locator('#visualPort canvas'),action=p.locator('#modelAction')
  const tap=(x,y)=>p.touchscreen.tap(x,y)
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const preset=async view=>{
    await p.locator('#parts [data-view='+view+']').tap()
    await settle()
  }
  const expect=async (view,label,sound)=>{
    await p.waitForSelector('#modelAction:enabled')
    await settle()
    assert.equal(await p.locator('#shell').getAttribute('data-view'),'model')
    assert.ok(await p.locator('#lesson').isHidden())
    assert.equal(await p.locator('#parts [aria-pressed=true]').getAttribute('data-view'),view)
    assert.equal(await action.textContent(),label)
    assert.deepEqual(await p.evaluate(()=>calls.splice(0)),sound?[sound+'.mp3']:[])
  }
  await p.goto(pathToFileURL(resolve(process.env.PACKAGE_DIR||'preview','index.html')).href)
  await p.waitForSelector('#visualPort[data-state=ready] canvas')
  const seq=events=>canvas.evaluate((el,list)=>{
    for(const [name,id,x,y] of list)el.dispatchEvent(new PointerEvent(name,{
      pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true
    }))
  },events)
  await tap(33,205)
  await expect('body','展开取景罩')
  await tap(285,335)
  await expect('body','展开取景罩')
  const down=['pointerdown',4,178,167],up=['pointerup',4,178,167]
  await seq([down])
  await p.waitForTimeout(525) // exceed the long-press threshold
  await seq([up])
  await expect('body','展开取景罩')
  for(const events of [
    [down,['pointerup',4,221,167]],
    [down,['pointercancel',4,178,167],up],
    [down,['lostpointercapture',4,178,167],up],
    [down,['pointerdown',7,231,167],up,['pointerup',7,231,167]]
  ])await seq(events)
  await expect('body','展开取景罩')
  assert.ok(await p.locator('#poster').isVisible(),'unintended change of framing')
  await tap(155,237)
  await expect('glass','调焦到近处')
  await preset('body')
  await tap(159,395)
  await expect('glass','调焦到近处')
  await p.locator('#sound').tap()
  await expect('glass','调焦到近处','aperture')
  await tap(342,502)
  await expect('glass','对焦到无限远','focus')
  await action.tap()
  await expect('glass','调焦到近处','focus')
  await preset('body')
  await seq([['pointerdown',4,180,180],['pointermove',4,185,182],['pointerup',4,185,182]])
  await expect('body','合上取景罩','hood')
  await tap(151,275)
  await expect('body','展开取景罩','fold-hood')
  await preset('hood')
  await tap(180,252)
  await expect('hood','翻起放大镜','hood')
  await tap(213,303)
  await expect('hood','收起放大镜','magnifier')
  await action.tap()
  await expect('hood','翻起放大镜','magnifier')
  await preset('body')
  await action.tap()
  await expect('body','展开取景罩','fold-hood')
  // A drag across the hood and back is still a drag. A pinch suppresses
  // taps on BOTH pointer releases. Pinching about the centre moves the
  // upper lens while the hood leaves the viewport.
  await seq([['pointerdown',1,175,179],['pointermove',1,230,188],['pointermove',1,175,179],['pointerup',1,175,179]])
  await expect('body','展开取景罩')
  await seq([['pointerdown',1,150,179],['pointerdown',2,250,179],['pointermove',2,300,179],
    ['pointerup',2,300,179],['pointerup',1,150,179]])
  await expect('body','展开取景罩')
  await tap(143,212)
  await expect('glass','调焦到近处')
  await preset('body')
  // Rotate to the back without selecting a preset. A tap on the leather
  // must not pass through to the lens on the opposite side.
  await seq([['pointerdown',1,319,327],['pointermove',1,67,327],['pointerup',1,67,327]])
  await expect('body','展开取景罩')
  await tap(159,282)
  await expect('body','展开取景罩')
  await tap(196,395)
  await expect('body','展开取景罩','latch')
  await tap(196,395)
  await expect('body','展开取景罩','latch')
  await preset('crank')
  await tap(127,269)
  await expect('crank','展开摇柄')
  await tap(114,430)
  await expect('crank','顺时针转到底','handle')
  for(const [label,cue] of [['逆时针转到底','tail'],['折回摇柄','reverse'],['上弦','fold']]){
    await tap(159,360)
    await expect('crank',label,cue)
  }
  await tap(159,360)
  await expect('crank','上弦')
  await action.tap()
  await expect('crank','按快门','cock')
  await action.tap()
  await expect('crank','展开摇柄','fire')
  if(process.env.FULL_ROLL){
    const step=async label=>{
      await p.waitForSelector('#modelAction:enabled')
      assert.equal(await action.textContent(),label)
      await action.evaluate(button=>button.click())
    }
    for(let n=2;n<=13;n++){
      for(const label of ['展开摇柄','顺时针转到底','逆时针转到底','折回摇柄'])await step(label)
      if(n===13)break
      await step('上弦')
      if(n===2){
        await p.waitForSelector('#modelAction:enabled')
        await preset('glass')
        await tap(148,328)
        await p.waitForSelector('#modelAction:enabled')
        await preset('crank')
        await step('按机身快门解除过片锁')
      }else await step('按快门')
    }
    await p.waitForSelector('#modelAction:enabled')
    assert.equal(await action.textContent(),'装入下一卷')
    const calls=await p.evaluate(()=>window.calls.splice(0))
    assert.equal(calls.filter(c=>c==='fire.mp3').length,11)
    await expect('crank','装入下一卷')
  }
  if(process.env.ANIMATE_BACK)await p.emulateMedia({reducedMotion:'no-preference'})
  await preset('rear')
  if(process.env.ANIMATE_BACK)await p.waitForTimeout(1040)
  await tap(145,309)
  await expect('rear','解锁后盖')
  await tap(196,395)
  await expect('rear','解锁后盖','latch')
  await tap(196,257)
  await expect('rear',process.env.FULL_ROLL?'打开后盖':'开盖并归零','latch')
  await tap(196,257)
  const photo=async name=>{
    if(process.env.DIRECT_PROOFS)await p.screenshot({path:resolve(process.env.DIRECT_PROOFS,name+'.png'),scale:'css'})
  }
  await photo('open')
  await expect('rear',process.env.FULL_ROLL?'取出胶卷':'移到上仓','open')
  if(process.env.FULL_ROLL){
    await tap(196,239)
    await expect('rear','移到上仓','spool')
  }
  await photo('transfer')
  await tap(196,456)
  await expect('rear','装入 120 胶卷','transfer')
  // The lesson camera is independent and starts at the user's first chapter.
  await p.locator('#manual').tap()
  assert.equal(await p.locator('#shell').getAttribute('data-view'),'guide')
  assert.equal(await p.locator('#heading').textContent(),'上镜取景，下镜拍照')
  await p.locator('#model').tap()
  await expect('rear','装入 120 胶卷')
  if(process.env.ANIMATE_BACK)await p.waitForTimeout(1040)
  await photo('insert')
  await tap(196,456)
  await expect('rear','穿入背纸','spool')
  await photo('thread')
  await tap(196,239)
  await expect('rear','摇到红点','paper')
  await photo('align')
  await tap(159,353)
  await expect('rear','合上后盖','align')
  await photo('close')
  await tap(196,525)
  await expect('rear','锁紧后盖','door')
  await tap(196,257)
  await expect('rear','顺时针转到底','latch')
  for(const [label,cue] of [['逆时针转到底','tail'],['折回摇柄','reverse'],['上弦','fold']]){
    await action.tap()
    await expect('crank',label,cue)
  }
  assert.match(await p.locator('#partLabel').textContent(),/01 \/ 12/)
  // Repeat without reduced motion. The cover must not grow during the
  // press, and a second finger arriving while it opens cannot close it.
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.reload()
  await p.waitForSelector('#visualPort[data-state=ready] canvas')
  await seq([down])
  await settle()
  assert.ok(await p.locator('#poster').isVisible())
  await seq([up,down,up])
  await expect('body','合上取景罩')
  await tap(34,186)
  await expect('body','合上取景罩')
  await action.tap()
  await expect('body','展开取景罩')
  assert.equal(await p.evaluate(()=>requests),0)
  assert.deepEqual(errors,[])
  console.log('PASS',wk?'WebKit':'Chrome','cover, occlusion, gestures, lenses, focus, hood, loupe, crank, release, rear latch and guide')
}finally{await browser.close()}
