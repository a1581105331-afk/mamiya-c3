// Fixture streams stay inside the isolated simulator target. No physical
// camera, photo library, network service or actual native bridges are used.
async function inputs({$,check,click,select,tick,snap,delay,results}){
  async function until(check,n=110){
    for(let i=0;i<n;i++){if(check())return true;await delay(55)}
    return false
  }
  function colours(){
    const c=$('screen'),g=c.getContext('2d')
    const colour=(x,y)=>[...g.getImageData(c.width*x,c.height*y,1,1).data].slice(0,3)
    return [colour(.2,.2),colour(.8,.2),colour(.2,.8),colour(.8,.8)]
  }
  for(let type of ['jpeg','heic']){
    const data=type==='jpeg'?window.chartJPEG:window.chartHEIC
    const chart=new File([Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))],'chart.'+type,{type:'image/'+type})
    const holder=new DataTransfer();holder.items.add(chart)
    const el=$('photoFile')
    el.files=holder.files;el.dispatchEvent(new Event('change'))
    if(await until(()=>$('shoot').dataset.mode==='photo',50)){
      await tick()
      results[type]=colours()
      const [b,r,y,g]=results[type]
      check(b[2]>145&&r[0]>145&&g[1]>145&&y[0]>145&&y[1]>145&&y[2]<40,type+' orientation')
      await snap(type)
      click('sources')
    }else throw Error(type+' decode unsupported')
  }
  testReply('orient',results)
  let fixture,clock,cancel,asking=0,scenario='denied'
  const streams=[],facing=[]
  const assertStopped=()=>streams.every(v=>v.getTracks().every(t=>t.readyState==='ended'))
  const newTrack=()=>{
    if(clock)clearInterval(clock)
    const chart=document.createElement('canvas')
    chart.width=960;chart.height=720
    const ctx=chart.getContext('2d',{alpha:false})
    let pos=0
    function animate(){
      pos=(pos+27)%670
      ctx.fillStyle=scenario==='black'?'#000':scenario==='white'?'#fff':'#373737'
      ctx.fillRect(0,0,960,720)
      if(!['black','white'].includes(scenario)){
        ctx.fillStyle='#ccc';ctx.fillRect(120+pos,150,60,430)
      }
    }
    animate()
    clock=setInterval(animate,36)
    const stream=chart.captureStream(25)
    streams.push(stream)
    return stream
  }
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async c=>{
    asking++
    check(c.audio===false,'microphone requested')
    facing.push(c.video?.facingMode?.ideal||String(c.video?.facingMode||'any'))
    if(scenario==='denied')throw new DOMException('Denied by fixture','NotAllowedError')
    if(scenario==='delayed')return await new Promise(r=>cancel=r)
    return newTrack()
  }}})
  click('start')
  check(await until(()=>$('headline').textContent.includes('未获得')),'permission fallback')
  check(asking===1,'repeated request')
  scenario='delayed'
  click('start');click('start')
  cancel(newTrack());await tick()
  check(assertStopped(),'late stream not stopped')
  scenario='moving'
  results.videoFrameTimes=[]
  if(HTMLVideoElement.prototype.requestVideoFrameCallback){
    const native=HTMLVideoElement.prototype.requestVideoFrameCallback
    HTMLVideoElement.prototype.requestVideoFrameCallback=function(fn){
      return native.call(this,(timestamp,meta)=>{
        if(results.videoFrameTimes.length<12)results.videoFrameTimes.push([meta.mediaTime,meta.presentedFrames,this.currentTime])
        fn(timestamp,meta)
      })
    }
  }
  click('start')
  if(!await until(()=>$('shoot').dataset.mode==='live',120)){
    results.live=$('headline').textContent
    clearInterval(clock)
    throw Error('live did not start '+results.live)
  }
  await tick()
  results.live=[ $('sensor').videoWidth,$('sensor').videoHeight ]
  if($('quick').getAttribute('aria-pressed')==='true')click('practice')
  await snap('camera')
  click('reverse')
  check(await until(()=>$('shoot').dataset.mode==='live'&&asking>=4),'switch')
  check(streams[1].getTracks()[0].readyState==='ended','old lens active')
  results.lenses=facing
  scenario='black';await delay(680)
  click('advance');click('fire');await tick()
  check($('advance').disabled,'black frame advanced')
  results.black=$('toast').textContent
  scenario='white';await delay(590)
  click('fire');await tick()
  check($('advance').disabled,'white frame advanced')
  results.white=$('toast').textContent
  scenario='moving';await delay(650)
  select('aperture','32');select('speed','1')
  click('fire');await delay(140)
  window.dispatchEvent(new Event('pagehide'))
  check(assertStopped(),'background stream leak')
  check($('counter').textContent.includes('01'),'background exposure advanced')
  results.interrupt=$('headline').textContent
  click('start')
  check(await until(()=>$('shoot').dataset.mode==='live'),'resume')
  await delay(180)
  const states=[],begin=performance.now()
  const snapshot=()=>states.push([Math.round(performance.now()-begin),$('shoot').dataset.mode,$('hint').textContent,$('message').hidden?null:$('message').textContent,$('toast').hidden?null:$('toast').textContent,$('sensor').currentTime,$('sensor').readyState,$('exposing').hidden?null:$('exposing').style.getPropertyValue('--prog'),$('advance').textContent,$('fire').getAttribute('aria-disabled')])
  snapshot()
  click('fire')
  snapshot()
  for(let i=0;i<18;i++){await delay(120);snapshot();if($('advance').textContent.includes('过片'))break}
  testReply('timing',{states,results})
  check(await until(()=>$('advance').textContent.includes('过片'),15),'slow exposure did not finish')
  click('album')
  check(assertStopped(),'stream under album')
  clearInterval(clock)
  check(document.querySelectorAll('#strip img').length===1,'unexpected media count')
  document.querySelector('#strip button').click()
  await $('positive').decode()
  await snap('slow')
  const c=document.createElement('canvas')
  c.width=c.height=80
  const g=c.getContext('2d')
  g.drawImage($('positive'),0,0,80,80)
  const row=g.getImageData(0,40,80,1).data
  const base=g.getImageData(0,9,80,1).data
  let bright=0
  for(let i=0;i<row.length;i+=4)if(row[i]>base[i]+12)bright++
  results.integratedPixels=bright
  check(bright>25,'only one sample in slow exposure')
  results.stopped=assertStopped()
  click('close')
}
