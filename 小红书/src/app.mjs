import {createMechanism} from './sound.mjs'
import {CameraC3,speeds,stops} from '../../src/camera/mechanics.mjs'
import {clamp,pad,releaseBlock,speedText,evText} from '../../src/film/e100.mjs'
import {finishAdvance,switchPair} from '../../src/film/shooting.mjs'
import {t,code,setLanguage,notes} from './words.mjs'
import {reference,dimensions,project,prove,expose,integrator,gateSize,referenceJPEG,surface,sample,framing} from './film.mjs'
import {compareButton} from './compare.mjs'
import {finderResolution} from './finder.mjs'
import {gpuFinder} from './gpu-finder.mjs'
import {camera,decodeStill} from './phone.mjs'
import {library} from './library.mjs'
import {observeWindow} from './host.mjs'
import {exhibition} from './exhibition.mjs'

const $=id=>document.getElementById(id)
$('bodyCover').src=$('poster').src
const set=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const hide=(id,yes=true)=>{$(id).hidden=yes}
const select=(el,on)=>el.setAttribute('aria-pressed',String(!!on))
const now=()=>performance.now()
const video=$('sensor'),canvas=$('screen'),gate=$('gate')
const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
const liveView=$('liveView'),gpu=gpuFinder(liveView)
let smallMeter,lastMeter=0,directCrop=''
const input=$('capture').getContext('2d',{alpha:false,willReadFrequently:true})
const print=$('review').getContext('2d',{alpha:false,willReadFrequently:true})
const releaseCompare=compareButton($('compare'),before=>hide('capture',!before),canvas)
const rolls=[[]],frames=()=>rolls[rolls.length-1]
const hasPhotos=()=>rolls.some(group=>group.length)
function loaded(){
  const cam=new CameraC3()
  finishAdvance(cam)
  Object.assign(cam,{light:{ev:reference},panX:.5,panY:.5})
  return cam
}
let s=loaded(),mode='home',source=null,homeKey='',proof=true,spot=null,reading=null,quick=true
// The two numbers below define the virtual lens falloff and the click
// sound only. Quick reads the already exposed image at zero correction.
const settings=()=>quick?{quick:true,lens:s.lens,aperture:5.6,speed:125,frame:s.frame,panX:s.panX,panY:s.panY}:s
let busy=false,exposure=null,visualPage=false,loading=false,token=0,finder=finderResolution()
let noteTimer,maskTimer,toastTimer,drag=null,previousFocus
let reviewing=false,peek=false,holdTimer,processing=null,flushReference
const limit=()=>s.frame===13
const session=()=>source!==null&&!visualPage&&!document.hidden&&$('overlay').hidden
const live=()=>mode==='live'
const phone=camera(video,{
  wait(){
    homeKey='opening';loading=true;refreshHome()
  },
  ready(){
    loading=false
    useSource('live',video)
  },
  fail(reason){home(reason)},
  interval(){return exposure?0:finder.interval()},
  frame(timestamp){
    if(!session()||!live())return
    if(exposure){addFrame(timestamp);return}
    if(!busy&&!reviewing)render(true)
  }
})
const album=library(rolls,{open,close,notice,ended:limit,newRoll})
const exhibitCTA=()=>limit()?'view':frames().length?'resume':'return'
const sound=createMechanism($('sound'))
const display=exhibition({sound,notice,open,close,cta:exhibitCTA,shoot:shootFromBody})
function notice(key){
  clearTimeout(toastTimer)
  set('toast',t(key));hide('toast',false)
  toastTimer=setTimeout(()=>hide('toast'),2900)
}
function message(key,period=1450){
  clearTimeout(maskTimer)
  set('message',t(key));hide('message',false)
  maskTimer=setTimeout(()=>hide('message'),period)
}
function endPeek(){
  clearTimeout(holdTimer)
  if(!peek)return
  peek=false
  hide('message')
  render()
}
function dismiss(){
  flushReference?.()
  endPeek()
  drag=null
  releaseCompare()
  reviewing=false
  hide('compare');hide('review');hide('capture')
  hide('message')
  gate.classList.remove('reviewing','firing')
}
function queueReference(){
  // WebKit can do the JPEG work inside toBlob itself. Wait until the
  // first review paint, or snapshot immediately if the user moves on.
  return new Promise(resolve=>{
    const encode=flushReference=()=>{
      if(flushReference!==encode)return
      flushReference=null
      resolve(referenceJPEG(input.canvas))
    }
    requestAnimationFrame(()=>setTimeout(encode,0))
  })
}
function clearSource(){
  ++token
  loading=false
  if(busy)cancelShot()
  dismiss()
  phone.stop()
  gpu.release()
  direct(false)
  smallMeter=null;lastMeter=0
  if(source?.tagName==='CANVAS')source.width=source.height=1
  source=null;reading=spot=null
  canvas.width=canvas.height=1
  for(const c of [input.canvas,print.canvas])c.width=c.height=1
  clearTimeout(maskTimer);clearTimeout(toastTimer);hide('toast');hide('message');hide('point')
}
function home(reason=''){
  clearSource()
  if(visualPage)display.exit()
  visualPage=false;mode='home'
  $('shell').dataset.view=''
  $('shoot').dataset.mode=mode
  hide('visual');hide('controls');hide('flow');hide('screen')
  hide('shoot',false);hide('welcome',false);hide('bodyCover',false)
  $('welcome').insertBefore($('alternatives'),$('goAlbum'))
  gate.classList.remove('mirror')
  homeKey=reason
  refreshHome()
  window.scrollTo(0,0)
}
function refreshHome(){
  const key=homeKey
  const waiting=key==='opening'
  const title=key==='change'?'change':limit()?'end':key||'headline'
  set('headline',t(title))
  const normal=['','opening','paused','change'].includes(key)
  set('intro',t(normal?'intro':key==='denied'?'deniedHelp':'fallback'))
  $('logo').setAttribute('aria-label',t('home'))
  $('start').disabled=false
  $('start').querySelector('span').textContent=t(waiting?'cancel':limit()?'view':!key?'start':['change','paused'].includes(key)?'resume':'retry')
  $('start').querySelector('use').setAttribute('href',waiting?'#x':limit()?'#film':'#camera')
  hide('goAlbum',!hasPhotos()||limit())
  $('goAlbum').querySelector('span').textContent=t('album')+'   '+pad(frames().length)
  $('pick').disabled=$('snap').disabled=limit()
  $('counter').innerHTML='<b>'+pad(Math.min(12,s.frame))+'</b> / 12'
}
function open(name,title){
  if($('overlay').hidden){
    endPeek()
    releaseCompare()
    previousFocus=document.activeElement
    if(loading||live())home('paused')
    if(visualPage)display.suspend()
  }
  hide('overlay',false)
  for(const id of ['guide','library','reader','controlsSheet'])hide(id,id!==name)
  $('overlay').dataset.open=name
  $('shell').classList.add('inactive')
  document.body.classList.add('open')
  set('caption',title)
  $('overlay').scrollTop=0
  $('close').focus({preventScroll:true})
}
function close(){
  $('shell').classList.remove('inactive')
  document.body.classList.remove('open')
  hide('overlay');hide('toast')
  album.clear()
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})
  if(visualPage)display.resume()
  else if(session())render()
}
function guide(){
  if(busy)return
  const el=$('guide')
  notes(el)
  if(!limit()){
    const b=document.createElement('button')
    b.id='trySample';b.className='major';b.textContent=t('sample')
    b.onclick=()=>{
      const hero=$('hero')
      if(!hero.complete||!hero.naturalWidth)return notice('decode')
      close();useSource('sample',hero)
    }
    el.appendChild(b)
  }
  open('guide',t('how'))
}
function newRoll(){
  if(!limit())return
  sound('newRoll',s)
  rolls.push([])
  s=loaded()
  home()
}
function start(facing='environment'){
  if(busy)return
  if(limit())return album.open()
  if(loading)return home(hasPhotos()?'paused':'')
  home()
  return phone.start(facing)
}
// Stay in the original tap event on iOS. Browsing the model never asks
// for the camera. Only the explicit camera button starts a new stream.
function shootFromBody(){
  if(!visualPage||busy)return
  if(limit()){home();album.open();return}
  if(typeof navigator.mediaDevices?.getUserMedia!=='function'){
    home('unavailable')
    picker('shotFile')
    return
  }
  return start(phone.facing)
}
function useSource(type,el){
  if(visualPage)home()
  else if(type!=='live')clearSource()
  source=el;spot=reading=null;proof=true
  mode=type;loading=false
  finder=finderResolution()
  s.panX=s.panY=.5
  $('shoot').dataset.mode=mode
  hide('welcome');hide('bodyCover')
  hide('screen',false);hide('controls',false);hide('flow',false)
  hide('reverse',!live());hide('replace',live())
  update()
  // The same video callback that announces readiness delivers frame 1.
  if(!live())render()
  window.scrollTo(0,0)
}
function picker(which){
  if(busy||limit())return
  if(loading||live())home('change')
  const input=$(which)
  input.value=''
  input.click()
}
async function accept(input){
  const file=input.files?.[0]
  if(!file)return
  const id=++token
  notice('loadingPhoto')
  try{
    const image=await decodeStill(file)
    if(id!==token){image.width=image.height=1;return}
    hide('toast')
    useSource('photo',image)
  }catch(err){if(id===token)notice(['fileSize','imageOnly'].includes(err.message)?err.message:'decode')}
  finally{input.value=''}
}
function fill(select,values,label,selected){
  if(select.options.length!==values.length||select.options[0]?.value!==String(values[0])){
    select.textContent=''
    for(const x of values)select.add(new Option(label(x),String(x)))
  }
  select.value=String(selected)
}
function build(){
  for(let i=0;i<12;i++)$('rollMarks').appendChild(document.createElement('b'))
  for(let i=-3;i<=3;i++){
    const tick=document.createElement('span')
    tick.textContent=(i>0?'+':'')+String(i).replace('-','−')
    tick.style.left=(i+3)*100/6+'%'
    $('ruler').appendChild(tick)
  }
}
function update(){
  if(mode==='home')return refreshHome()
  const canFire=!!s.cocked&&!s.locked&&!busy
  const next=s.locked?s.frame===12?'finish':'wind':'cock'
  $('sources').querySelector('span').textContent=t(mode==='sample'?'example':mode)
  $('sources').setAttribute('aria-label',t('change'))
  $('counter').innerHTML='<b>'+pad(Math.min(12,s.frame))+'</b> / 12'
  for(const [i,el] of Array.from($('rollMarks').children).entries()){
    el.className=i<frames().length?'exposed':i===s.frame-1?'here':''
  }
  for(const el of document.querySelectorAll('[data-lens]'))select(el,s.lens===+el.dataset.lens)
  $('shoot').dataset.exposure=quick?'quick':'manual'
  select($('quick'),quick);select($('practice'),!quick)
  hide('manualExposure',quick)
  select($('optical'),!proof);select($('proof'),proof)
  gate.classList.toggle('mirror',!proof)
  $('advance').querySelector('use').setAttribute('href',next==='cock'?'#cock':'#wind')
  $('advance').querySelector('span').textContent=t(next)
  $('advance').classList.toggle('active',!canFire&&!busy)
  $('advance').disabled=busy||canFire
  $('fire').setAttribute('aria-disabled',String(!canFire))
  const txt=busy?'processing':s.locked?s.frame===12?'end':'again':s.cocked?proof?'compareHint':'aim':quick?'quickHint':'tap'
  set('hint',(reviewing?'E100  ·  '+pad(s.frame)+'    ':'')+t(txt))
  const thumb=$('album').querySelector('img')
  const last=frames()[frames().length-1]
  thumb.hidden=!last
  $('album').querySelector('i').classList.toggle('withPhoto',!!last)
  if(last&&thumb.getAttribute('src')!==last.small)thumb.src=last.small
  if(!last)thumb.removeAttribute('src')
  const f=stops(s.lens),times=speeds.slice(1)
  fill($('aperture'),f,x=>'ƒ/'+x,s.aperture)
  fill($('speed'),times,speedText,s.speed)
  set('fValue','ƒ/'+s.aperture);set('sValue',speedText(s.speed))
  for(const el of document.querySelectorAll('[data-dial]')){
    const items=el.dataset.dial==='speed'?times:f
    el.disabled=busy||!items.includes(items[items.indexOf(s[el.dataset.dial])+(+el.dataset.step)])
  }
  for(const el of document.querySelectorAll('#modes button,#pairs button,#flow button,header button,header select,#controls select,#advice,#help,#album,#method')){
    el.disabled=busy
  }
  hide('point',!spot||reviewing)
  if(spot){
    $('point').style.left=(proof?spot.x:1-spot.x)*100+'%'
    $('point').style.top=spot.y*100+'%'
  }
}
function light(m){
  const {pixels,...values}=m
  reading=values
  if(quick)return
  const {best,delta}=m
  const method=$('method').querySelector('span')
  const name=t(spot?'spot':'average')
  if(method.textContent!==name)method.textContent=name
  set('delta',evText(delta))
  set('advice',t('try')+'  ƒ/'+best.aperture+'  '+speedText(best.speed))
  const panel=$('controls').style
  const pin=(clamp(delta,-3,3)+3)*100/6
  const tone=Math.abs(delta)<.5?'#bee1bc':Math.abs(delta)<1.5?'#ffcf7d':'#ff8c68'
  if(panel.getPropertyValue('--needle')!==tone)panel.setProperty('--needle',tone)
  const value=pin.toFixed(1)+'%'
  if(panel.getPropertyValue('--pointer')!==value)panel.setProperty('--pointer',value)
}
function direct(on){
  if(!on){
    if(directCrop){
      gate.classList.remove('direct')
      video.removeAttribute('style')
      directCrop=''
    }
    return
  }
  liveView.hidden=true
  const w=video.videoWidth,h=video.videoHeight
  const {x,y,size}=framing(w,h,s.lens,s.panX,s.panY)
  const left=proof?x:w-size-x
  const key=[w,h,size,left,y].join('/')
  if(key===directCrop)return
  directCrop=key
  Object.assign(video.style,{width:w*100/size+'%',height:h*100/size+'%',left:-left*100/size+'%',top:-y*100/size+'%'})
  gate.classList.add('direct')
}
function readCamera(tick){
  if(!smallMeter)smallMeter=surface(144)
  project(smallMeter,video,s)
  light(sample(smallMeter,settings(),spot))
  lastMeter=tick
}
function render(streamFrame=false){
  if(!session()||busy||reviewing)return
  const tick=now(),cameraLive=live()
  try{
    let size=864
    if(cameraLive){
      // No pixel readback while framing a quick shot. In manual mode use a
      // small ungraded sample, with immediate refresh for taps and dials.
      if(quick){
        if(!reading)reading={invalid:'',exposure:0}
      }else if((!proof||peek||gpu.available)&&(!streamFrame||!reading||tick-lastMeter>=160))readCamera(tick)
      if(!proof||peek){direct(true);return}
      const available=Math.min(video.videoWidth,video.videoHeight)*80/s.lens
      size=finder.size(gate.clientWidth,window.devicePixelRatio||1,Math.min(gpu.available?864:648,available))
      const shown=gpu.available?gpu.draw(video,settings(),reading.exposure,size):false
      direct(shown===null)
      if(shown!==false){
        if(shown)finder.measure(now()-tick)
        return
      }
      size=Math.min(size,648)
    }
    if(canvas.width!==size)canvas.width=canvas.height=size
    if(cameraLive)g.imageSmoothingQuality='medium'
    project(g,source,s)
    light(prove(g,settings(),spot,proof&&!peek,cameraLive))
    if(cameraLive)finder.measure(now()-tick)
  }catch{reading=null}
}
function setMode(value){
  if(busy||!session()||value===quick)return
  dismiss()
  quick=value
  spot=reading=null
  hide('message')
  update();render()
}
function change(action,val){
  if(busy||!session()||(quick&&action!=='lens'))return
  if(action==='lens'){
    if(s.lens===val)return
    if(!switchPair(s,val).ok)return
    spot=null;s.panX=s.panY=.5
  }else if(s[action]===val||!s.act(action,val).ok)return
  dismiss()
  sound(action,s)
  update()
  render()
}
function advance(){
  if(busy||!session()||limit())return
  const restore=reviewing
  dismiss()
  if(s.locked&&s.exposures){
    if(finishAdvance(s).ok)sound('frame',s)
    if(limit()){
      home()
      album.open()
      return
    }
  }else if(!s.cocked&&s.act('cock').ok)sound('cock',s)
  update()
  if(restore)render()
}
function cancelShot(){
  processing=null
  if(exposure){
    clearTimeout(exposure.timer)
    exposure.frames.discard()
  }
  exposure=null;busy=false
  gate.classList.remove('firing')
  hide('exposing')
  update()
}
function addFrame(timestamp){
  const job=exposure
  if(!job||job.last===phone.frameId||!phone.fresh)return
  if(video.videoWidth!==job.width||video.videoHeight!==job.height){
    cancelShot();notice('motion');return
  }
  const elapsed=now()-job.begin
  if(elapsed>job.duration+10||elapsed<job.next)return
  job.next=elapsed+29
  job.last=phone.frameId
  try{job.frames.add(video,s)}catch{cancelShot();notice('motion');return}
  $('exposing').style.setProperty('--prog',clamp(elapsed/job.duration)*100+'%')
}
function shutterFeedback(){
  sound('fire',settings())
  gate.classList.add('firing')
}
async function processShot(count=1,release){
  exposure=null
  hide('exposing')
  const job=processing={}
  const current=()=>processing===job&&session()
  let offline=''
  try{
    if(!current()||releaseBlock(s))throw Error('noFrame')
    // The mechanical release is committed only after the complete,
    // correctly oriented JPEG and its thumbnail exist.
    const slide=await expose(input,print,settings(),spot,rolls.length*18473+s.frame*137,current,release)
    if(!current()||!slide)return
    if(s.act('fire').taken){
      const shot={...slide,source:mode,samples:count}
      frames().push(shot)
      reviewing=true
      gate.classList.add('reviewing')
      hide('review',false);hide('compare',false)
      shot.original=queueReference()
    }
  }catch(error){offline=['white','black','noFrame','decode'].includes(error.message)?error.message:'noFrame'}
  finally{
    if(processing===job){
      processing=null;busy=false
      update()
      if(offline)notice(offline)
    }
  }
}
function fire(){
  if(busy||!session())return
  if(releaseBlock(s))return message(s.locked?s.frame===12?'end':'again':quick?'quickHint':'tap')
  if(!reading||live()&&!phone.fresh)return notice('noFrame')
  const slow=!quick&&live()&&s.speed<=15
  if((!live()||slow)&&reading.invalid)return notice(reading.invalid)
  endPeek();drag=null
  try{
    for(const c of [input.canvas,print.canvas]){
      if(c.width!==gateSize||c.height!==gateSize)c.width=c.height=gateSize
    }
    input.imageSmoothingQuality=live()?'medium':'high'
    if(!live()||slow)shutterFeedback()
    busy=true;hide('toast');hide('message')
    if(slow){
      const job={frames:integrator(gateSize,input),width:video.videoWidth,height:video.videoHeight,
        duration:1000/s.speed,begin:now(),next:0,last:null}
      exposure=job
      $('exposing').style.setProperty('--prog','0%')
      hide('exposing',false)
      addFrame(job.begin)
      if(exposure!==job)return
      job.timer=setTimeout(()=>{
        if(job!==exposure)return
        if(!session()||!phone.fresh||now()-job.begin>job.duration+400||
           (job.frames.count<2&&job.duration>=120)){
          cancelShot();notice('motion');return
        }
        try{job.frames.finish();processShot(job.frames.count)}
        catch{cancelShot();notice('motion')}
      },Math.max(0,job.duration-(now()-job.begin)))
    }else{
      // Freeze the exact crop inside the tap. Only an enabled sound needs
      // synchronous validation to keep iOS playback in the user gesture.
      project(input,source,s)
      processShot(1,live()?{accept:shutterFeedback,audible:$('sound').getAttribute('aria-pressed')==='true'}:null)
    }
    update()
  }catch{cancelShot();notice('noFrame')}
}
function view(name){
  if(busy)return
  if(!visualPage)clearSource()
  visualPage=true;mode='home'
  $('shoot').dataset.mode=mode
  $('visual').appendChild($('alternatives'))
  $('pick').disabled=$('snap').disabled=limit()
  hide('slides',!hasPhotos());hide('format',hasPhotos())
  hide('shoot');hide('visual',false)
  $('shell').dataset.view=name
  display.enter(name)
  window.scrollTo(0,0)
}
function resetPoint(){
  if(!spot)return
  dismiss()
  spot=null;update();render();hide('message')
}
function down(e){
  if(busy||reviewing||!session()||drag)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:s.panX,cy:s.panY,box:gate.getBoundingClientRect(),moved:false}
  if(proof)holdTimer=setTimeout(()=>{
    if(!drag||drag.moved||busy||!session())return
    peek=true
    clearTimeout(maskTimer);set('message',t('original'));hide('message',false)
    render()
  },230)
  try{canvas.setPointerCapture(e.pointerId)}catch{}
}
function move(e){
  if(!drag||drag.id!==e.pointerId||busy||peek)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)>5)drag.moved=true
  if(!drag.moved)return
  const [w,h]=dimensions(source),side=Math.min(w,h)*80/s.lens
  if(side<2)return
  if(w>side+.1)s.panX=clamp(drag.cx-(proof?1:-1)*dx*side/(drag.box.width*(w-side)))
  if(h>side+.1)s.panY=clamp(drag.cy-dy*side/(drag.box.height*(h-side)))
  if(!live())render()
}
function end(e){
  if(!drag||drag.id!==e.pointerId)return
  const {moved,box}=drag;drag=null
  const held=peek
  endPeek()
  if(held)return
  if(quick||moved||busy||!session())return
  const x=clamp((e.clientX-box.left)/box.width,.032,.968)
  spot={x:proof?x:1-x,y:clamp((e.clientY-box.top)/box.height,.032,.968)}
  update();render()
}
function bind(){
  $('start').onclick=()=>start()
  $('snap').onclick=()=>picker('shotFile')
  $('pick').onclick=$('replace').onclick=()=>picker('photoFile')
  $('shotFile').onchange=$('photoFile').onchange=e=>accept(e.target)
  $('tips').onclick=$('help').onclick=guide
  $('close').onclick=close
  $('slides').onclick=$('goAlbum').onclick=()=>album.open()
  $('album').onclick=()=>hasPhotos()?album.open():notice('empty')
  $('method').onclick=resetPoint
  $('reverse').onclick=async()=>{
    if(!live()||busy)return
    const desired=phone.facing==='environment'?'user':'environment'
    await start(desired)
    if(phone.facing!==desired&&mode!=='home')notice('noOther')
  }
  $('sources').onclick=()=>home('change')
  $('quick').onclick=()=>setMode(true)
  $('practice').onclick=()=>setMode(false)
  $('optical').onclick=()=>{dismiss();proof=false;hide('message');update();render()}
  $('proof').onclick=()=>{dismiss();proof=true;hide('message');update();render()}
  $('advice').onclick=()=>{
    if(quick||!reading||busy)return
    dismiss()
    const adjustment=s.speed!==reading.best.speed?'speed':s.aperture!==reading.best.aperture?'aperture':null
    s.act('aperture',reading.best.aperture)
    s.act('speed',reading.best.speed)
    sound(adjustment,s)
    update();render()
  }
  $('model').onclick=()=>view('model')
  $('manual').onclick=()=>view('guide')
  $('logo').onclick=()=>view('model')
  $('fire').onclick=fire
  $('advance').onclick=advance
  $('lang').onchange=e=>{
    releaseCompare()
    setLanguage(e.target.value)
    if(typeof __MOBILE_WEB__!=='undefined'&&__MOBILE_WEB__){
      const url=new URL(location.href)
      url.searchParams.set('lang',code())
      try{history.replaceState(history.state,'',url)}catch{}
    }
    if(visualPage)display.translate()
    else{update();render()}
  }
  for(const b of document.querySelectorAll('[data-lens]'))b.onclick=()=>change('lens',+b.dataset.lens)
  for(const d of ['speed','aperture'])$(d).onchange=e=>change(d,+e.target.value)
  for(const b of document.querySelectorAll('[data-dial]'))b.onclick=()=>{
    const dial=b.dataset.dial
    const list=dial==='speed'?speeds.slice(1):stops(s.lens)
    change(dial,list[list.indexOf(s[dial])+(+b.dataset.step)])
  }
  if('PointerEvent' in window){
    canvas.onpointerdown=down;canvas.onpointermove=move
    canvas.onpointerup=end
    canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;endPeek()}}
  }else{
    for(const [name,fn] of [['touchstart',down],['touchmove',move],['touchend',end]]){
      canvas.addEventListener(name,e=>{
        e.preventDefault()
        const v=e.changedTouches[0]
        if(v)fn({pointerId:v.identifier,clientX:v.clientX,clientY:v.clientY})
      },{passive:false})
    }
    canvas.ontouchcancel=()=>{drag=null;endPeek()}
  }
  window.addEventListener('blur',()=>{drag=null;endPeek()})
  function suspend(){
    if(busy)cancelShot()
    drag=null;endPeek()
    if(live()||loading)home('paused')
    if(visualPage)display.suspend()
  }
  function resume(){
    if(document.hidden)return
    if(visualPage&&$('overlay').hidden)display.resume()
    else if(session())render()
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume())
  window.addEventListener('pagehide',suspend)
  window.addEventListener('pageshow',resume)
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('overlay').hidden)close()})
}
build()
if(typeof __MOBILE_WEB__!=='undefined'&&__MOBILE_WEB__){
  const languages=[new URL(location.href).searchParams.get('lang'),navigator.language]
  const chosen=languages.map(key=>key?.toLowerCase().split('-')[0]).find(key=>['zh','en','ja'].includes(key))
  $('lang').value=chosen||'en'
  setLanguage($('lang').value)
}else setLanguage('zh')
bind()
observeWindow(()=>{if(visualPage)display.resize()})
view('model')
