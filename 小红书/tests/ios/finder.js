// Identical moving input for old and new archives. The diagnostic strip
// and signal generator live entirely outside the shipped tool.
void (async()=>{
  const $=id=>document.getElementById(id)
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const now=()=>performance.now()
  const until=async test=>{
    for(let i=0;i<200;i++){if(test())return;await delay(24)}
    throw Error('Timeout: '+$('headline').textContent+' / '+$('toast').textContent)
  }
  const canvas=(w,h)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h
    return c.getContext('2d',{alpha:false,willReadFrequently:true})
  }
  await $('hero').decode()
  const scene=canvas(1440,1080),display=canvas(1080,1080)
  const screen=$('screen'),g=screen.getContext('2d')
  let phase=0,chart=false,frozen=false
  const texture=scene.createImageData(284,172)
  function draw(){
    if(!frozen)phase=(phase+1)%80
    scene.drawImage($('hero'),180+(frozen?0:Math.abs(phase-40)),0,1080,1080)
    if(!chart)return
    let r=8191+phase*3571
    const rand=()=>((r=(Math.imul(r,1664525)+1013904223)|0)>>>24)-127.5
    for(let i=0;i<texture.data.length;i+=4){
      const v=78+(rand()+rand())*.067
      for(let j=0;j<3;j++)texture.data[i+j]=v+rand()*.05
      texture.data[i+3]=255
    }
    scene.putImageData(texture,180+398,454)
    for(let j=0;j<2;j++){
      const left=180+(j?714:82),w=j?4:2
      for(let a=0;a<280;a+=w){
        scene.fillStyle=(a/w)%2?'#c0c0c0':'#484848'
        scene.fillRect(left+a,454,w,172)
      }
    }
  }
  draw()
  const stream=scene.canvas.captureStream(30)
  const clock=setInterval(draw,33)
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>stream}})
  const stamps=[],sizes=[],costs=[]
  const sensor=$('sensor'),layer=$('liveView')
  let current=screen,copyNext=false,readPixels=0
  if(sensor.requestVideoFrameCallback){
    const request=sensor.requestVideoFrameCallback.bind(sensor)
    sensor.requestVideoFrameCallback=fn=>request((t,m)=>{
      const start=now(),count=stamps.length
      fn(t,m)
      if(stamps.length>count)costs.push(now()-start)
    })
  }
  const proto=CanvasRenderingContext2D.prototype
  const read=proto.getImageData
  proto.getImageData=function(x,y,w,h,...args){
    readPixels+=w*h
    return read.call(this,x,y,w,h,...args)
  }
  function rendered(canvas){
    current=canvas;stamps.push(now());sizes.push(canvas.width)
    // Snapshot a requested frame before the compositor discards the GL
    // buffer. Instrumentation makes no readbacks in the timed section.
    if(copyNext){
      display.drawImage(canvas,0,0,1080,1080)
      copyNext=false
    }
  }
  const put=g.putImageData
  g.putImageData=function(...args){
    put.apply(this,args)
    rendered(screen)
  }
  if(layer&&window.WebGL2RenderingContext){
    const gl=WebGL2RenderingContext.prototype,draw=gl.drawArrays
    gl.drawArrays=function(...args){
      draw.apply(this,args)
      if(this.canvas===layer)rendered(layer)
    }
  }
  $('return').click()
  await until(()=>$('shoot').dataset.mode==='live'&&stamps.length>6)
  await delay(1800)
  const warmup=[...new Set(sizes)]
  stamps.length=sizes.length=costs.length=readPixels=0
  const start=now()
  await delay(2800)
  const fps=+(stamps.length*1000/(now()-start)).toFixed(1)
  const steady=[...new Set(sizes)]
  const ordered=costs.slice().sort((a,b)=>a-b)
  const percentile=f=>ordered.length?+ordered[Math.floor(ordered.length*f)].toFixed(2):null
  const timed={path:current.id,callbackMedianMs:percentile(.5),callbackP95Ms:percentile(.95),
    pixelsRead:readPixels,frames:stamps.length}
  const crop=async()=>{
    copyNext=true
    await until(()=>!copyNext)
  }
  // The web view can throttle a video callback during image encoding.
  // Wait for delivered frames rather than assuming a timer implies a frame.
  const presented=async()=>{
    const before=stamps.length
    await until(()=>stamps.length>=before+6)
  }
  frozen=true;phase=0;draw();await presented()
  await crop()
  const sceneSide=current.width
  testReply('scene',display.canvas.toDataURL('image/png').split(',')[1])
  // Shoot the stationary scene before drawing any diagnostic overlays.
  $('advance').click()
  $('fire').click()
  await until(()=>!$('review').hidden)
  testReply('raw',$('capture').toDataURL('image/png').split(',')[1])
  $('advance').click()
  await until(()=>$('review').hidden)
  await presented()
  chart=true;draw();await presented()
  await crop()
  const chartSide=current.width
  testReply('stripes',display.canvas.toDataURL('image/png').split(',')[1])
  function stats(x){
    const p=display.getImageData(x,485,200,110).data
    let sum=0,sum2=0,chroma2=0,u=0
    for(let i=0;i<p.length;i+=4){
      const l=(p[i]+2*p[i+1]+p[i+2])*.25,uv=p[i]-p[i+2]
      sum+=l;sum2+=l*l;u+=uv;chroma2+=uv*uv
    }
    const n=p.length/4
    return [Math.sqrt(sum2/n-(sum/n)**2),Math.sqrt(chroma2/n-(u/n)**2)]
  }
  const line2=stats(122)[0],line4=stats(754)[0],patch=stats(440)
  frozen=false
  let lum=0,chroma=0
  const noiseSides=new Set()
  for(let j=0;j<12;j++){
    await delay(40);await crop()
    noiseSides.add(current.width)
    const [a,b]=stats(440)
    lum+=a;chroma+=b
  }
  const round=x=>+x.toFixed(2)
  const result={...timed,warmup,steady,sceneSide,chartSide,patch:patch.map(round),noiseSides:[...noiseSides],
    side:current.width,css:screen.clientWidth,dpr:devicePixelRatio,fps,
    flatLumaSD:round(lum/12),flatChromaSD:round(chroma/12),line2:round(line2),line4:round(line4)}
  $('album').click()
  clearInterval(clock)
  document.querySelector('#strip button').click()
  await $('positive').decode()
  if($('positive').naturalWidth!==1080)throw Error('incorrect output resolution')
  testReply('slide',$('positive').src.split(',')[1])
  testReply('done',result)
})().catch(e=>testReply('error',e.message+' '+e.stack))
