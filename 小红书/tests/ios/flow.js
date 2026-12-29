void (async()=>{
  const $=id=>document.getElementById(id)
  const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  const delay=ms=>new Promise(r=>setTimeout(r,ms))
  const snap=async key=>{
    await tick()
    await new Promise(resolve=>{
      window.snapDone=resolve
      testReply('snap-'+key,true)
      setTimeout(resolve,4000)
    })
  }
  const check=(ok,note)=>{if(!ok)throw Error(note)}
  const click=id=>{check(!$(id).disabled,'disabled '+id);$(id).click()}
  const pointer=(id,type)=>$(id).dispatchEvent(new PointerEvent(type,{pointerId:23,pointerType:'touch',bubbles:true,cancelable:true}))
  const waitFor=async (condition,why)=>{
    for(let i=0;i<160;i++){if(condition())return;await delay(16)}
    throw Error(why+' / '+$('toast').textContent)
  }
  const select=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change'))}
  let results={ua:navigator.userAgent,screen:[innerWidth,innerHeight],safe:[testTop,testBottom],dpr:devicePixelRatio,webgl:false}
  const bound=id=>{
    let n=$(id),r=n.getBoundingClientRect()
    return [r.x,r.y,r.width,r.height,r.bottom].map(Math.round)
  }
  const report=key=>{
    results[key]={width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}
    for(let id of ['logo','start','tips','gate','lensBar','fire','advance','album','sValue','method','model','manual','lang','sound','go','return']){
      const box=bound(id)
      if(box[2])results[key][id]=box
    }
    testReply('progress',results)
  }
  await tick()
  await $('hero').decode()
  check($('shell').dataset.view==='model'&&!$('visual').hidden&&$('shoot').hidden&&$('hero').hidden,'camera first')
  check(!$('return').disabled&&testRequests===0,'launch')
  const loading=()=>$('visualPort').getAttribute('aria-busy')==='true'
  if(window.shortMedia){
    await inputs({$,check,click,select,tick,snap,delay,results})
    testReply('done',results)
    return
  }
  report('home')
  await snap('home')
  for(let i=0;i<430&&loading();i++)await delay(110)
  await tick()
  results.stages=testStages.slice()
  check($('visualPort').dataset.state==='ready'&&$('modelState').hidden&&!$('poster').hidden&&!$('modelAction').disabled,'3D not ready')
  check($('poster').naturalWidth>=1200&&$('poster').naturalHeight>=1500,'missing high-resolution still')
  const rect=id=>$(id).getBoundingClientRect()
  check(rect('manual').bottom<=rect('visualPort').top&&rect('sound').bottom<=rect('visualPort').top,'top navigation')
  check(rect('parts').top>=rect('visualPort').bottom&&rect('stock').top>=rect('visualPort').bottom,'orbit controls below camera')
  check($('sound').getAttribute('aria-pressed')==='false','sound should be off at startup')
  check(testStages.slice(0,5).every(r=>!r[2]&&r[3]&&!r[4]),'contradictory loading controls')
  check(testStages.map(r=>r[0]).join(',')==='01 / 05,02 / 05,03 / 05,04 / 05,05 / 05,ready','missing stage')
  await snap('welcome-model')
  // Exercise the exact ZIP inside WKWebView. These are DOM pointer events,
  // not physical taps. Points are measured on the 166 x 199 opening frame.
  const canvas=$('visualPort').querySelector('canvas')
  const frame=rect('stillFrame')
  const scale=Math.min(frame.width/166,frame.height/199)
  const clickInFrame=(x,y,action='pointerup',dx=0)=>{
    const event=(type,id,offset)=>canvas.dispatchEvent(new PointerEvent(type,{
      bubbles:true,pointerType:'touch',pointerId:id,
      clientX:frame.left+frame.width/2+x*scale+offset,clientY:frame.top+frame.height/2+y*scale
    }))
    event('pointerdown',7,0)
    if(action==='pinch'){
      event('pointerdown',8,50);event('pointerup',8,50);event('pointerup',7,0)
    }else event(action,7,dx)
  }
  const unchanged=()=>!$('poster').hidden&&!$('modelAction').disabled&&$('modelAction').textContent==='展开取景罩'
  clickInFrame(-76,0)
  clickInFrame(53,26)
  clickInFrame(0,-78,'pointercancel')
  clickInFrame(0,-78,'pinch')
  clickInFrame(0,-78,'pointerup',22)
  check(unchanged(),'false tap on blank, leather, cancel, pinch or release')
  clickInFrame(-20,21)
  check($('poster').hidden&&document.querySelector('#parts [data-view="glass"]').getAttribute('aria-pressed')==='true','taking lens was not selected')
  check($('modelAction').textContent==='调焦到近处','lens tap changed focus')
  document.querySelector('#parts [data-view="body"]').click()
  check($('modelAction').textContent==='展开取景罩','lens tap triggered hood')
  // Check the scalable hit margin in the same live WKWebView after
  // leaving the shorter note-safe cover. The tap on the mode selector
  // starts just outside its engraved disc, then drifts 9 CSS pixels.
  const pose=async name=>{
    document.querySelector('#parts [data-view="'+name+'"]').click()
    const start=performance.now()
    for(let i=0;i<9||performance.now()-start<1050;i++)await tick()
  }
  const tapLive=(x,y,dx=0)=>{
    const r=rect('visualPort')
    for(const [type,d] of [['pointerdown',0],['pointermove',dx],['pointerup',dx]]){
      canvas.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:3,
        clientX:r.left+r.width/2+x+d,clientY:r.top+r.height/2+y}))
    }
  }
  await pose('crank')
  const size=rect('visualPort'),k=Math.min(size.width/160,size.height/195)
  tapLive(8*k,-22*k)
  check($('partLabel').textContent.includes('计数窗'),'frame counter')
  tapLive(15*k+5,10*k,9)
  check($('partLabel').textContent==='多重曝光','selector margin')
  tapLive(8*k,10*k)
  check($('partLabel').textContent==='单次曝光','selector reset')
  await snap('crank')
  click('partList')
  await tick()
  check(!$('controlsSheet').hidden&&!$('overlay').hidden,'part list')
  const partButtons=[...document.querySelectorAll('#controlsSheet button,#controlsSheet label')]
  check(partButtons.length===23&&partButtons.every(b=>b.offsetHeight>=44&&b.offsetWidth>=44&&b.scrollWidth<=b.offsetWidth+1),'part button size')
  await snap('part-list')
  const stop=document.querySelector('#controlsSheet select[data-part="aperture"]')
  stop.value='11';stop.dispatchEvent(new Event('change'))
  check($('overlay').hidden&&$('partLabel').textContent.includes('ƒ/11'),'aperture select')
  await pose('rear')
  const back=rect('visualPort'),sBack=Math.min(back.width/160,back.height/195)
  tapLive(7*sBack+6,23.5*sBack)
  check($('partLabel').textContent.includes('红窗已打开'),'red window margin')
  await snap('red-window')
  const free=(label)=>check($('shell').dataset.view==='model'&&$('lesson').hidden&&
    $('modelAction').textContent===label,'free back '+label+' / '+$('partLabel').textContent)
  tapLive(0,-40*sBack)
  free('打开后盖')
  await pose('rear')
  tapLive(0,-40*sBack)
  free('移到上仓')
  await pose('rear')
  await snap('open-back')
  click('manual')
  check(!$('lesson').hidden&&$('heading').textContent==='上镜取景，下镜拍照','manual by choice')
  click('model')
  free('移到上仓')
  await pose('rear')
  const sOpen=Math.min(back.width/164,back.height/179)
  tapLive(0,51*sOpen)
  free('装入 120 胶卷')
  results.back='unlock, open, explicit manual, resume, move spool'
  await pose('body')
  results.touch='blank, leather, cancel, pinch, displaced release, taking lens, counter, selector margin with drift, 23 large controls, aperture select, red window margin'
  check(testRequests===0&&$('return').innerText.trim()==='去拍照','model CTA before launch')
  const rc=$('return').getBoundingClientRect()
  check(rc.height>=44&&rc.bottom<=innerHeight-testBottom+1,'CTA below viewport')
  check($('return').contains(document.elementFromPoint(rc.left+10,rc.top+12)),'camera CTA occluded')
  click('return');await tick()
  check(testRequests===1&&$('headline').textContent.includes('未获得'),'launch camera from model')
  click('logo')
  click('tips')
  await snap('instructions')
  click('trySample')
  await tick()
  check($('quick').getAttribute('aria-pressed')==='true'&&$('manualExposure').hidden,'quick default')
  await snap('quick')
  click('practice')
  check(!$('manualExposure').hidden,'manual missing')
  report('first')
  await snap('first')
  const time=performance.now()
  const slides=[]
  function avg(){
    const c=$('screen')
    const raw=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let y=0,n=0
    for(let k=0;k<raw.length;k+=40){y+=raw[k]+2*raw[k+1]+raw[k+2];n+=4}
    return Math.round(y/n*100)/100
  }
  check($('sound').getAttribute('aria-pressed')==='false'&&testAudio.requests.length===0,'launch must be silent')
  select('speed','125')
  check(testAudio.requests.length===0,'muted dial')
  click('sound')
  check($('sound').getAttribute('aria-pressed')==='true','explicit unmute')
  const before=testAudio.requests.length
  click('fire')
  check(testAudio.requests.length===before,'sound on denied shutter')
  check($('album').querySelector('img').hidden,'empty release')
  for(let k=0;k<12;k++){
    select('speed',String([250,125,60][k%3]))
    if(k===3)document.querySelector('[data-lens="105"]').click()
    if(k===7)document.querySelector('[data-lens="80"]').click()
    click('advance')
    if(k===0)await delay(480)
    click('fire')
    if(k===1){
      check($('advance').disabled&&$('fire').getAttribute('aria-disabled')==='true','no capture lock')
      click('fire')
    }
    await waitFor(()=>!$('advance').disabled&&$('advance').textContent.includes(k===11?'收卷':'过片'),'develop '+k)
    if(k===0)await delay(270)
    check($('advance').textContent.includes(k===11?'收卷':'过片'),'advance '+k)
    const photo=$('album').querySelector('img')
    check(!photo.hidden,'missing frame '+k)
    slides.push([$('delta').textContent,avg(),photo.src.length])
    check(!$('review').hidden&&$('review').width===1080&&!$('compare').hidden,'full preview '+k)
    if(k===1){
      await delay(170)
      await snap('shot')
      pointer('compare','pointerdown')
      check(!$('capture').hidden&&$('compare').getAttribute('aria-pressed')==='true','raw comparison')
      await snap('before')
      pointer('compare','pointercancel')
      check($('capture').hidden,'stuck on raw')
    }
    click('fire')
    check($('advance').textContent.includes(k===11?'收卷':'过片'),'double '+k)
    click('advance')
    check($('review').hidden&&$('capture').hidden&&$('compare').hidden,'review after wind')
    await delay(k===0?380:30)
  }
  results.ms=performance.now()-time;results.slides=slides
  results.audio=testAudio
  check(testAudio.failed.length===0,'decode errors '+JSON.stringify(testAudio.failed))
  for(const cue of ['cock','fire','frame'])check(testAudio.played.includes(cue),'playback '+cue+' '+JSON.stringify(testAudio))
  check(slides[0][1]<slides[1][1]&&slides[1][1]<slides[2][1],'brightness')
  check(document.querySelectorAll('#strip img').length===12,'count')
  await snap('roll')
  document.querySelector('#strip button').click()
  for(let k=0;k<12;k++){
    if(k)click('next')
    await $('positive').decode()
    const image=$('positive')
    check(image.naturalWidth===1080&&image.naturalHeight===1080,'plate '+k)
    await waitFor(()=>!$('compareSlide').hidden,'no reference '+k)
    check($('original').naturalWidth===1080&&$('original').naturalHeight===1080,'raw size '+k)
    if(k===1){
      await snap('reader')
      click('positive')
      pointer('compareSlide','pointerdown')
      check(!$('original').hidden&&$('original').clientWidth===image.clientWidth,'zoom mismatch')
      pointer('compareSlide','pointerup')
      check($('original').hidden,'before stuck in reader')
      click('positive')
    }
    testReply('plate-'+k,image.src.split(',')[1])
  }
  for(let k=11;k>0;k--)click('prev')
  await $('positive').decode()
  results.slideSize=[$('positive').naturalWidth,$('positive').naturalHeight]
  click('save');await tick();results.saveNode=$('toast').textContent
  await snap('slide')
  click('leave');click('contact')
  for(let i=0;i<100&&$('reader').hidden;i++)await delay(80)
  check(!$('reader').hidden,'sheet')
  check($('compareSlide').hidden&&$('original').hidden,'sheet has comparison')
  await $('positive').decode()
  results.contact=[$('positive').naturalWidth,$('positive').naturalHeight]
  check(results.contact.join('x')==='1350x1860','sheet size')
  await snap('sheet')
  click('leave');click('loadRoll')
  await tick()
  check($('counter').textContent.includes('01'),'reset')
  select('lang','en')
  await snap('en')
  select('lang','ja')
  await snap('ja')
  select('lang','zh')
  report('final')
  testReply('film',results)
  await inputs({$,check,click,select,tick,snap,delay,results})
  testReply('media',results)
  click('manual')
  for(let i=0;i<200&&loading();i++)await delay(150)
  results.webgl=!!document.querySelector('#visualPort canvas')&&$('modelState').hidden
  results.render=$('visualPort').dataset.state
  report('lesson')
  await snap('manual')
  select('chapters','1');await tick()
  await snap('load')
  click('model')
  await tick()
  report('modelDisplay')
  await snap('model')
  check($('return').textContent.includes('继续拍摄'),'resume caption')
  check($('return').getBoundingClientRect().bottom<=innerHeight-testBottom+1,'camera CTA clipped')
  results.ctaTop=bound('return')
  click('return')
  for(let i=0;i<70&&$('shoot').dataset.mode!=='live';i++)await delay(75)
  check($('shoot').dataset.mode==='live','direct camera')
  check($('advance').textContent.includes('过片'),'roll state after model')
  check($('counter').textContent.includes('01'),'counter changed after model')
  click('logo')
  check($('sensor').srcObject===null,'camera still running')
  // The first slide in this roll was a manual one-second exposure. Switch
  // on the same roll, touch the finder, interrupt a shot and shoot again.
  click('tips');click('trySample')
  click('advance')
  check($('speed').value==='1'&&$('aperture').value==='32','manual settings lost')
  click('quick')
  check($('manualExposure').hidden&&$('counter').textContent.includes('02'),'switch changed roll')
  pointer('screen','pointerdown');pointer('screen','pointerup')
  check($('point').hidden,'spot meter in Quick')
  const initial=avg()
  pointer('screen','pointerdown')
  await delay(320)
  check($('message').textContent==='原图'&&Math.abs(avg()-initial)>2,'hold to compare')
  pointer('screen','pointercancel')
  check(avg()===initial,'cancel did not restore preview')
  click('practice')
  check($('speed').value==='1'&&$('aperture').value==='32','manual settings changed in Quick')
  click('quick');click('advance')
  click('fire')
  window.dispatchEvent(new Event('pagehide'))
  await delay(160)
  check($('review').hidden&&$('fire').getAttribute('aria-disabled')==='false','interrupted capture used a frame')
  click('fire')
  await waitFor(()=>!$('review').hidden,'Quick review')
  pointer('screen','pointerdown')
  check(!$('capture').hidden&&!$('review').hidden,'capture missing behind gate hold')
  pointer('screen','pointerup')
  check($('capture').hidden&&!$('review').hidden,'gate hold did not return to slide')
  await delay(180)
  await snap('quick-shot')
  click('album')
  const shots=document.querySelectorAll('#strip img')
  check(shots.length===2,'mixed roll')
  shots[1].parentNode.click()
  await waitFor(()=>!$('compareSlide').hidden,'Quick reference')
  check($('exif').textContent.includes('随拍')&&!/EV|ƒ|1\//.test($('exif').textContent),'invented Quick metadata')
  testReply('quick-plate',$('positive').src.split(',')[1])
  results.quick={brightness:initial,metadata:$('exif').textContent}
  click('close')
  testReply('done',results)
})().catch(e=>testReply('error',String(e)+' '+e.stack))
