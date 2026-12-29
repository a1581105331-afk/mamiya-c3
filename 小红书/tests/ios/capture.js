// Run on both release archives using exactly the same image and motion.
// All timing and captureStream instrumentation stays in the test host.
void (async()=>{
  const id=name=>document.getElementById(name)
  const tap=name=>id(name).click()
  const tick=()=>new Promise(r=>requestAnimationFrame(r))
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const now=()=>performance.now()
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const until=async fn=>{
    for(let i=0;i<220;i++){if(fn())return;await wait(6)}
    throw Error('Timed out: '+id('toast').textContent+' / '+id('hint').textContent)
  }
  const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]
  const stats=rows=>({
    msInClick:median(rows.map(x=>x[0])),
    msToNextRAF:median(rows.map(x=>x[1])),
    msToThumb:median(rows.map(x=>x[2])),
    msToReady:median(rows.map(x=>x[3]))
  })
  const shot=async()=>{
    tap('advance')
    await tick()
    check(id('fire').getAttribute('aria-disabled')==='false','not cocked')
    const thumb=id('album').querySelector('img')
    const before=thumb.getAttribute('src')
    const t=now()
    tap('fire')
    const clicked=now()
    let painted
    const next=tick().then(()=>{painted=now()})
    await until(()=>thumb.getAttribute('src')!==before&&!thumb.hidden)
    const seen=now()
    await until(()=>!id('advance').disabled&&/过片|收卷/.test(id('advance').textContent))
    const ready=now()
    await next
    tap('advance')
    await wait(95)
    return [clicked,painted,seen,ready].map(v=>Math.round(v-t))
  }
  const choose=(key,value)=>{
    id(key).value=String(value)
    id(key).dispatchEvent(new Event('change'))
  }
  await id('hero').decode()
  tap('tips')
  const start=now()
  tap('trySample')
  await until(()=>id('screen').width>=300)
  const initial=now()-start,still=[],live=[],dial=[]
  if(id('practice'))tap('practice')
  await wait(250)
  for(let i=0;i<6;i++){
    const begin=now()
    choose('speed',[250,125,60][i%3])
    dial.push(Math.round(now()-begin))
    still.push(await shot())
  }
  testReply('stillBench',{initial,still,dial})
  if(id('quick'))tap('quick')
  tap('sources')
  const chart=document.createElement('canvas')
  chart.width=1440;chart.height=1080
  const g=chart.getContext('2d',{alpha:false})
  let pos=0
  const motion=()=>{
    pos=(pos+7)%100
    g.drawImage(id('hero'),-pos,0,1540,1080)
  }
  motion()
  const clock=setInterval(motion,33)
  const stream=chart.captureStream(30)
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>stream}})
  const frames=[],drawn=[]
  const ctx=id('screen').getContext('2d')
  const put=ctx.putImageData
  ctx.putImageData=function(...a){drawn.push(now());return put.apply(this,a)}
  if(id('liveView')&&window.WebGL2RenderingContext){
    const gl=WebGL2RenderingContext.prototype,draw=gl.drawArrays
    gl.drawArrays=function(...args){
      if(this.canvas.id==='liveView')drawn.push(now())
      return draw.apply(this,args)
    }
  }
  const sensor=id('sensor')
  if(sensor.requestVideoFrameCallback){
    const request=sensor.requestVideoFrameCallback.bind(sensor)
    sensor.requestVideoFrameCallback=fn=>request((t,m)=>{frames.push(now());fn(t,m)})
  }
  tap('start')
  await until(()=>id('shoot').dataset.mode==='live')
  // Old build has no Quick mode. ƒ/5.6 at 1/125 gives the same zero
  // correction, with the same standard lens and output dimensions.
  if(!id('quick'))choose('speed',125)
  else check(id('manualExposure').hidden,'manual controls in Quick')
  await wait(300)
  const t=now()
  frames.length=drawn.length=0
  await wait(1600)
  const seconds=(now()-t)/1000
  const fps=Math.round(drawn.length/seconds*10)/10,callbacks=frames.length
  for(let i=0;i<6;i++)live.push(await shot())
  clearInterval(clock)
  check(document.querySelectorAll('#strip img').length===12,'incomplete roll')
  testReply('done',{still:{...stats(still),initialMs:Math.round(initial),dial:median(dial)},
    live:{...stats(live),fps,callbacks},data:{still,live,dial},webKit:navigator.userAgent})
})().catch(e=>testReply('error',e.message+' '+e.stack))
