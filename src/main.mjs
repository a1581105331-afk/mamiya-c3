import {createMechanism} from './audio/sound-player.mjs'
import {fieldGuide} from './guide/lesson-ui.mjs'
import {languages} from './i18n/i18n.mjs'
import {wheelDrag} from './ui/focus-input.mjs'
import {subjectDistance,bellowsFactor} from './optics/focus.mjs'
import {barrelDrag,exposureControl} from './ui/barrel-input.mjs'
import {indexPanels,firstSurface} from './ui/picking.mjs'
import {contactShadows} from './render/contact-shadows.mjs'
import {parkedStandard,opticalPitch,maxDraw,drawMM,railX,wheelY,wheelZ} from './camera/dimensions.mjs'
import {backStudy,backViews} from './study/back-study.mjs'
import {socketZ} from './camera/back/back-mount.mjs'
import {assemblyView,photoStudio} from './study/inspection.mjs'
import {opticBench} from './study/bench.mjs'
import {eyeAtLoupe} from './camera/finder/loupe.mjs'
import {shootingLab} from './film/darkroom.mjs'
import {combine,blankFrame} from './film/emulsion.mjs'
import {keepSlide,lightTable} from './film/light-table.mjs'
import {catchTiming} from './camera/lens/catch.mjs'
import {atlasControls,entry} from './guide/atlas.mjs'
import {makeAccessories} from './camera/accessories.mjs'
import * as T from 'three'
import {CameraC3,speeds,stops} from './camera/mechanics.mjs'
import {filmTimes} from './camera/transport/film.mjs'
import {buildModel,buildModelStages,studio,windTime} from './camera/model.mjs'
import {drawScene,sceneReady,screenStamp} from './scenes/scene.mjs'
import {movingField} from './scenes/field-loop.mjs'
import {onReady,failedScene,retryScene} from './scenes/field-source.mjs'
import {meter,releaseBlock,locations,reflected,speedText} from './film/e100.mjs'
import {startFocus,finishAdvance,switchPair,buildMeter,updateMeter} from './film/shooting.mjs'

const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const engineering=typeof __STUDY__==='undefined'||__STUDY__
const sound=createMechanism($('#sound'))
const rollCamera=new CameraC3()
let aimShow,openFinder,manualFocus=false
let state=rollCamera,page=engineering?'study':'show',lesson=null,lessonPose=null
const screen=$('#screen'), area=$('#viewport'), panel=$('#studio')
// A CanvasTexture keeps immutable WebGL storage after its first upload.
// Never resize that canvas when the display switches between drag, proof
// and loupe resolutions. The physical glass only receives the upper lens.
const groundScreen=document.createElement('canvas')
groundScreen.width=groundScreen.height=1536
const surface=groundScreen.getContext('2d',{alpha:false})
let painted
const pad=n=>String(n).padStart(2,'0')
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
let lighting,assembly,macro=false,inspectPoint=null,spread=true,priorView='body',bulb=null
let showTurns=false,spoolCaps=[]
let bench,eyeView,study={mode:'all',aperture:5.6,open:false,split:false,cover:false}
let part=null,previousShot,accessories,remote=false,delayedFrame=null
let model,renderer,stage,renderLit,cam,viewing=false,pan=0,roll=1,noticeId,photos=new Map()
let preparingGPU=false,afterBody=null
let canReplay=false
let proof=true,settleTimer=0,isAdjusting=false,hasComposed=false
state.tilt=0
buildMeter()
let unloading=false,filmEnd=0,backView='gateView',demoTimer=null,demoFrame=0,autoStep=false,firstWind=false
const playingFilm=()=>demoTimer!==null
function stopFilm(){
  clearTimeout(demoTimer)
  cancelAnimationFrame(demoFrame)
  demoFrame=0
  demoTimer=null
}
function playFilm(){
  if(playingFilm()){stopFilm();partAction();return}
  if(state.unlocked)return note('请先将换镜旋钮转回 LOCK')
  motion(false)
  const step=()=>{
    if(!cinema||part||!['rear','crank'].includes(shot)){stopFilm();return}
    const wait=Math.max(windEnd,filmEnd)-performance.now()
    if(wait>0||document.hidden){demoTimer=setTimeout(step,Math.max(wait,200));return}
    if(state.frame===1&&!state.crank){
      canReplay=true
      stopFilm();partAction()
      note(state.cocked?'第 1 格就位，保留原来的上弦状态':'第 1 格就位，快门需单独上弦')
      return
    }
    // Drive exactly the same interlocked actions as manual operation.
    const action=state.doorOpen||state.latchUnlocked?state.backAction:'advance'
    autoStep=true
    const done=act(action)
    autoStep=false
    if(!done){stopFilm();partAction();return}
    // Start the reading pause on the settled pose. At low frame rates
    // the back can still be travelling when the wall-clock timer expires.
    // Let its last frame and the lock prompt reach the display together.
    const hold=action==='align'?1340:action==='door'||action==='latch'?1350:action==='advance'?660:550
    const finish=()=>{
      if(!playingFilm())return
      const inMotion=action==='door'&&model&&Math.abs(model.backMount.hinge.rotation.x)>.0001
      if(document.hidden||inMotion||performance.now()<Math.max(filmEnd,windEnd)){
        demoFrame=requestAnimationFrame(finish)
        return
      }
      demoFrame=0
      if(cinema&&shot==='rear')partAction()
      demoTimer=setTimeout(step,reduced.matches?1350:hold)
    }
    demoTimer=setTimeout(()=>{demoFrame=requestAnimationFrame(finish)},
      Math.max(0,Math.ceil(Math.max(windEnd,filmEnd)-performance.now())))
  }
  if(state.doorOpen){backView='gateView';yaw=Math.PI;pitch=.018;zoom=1}
  demoTimer=setTimeout(step,Math.max(550,filmEnd-performance.now()+470))
  partAction();repaint()
}
let windEnd=0,swapEnd=0,changed=false
let yaw=-.438, pitch=.024,zoom=1, last=0, scheduled=false
const fine=matchMedia('(hover:hover) and (pointer:fine)')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const lensLabel=()=>state.lens===80?'ƒ/2.8':'ƒ/3.5'
const lastNum=()=>state.frame>12?12:state.frame
const defaultGuide=()=>state.doorOpen?'请在后背机位完成装片':state.latchUnlocked?'请锁紧后盖':state.crank?['','顺时针转到止点','逆时针转到底','将摇柄折回'][state.crank]:state.unlocked?'转回 LOCK 才能拍摄':state.frame===0?'先过片至第 1 格':state.frame===13?'已收卷，换入新胶卷':state.locked && state.mode==='roll'? !state.exposures?(state.cocked?'用镜侧释放补拍':'漏上弦，请上弦补拍'):(state.frame===12?'已拍完，请收卷':'已曝光，请过片'):state.cocked?'快门就绪，可以拍摄':state.exposures?'再次上弦可重曝':'拨动镜侧上弦杆'
function note(message,warn=false){
 const n=$('#note');n.textContent=message;n.classList.toggle('warn',warn);n.hidden=false
 clearTimeout(noticeId);noticeId=setTimeout(()=>n.hidden=true,warn?3100:1750)
}
function updateDial(name,values,format){
 const select=$('#'+name)
 if(select.dataset.values!==values.join('/')){
  select.replaceChildren(...values.map(v=>new Option(format(v),v)))
  select.dataset.values=values.join('/')
 }
 select.value=state[name]
 all('[data-dial='+name+']').forEach(b=>b.disabled=!values[select.selectedIndex+Number(b.dataset.delta)])
}
function nextMountStep(){
 if(state.crank)return [state.handleLabel,'wind']
 if(state.flash)return ['拆闪光灯','toggleFlash']
 if(state.focus)return ['收回镜板','focus',0]
 if(!state.unlocked)return ['转到 UNLOCK','unlock']
 if(!state.safety)return ['向前推保险','safety']
 if(state.detached)return ['装 '+(state.lens===80?105:80)+' mm','swap']
 if(state.catchOpen)return changed?['扣回固定卡','catch']:['取下整组','lift']
 return changed?['转回 LOCK','unlock']:['下压开卡','catch']
}
function sync(){
 if(!engineering&&page!=='shoot'){
    if(state.hood||part?.pose?.hood)refreshScreen()
    else if(page==='show'&&state.cocked)sceneReady(state)
    if(page==='show')showControls()
    repaint()
    return
 }
 if(cinema)partAction()
 const n=delayedFrame??lastNum(),onRoll=state.frame>=1&&state.frame<=12
 const emptyLock=state.locked&&!state.exposures&&state.mode==='roll'
 $('#photoCount').textContent=pad(photos.size)
 $('#number').textContent=pad(n)
 $('.frames').replaceChildren(...Array.from({length:12},(_,i)=>{
  let el=document.createElement('i')
  el.className=onRoll && i===n-1?'current':photos.has(roll+'-'+(i+1))?'exposed':''
  return el
 }))
 $('#filmState').textContent=bulb?'B 门正在曝光':state.doorOpen&&!state.loaded?state.backLabel:state.frame===0?'胶卷已装入 · 已对标':state.frame===13?'胶卷已收好':state.exposures?'本格已曝光 '+state.exposures+' 次':emptyLock?'未曝光 · 机身已锁':'本格未曝光'
 $('#multiple').setAttribute('aria-checked',state.mode==='multi')
 $('#lensName').innerHTML=state.lens+' mm <span>'+lensLabel()+'</span>'
 $('#hood').textContent=state.hood?'合上取景罩':'展开取景罩'
 $('#hood').hidden=viewing
 $('#fieldActions').hidden=!viewing
 $('#meter').hidden=!viewing
 $('#focalPair').hidden=!viewing
 $('#change').hidden=viewing
 if(engineering)$('#review').hidden=!viewing||!photos.size
 else $('#photos').classList.toggle('has-film',photos.size>0)
 $('#trip').hidden=viewing
 if(engineering)$('#shootRoll').hidden=viewing||!!part
 const target=viewing?$('#next').parentElement:panel
 if($('#note').parentElement!==target){
    if(viewing)target.prepend($('#note'))
    else target.append($('#note'))
 }
 document.body.classList.toggle('shooting',viewing)
 for(const b of all('[data-mm]'))b.setAttribute('aria-pressed',+b.dataset.mm===state.lens)
 $('#proof').setAttribute('aria-pressed',proof&&!state.magnified)
 $('#optical').setAttribute('aria-pressed',!proof||state.magnified)
 const canSee=sceneReady(state)
 const waiting=$('#sceneLoading')
 waiting.hidden=canSee
 if(!canSee){
   const failure=failedScene(state)
   waiting.textContent=failure?'场景加载失败，点此重试':'正在取景…'
   waiting.disabled=!failure
   waiting.onclick=failure?retryScene:null
 }
 if(state.hood||viewing||part?.pose.hood||shot==='hoodmount'||shot==='viewer'||shot==='layers')refreshScreen()
 const guidance=viewing?updateMeter(state,reflected(state),!!bulb):null
 $('#loupe').hidden=!viewing
 $('#loupe').textContent=state.magnified?'收起放大镜':'放大对焦'
 $('#loupe').setAttribute('aria-pressed',state.magnified)
 const eye=!!(viewing&&state.magnified&&eyeView)
 const square=$('#square')
 square.classList.toggle('magnified',eye)
 if(eye&&area.parentNode!==square)square.prepend(area)
 if(!eye&&area.parentNode===square)panel.prepend(area)
 $('#square').classList.toggle('safety',state.unlocked)
 $('#outside').setAttribute('aria-pressed',!viewing)
 $('#inside').setAttribute('aria-pressed',viewing)
 $('#finder').hidden=!viewing
 $('#viewport').hidden=viewing&&!eye
 panel.classList.toggle('viewing',viewing)
 $('#interaction').textContent=viewing?'左右拖动构图 · 腰平画面左右反向':fine.matches?'拖动旋转 · 滚轮缩放 · 点击部件操作':'拖动旋转 · 双指缩放 · 点按操作'
 $('#plus').hidden=$('#minus').hidden=viewing
 $('#next').textContent=bulb?'B 门曝光中':state.unlocked?nextMountStep()[0]:state.cap?'先取下镜头盖':defaultGuide()
 $('#trip').classList.toggle('rescue',emptyLock)
 $('#trip').textContent=emptyLock?'镜侧补拍':'镜侧释放'
 $('#wind span').textContent=state.doorOpen||state.latchUnlocked?'查看后盖':viewing?
   (state.frame===13&&!state.crank?'换新卷':state.frame===12&&state.exposures?'收卷':'过片'):state.handleLabel
 $('#cock span').textContent=state.cocked?'已上弦':'上弦'
 $('#cock').classList.toggle('done',state.cocked)
 const freeWind=!!state.exposures&&!state.locked&&!state.cocked
 const needsWind=!bulb&&(!!state.crank||state.frame===0||state.frame===13||state.locked&&state.mode==='roll'&&!!state.exposures)
 $('#wind').classList.toggle('suggest',!state.unlocked&&needsWind)
 $('#cock').classList.toggle('suggest',!bulb&&!state.unlocked&&!needsWind&&!state.cocked&&!(freeWind&&state.mode==='roll'))
 const release=freeWind&&state.mode==='roll'?'':releaseBlock(state)||(!canSee?'请等场景就绪':'')
 if(freeWind&&state.mode==='roll')$('#next').textContent='按机身快门解除过片锁'
 $('#fire').classList.toggle('waiting',!!release&&!bulb)
 $('#fire').title=release||'释放快门'
 if(viewing){
   if(bulb)$('#next').textContent='曝光中 · 松开结束'
   else if(state.frame===13)$('#next').textContent='已收好胶卷'
   else if(freeWind&&state.mode==='roll')$('#next').textContent='按快门解除过片锁'
   else if(state.exposures&&state.mode==='multi')$('#next').textContent=state.cocked?'本格将多重曝光':'上弦可重曝，过片拍下一格'
   else if(state.frame===12&&state.exposures)$('#next').textContent='12 张已拍完，收卷看正片'
   else if(state.exposures)$('#next').textContent='本格已曝光，请过片'
   else if(release)$('#next').textContent=release
   else if(state.speed==='B')$('#next').textContent='B 门 · 按住，松开结束'
   else if(Math.abs(guidance.delta)>=2)$('#next').textContent=guidance.delta<0?'偏暗，可放慢快门':'偏亮，可加快快门'
   else $('#next').textContent='快门就绪'
 }
 $('#fire span').textContent=freeWind&&state.mode==='roll'?'解除过片锁':state.speed==='B'?(bulb?'松开结束':'按住曝光'):'快门'
 updateDial('speed',speeds,v=>v==='B'?'B':v===1?'1 s':'1/'+v)
 updateDial('aperture',stops(state.lens),v=>'ƒ/'+v)
 $('#focus').disabled=state.unlocked
 $('#focus').value=Math.round(state.focus*1000)
 let ext=drawMM(state.focus,state.lens)
 let distance=subjectDistance(state.lens,ext)/1000
 $('#distance').textContent=ext>0?(distance>10?distance.toFixed(1):distance.toFixed(2))+' m':'∞'
 $('#correction').textContent=ext>=4?'估算补偿 +'+Math.log2(bellowsFactor(state.lens,ext,state.aperture)).toFixed(1)+' EV':''
 $('#retract').disabled=state.focus===0
 $('#unlock').textContent=state.unlocked?'LOCK':'UNLOCK'
 $('#unlock').disabled=state.focus!==0||state.catchOpen
 $('#safety').disabled=!state.unlocked||state.safety
 $('#catch').disabled=!state.safety||state.detached
 $('#catch').textContent=state.catchOpen?'扣回固定卡':'摆开固定卡'
 $('#lift').disabled=!state.catchOpen
 $('#lift').textContent=state.detached?'装回原组':'取下整组'
 $('#swap').textContent='装 '+(state.lens===80?105:80)+' mm'
 $('#swap').disabled=!state.detached
 const [text,key]=nextMountStep()
 $('#step').textContent=state.detached?'整组已取下，选择要装的镜组':text
 for(let id of ['retract','unlock','safety','catch','lift','swap'])$('#'+id).classList.toggle('suggest',id===(key==='focus'?'retract':key))
 repaint()
}
const groundVisible=()=>page==='show'&&shot==='hood'&&state.hood&&!state.sport&&pitch>.92&&!moving
const breeze=movingField(rollCamera,()=>(viewing||groundVisible())&&!bulb&&!state.magnified&&!isAdjusting&&sceneReady(state),
 ()=>{refreshScreen(false,true);if(!viewing)repaint()})
function refreshScreen(fast=isAdjusting,moving=false){
 const live=!!(viewing&&proof&&!state.magnified)
 const size=fast?564:state.magnified?1536:1080
 if(screen.width!==size)screen.width=screen.height=size
 drawScene(screen,state,true,state===rollCamera?pan:0,{proof:live,quality:fast?'drag':moving?'live':'proof'})
 if(!live&&model&&painted!==screenStamp(screen)){
   surface.drawImage(screen,0,0,groundScreen.width,groundScreen.height)
   painted=screenStamp(screen)
   model.gg.needsUpdate=true
 }
 if(!moving&&!fast&&(viewing||groundVisible()))breeze.wake()
}
function settleFinder(){
 isAdjusting=true
 clearTimeout(settleTimer)
 settleTimer=setTimeout(()=>{
   isAdjusting=false
   if(viewing||state.hood){refreshScreen(false);if(viewing)updateMeter(state,reflected(state),!!bulb);repaint()}
 },125)
}
onReady(()=>{if(state.light)sync()})
function switchFinder(on){
 if(bulb)return
 if(!on&&!initBody())return
 if(on&&(state.unlocked||state.detached))return note('合上固定卡，转回 LOCK 后即可拍摄',true)
 if(on&&state.cap){
   if(!cinema)present(true)
   selectShot('unit',false)
   return note('请取下镜头盖再取景',true)
 }
 if(!on)state.spot=null
 if(on&&!hasComposed){
   if(!state.focus&&!manualFocus)state.act('focus',startFocus(state))
   hasComposed=true
 }
 if(on)exchangePanel(false)
 if(on&&state.sport){state.sport=false;state.magnified=false}
 if(on&&!state.hood) state.act('hood')
 viewing=on
 $('#note').hidden=true
 sync()
 if(viewing)sizeFinder()
}
function sizeFinder(){
 if(!viewing)return
 const finder=$('#finder'),s=Math.min(finder.clientWidth-22,finder.clientHeight-16)
 $('#square').style.width=$('#square').style.height=s+'px'
}
function exchangePanel(on){
 $('#exchange').hidden=!on
 $('#change').setAttribute('aria-expanded',on)
 $('#change').lastChild.textContent=on?'收起':'换镜组'
}
function printShot(){
 breeze.capture()
 const key=roll+'-'+state.frame, old=photos.get(key)
 const c=document.createElement('canvas')
 c.width=c.height=1664
 if(!drawScene(c,state,false,pan))return '场景还没有就绪'
 if(old?.canvas)combine(c,old.canvas)
 const fault=blankFrame(c)
 if(fault)return fault
 const m=meter(state,reflected(state))
 const speed=state.speed==='B'?'B '+state.bulbSeconds.toFixed(2):state.speed===1?'1':'1/'+state.speed
 const aperture=state.aperture,lens=state.lens
 const info=lens+'mm · f/'+aperture+' · '+speed+'s'
 const shot={canvas:c,name:'C3-E100-'+pad(roll)+'-'+pad(state.frame),frame:state.frame,roll,info,count:state.exposures,
   metering:state.flash||!state.probe?'环境光':state.spot?'点测光':'平均测光',scene:state.scene,at:locations[state.scene]+' · '+state.light.name,delta:m.delta,ev:m.reading,
   lens,aperture,speed,seconds:m.time,loss:m.loss,distance:m.distance,flash:state.flash&&state.mx==='X'}
 keepSlide(photos,shot)
 photos.set(key,shot)
 if(viewing&&!reduced.matches&&proof&&!state.magnified)
   $('#square').animate([{opacity:.83},{opacity:1}],{duration:210})
 return ''
}
// Guard all release paths as a single operation. If the film cannot
// record a slide, restore the wind latch, frame and shutter spring.
function record(before){
 let failure
 try{failure=printShot()}
 catch(err){
   console.warn('Exposure failed',err)
   failure='没有生成正片，请重试'
 }
 if(!failure)return true
 Object.assign(state,before)
 note(failure+' · 本格保留',true)
 return false
}
// The event timestamps, rather than the number of preview frames rendered,
// measure B exposure. Visibility loss also ends a hold on the original frame.
function releaseTime(event,now=performance.now()){
 // Pointer events can use a native clock unrelated to the document
 // (incl. WK input drivers). Never subtract across time origins.
 const t=event?.timeStamp
 return t>0&&t<=now+2&&now-t<2500?t:now
}
function startBulb(before,origin){
 const n=$('#note')
 clearTimeout(noticeId)
 n.hidden=false;n.classList.remove('warn')
 document.body.classList.add('exposing')
 const start=releaseTime(origin)
 const display=()=>{
   const t=state.bulbSeconds=Math.max(.001,(performance.now()-start)/1000)
   n.textContent='B   ·   '+t.toFixed(1)+' s   ·   松开结束'
   if(viewing){
     if(proof&&!state.magnified)refreshScreen(true)
     updateMeter(state,reflected(state),true)
   }
 }
 bulb={start,before,id:origin?.pointerId,key:origin?.key,timer:setInterval(display,105)}
 state.bulbSeconds=.001
 n.textContent='B   ·   0.0 s   ·   松开结束'
}
function finishBulb(event){
 if(!bulb)return
 const {id,key,start,before,timer}=bulb
 if(event?.pointerId!==undefined&&id!==event.pointerId)return
 if(event?.key&&event.key!==key)return
 const now=performance.now()
 clearInterval(timer);bulb=null
 document.body.classList.remove('exposing')
 state.bulbSeconds=Math.max(.001,(releaseTime(event,now)-start)/1000)
 sound('close',state)
 model?.closeBulb(now)
 if(record(before)){
   state.lastBulb=state.bulbSeconds
   note('B 门曝光 '+state.bulbSeconds.toFixed(2)+' s'+(state.bulbSeconds>10?' · 长曝按线性估算':''))
 }else model?.react('cock',state,true)
 state.bulbSeconds=1
 sync()
}
function act(action,val,origin){
 const now=performance.now()
 if(part||bulb||page==='learn')return
 if(page==='show'){
   if(action==='focus'){
     manualFocus=true
     if(state.hood)settleFinder()
   }
   if(action==='showHood'){
     if(!state.hood)act('hood')
     aimShow('hood')
     return
   }
   if(['door','latch'].includes(action)){
     if(state.frame>0&&state.frame<=12)return note('胶卷在用，收卷后再打开后盖',true)
     if(state.unlocked)return note('请先将换镜旋钮转回 LOCK')
     if(shot!=='rear')aimShow('rear')
   }
   if(action==='unlock'&&(state.doorOpen||state.latchUnlocked))return note('请先合上并锁紧后盖')
   if(action==='wind'&&state.frame===13&&!state.crank){aimShow('rear');return note('转正红点，右推开盖换卷')}
   if(action==='unlock'&&!state.unlocked&&shot!=='mount')aimShow('mount')
 }
 if(action==='magnifier'&&!initBody())return
 if(!engineering&&['hinge','hoodScrew'].includes(action))return
 if(action.startsWith('see'))return selectShot(action.slice(3).toLowerCase(),false)
 if(action==='reverseUnit'){yaw=Math.abs(shortest(yaw))>Math.PI/2?-.52:Math.PI-.28;pitch=.036;return repaint()}
 if(action==='changeBack'&&shot==='backmount')return changeBack()
 if(action==='hinge')return cinema?selectShot('backmount',false):choosePart(31)
 if(action==='changeFinder'&&shot==='hoodmount')return changeFinder()
 if(action==='hoodScrew')return cinema?selectShot('hoodmount',false):choosePart(11)
 if(action==='wind'&&state.doorOpen&&state.backAction==='align')action='align'
 if(state.doorOpen&&(action==='door'||action==='latch'))action=state.backAction
 const handling=Object.hasOwn(filmTimes,action)
 if(now<filmEnd&&(handling||['latch','door'].includes(action)))return note('请等待片仓机构就位')
 if(action==='cableFire'){if(!state.cable)return;action='fire';remote=true}
 else if(action==='fire')remote=false
 if(action==='wind'&&(state.doorOpen||state.latchUnlocked)){if(!cinema)present(true);selectShot('rear',false);return}
 if(viewing&&action==='wind'&&state.frame===13&&!state.crank){
   const result=state.act('reload')
   if(!result.ok)return note(result.message)
   sound('reload',state)
   roll++
   lab.newRoll()
   state.cocked=false
   finishAdvance(state)
   sync()
   return note('新卷 E100 已就位，光线已更新')
 }
 if(!engineering&&action==='wind'&&state.frame===13&&!state.crank){switchFinder(true);return gallery()}
 if(action==='wind'&&state.frame===13&&!state.crank){if(!cinema)present(true);selectShot('rear',false);return note('转正红点，右推开盖换卷')}
 if(viewing&&action==='wind'){
   if(now<windEnd)return note('等待摇柄复位')
   const r=finishAdvance(state)
   if(r.ok)sound('frame',state)
   sync()
   if(!r.ok)return note(r.message,true)
   if(state.frame===13)return gallery()
   note('第 '+pad(state.frame)+' 格 · '+(state.cocked?'快门就绪':'请上弦'))
   return true
 }
 if(action==='wind')action='advance'
 if(action==='toggleFlash'&&now<swapEnd)return note('请先装好镜组')
 if(action==='sports'&&state.lens===105&&!state.sport)return note('105 mm 需要专用蒙片，本机暂未配备')
 if(now<swapEnd&&['unlock','safety','catch','lift','swap','cock','fire','trip','cap'].includes(action))return note('请等待镜组机构就位')
 if(now<windEnd&&['advance','fire','trip','reload','latch','cock'].includes(action))return note('等待摇柄复位')
 if(state.exposures&&!state.locked&&state.mode==='roll'&&['cock','unlock'].includes(action))
   return note('先按一次机身快门，解除过片锁',true)
 if(action==='fire'||action==='trip'){
   if(action==='fire'&&state.exposures&&!state.locked&&!state.cocked){
     state.act('fire')
     if(state.locked){sound('detent',state);sync();note('过片锁已解除，原曝光保留');return true}
   }
   const why=releaseBlock(state,action)
   if(why)return note(why,true)
   if(!sceneReady(state)){
     if(failedScene(state)){
       retryScene()
       return note('正在重新加载场景，本格保留',true)
     }
     return note('请稍等，取景还没有就绪',true)
   }
 }
 if(playingFilm()&&!autoStep)stopFilm()
 if(!autoStep)canReplay=false
 const before=state.locked
 const finishLock=state.needsLock&&state.crank===1
 const prior=action==='fire'||action==='trip'?
   {locked:state.locked,cocked:state.cocked,exposures:state.exposures}:null
 const unchanged=(action==='speed'||action==='focus'||action==='aperture')&&state[action]===val
 const r=state.act(action,val)
 if(r.ok){
  if(!unchanged)sound(action,state)
  if(action==='advance'){
    const ms=reduced.matches?0:windTime(state)*(1-(state.crankDrag||0))
    windEnd=now+ms
    if(state.crank===0)firstWind=false
    if(ms){
      $('#wind').disabled=true
      if(cinema)$('#partAction').disabled=true
      setTimeout(()=>{$('#wind').disabled=false;if(engineering)$('#partAction').disabled=false;else if(cinema)showControls()},Math.ceil(ms)+12)
    }
    if(state.crank===2&&ms){
      note(state.frame===1?'顺时针摇至止点，计数窗将显示 1':'顺时针过片')
      delayedFrame=state.frame-1
      setTimeout(()=>{delayedFrame=null;sync();if(page!=='learn')note(r.message)},ms)
    }
  }
  if(handling||action==='latch'&&state.doorOpen||action==='door'&&state.needsLock){
    if(!reduced.matches){
      unloading=action==='unload'
      const ms=filmTimes[action]||1020
      filmEnd=now+ms
      const btn=$('#partAction')
      if(cinema&&shot==='rear')btn.disabled=true
      setTimeout(()=>{btn.disabled=false;if(cinema)partAction()},ms+10)
    }
    if(action==='align'){
      if([...photos.values()].some(item=>item.roll===roll))roll++
      lab.newRoll()
    }
    if(action==='door'&&shot==='rear'){yaw=Math.PI;pitch=.025;zoom=1}
    if(action==='latch'||handling&&backView==='pressureView'){
      backView='gateView'
      if(shot==='rear'){yaw=Math.PI;pitch=.018;zoom=1}
    }
  }
  if(finishLock&&!state.latchUnlocked){
    firstWind=true
    const follow=()=>{if(cinema&&shot==='rear'&&!part&&!state.doorOpen&&state.crank===1)selectShot('crank',false,true)}
    if(reduced.matches)follow()
    else setTimeout(follow,465)
  }
  if(action==='reload'){roll++;lab.newRoll()}
  if(['cap','safety','catch','lift','swap','unlock'].includes(action)){
    const time={cap:370,lift:760,swap:1280,...catchTiming}[action]
    if(!reduced.matches&&!viewing){
      swapEnd=now+time
      const active=$('#partAction')
      const watching=cinema&&['mount','unit','glass','stop'].includes(shot)
      if(watching)active.disabled=true
      setTimeout(()=>{if(watching)active.disabled=false;if(page==='show')showControls()},time+15)
    }
    if(action==='swap'||action==='lift')changed=!state.detached
    if(action==='catch')changed=!state.catchOpen
    if(shot==='mount'&&action!=='cap'){
      yaw=state.detached?-.58:state.catchOpen?.39:state.unlocked&&!state.safety?1.22:state.safety&&!changed?.43:.81
      pitch=state.detached?.098:state.catchOpen?.182:.13
      zoom=1
    }
  }
  if(action==='unlock'){changed=false;exchangePanel(state.unlocked)}
  if(page==='show'&&r.taken)manualFocus=true
  if(r.taken&&state.speed==='B')startBulb(prior,origin)
  else if(r.taken&&!record(prior)){sync();return false}
  if(action==='speed'&&val==='B')state.bulbSeconds=1
  if(viewing&&['speed','aperture','focus','magnifier'].includes(action))$('#note').hidden=true
  if(['magnifier','toggleFlash','swap'].includes(action))state.spot=null
  if(action==='hood'&&!state.hood)viewing=false
  if(page==='show'&&action==='hood'&&shot==='hood')aimShow('hood')
  if(shot==='hood'&&bedView==='screen'&&(!state.hood||state.sport)){
    bedView='side';yaw=shots.hood.yaw;pitch=shots.hood.pitch;zoom=1;setMacro(false)
  }
 }
 if(r.ok||state.locked!==before)model?.react(action,state,r.ok)
 if(action==='advance'&&r.ok)delete state.crankDrag
 if(page==='show'&&r.ok&&action==='focus'){
   const d=subjectDistance(state.lens,drawMM(state.focus,state.lens))/1000
   note(state.lens+' mm  ·  '+(isFinite(d)?d.toFixed(d>10?1:2)+' m':'∞'))
 }
 else if(page==='show'&&r.ok&&['speed','aperture'].includes(action))
   note('ƒ/'+state.aperture+'  ·  '+(state.speed==='B'?'B':speedText(state.speed)+(state.speed===1?'':' s')))
 else if(!bulb&&viewing&&r.taken)note('第 '+pad(state.frame)+' 格已拍摄'+(state.mode==='multi'?' · 多曝开启':state.frame===12?' · 请收卷':' · 请过片'))
 else if(!bulb&&!(action==='advance'&&delayedFrame!==null)&&(!r.ok||!['focus','aperture','speed','hood','magnifier'].includes(action)))note(r.message,!r.ok)
 sync()
 return r.ok
}
function gallery(){
 if(bulb)return
 lightTable([...photos.values()],roll,()=>{
   if(page==='show'){
     const result=state.act('reload')
     if(!result.ok)return note(result.message)
     sound('reload',state);roll++;lab.newRoll();state.cocked=false;aimShow('crank');sync()
     return note('新卷已对标，摇柄过片至第 1 格')
   }
   if(!viewing)switchFinder(true)
   act('wind')
 },state.frame===13&&!state.crank)
}
$('#photos').onclick=gallery
$('#manual').onclick=()=>$('#guide').showModal()
all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close())
all('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){
 const b=d.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()
}}))
$('#retract').onclick=()=>act('focus',0)
$('#change').onclick=()=>exchangePanel($('#exchange').hidden)
$('#closeChange').onclick=()=>exchangePanel(false)
$('#inside').onclick=()=>switchFinder(true)
$('#outside').onclick=()=>withBody(()=>switchFinder(false))
$('#focus').oninput=e=>{settleFinder();act('focus',e.target.valueAsNumber/1000)}
for(const select of all('#aperture,#speed'))select.onchange=()=>act(select.id,select.value==='B'?'B':+select.value)
function adjust(name,delta){
 const values=name==='aperture'?stops(state.lens):speeds
 const next=values[values.indexOf(state[name])+delta]
 if(next)act(name,next)
}
all('[data-dial]').forEach(b=>b.onclick=()=>adjust(b.dataset.dial,Number(b.dataset.delta)))
all('[data-action]').forEach(b=>b.onclick=()=>act(b.dataset.action))
$('#loupe').onclick=()=>withBody(()=>act('magnifier'))
const lab=shootingLab(state,key=>{
 state.probe=null;state.spot=null
 if(key==='scene'){
   pan=0
   state.tilt=0
   hasComposed=true
   if(!state.unlocked)state.act('focus',startFocus(state))
 }
 sync()
})
function launchRoll(){
 if(bulb)return
 if(state.cap)return switchFinder(true)
 if(state.unlocked||state.detached){
   if(!cinema)present(true)
   selectShot('mount',false)
   return note('请先把镜组装好，旋回 LOCK')
 }
 if(state.doorOpen||state.latchUnlocked||!state.loaded){
   if(!cinema)present(true)
   selectShot('rear',false)
   return note('请先在机背完成装片并锁紧')
 }
 if(performance.now()<Math.max(windEnd,swapEnd,filmEnd))return note('请等相机动作完成')
 if(cinema||part)present(false)
 if(!hasComposed&&!state.frame&&state.aperture===5.6&&state.speed===125&&state.scene==='street')state.act('speed',250)
 if(state.frame===0&&!state.crank)finishAdvance(state)
 proof=true
 if(state.magnified)state.act('magnifier')
 switchFinder(true)
 if(state.frame===13)gallery()
}
$('#shootRoll').onclick=launchRoll
if(engineering)$('#review').onclick=gallery
function showProof(value){
 if(bulb)return
 proof=value
 if(state.magnified)state.act('magnifier')
 sync()
}
$('#proof').onclick=()=>showProof(true)
$('#optical').onclick=()=>showProof(false)
for(const b of all('[data-mm]'))b.onclick=()=>{
 if(bulb||state.lens===+b.dataset.mm)return
 const r=switchPair(state,+b.dataset.mm)
 if(r.ok){sound('lens',state);changed=false;state.spot=null;exchangePanel(false)}
 note(r.message,!r.ok)
 sync()
}
function spotAt(point){
 if(!state.probe||!viewing||state.magnified||bulb||state.flash||state.scene==='photo')return
 state.spot=point
 $('#note').hidden=true
 updateMeter(state,reflected(state),false)
}
$('#meterMode').onclick=()=>spotAt(state.spot?null:{x:.5,y:.5})
let initialPan
screen.onpointerdown=e=>{
 if(bulb||e.button!==0||!e.isPrimary)return
 screen.setPointerCapture(e.pointerId)
 initialPan={x:e.clientX,y:e.clientY,pan,tilt:state.tilt}
}
screen.onpointermove=e=>{
 if(!bulb&&initialPan&&screen.hasPointerCapture(e.pointerId)){
  if(!initialPan.moved&&Math.hypot(e.clientX-initialPan.x,e.clientY-initialPan.y)<4)return
  initialPan.moved=true
  const w=screen.clientWidth*(state.magnified?2.5:1)
  pan=clamp(initialPan.pan+(e.clientX-initialPan.x)*2/w,-1,1)
  state.tilt=clamp(initialPan.tilt+(e.clientY-initialPan.y)*4/w,-1,1)
  settleFinder()
  refreshScreen(true)
  if(state.magnified)repaint()
 }
}
screen.onpointerup=e=>{
 if(initialPan&&!initialPan.moved&&e.isPrimary){
   const r=screen.getBoundingClientRect()
   spotAt({x:clamp((e.clientX-r.left)/r.width,.03,.97),y:clamp((e.clientY-r.top)/r.height,.03,.97)})
 }
 initialPan=null
}
screen.onpointercancel=()=>{initialPan=null}
// The presentation and the controls share one scene and the same camera state.
// Positions are in model millimetres. Lens and rail close-ups follow the front
// standard while the film crank stays fixed to the camera body.
const shots={
 layers:{yaw:-1.02,pitch:.23,swing:.27,title:'机身分解',caption:'ASSEMBLY   /   01–05'},
 body:{yaw:-.596,pitch:.156,swing:.96,title:'Mamiya C3',caption:'TWIN LENS REFLEX'},
 front:{yaw:0,pitch:.015,swing:.36,title:'镜板与卡簧',caption:'FRONT STANDARD'},
 wire:{yaw:-.23,pitch:.007,swing:.47,title:'下固定钢丝',caption:'24    LENS CATCH'},
 release:{yaw:-.48,pitch:.105,swing:.37,title:'快门压臂',caption:'03    SHUTTER RELEASE'},
 glass:{yaw:.214,pitch:.039,swing:.555,title:'Mamiya-Sekor',caption:'TWIN LENS'},
 viewer:{yaw:.044,pitch:.008,swing:.36,title:'取景镜头',caption:'VIEWING LENS'},
 unit:{yaw:-.55,pitch:.11,swing:Math.PI,title:'双镜快门组件',caption:'LENS ASSEMBLY'},
 optics:{yaw:1.117,pitch:.197,swing:.296,title:'摄影镜头内部',caption:'TAKING LENS'},
 stop:{yaw:1.676,pitch:.023,swing:.33,title:'镜组限位',caption:'23  /  24'},
 mount:{yaw:.81,pitch:.13,swing:.32,title:'整组换镜',caption:'LENS CHANGE'},
 hoodmount:{yaw:2.58,pitch:.304,swing:.462,title:'取景罩拆装',caption:'FOCUSING HOOD   /   11'},
 hood:{yaw:.12,pitch:.345,swing:.73,title:'腰平取景罩',caption:'FOCUSING HOOD'},
 crank:{yaw:-1.57,pitch:.018,swing:.39,title:'卷片摇柄',caption:'FILM ADVANCE'},
 exposure:{yaw:1.26,pitch:.216,swing:.275,title:'光圈与快门速度',caption:'LENS CONTROLS'},
 cock:{yaw:.54,pitch:.08,swing:.29,title:'快门上弦杆',caption:'SHUTTER COCKING'},
 transport:{yaw:Math.PI+.413,pitch:.113,swing:.478,title:'过片剖视',caption:'FILM TRANSPORT'},
 ruby:{yaw:Math.PI+.027,pitch:.061,swing:.26,title:'背纸检查窗',caption:'13    FILM CHECK'},
 rear:{yaw:Math.PI,pitch:.018,swing:.26,title:'相机后背',caption:'FILM BACK'},
 gear:{yaw:-.12,pitch:.135,swing:.39,title:'快门线与闪光灯',caption:'ACCESSORIES'},
 terminal:{yaw:.625,pitch:.28,swing:.56,title:'闪光同步接点',caption:'21   PC SYNC'},
 cable:{yaw:-1.99,pitch:.37,swing:.44,title:'快门线插座',caption:'06   CABLE RELEASE'},
 backmount:{...backViews.pinView,title:'后盖拆装',caption:'31   BACK HINGE'},
 tripod:{yaw:.18,pitch:-1.315,swing:.74,title:'脚架螺孔',caption:'30   TRIPOD SOCKET'},
 bed:{yaw:.94,pitch:-.73,swing:.57,title:'调焦前床',caption:'FOCUSING BED'},
 side:{yaw:Math.PI/2,pitch:0,swing:.4,title:'镜板侧框',caption:'FRONT STANDARD'},
 wheel:{yaw:1.048,pitch:.273,swing:.356,title:'调焦轮',caption:'FOCUSING KNOB'},
 rail:{yaw:Math.PI/2,pitch:0,swing:.35,title:'调焦标尺',caption:'FOCUS SCALE'}
}
let wheelSign=1,section=false,bedView='side',finderStep=0,finderTravel=0
const mountStops=[0,.304,1]
const backLesson=backStudy()
function showBackSeat(key){
 const view=backViews[key]
 bedView=key;zoom=1;setMacro(false)
 yaw=view.yaw;pitch=view.pitch;partAction();repaint()
}
function changeBack(){
 if(backLesson.advance())refreshBack()
}
function refreshBack(){
 if(bedView==='slotView'&&backLesson.step===3)showBackSeat('pinView')
 else {setMacro(false);partAction();repaint()}
}
function showFinderSeat(key){
 bedView=key;zoom=1;setMacro(false)
 yaw=key==='notchView'?1.36:key==='screwView'?3.38:shots.hoodmount.yaw
 pitch=key==='notchView'?.065:key==='screwView'?.18:shots.hoodmount.pitch
 partAction();repaint()
}
function changeFinder(){
 finderStep=(finderStep+1)%mountStops.length
 if(finderStep===2||finderStep===0)showFinderSeat('side')
 else {partAction();repaint()}
}
const catchNote=engineering?$('#cutawayLabel').textContent:''
function studyView(){
 if(study.mode==='all')return shots.optics
 if(study.mode==='glass')return {yaw:1.036,pitch:.176,swing:.48}
 return {yaw:.315,pitch:.227,swing:.385}
}
function inspectOptics(key){
 if(shot!=='optics'||part)return
 motion(false)
 if(key==='opticFire')study.open=!study.open
 else if(key==='opticSplit')study.split=!study.split
 else if(key==='opticCover')study.cover=!study.cover
 else if(key==='opticStop'){
   const fs=stops(state.lens)
   study.aperture=fs[(fs.indexOf(study.aperture)+1)%fs.length]
 }else if(key==='opticReverse'){
   yaw=Math.abs(shortest(yaw))>Math.PI/2?.315:Math.PI+.28
   pitch=.18;zoom=1;setMacro(false)
 }else{
   study.mode=key.slice(5).toLowerCase()
   study.cover=false;study.split=study.mode==='glass'
   const view=studyView()
   yaw=view.yaw;pitch=view.pitch;zoom=1;setMacro(false)
 }
 partAction();repaint()
}
let cinema=false,shot='body',moving=false,travel=0,rig=null,orbitBase=yaw,orbitPitch=pitch
// Use the same interlocks, exposure state and controls in both layouts.
function partAction(){
 if(!engineering)return showControls()
 document.body.classList.toggle('film-mode',shot==='rear'&&state.doorOpen)
 const btn=$('#partAction')
 const index=stops(state.lens)
 const n=(index.indexOf(state.aperture)+1)%index.length
 let label,action,value
 const options=[]
 if(shot==='layers'){
   $('#detail span').textContent='ASSEMBLY   /   '+(spread?'分解示意':'合拢示意')
   label=spread?'合拢机身':'展开分解';action='spread'
   options.push(['切换侧面','otherSide'],['单看镜组','seeUnit'],['回到整机','seeBody'])
 }else if(shot==='ruby'){
   label=state.redWindow?'推上遮片':'下拉遮片';action='redWindow'
   $('#detail span').textContent='13    检查背纸 · 格数见摇柄侧'
   options.push(['后盖全貌','seeRear'])
   if(!state.doorOpen&&!state.latchUnlocked){
     if(state.crank||!state.frame||state.locked&&state.frame<13)options.push([state.handleLabel,'wind'])
     options.push(['看计数窗','seeCrank'],['过片剖视','seeTransport'])
   }
 }else if(shot==='rear'){
   label=state.backLabel;action=state.backAction
   if(firstWind&&!state.latchUnlocked){label='看摇柄';action='seeCrank'}
   if(!state.doorOpen){
     options.push([state.redWindow?'遮住红窗':'打开红窗','redWindow',state.redWindow],['红窗特写','seeRuby'])
     if(state.latchUnlocked&&!state.needsLock)options.push(['锁紧后盖','door'])
     if(!state.latchUnlocked)options.push(['过片剖视','seeTransport'],['拆装后盖','seeBackmount'])
     $('#detail span').textContent=shots.rear.caption
     $('#detail b').textContent=shots.rear.title
   }else{
     const views=[['片仓特写','gateView'],['看压片板','pressureView'],['展开全貌','fullBack']]
     options.push(...views.filter(([,key])=>key!==backView))
     if(!state.filmStep&&!playingFilm())options.push(['拆装后盖','seeBackmount'])
     $('#detail b').textContent=backView==='pressureView'?'后盖压片板':backView==='fullBack'?'展开后背':'120 片仓'
     $('#detail span').textContent=state.filmStep<0?'上仓 · 已曝光胶卷':['下仓 · 120 空轴','上仓 · 收片空轴','下仓 · 120 新卷','上仓 · 已穿纸','START · 已对标'][state.filmStep]
   }
 }else if(['front','wire','release'].includes(shot)){
   if(shot==='release'){
     const wind=state.crank||!state.frame||state.frame===13||(state.locked&&state.exposures&&state.mode==='roll')
     action=state.unlocked?'seeMount':wind?'wind':state.cocked?state.locked&&!state.exposures&&state.mode==='roll'?'trip':'fire':'cock'
     label=action==='seeMount'?'继续换镜':wind?state.handleLabel:action==='cock'?'下拨上弦':action==='trip'?'镜侧补拍':'按快门'
   }else{label='拆装镜组';action='seeMount'}
   if(shot!=='front')options.push(['正面','seeFront'])
   if(shot!=='wire')options.push(['下钢丝','seeWire'])
   if(shot!=='release')options.push(['快门压臂','seeRelease'])
   options.push(['铭牌与顶盖','seeHood'])
 }else if(shot==='stop'){
   [label,action,value]=nextMountStep()
   if(state.detached){label='装回原组';action='lift'}
   else if(state.catchOpen){label='扣回固定卡';action='catch'}
   options.push([section?'恢复外壁':'看挡片','section',section])
   if(!section)options.push([Math.abs(shortest(yaw))<.72?'看槽口':'看内侧','insideCatch'])
   if(!state.unlocked)options.push([state.focus?'收回镜板':'伸出镜板','extension'])
   else if(!state.catchOpen&&!changed)options.push(['转回 LOCK','unlock'])
   options.push(['整组换镜','seeMount'])
 }else if(shot==='mount'){
   [label,action,value]=nextMountStep()
   if(state.detached)options.push(['装回原组','lift'])
   else if(state.unlocked&&!state.catchOpen&&!changed)options.push(['转回 LOCK','unlock'])
   else if(state.catchOpen&&!changed)options.push(['扣回固定卡','catch'])
   options.push(['限位特写','seeStop'],['单看镜组','seeUnit'])
 }else if(shot==='hoodmount'){
   $('#detail span').textContent=['11   后端锁紧','11   螺钉已旋松','11   罩体已取下'][finderStep]
   label=['旋松锁紧钉','提起取景罩','装回并锁紧'][finderStep]
   action='changeFinder'
   options.push(['前定位槽','notchView',bedView==='notchView'],['后锁紧钉','screwView',bedView==='screwView'])
   if(bedView!=='side')options.push(['看全貌','seatView'])
   options.push(['返回取景罩','seeHood'])
 }else if(shot==='body'||shot==='hood'){
   if(shot==='body'&&!state.hood)options.push(['近看取景罩','seeHood'])
   if(shot==='hood'&&!state.hood)options.push(['俯视盖板','roof'],['看弧度','profile'],['拆装取景罩','seeHoodmount'])
   if(state.hood)options.push([state.sport?'复位窗盖':'运动取景','sports',state.sport],[state.magnified?'收起放大镜':'翻起放大镜','magnifier',state.magnified])
    if(shot==='hood'&&state.hood&&!state.sport)options.push([bedView==='screen'?'看罩板':'俯看取景屏','screenView'])
   label=state.hood?'合上取景罩':'展开取景罩';action='hood'
 }else if(shot==='optics'){
   const{mode,open,split,aperture,cover}=study
   const names={all:'摄影镜头内部',glass:'光学镜片',iris:'光圈叶片',shutter:'镜间快门'}
   const t=mode==='iris'?'ƒ/'+aperture:mode==='shutter'?'SEIKO 734 · 参考构造':(state.lens===80?5:4)+' 片 3 组'
   $('#detail span').textContent=state.lens+' MM   /   '+t
   $('#detail b').textContent=names[mode]
   if(mode==='iris'){
     action='opticStop';label='光圈 ƒ/'+aperture
   }else if(mode==='glass'){
     action='opticSplit';label=split?'合为三组':state.lens===80?'分看五片':'分看四片'
   }else{
     action='opticFire';label=open?'合上快门':'演示开快门'
   }
   if(mode==='all')options.push(['看镜片','opticGlass'],['看快门','opticShutter'],['看光圈','opticIris'],['返回镜组','seeUnit'])
   else if(mode==='glass')options.push(['内部全貌','opticAll'],['看快门','opticShutter'],['看光圈','opticIris'],['返回镜组','seeUnit'])
   else options.push(['内部全貌','opticAll'],[cover?'隐去压板':'显示压板','opticCover',cover],['看另一面','opticReverse'],
     mode==='iris'?['看快门','opticShutter']:['看光圈','opticIris'])
 }else if(shot==='viewer'){
   label=state.cap?'取下镜头盖':state.hood?'合上取景罩':'展开取景罩'
   action=state.cap?'cap':'hood'
   const phase=state.sport?'运动取景':state.magnified?'放大镜已翻起':state.hood?'取景罩已展开':'取景罩已合上'
   $('#detail span').textContent=state.lens+' MM   /   '+phase
   if(state.hood&&!state.cap){
     if(state.sport)options.push(['复位窗盖','sports'])
     else options.push([state.magnified?'收起放大镜':'翻起放大镜','magnifier',state.magnified],['俯看取景屏','viewScreen'])
   }
   if(!state.hood)options.push(['看取景罩','seeHood'])
   options.push(['返回双镜','seeGlass'])
 }else if(shot==='unit'||shot==='glass'){
   label=state.cap?'取下镜头盖':'光圈 ƒ/'+state.aperture
   action=state.cap?'cap':'aperture';value=index[n]
   if(shot==='unit')options.push(['正反面','reverseUnit'])
   else options.push(['看上镜','seeViewer'],['正面结构','seeFront'],['单看镜组','seeUnit'])
   options.push(['镜内结构','seeOptics'])
   if(shot==='unit'&&state.lens===80&&!state.cap)options.push(['盖上镜头盖','cap'])
   options.push([state.unlocked?'继续换镜':'拆装镜组','seeMount'])
 }else if(state.unlocked){
   label='继续换镜';action='seeMount'
 }else if(shot==='exposure'){
   const tab=bedView==='irisSide'
   const synchro=state.mx==='M'?'M · 闪光泡':'X · 电子闪光灯'
   $('#detail span').textContent=state.lens+' MM   /   '+synchro
   const sync=bedView==='syncSide'
   $('#detail b').textContent=tab?'光圈拨耳':sync?'闪光同步拨片':'光圈与快门速度'
   options.push(['光圈','apertureDial'],['快门速度','speedDial'],[tab?'看刻度':'看拨耳','irisSide'])
   if(state.lens===105)options.push([sync?'速度':'同步','syncSide'])
   action=tab?'seeCock':'mx'
   label=tab?'回到上弦':'切到 '+(state.mx==='X'?'M':'X')+' 同步'
 }else if(shot==='terminal'){
   label=state.flash?'拆下闪光灯':'接上闪光灯';action='toggleFlash'
   options.push(['看端面','portFace'],['看折脚','portFoot'])
   options.push([state.mx+' 同步','seeExposure'])
   options.push(['附件全景','seeGear'])
 }else if(shot==='cable'){
   label=state.cable?'旋下快门线':'旋入快门线';action='toggleCable'
   options.push(['看螺口','threadEnd'],['看顶杆','plunger'])
   if(state.cable){
     const wind=state.crank||state.frame===0||state.frame===13||(state.locked&&state.exposures>0)
     options.push(wind?[state.handleLabel,'wind']:!state.cocked?['上弦','cock']:['按线释放','cableFire'])
   }
   options.push(['附件全景','seeGear'])
 }else if(shot==='backmount'){
   $('#detail span').textContent=backLesson.status
   label=backLesson.label;action='changeBack'
   for(const [key,option] of Object.entries(backViews))if(bedView!==key)options.push([option.title,key])
   options.push(['返回后背','seeRear'])
 }else if(shot==='tripod'){
   label=bedView==='plate'?'螺孔特写':'看整个机底';action='baseView'
   options.push(['拆装后盖','seeBackmount'],['调焦前床','seeBed'],['回到整机','seeBody'])
 }else if(['side','rail','bed','wheel'].includes(shot)){
   if(shot==='wheel'){
     options.push([wheelSign===1?'看摇柄侧':'看标尺侧','wheelSide'],[bedView==='journal'?'看轮面':'看轴肩','wheelJournal'],['标尺','seeRail'])
     $('#detail span').textContent='沿轮缘拖动   ·   '+drawMM(state.focus,state.lens).toFixed(1)+' MM'
   }else if(shot==='rail')options.push(['调焦轮','seeWheel'],['看侧框','seeSide'],['前床特写','seeBed'],['ASA '+state.asa,'asa'])
   else if(shot==='side')options.push([Math.sin(yaw)>0?'看摇柄侧':'看标尺侧','flipSide'],['标尺特写','seeRail'])
   else options.push([bedView==='underBed'?'看斜侧':'看底面','underBed'],[bedView==='lip'?'看斜侧':'看前沿','lip'],['脚架孔','seeTripod'],['调焦标尺','seeRail'])
   const extend=state.focus<.5
   label=extend?'伸出皮腔':'收回皮腔';action='focus';value=extend?1:0
 }else{
   const empty=state.locked&&!state.exposures&&state.mode==='roll'
   const wind=state.crank||state.frame===0||state.frame===13||(state.locked&&state.exposures>0)
   action=wind?'wind':!state.cocked?'cock':empty?'trip':'fire'
   label=wind?state.handleLabel:!state.cocked?'上弦':empty?'镜侧补拍':'按快门'
   if(shot==='crank'&&!state.doorOpen&&!state.latchUnlocked)options.push(['过片剖视','seeTransport'])
   if(shot==='transport'){
     const inside=backView!=='body'
     const frame=delayedFrame??state.frame
     $('#detail span').textContent=frame===0?'START    起始箭头对标':frame===13?'卷尾已收紧':'120    第 '+frame+' 格  /  12'
     $('#detail b').textContent=backView==='takeupView'?'上仓收片轴':backView==='supplyView'?'下仓供片轴':inside?'背纸与胶片':'过片剖视'
     if(state.unlocked){label='继续换镜';action='seeMount'}
     else if(state.crank===1)label=state.frame===12?'收紧卷尾':'顺摇到第 '+(state.frame+1)+' 格'
     else if(!state.crank&&state.frame===13){label='去取卷';action='seeRear'}
     if(inside)options.push(['看机身','bodyPath'])
     if(backView!=='filmPath')options.push(['单看片路','filmPath'])
     if(backView!=='takeupView')options.push(['上仓','takeupView'])
     if(backView!=='supplyView')options.push(['下仓','supplyView'])
     if(!inside)options.push(['红窗','seeRuby'])
     else options.push([showTurns?'还原端盘':'看卷层','turnsView',showTurns])
   }
   if(shot==='gear'){
     options.push(['接点特写','seeTerminal'],['线座特写','seeCable'])
     options.push([state.cable?'取下快门线':'接快门线','toggleCable',state.cable],[state.flash?'拆闪光灯':'装闪光灯','toggleFlash',state.flash])
     if(state.cable&&action==='fire'){label='按线释放';action='cableFire'}
   }
   if(shot==='cock')options.push(['调节刻度','seeExposure'],['看压臂','seeRelease'])
   if(shot==='cock'&&!state.cocked){label='下拨上弦';action='cock'}
   if(shot==='crank'&&action==='cock'){label='去上弦';action='seeCock'}
   if(shot==='cock'&&wind&&state.cocked){label='去过片';action='seeCrank'}
   if(state.doorOpen||state.latchUnlocked){label='查看后盖';action='seeRear'}
 }
 if(canReplay&&shot==='crank')options.unshift(['重播上卷','replayFilm'])
 if(shot==='rear'&&(state.doorOpen||state.needsLock)||playingFilm()||shot==='crank'&&firstWind){
   options.unshift([playingFilm()?'停止演示':state.filmStep<0?'演示换卷':!state.filmStep?'演示上卷':'继续演示','loadDemo',playingFilm()])
 }
 const extra=$('#extra')
 extra.hidden=!options.length
 extra.classList.toggle('objectives',shot==='glass'||shot==='rail')
 extra.replaceChildren(...options.map(([text,key,pressed])=>{
   if(key==='apertureDial'||key==='speedDial'){
     const iris=key==='apertureDial',name=iris?'aperture':'speed'
     return exposureControl(name,text,iris?index:speeds,state[name],(name,s)=>{motion(false);adjust(name,s)})
   }
   const b=document.createElement('button');b.textContent=text;b.dataset.option=key
   if(pressed!==undefined)b.setAttribute('aria-pressed',pressed)
   b.onclick=()=>{
     motion(false)
     if(key.startsWith('optic'))return inspectOptics(key)
     if(key==='replayFilm'&&canReplay){
       selectShot('rear',false)
       if(act('latch')&&act('latch'))playFilm()
       return
     }
     if(key==='loadDemo')return playFilm()
     if(Object.hasOwn(backViews,key))return showBackSeat(key)
     if(['notchView','screwView','seatView'].includes(key))return showFinderSeat(key==='seatView'?'side':key)
     if(key==='viewScreen')selectShot('hood',false)
     if(key==='screenView'||key==='viewScreen'){
       const top=bedView!=='screen'
       bedView=top?'screen':'side'
       yaw=top?Math.PI:shots.hood.yaw;pitch=top?1.53:shots.hood.pitch
       zoom=1;setMacro(false);partAction();return repaint()
     }
     if(key==='irisSide'||key==='syncSide'){
       bedView=bedView===key?'side':key
       exposurePose()
       zoom=1;setMacro(false);partAction();return repaint()
     }
     if(key==='threadEnd'||key==='plunger'){
       const face=key==='threadEnd'
       bedView=key;yaw=face?-1.85:-1.52;pitch=face?1.19:.089;zoom=1
       setMacro(false);return repaint()
     }
     if(key==='portFace'||key==='portFoot'){
       const face=key==='portFace'
       yaw=face?1.31:-.09;pitch=face?.48:.73;zoom=1
       return repaint()
     }
     if(key==='turnsView'){
       showTurns=!showTurns;zoom=1;setMacro(false)
       partAction();return repaint()
     }
     if(['bodyPath','filmPath','takeupView','supplyView'].includes(key)){
       backView=key==='bodyPath'?'body':key
       showTurns=key==='takeupView'||key==='supplyView'
       const view=pathAngle()
       yaw=view.yaw;pitch=view.pitch;zoom=1;setMacro(false)
       partAction();return repaint()
     }
     if(['gateView','pressureView','fullBack'].includes(key)){
       stopFilm()
       backView=key;yaw=Math.PI;pitch=key==='pressureView'?-.072:.018;zoom=1
       partAction();return repaint()
     }
     if(key==='otherSide'){yaw=-yaw;zoom=1;setMacro(false);return repaint()}
     if(key==='wheelSide'||key==='wheelJournal'){
       if(key==='wheelSide')wheelSign=-wheelSign
       else bedView=bedView==='journal'?'side':'journal'
       yaw=wheelSign*(bedView==='journal'?.283:shots.wheel.yaw)
       pitch=bedView==='journal'?-.955:shots.wheel.pitch
       zoom=1;setMacro(false);partAction();return repaint()
     }
     if(key==='flipSide'){
       yaw=Math.sin(yaw)>0?-Math.PI/2:Math.PI/2;pitch=0;zoom=1
       partAction();return repaint()
     }
     if(key==='underBed'||key==='lip'){
       bedView=bedView===key?'side':key
       const bottom=bedView==='underBed',edge=bedView==='lip'
       yaw=bottom?0:edge?.35:shots.bed.yaw
       pitch=bottom?-1.434:edge?.205:shots.bed.pitch
       zoom=1;partAction();return repaint()
     }
     if(key==='insideCatch'){
       const front=Math.abs(shortest(yaw))<.72
       yaw=front?shots.stop.yaw:-.07;pitch=front?.023:.064;zoom=1
       b.textContent=front?'看内侧':'看槽口';return repaint()
     }
     if(key==='section'){
       section=!section
       yaw=section?1.535:shots.stop.yaw;pitch=section?.01:shots.stop.pitch;zoom=1
       partAction();return repaint()
     }
     if(key==='extension')return act('focus',state.focus?0:.26)
     if(key==='roof'||key==='profile'){
       pitch=key==='roof'?1.36:.057;yaw=0;return repaint()
     }
     act(key)
   }
   return b
 }))
 if(shot==='glass'||shot==='unit')$('#detail span').textContent=state.lens+' MM  '+lensLabel()+(state.lens===105?'  ·  参考外形':'')
 if(shot==='stop'){
   $('#detail b').textContent=section?'挡片与短顶销':'右上卡槽'
   $('#detail span').textContent=state.catchOpen?'24   钢丝已摆出':state.safety?'24   挡片已让位':state.focus?'23   顶销已分离':'24   挡片限位'
 }
 const opticalStudy=shot==='optics'
 const filmStudy=shot==='transport'
 $('#cutawayLabel').hidden=!cinema||!opticalStudy&&!filmStudy&&shot!=='backmount'&&(shot!=='stop'||!section)
 if(shot==='backmount')$('#cutawayLabel').textContent='空机练习 · 先开后盖，当前胶卷保持原状'
 else if(filmStudy){
   $('#cutawayLabel').textContent=showTurns?'剖视 · 隐去右端支座和端盘，过片同步生效':'剖视 · 后盖已锁紧，过片同步生效'
 }else if(opticalStudy){
   const count=state.lens===80?'五片':'四片'
   const text=study.mode==='glass'?count+(study.split?'分开示意 · 实物含胶合镜片':'三组 · 曲面及间距为估算'):
     study.mode==='shutter'?'734 型参考 · 五片主叶片及一片副片':
     study.mode==='iris'?'光圈机构示意 · 不改变拍摄设置':'摄影镜头结构示意 · 换镜时整组取下'
   $('#cutawayLabel').textContent=state.lens===105&&study.mode!=='glass'?'105 mm 四片版 · 叶片机构借用 80 mm 演示':text
 }else $('#cutawayLabel').textContent=catchNote
 if(shot==='mount')$('#detail span').textContent=state.detached?'镜组已取下':state.catchOpen?'24   固定卡已打开':state.safety&&!changed?'24   镜组固定卡':state.unlocked&&!changed?'23   保险钮':'22   换镜旋钮'
 const activeFilm=performance.now()<filmEnd&&shot==='rear'
 if(activeFilm){
   const steps=[unloading?'取出成卷':'展开后盖','移空轴','装新卷','穿背纸','摇至红点']
   label=state.doorOpen?(steps[state.filmStep]||'展开后盖'):'合上后盖'
 }
 btn.textContent=label
 btn.dataset.trigger=action
 btn.title=action==='aperture'?'切换到 ƒ/'+value:label
 btn.onclick=()=>{motion(false)
  if(action.startsWith('optic'))return inspectOptics(action)
  if(action==='changeFinder')return changeFinder()
  if(action==='spread'){spread=!spread;zoom=1;setMacro(false);partAction();return repaint()}
  if(action==='baseView'){
    bedView=bedView==='plate'?'side':'plate'
    yaw=bedView==='plate'?0:.18;pitch=bedView==='plate'?-1.53:-1.315;zoom=1
    setMacro(false);partAction();return repaint()
  }
  if(shot==='cable'&&bedView==='threadEnd'&&!state.cable){
    bedView='side';yaw=shots.cable.yaw;pitch=shots.cable.pitch;zoom=1
  }
  if(!engineering&&['hinge','hoodScrew'].includes(action))return
 if(action.startsWith('see'))return selectShot(action.slice(3).toLowerCase(),false)
  act(action,value)
 }
}
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
function motion(on){
 moving=on
 travel=0;orbitBase=yaw;orbitPitch=pitch
 const b=$('#move')
 b.setAttribute('aria-pressed',on)
 b.title=on?'暂停运镜':'自动运镜'
 b.setAttribute('aria-label',b.title)
 if(page==='show')showControls()
 if(on)repaint()
}
function setMacro(on){
 macro=on;inspectPoint=null
 document.body.classList.toggle('macro-mode',on)
 if(engineering)$('#macro').setAttribute('aria-pressed',on)
}
if(engineering)$('#macro').onclick=()=>{
 motion(false);zoom=1;setMacro(!macro)
 if(macro)note('点选要放大的部位，拖动可旋转')
 else $('#note').hidden=true
 repaint()
}
if(engineering)$('#explode').onclick=()=>selectShot(shot==='layers'?priorView:'layers',false)
function pathAngle(){
 if(backView==='takeupView')return {yaw:Math.PI+1.229,pitch:-.145,swing:.521}
 if(backView==='supplyView')return {yaw:Math.PI+1.289,pitch:.129,swing:.508}
 if(backView==='filmPath')return {yaw:Math.PI+.922,pitch:.183,swing:1.208}
 return shots.transport
}
function exposurePose(){
 if(bedView==='syncSide'){yaw=1.485;pitch=.574}
 else if(bedView==='irisSide'){
   yaw=state.lens===105?-.822:-1.025
   pitch=state.lens===105?-.193:-.18
 }else{
   yaw=state.lens===105?.723:shots.exposure.yaw
   pitch=state.lens===105?.433:shots.exposure.pitch
 }
}
function selectShot(id,animate=moving,follow=false){
 if(id==='viewer'&&state.detached)return selectShot('mount',false)
 if(id==='transport'&&(state.doorOpen||state.latchUnlocked)){
   selectShot('rear',false)
   return note('请先完成上卷并锁紧后盖')
 }
 if(id==='layers'){
   if(shot!=='layers')priorView=shot
   if(!follow&&state.detached)return note('请先装回镜组')
   if(state.doorOpen||state.latchUnlocked)return note('请先合上并锁紧后盖')
   spread=true
 }
 if(engineering)$('#explode').setAttribute('aria-pressed',id==='layers')
 setMacro(false)
 if(!follow){stopFilm();canReplay=false}
 if(engineering){$('#lighting').hidden=true;$('#light').setAttribute('aria-expanded','false')}
 if(shot==='backmount'&&id!==shot)model.update(state,performance.now(),4)
 backLesson.reset()
 shot=id
 finderStep=0;finderTravel=0
 if(['hoodmount','layers','viewer'].includes(id))refreshScreen(false)
 document.body.classList.toggle('terminal-view',['terminal','cable','tripod','backmount','exposure','wheel'].includes(id))
 wheelSign=1;section=false;bedView='side';if(engineering)$('#cutawayLabel').hidden=true
 const s=shots[id]
 yaw=s.yaw;pitch=s.pitch;zoom=1
 if(id==='backmount')bedView='pinView'
 if(id==='rear')backView='gateView'
 if(id==='transport'){backView='body';showTurns=false}
 if(id==='optics'){
   study={mode:'all',aperture:state.aperture,split:false,open:false,cover:false}
   bench.restart(stops(state.lens)[0]/state.aperture)
 }
 if(id==='mount'&&state.detached)yaw=-.58
 if(id==='exposure')exposurePose()
 const category=id==='exposure'?'cock':['mount','unit','front','wire','release','stop','optics','viewer'].includes(id)?'glass':['hood','hoodmount'].includes(id)?'body':
    ['ruby','transport','backmount'].includes(id)?'rear':['terminal','cable'].includes(id)?'gear':['bed','side','tripod','wheel'].includes(id)?'rail':id
 for(const b of all('[data-shot]'))b.setAttribute('aria-pressed',b.dataset.shot===(engineering?category:showCategory(id)))
 $('#detail span').textContent=id==='glass'?state.lens+' MM  '+lensLabel():s.caption
 $('#detail b').textContent=s.title
 if(cinema)partAction()
 motion(animate)
 repaint()
}
function present(on){
 if(!engineering)return
 if(on&&!initBody())return
 if(part)closePart(false)
 if(!on)$('#extra').hidden=true
 if(on&&viewing)switchFinder(false)
 cinema=on
 document.body.classList.toggle('cinema',on)
 $('#exhibit').setAttribute('aria-pressed',on)
 $('#exhibit span').textContent=$('#exhibit').title=on?'操作相机':'沉浸展示'
 $('#exhibit').setAttribute('aria-label',$('#exhibit').title)
 $('#exhibit use').setAttribute('href',on?'#i-box':'#i-expand')
 $('#views').hidden=$('#detail').hidden=$('#partAction').hidden=!on
 $('#hit').hidden=$('#note').hidden=true
 if(on)window.scrollTo(0,0)
 selectShot('body',on&&!reduced.matches)
 resize()
}
$('#exhibit').onclick=()=>withBody(()=>present(!cinema))
$('#move').onclick=()=>motion(!moving)
all('[data-shot]').forEach(b=>b.onclick=()=>selectShot(b.dataset.shot))
document.addEventListener('keydown',e=>{
 if(!cinema||document.querySelector('dialog[open]'))return
 if(!engineering){
   if(e.key==='Escape'){motion(false);selectShot('body',false)}
   if(e.target instanceof HTMLSelectElement)return
   if(['ArrowLeft','ArrowRight'].includes(e.key)){
      const views=all('[data-shot]')
      const i=views.findIndex(b=>b.dataset.shot===showCategory(shot))
      views[(i+(e.key==='ArrowLeft'?views.length-1:1))%views.length].click()
      e.preventDefault()
   }
   return
 }
 if(!$('#lighting').hidden&&(e.key==='Escape'||e.target.id==='lamp'))return
 if(e.key==='Escape'&&macro){setMacro(false);zoom=1;repaint();return}
 if(e.key==='Escape'){present(false);$('#exhibit').focus();return}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault()
  const ids=Object.keys(shots)
  selectShot(ids[(ids.indexOf(shot)+(e.key==='ArrowLeft'?ids.length-1:1))%ids.length])
 }
})
function placeCamera(width,height,dt){
 const small=width<=800
 const top=page==='learn'?12:cinema?(engineering&&!$('#extra').hidden?105:small?70:62):(small?48:74)
 const bottom=page==='learn'?14:cinema?(small?85:94):(small?39:60)
 const ratio=width/height
 const benchPose=shot==='optics'&&!part
 const lengthwise=benchPose&&ratio<.93&&['all','glass'].includes(study.mode)
 const h=model.body.getObjectByName('hood-front')?.rotation.x??-Math.PI/2
 const open=clamp(1+h/(Math.PI/2),0,1)
 const extension=model.panel.position.z-parkedStandard
 const availH=Math.max(height-top-bottom,160)
 const frame=(h,w)=>Math.max(h*height/availH,w/ratio)
 let x=0,y=8.7+open*31,z=2+extension*.43,span=frame(189+open*73+extension*.32,164+extension*.9)
 if(state.cable||state.flash||shot==='gear'){x=-7;y=16+open*24;z=15+extension*.45;span=frame(218+open*47,248+extension*.56)}
 if(state.doorOpen){x=0;y=-62+open*30;z=-12;span=frame(307+open*60,235)}
 if(shot==='layers'&&!part){
   const t=assembly.amount
   x=0;y=13+16*t;z=8+17*t
   span=frame(205+107*t,203+206*t)
 }else if(part){
   x=part.x;y=part.y;z=part.z;span=frame(part.span,part.span*.94)
 }else if(benchPose){
   x=0;y=0;z=study.mode==='all'?3:0
   if(study.mode==='all')span=lengthwise?frame(218,81):frame(94,208)
   else if(study.mode==='glass')span=lengthwise?frame(143,59):frame(63,136)
   else span=frame(62,62)
 }else if(shot==='transport'){
   x=0;y=-7;z=-33
   if(backView==='body'){x=-4;y=-2;z=-21;span=frame(181,162)}
   else if(backView==='filmPath')span=frame(144,101)
   else if(backView==='supplyView'){x=-24;y=-51;span=frame(44,51)}
   else {x=-24;y=37;span=frame(44,51)}
 }else if(shot==='ruby'){
   x=0;y=-11.257;z=-52
   if(state.doorOpen){
     const glass=model.body.getObjectByName('Film check · solid ruby glass').getWorldPosition(new T.Vector3())
     y=glass.y;z=glass.z
   }
   span=frame(30,26)
 }else if(shot==='rear'){
   if(state.doorOpen){
     x=0
     if(backView==='gateView'){y=2;z=-42;span=frame(164,120)}
     else if(backView==='pressureView'){y=-139;z=-15.25;span=frame(153,112)}
     else {y=-62+open*30;z=-24;span=frame(305+open*60,151)}
   }
   else {y=8+open*30;z=-28;span=frame(190+open*72,158)}
 }else if(shot==='exposure'){
   const tab=bedView==='irisSide'
   if(bedView==='syncSide'){
     x=21.635;y=.317;z=parkedStandard+4.774+extension;span=frame(24,19)
   }else if(state.lens===105){
     x=tab?-20.98:19.789;y=tab?-21.385:-7.554
     z=parkedStandard+12.866+extension;span=tab?frame(43,38):frame(48,38)
   }
   else {
     x=tab?-23.3:24.12;y=tab?-14:.247
     z=parkedStandard+9.218+extension
     span=tab?frame(48,36):frame(40,31)
   }
 }else if(shot==='cock'){
   x=8;y=-1;z=parkedStandard+14+extension;span=frame(86,96)
 }else if(shot==='wire'){
   x=-5;y=-30;z=parkedStandard+7+extension;span=frame(56,95)
 }else if(shot==='release'){
   x=-23;y=16.7;z=parkedStandard+6+extension;span=frame(66,83)
 }else if(shot==='terminal'){
   const center=model.pair.localToWorld(new T.Vector3(20,50.7,7.42))
   x=center.x;y=center.y;z=center.z;span=frame(24,28)
 }else if(shot==='cable'){
   const center=model.cableSocket.getWorldPosition(new T.Vector3())
   const pin=bedView==='plunger',bore=bedView==='threadEnd'&&!state.cable
   x=center.x;y=center.y+(pin?-4:bore?-.31:.8);z=center.z
   span=pin?frame(23,21):bore?frame(16,17):frame(33,29)
 }else if(shot==='backmount'){
   [x,y,z,span]=backLesson.bounds(bedView,frame)
 }else if(shot==='tripod'){
   const full=bedView==='plate'
   x=0;y=-71;z=full?5+extension*.5:socketZ
   span=full?frame(134+extension,134):frame(38,41)
 }else if(shot==='viewer'){
   x=0;y=opticalPitch-7;z=parkedStandard+21+extension;span=frame(64,56)
 }else if(shot==='glass'||shot==='front'){
   x=0;y=shot==='front'?10:19;z=parkedStandard+19+extension;span=shot==='front'?frame(160,124):frame(125,102)
 }else if(shot==='unit'){
   const center=model.pair.localToWorld(new T.Vector3(0,8,8))
   x=center.x;y=center.y;z=center.z;span=frame(122,84)
 }else if(shot==='hoodmount'){
   const t=clamp((finderTravel-.42)/.58,0,1)
   x=0;y=74+26*t;z=-12-6*t;span=frame(81+36*t,144)
   if(bedView==='notchView'){
     x=35;y=74+19*t;z=15-8*t;span=frame(37+44*t,46+18*t)
   }else if(bedView==='screwView'){
     x=0;y=73+19*t;z=-49;span=frame(36+47*t,60+16*t)
   }
 }else if(shot==='hood'){
   x=0;y=78+open*30;z=-3.25+extension*.3;span=frame(94+open*30,118+extension*.54)
   if(bedView==='screen'&&state.hood&&!state.sport){
     x=0;y=state.magnified?143:87;z=state.magnified?-9.28:-15.25
     span=state.magnified?frame(57,60):frame(88,93)
   }
 }else if(shot==='stop'){
   x=railX-1.8;y=section?57.4:60.73;z=parkedStandard-4.1+extension*.56;span=frame(section?48:41,(section?40:38)+extension*.83)
 }else if(shot==='mount'){
   x=state.detached?18:state.catchOpen?0:state.unlocked&&!state.safety?29:5
   y=state.detached?25:state.unlocked&&!state.safety?36:20
   z=(state.detached?84:state.catchOpen?66:state.unlocked&&!state.safety?12:35)+extension+parkedStandard-40
   span=state.detached?frame(157,212):state.catchOpen?frame(146,191):state.unlocked&&!state.safety?frame(110,136):frame(148,146)
 }else if(state.detached&&shot==='body'){
   x=8;y=12+open*22;z=46;span=frame(232+open*54,267)
 }else if(shot==='crank'){
   x=-48;y=8;z=-4;span=frame(188,157)
 }else if(shot==='bed'){
   const front=bedView==='lip'
   x=0;y=-44;z=parkedStandard+8+extension*(front?1:.5)
   span=front?frame(47,93):frame(76+extension*.46,121+extension*.32)
 }else if(shot==='side'){
   x=41*Math.sin(yaw);y=6;z=small?13+extension*.62:8+extension*.54;span=frame(166,121+extension*.62)
 }else if(shot==='wheel'){
   const shaft=bedView==='journal'
   x=wheelSign*(shaft?47.6:52.8);y=wheelY+(shaft?1.3:2.18);z=wheelZ-.95
   span=shaft?frame(46,53):frame(49,46)
 }else if(shot==='rail'){
   x=railX+2;y=-17.2;z=parkedStandard-11+extension*.5;span=frame(71,81+extension*.58)
 }
 if(moving){
   travel+=Math.min(.066,dt)
   const t=travel*(shot==='body'?.162:.29)
   const a=benchPose?studyView():shot==='transport'?pathAngle():shot==='backmount'?backViews[bedView]:shots[shot]
   if(shot==='body'&&!macro&&!state.doorOpen&&!state.detached&&!state.cable&&!state.flash){
     const close=.5-.5*Math.cos(t*1.24)
     span*=1-.087*close
     y+=3*close
   }
   const axis=shot==='wheel'?wheelSign*(bedView==='journal'?.283:a.yaw):a.yaw
   yaw=axis+(orbitBase-axis)*Math.exp(-t*.86)+a.swing*Math.sin(t)
   const elevation=shot==='wheel'&&bedView==='journal'?-.955:a.pitch
   pitch=elevation+(orbitPitch-elevation)*Math.exp(-t*.86)+.104*Math.sin(t*.92)
 }
 // During the guided pass look slightly across the two shaft ends,
 // then square up before judging the arrows at the red dots.
 if((playingFilm()||page==='learn')&&!reduced.matches&&shot==='rear'&&state.doorOpen&&backView==='gateView'){
   const u=model.feedProgress
   const ease=(a,b)=>{const t=clamp((u-a)/(b-a),0,1);return t*t*(3-2*t)}
   const unload=ease(-1,-.86)-ease(-.19,0)
   const take=ease(0,.25)-ease(.55,.97)
   const stock=ease(1,1.34)-ease(2.14,2.69)
   const slot=ease(2.35,2.78)-ease(2.81,3.03)
   const crank=ease(3,3.27)-ease(3.56,3.94)
   yaw=Math.PI-.245*unload-.27*take-.225*stock+.086*slot+.29*crank
   pitch=.018+.08*unload-.162*take-.115*stock+.12*slot
   y+=26*unload-17*(ease(0,.2)-ease(.26,.6))-25*stock+20*slot
   span=frame(164-47*unload-35*take-49*stock-42*slot,120-9*stock+17*crank)
 }
 // At half-fold the grip is almost 110 mm right of the centreline.
 if(shot==='rear'&&state.doorOpen&&!part&&backView==='gateView'&&model.feedProgress>=3){
   const u=model.feedProgress-3
   const room=clamp(u/.047,0,1)*(1-clamp((u-.13)/.14,0,1))
   const out=clamp(u/.13,0,1)
   span=Math.max(span,frame(164,120+29*out+54*room))
   x-=(small?8:2)*out+18*room
 }
 const target=new T.Vector3(x,y,z)
 if(macro&&inspectPoint){
   target.copy(inspectPoint)
   span=frame(43,47)
 }
 const fov=shot==='rear'&&state.doorOpen&&backView==='gateView'&&!part?32:15
 cam.fov+=(fov-cam.fov)*(reduced.matches?1:1-Math.exp(-dt*10))
 const distance=span/zoom
 if(!rig)rig={target:target.clone(),yaw,pitch,distance}
 const f=reduced.matches?1:1-Math.exp(-dt*10)
 rig.target.lerp(target,f)
 rig.yaw+=shortest(yaw-rig.yaw)*f
 rig.pitch+=(pitch-rig.pitch)*f
 rig.distance+=(distance-rig.distance)*f
 // Stop subpixel drift so a light-only sweep can reuse the depth pass.
 const travelling=moving||Math.abs(shortest(yaw-rig.yaw))+Math.abs(pitch-rig.pitch)>.00015||
   Math.abs(cam.fov-fov)>.002||Math.abs(rig.distance-distance)>.002||rig.target.distanceToSquared(target)>.0001
 if(!travelling){
   rig.target.copy(target)
   rig.yaw=yaw;rig.pitch=pitch;rig.distance=distance;cam.fov=fov
 }
 const a=rig.yaw,b=rig.pitch
 cam.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(rig.distance/(2*Math.tan(cam.fov*Math.PI/360))).add(rig.target)
 cam.lookAt(rig.target)
 if(lengthwise)cam.rotateZ(Math.PI/2)
 cam.aspect=ratio
 cam.setViewOffset(width,height,0,-(top-bottom)/2,width,height)
 cam.updateProjectionMatrix()
 return travelling
}
// Motion is the only time the pixel budget can change. Use sustained
// samples, so a shader compilation or a single tab switch cannot lower
// quality. The first frame at rest always uses full inspection resolution.
let stillRatio=1,orbitRatio=1,quick=0,contextLost=false
const frameTimes=[]
function sampleOrbit(w,h,dt,inMotion){
 const movingNow=inMotion&&!reduced.matches
 if(!movingNow){
   frameTimes.length=0
   quick=0
 }else{
   frameTimes.push(dt)
   if(frameTimes.length===14){
     const median=frameTimes.sort((a,b)=>a-b)[7]
     const minDensity=Math.min(w,h)<620?1.16:.88
     const floor=Math.min(stillRatio,minDensity,Math.sqrt(1100000/(w*h)))
     if(median>.0305){
       orbitRatio=Math.max(floor,orbitRatio*clamp(Math.sqrt(.024/median),.63,.91))
       quick=0
     }else if(median<.021&&orbitRatio<stillRatio){
       if(++quick===5){
         orbitRatio=Math.min(stillRatio,orbitRatio*1.12)
         quick=0
       }
     }else quick=0
     frameTimes.length=0
   }
 }
 const ratio=movingNow?orbitRatio:stillRatio
 if(renderer.getPixelRatio()!==ratio)renderer.setDrawingBufferSize(w,h,ratio)
}
function repaint(){
 if(!preparingGPU&&!scheduled&&renderer&&(!viewing||state.magnified)){scheduled=true;requestAnimationFrame(render)}
}
async function render(now,checkpoint){
 scheduled=false
 if(preparingGPU&&!checkpoint)return
 if(!model||contextLost||document.hidden)return
 if(viewing){
   if(!state.magnified||!eyeView||!area.clientWidth)return
   model.update(state,now+5000,4)
   const w=area.clientWidth,h=area.clientHeight
   if(w!==renderer.getSize(eyeSize).x||h!==eyeSize.y)
     renderer.setDrawingBufferSize(w,h,Math.min(2.45,Math.max(1.25,devicePixelRatio||1),Math.sqrt(1680000/(w*h))))
   const eye=eyeView()
   stage.userData.contactShadow.visible=false
   lighting(0,false,false)
   renderer.shadowMap.needsUpdate=stage.userData.shadowKey!=='loupe'
   stage.userData.shadowKey='loupe'
   renderLit(eye,'loupe')
   return
 }
 const dt=reduced.matches&&!moving?4:Math.min(.07,Math.max(.001,(now-last)/1000));last=now
 const mountView=shot==='hoodmount'&&!part
 const backPractice=shot==='backmount'&&!part
 const cameraState=part?.pose||(backPractice?backLesson.state(state):mountView?{
   ...state,hood:false,sport:false,magnified:false,cable:false,flash:false
 }:shot==='layers'?{
   ...state,hood:false,doorOpen:false,latchUnlocked:false,focus:spread?.63:state.focus,
   cable:false,flash:false,unlocked:false,catchOpen:false,safety:false,sport:false,magnified:false
 }:state)
 const busy=model.update(cameraState,reduced.matches?now+5000:now,backPractice?4:dt,section)
 stage.userData.contactShadow.visible=!cameraState.doorOpen
 const plugging=accessories.sync({cable:cameraState.cable,flash:cameraState.flash,extension:model.panel.position.z-parkedStandard,dt:part?1:dt,
   press:remote?-model.release.position.y/5.2:0,pulse:reduced.matches||cameraState.mx!=='X'?0:model.pulse})
 let width=area.clientWidth, height=area.clientHeight
 if(!width||!height)return
 const previousFinder=finderTravel
 if(mountView){
   const delta=mountStops[finderStep]-finderTravel
   finderTravel+=Math.sign(delta)*Math.min(Math.abs(delta),dt/1.82)
   model.fixture.pose(finderTravel)
 }
 const changingFinder=previousFinder!==finderTravel
 const backAngle=model.backMount.hinge.rotation.x
 const changingBack=backPractice&&backLesson.animate(model.backMount,dt)
 const separating=assembly.pose(shot==='layers'&&spread?1:0,shot==='layers'?dt:4)
 const studying=shot==='optics'&&!part
 const working=studying&&bench.pose(state.lens,study,dt)
 const scanning=lighting(dt,!part&&!reduced.matches&&!document.hidden,moving)
 const travelling=placeCamera(width,height,dt)
 const changing=busy||changingFinder||changingBack||plugging||separating||working
 sampleOrbit(width,height,dt,travelling||changing)
 if(lesson?.pin&&!part)positionPin(width,height)
 if(part){
   cam.updateMatrixWorld()
   const pt=new T.Vector3(part.x,part.y,part.z).project(cam)
   $('#partPin').style.left=((1+pt.x)*width/2+21)+'px'
   $('#partPin').style.top=((1-pt.y)*height/2-21)+'px'
 }
 // The lights are fixed, so orbiting needs no extra shadow pass.
 const key=[part?.id,shot,section,state.asa,state.safety,state.catchOpen,state.detached,state.cap,state.crank,state.crankDrag,state.cockPreview,state.mxPreview,state.flash,state.cable,state.sport,state.redWindow,state.latchUnlocked,state.doorOpen,state.loaded,state.filmStep,state.mx,state.lens,state.focus,state.hood,state.cocked,state.mode,state.unlocked,state.aperture,state.speed,state.magnified,state.frame].join('/')
 const poseKey=backPractice?key+'/'+backLesson.travel:shot==='transport'?key+'/'+backView+'/'+showTurns:mountView?key+'/'+finderTravel:studying?key+'/'+Object.values(study).join('/'):key
 renderer.shadowMap.needsUpdate=changing||stage.userData.shadowKey!==poseKey
 stage.userData.shadowKey=changing?null:poseKey
 // Inspect the actual removable assembly, including its back. Suppress
 // only siblings of its ancestors, so interactive state is left intact.
 const hidden=[]
 if(shot==='transport'&&!part&&backView==='body'){
   const cover=model.body.getObjectByName('Hinged 120 back').parent
   if(cover.visible){hidden.push(cover);cover.visible=false}
 }
 if((shot==='unit'||shot==='transport'&&backView!=='body')&&!part){
   if(shot==='transport'&&showTurns){
     for(const o of spoolCaps)if(o.visible){hidden.push(o);o.visible=false}
   }
   let node=shot==='unit'?model.pair:model.body.getObjectByName('120 · film transport')
   while(node!==stage){
     for(const o of node.parent.children)if(o!==node&&o.visible&&!o.isLight){hidden.push(o);o.visible=false}
     node=node.parent
   }
 }
 // Reduced motion jumps to the end pose. That single draw is also
 // the inspection frame, even when the mechanism just changed state.
 const inMotion=(travelling||changing)&&(!reduced.matches||moving)
 try{
   if(checkpoint)await renderLit.first(cam,changing?null:poseKey,inMotion,checkpoint)
   else renderLit(cam,changing?null:poseKey,inMotion)
 }
 finally{for(const o of hidden)o.visible=true;assembly.reset();bench.reset();if(mountView)model.fixture.pose(0);if(backPractice)model.backMount.reset(backAngle)}
 if(travelling||changingFinder||changingBack&&!backLesson.grip||separating||scanning||plugging||working||(busy&&!reduced.matches))repaint()
}
const eyeSize=new T.Vector2()
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishBulb();else repaint()})
function resize(){
 if(viewing){sizeFinder();if(state.magnified)repaint();return}
 if(!renderer)return
 let w=area.clientWidth,h=area.clientHeight
 if(!w||!h)return
 stillRatio=Math.min(Math.max(devicePixelRatio||1,fine.matches?1.55:1.25),fine.matches?2.75:2.1,Math.sqrt((fine.matches?4300000:2300000)/(w*h)))
 orbitRatio=stillRatio
 quick=0
 frameTimes.length=0
 renderer.setDrawingBufferSize(w,h,stillRatio)
 repaint()
}
function changeZoom(k){motion(false);if(playingFilm()){stopFilm();partAction()}zoom=clamp(zoom*k,.64,shot==='body'?3.6:2.1);repaint()}
$('#minus').onclick=()=>changeZoom(1/1.18)
$('#plus').onclick=()=>changeZoom(1.18)
$('#reset').onclick=()=>{
 if(viewing){pan=0;state.tilt=0;state.spot=null;sync();return}
 if(part)return choosePart(part.id)
 selectShot(shot,false)
}
const actions={showHood:'从取景罩查看',hinge:'后盖铰链释放销',changeBack:'操作后盖铰链',changeFinder:'拆装取景罩',opticGlass:'查看光学镜片',opticIris:'查看光圈叶片',opticShutter:'查看快门叶片',opticSplit:'合拢或展开镜片',opticFire:'演示快门开合',opticStop:'切换演示光圈',unload:'取出上仓成卷',transfer:'将空轴移至上仓',insertRoll:'下仓装新卷',thread:'穿入背纸',align:'摇至红点',asa:'设置 ASA 提醒盘',cap:'取下连体镜头盖',safety:'向前推保险钮',catch:'镜组固定卡',lift:'整组拆装',toggleCable:'机械快门线',toggleFlash:'闪光同步线',cableFire:'按线释放',mx:'M / X 同步',sports:'运动取景窗盖',hoodScrew:'取景罩锁紧螺钉',latch:'后盖锁钮',redWindow:'红窗遮盖',door:'后盖',magnifier:'翻转放大镜',wind:'摇柄过片',fire:'机身快门',trip:'镜侧直接释放',focus:'转动调焦轮',hood:'开合取景罩',finder:'腰平取景',aperture:'拖动调光圈',speed:'拖动调快门速度',unlock:'换镜锁',cock:'上弦拨杆',multi:'多重曝光'}
function interact(canvas){
 const ray=new T.Raycaster(),point=new T.Vector2(),hint=$('#hit')
 const nearest=firstSurface()
 ray.firstHitOnly=true
 const pointers=new Map()
 let start,pinch,touchPoint
 const dragAxis=which=>barrelDrag(touchPoint,which,state.lens,model.pair,cam,area.getBoundingClientRect(),stops(state.lens).indexOf(state.aperture))
 function hit(e){
   touchPoint=null
   if(part||page==='learn')return
   const b=area.getBoundingClientRect()
   if(cinema&&e.clientY-b.top<54)return
   point.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2)
   ray.setFromCamera(point,cam)
   if(shot==='backmount')return backLesson.hit(model.backMount,ray,macro)
   if(shot==='hoodmount'){
     try{
       model.fixture.pose(finderTravel);model.body.updateMatrixWorld(true)
       const hit=ray.intersectObjects([model.fixture.base,model.body.getObjectByName('Folding hood assembly')],true)[0]
       return macro?hit?.point:hit?'changeFinder':undefined
     }finally{model.fixture.pose(0)}
   }
   if(shot==='optics'){
     const train=model.optics(state.lens)
     try{
       bench.pose(state.lens,study,0)
       train.group.updateWorldMatrix(true,true)
       const mesh=[]
       train.group.traverseVisible(o=>{if(o.isMesh)mesh.push(o)})
       const hit=ray.intersectObjects(mesh,false)[0]
       if(!hit||macro)return hit?.point
       if(study.mode!=='all')return {shutter:'opticFire',iris:'opticStop',glass:'opticSplit'}[study.mode]
       if(train.shutter.ring.getObjectById(hit.object.id))return 'opticShutter'
       if(train.iris.ring.getObjectById(hit.object.id))return 'opticIris'
       return 'opticGlass'
     }finally{bench.reset()}
   }
   const feeding=shot==='transport'
   const cover=feeding&&model.body.getObjectByName('Hinged 120 back').parent
   const isolated=feeding&&backView!=='body'
   const root=isolated?model.body.getObjectByName('120 · film transport'):shot==='unit'?model.pair:model.body
   const pick=!engineering?nearest(ray,root):ray.intersectObject(root,true).find(h=>{
     let p=h.object;while(p){if(!p.visible||p===cover||isolated&&showTurns&&spoolCaps.includes(p))return false;p=p.parent}
     if(h.object.material.transparent && !h.object.userData.action)return false
     return true
   })
   touchPoint=pick?.point
   if(macro)return touchPoint
   if(shot==='layers'||isolated)return
   if(shot==='unit')return state.cap&&pick?'cap':undefined
   let p=pick?.object
   if(state.catchOpen&&p){
     let path=p
     while(path&&path!==model.pair)path=path.parent
     if(path)return 'lift'
   }
   while(p){
    if(page==='show'&&p.userData.action==='finder'){
      for(let a=p;a;a=a.parent)if(a===model.pair)return 'showHood'
    }
    if(!engineering&&['hinge','hoodScrew'].includes(p.userData.action))return
    if(page==='shoot'&&['latch','door','redWindow','sports','mx','asa','toggleFlash','toggleCable','cap','safety','unlock','lift','catch','trip','multi'].includes(p.userData.action))return
    if(p.userData.action)return feeding&&p.userData.action!=='wind'?undefined:p.userData.action
    p=p.parent
   }
 }
 function crankAngle(e){
   const b=area.getBoundingClientRect()
   point.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2)
   ray.setFromCamera(point,cam)
   const axis=model.handle.getWorldPosition(new T.Vector3())
   const plane=new T.Plane(new T.Vector3(-1,0,0),axis.x)
   const v=ray.ray.intersectPlane(plane,new T.Vector3())
   if(!v)return null
   v.sub(axis)
   return Math.hypot(v.y,v.z)<6?null:Math.atan2(v.y,v.z)
 }
 function two(){const [p,q]=[...pointers.values()];return Math.hypot(p.x-q.x,p.y-q.y)}
 canvas.onpointerdown=e=>{
   if(e.button!==0)return
   hint.hidden=true
   if(moving)motion(false)
   if(playingFilm()){stopFilm();partAction()}
   if(rig){yaw=rig.yaw;pitch=rig.pitch}
   canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pointers.size===1)start={x:e.clientX,y:e.clientY,yaw,pitch,focus:state.focus,which:hit(e),moved:false,aperture:state.aperture,speed:state.speed}
   else {backLesson.finish(false);start=null;pinch=two();delete state.cockPreview;delete state.mxPreview}
   if(start?.which==='changeBack')backLesson.begin(model.backMount,cam,area.clientWidth,area.clientHeight)
   if(start){start.axis=dragAxis(start.which);start.mx=state.mx}
   if(start&&state.speed==='B'&&['fire','trip','cableFire'].includes(start.which)){
     act(start.which,undefined,e);start.triggered=true;start.which=null
   }
   if(start?.which==='safety'){
     const dir=new T.Vector3(0,0,1).transformDirection(cam.matrixWorldInverse)
     const axis=new T.Vector2(dir.x,-dir.y).normalize()
     start.push=axis
   }
   if(start?.which==='focus')start.turn=wheelDrag(touchPoint,cam,area.getBoundingClientRect(),state.focus,state.lens)
   if(start?.which==='wind')start.angle=crankAngle(e)
 }
 canvas.onpointermove=e=>{
   if(!pointers.has(e.pointerId)){
    if(e.pointerType!=='mouse')return
    let which=hit(e)
    if(macro){hint.hidden=true;canvas.style.cursor='crosshair';return}
    canvas.style.cursor=which?(dragAxis(which)?.cursor??(which==='focus'?'grab':'pointer')):'grab'
    hint.hidden=!which
    if(which){
     let b=area.getBoundingClientRect()
     hint.textContent=which==='changeBack'?backLesson.label:actions[which]
     hint.style.left=clamp(e.clientX-b.left,78,b.width-78)+'px'
     hint.style.top=clamp(e.clientY-b.top,60,b.height-10)+'px'
    }
    return
   }
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pointers.size>1){
    const d=two()
    if(pinch>0)changeZoom(d/pinch)
    pinch=d;return
   }
   if(!start)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   if(Math.hypot(dx,dy)>4)start.moved=true
   if(!start.moved)return
   let which=start.which
   if(which==='changeBack'&&backLesson.grip){
     backLesson.move(dx,dy);repaint()
   }else if(which==='catch'||which==='safety'){
     if(!start.triggered&&(which==='catch'?(state.catchOpen?Math.hypot(dx,dy)>17:dy>10):dx*start.push.x+dy*start.push.y>12)){
       start.triggered=true;act(which)
     }
   }else if(which==='cock'&&!state.cocked){
     state.cockPreview=clamp(start.axis?.delta(dx,dy)??dy/63,0,1);repaint()
   }else if(which==='mx'){
     state.mxPreview=clamp(+(start.mx==='M')+(start.axis?.delta(dx,dy)??-dy/24),0,1);repaint()
   }else if(which==='wind'){
     if(start.triggered||performance.now()<windEnd)return
     if(state.crank===1||state.crank===2){
       const a=crankAngle(e)
       if(a!=null&&start.angle!=null){
          const delta=shortest(a-start.angle)*(state.crank===1?-1:1)
          // Take up play before the pawl engages again on a reversal.
          start.play=(start.play||0)+delta
          if(start.play>0){
            const from=state.crankDrag||0,travel=model.travelRadians
            state.crankDrag=clamp(from+start.play/Math.max(.1,travel),0,1)
            sound.drag(from,state.crankDrag,travel,state.crank===2)
            start.play=0
          }
          repaint()
          if(state.crankDrag>=.999){start.triggered=true;act('wind')}
       }
       start.angle=a
     }else if(Math.hypot(dx,dy)>24){start.triggered=true;act('wind')}
   }else if(which==='redWindow'&&!start.triggered){
     if((state.redWindow?-dy:dy)>11){start.triggered=true;act('redWindow')}
   }else if(which==='focus')act('focus',start.turn?.(e.clientX,e.clientY)??start.focus)
   else if(which==='aperture'||which==='speed'){
    const values=which==='aperture'?stops(state.lens):speeds
    const value=values[clamp(values.indexOf(start[which])+Math.round(start.axis?.delta(dx,dy)??(dx-dy)/20),0,values.length-1)]
    if(value!==state[which])act(which,value)
   }else{
    yaw=start.yaw-dx*.009;pitch=clamp(start.pitch+dy*.008,-1.48,1.55)
    repaint()
   }
 }
 canvas.onpointerup=e=>{
   if(!pointers.delete(e.pointerId))return
   if(backLesson.grip){
     if(backLesson.finish(!!start?.moved))refreshBack()
     else repaint()
   }
   if(state.mxPreview!=null){
     const target=state.mxPreview>=.5?'M':'X'
     delete state.mxPreview
     if(target!==state.mx)act('mx')
     else repaint()
   }
   if(state.cockPreview!=null){
     const loaded=state.cockPreview>=.75
     delete state.cockPreview
     if(loaded)act('cock')
     else repaint()
   }
   if(macro&&start&&!start.moved&&start.which?.isVector3){
     inspectPoint=start.which;zoom=1;start=null;$('#note').hidden=true;repaint();return
   }
   if(start&&!start.moved&&start.which){
     const a=start.which
     if(a.startsWith('optic'))inspectOptics(a)
     else if(a==='finder'&&page==='show')openFinder()
     else if(a==='finder'){if(cinema)present(false);switchFinder(true)}
     else if(a==='focus')act('focus',state.focus>.94?0:state.focus+.057)
     else if(page==='show'&&(a==='aperture'||a==='speed')){
       const options=a==='aperture'?stops(state.lens):speeds
       act(a,options[(options.indexOf(state[a])+1)%options.length])
     }
     else if(a==='aperture'||a==='speed')adjust(a,1)
     else act(a)
   }
   start=null
 }
 canvas.onpointerleave=()=>{hint.hidden=true}
 canvas.onpointercancel=e=>{backLesson.finish(false);pointers.delete(e.pointerId);start=null;delete state.cockPreview;delete state.mxPreview;repaint()}
 canvas.addEventListener('wheel',e=>{e.preventDefault();changeZoom(Math.exp(-clamp(e.deltaY,-100,100)*.00195))},{passive:false})
}
// Button presses and direct clicks on the 3D shutter share B-mode timing.
for(const el of [$('#fire'),$('#trip'),$('#partAction')].filter(Boolean)){
  let pressed=false
  const trigger=()=>el.dataset.action||el.dataset.trigger
  const hold=()=>state.speed==='B'&&['fire','trip','cableFire'].includes(trigger())
  el.addEventListener('pointerdown',e=>{
    pressed=false
    if(!hold()||e.button!==0)return
    pressed=true;el.setPointerCapture(e.pointerId);act(trigger(),undefined,e)
  })
  el.addEventListener('click',e=>{
    if(pressed&&e.detail>0){pressed=false;e.preventDefault();e.stopImmediatePropagation();return}
    pressed=false
    if(hold()){
      e.stopImmediatePropagation()
      if(bulb)finishBulb()
      else if(act(trigger()))finishBulb()
    }
  },true)
  el.addEventListener('keydown',e=>{
    if(!hold()||![' ','Enter'].includes(e.key))return
    e.preventDefault()
    if(!e.repeat)act(trigger(),undefined,e)
  })
}
for(const name of ['pointerup','pointercancel'])window.addEventListener(name,finishBulb,true)
for(const name of ['keydown','pointerdown','click'])window.addEventListener(name,e=>{
 if(!bulb&&!document.body.classList.contains('preparing'))return
 e.preventDefault()
 e.stopImmediatePropagation()
},true)
window.addEventListener('blur',finishBulb)
window.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')finishBulb(e)})
const setInfo=atlasControls(choosePart)
function choosePart(id){
 if(!part){
   if(!engineering)lesson.leave()
   if(performance.now()<Math.max(filmEnd,windEnd)&&engineering)return note('请等待动作完成')
   previousShot=cinema?shot:null
   if(viewing)switchFinder(false)
   if(cinema)present(false)
 }
 motion(false)
 part=entry(id)
 setInfo(part)
 yaw=part.yaw;pitch=part.pitch;zoom=1
 document.body.classList.add('atlas-mode')
 $('#partPanel').hidden=$('#partPin').hidden=false
 $('#hit').hidden=$('#note').hidden=true
 if(engineering)$('#atlas span').textContent='返回相机'
 $('#interaction').textContent='拖动旋转 · 选择编号切换部件'
 resize()
}
function closePart(restore=true){
 const previous=previousShot
 part=null
 document.body.classList.remove('atlas-mode')
 $('#partPanel').hidden=$('#partPin').hidden=true
 if(!engineering){
   if(restore)lesson.enter()
   resize()
   return
 }
 $('#atlas span').textContent='部件图解'
 sync()
 if(restore&&previous){present(true);selectShot(previous,false)}
 else selectShot('body',false)
 resize()
}
$('#leaveAtlas').onclick=()=>closePart()
$('#atlas').onclick=()=>part?closePart():choosePart(1)
document.addEventListener('keydown',e=>{
 if(part&&e.key==='Escape'&&!document.querySelector('dialog[open]'))closePart()
})
const filmEntry=engineering&&['#film','#film-demo','#unload'].includes(location.hash)
if(engineering&&location.hash==='#unload')state.frame=13
if(filmEntry){state.act('latch');state.act('latch')}
sync()
// The field simulation is independent of the high-poly exhibition model.
// A direct finder link does not need to allocate or compile that scene
// until its first physical operation. The camera state is shared throughout.
const fieldEntry=()=>['#e100','#still','#finder'].includes(location.hash)
const stages=['正在读取模型','正在组装机身','正在安装双镜头组','正在准备灯光与材质','正在绘制首帧']
const nextPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
async function firstFrame(){
 const gl=renderer.getContext()
 if(gl.isContextLost())throw Error('WebGL context lost')
 const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 gl.flush()
 try{
   for(;;){
     await new Promise(resolve=>requestAnimationFrame(resolve))
     if(gl.isContextLost())throw Error('WebGL context lost')
     if(!fence)return
     const state=gl.clientWaitSync(fence,0,0)
     if(state===gl.WAIT_FAILED)throw Error('Could not verify the first frame')
     if(state!==gl.TIMEOUT_EXPIRED)return
   }
 }finally{if(fence)gl.deleteSync(fence)}
}
async function withBody(ready){
 if(bulb)return
 if(preparingGPU){afterBody=ready;return}
 if(model)return ready()
 const n=$('#loading'),opening=$('#opening')
 const controls=[$('header'),$('main')]
 controls.forEach(el=>el.inert=true)
 preparingGPU=true
 n.hidden=false
 document.body.classList.add('preparing')
 panel.setAttribute('aria-busy','true')
 let previous=-1
 async function progress(index,part=0,title=stages[index]){
   if(opening){
     opening.classList.remove('finderBoot')
     opening.dataset.stage=String(index+1)
     opening.querySelector('b').textContent='正在加载 3D 相机'
     $('#stageText').textContent=title
     $('#stageCount').textContent=pad(index+1)+' / 05'
     opening.style.setProperty('--load',(index+part)/stages.length)
   }else n.textContent=title
   const switchStage=previous!==index
   previous=index
   if(switchStage)await nextPaint()
   else await new Promise(r=>setTimeout(r,0))
 }
 try{
   await progress(1)
   const work=buildModelStages(groundScreen)
   let part=work.next(),bodyCount=0,lensCount=0
   while(!part.done){
     if(part.value==='body')await progress(1,++bodyCount/6)
     else await progress(2,lensCount++/6)
     part=work.next()
   }
   await progress(3)
   if(!initBody(part.value))return
   model.settle(state)
   await renderLit.warm(cam,(done,total)=>progress(3,total?done/total:0))
   await progress(4)
   const show=afterBody||ready
   afterBody=null
   show()
   await nextPaint()
   // Render the requested view itself under the cover and wait until the
   // GPU has finished it. A direct finder visit never enters this path.
   if(!viewing||state.magnified){
     await render(performance.now(),i=>progress(4,i/5,
       i<3?'正在计算阴影':i===3?'正在计算镜片折射':stages[4]))
     await firstFrame()
   }
   if(opening)opening.style.setProperty('--load',1)
 }catch(e){
   console.error(e)
   renderer?.domElement.remove()
   renderer?.dispose()
   renderer=model=null
   n.textContent='无法显示 3D，请检查浏览器 WebGL 2。仍可使用腰平取景。'
 }finally{
   preparingGPU=false
   n.hidden=!!model
   panel.removeAttribute('aria-busy')
   document.body.classList.remove('preparing')
   controls.forEach(el=>el.inert=false)
   const next=afterBody
   afterBody=null
   if(next&&model)next()
   repaint()
 }
}
function initBody(prepared=null){
 if(model)return true
 try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.97
 stage=new T.Scene()
 cam=new T.PerspectiveCamera(15,1,20,4000)
 studio(renderer,stage)
 model=prepared||buildModel(groundScreen)
 indexPanels(model.body)
 stage.add(model.body)
 renderLit=contactShadows(renderer,stage,!!prepared)
 accessories=makeAccessories(model.body,model.panel,model.cableSocket,model.flashSocket)
 assembly=engineering?assemblyView(model):{pose:()=>false,reset:()=>{}}
 bench=engineering?opticBench(model,stage):{reset:()=>{}}
 // Section the removable right end only. The keyway, every physical
 // turn of backing and negative, plus the slot through the hub remain.
 model.body.getObjectByName('120 · film transport').traverse(o=>{
   if(o.name==='120 · driving fork and yellow index'||
       o.name==='120 · keyway flange'&&o.parent.name==='120 · right spool end'||
       (o.name==='120 · take-up bearing'||o.name==='120 · supply bearing')&&o.position.x>0)
     spoolCaps.push(o)
 })
 eyeView=eyeAtLoupe(model)
 lighting=engineering?photoStudio(stage,renderer,repaint,()=>motion(false)):studioLight
 area.append(renderer.domElement)
 // Pause the guide before it can advance past an unseen step. Three
 // restores its GL state first, then the studio and shadow passes reset.
 renderer.domElement.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   contextLost=true
   finishBulb()
   if(playingFilm()){stopFilm();partAction()}
   $('#loading').textContent='正在恢复 3D 画面，胶卷进度已保留'
   $('#loading').hidden=false
 })
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
   contextLost=false
   $('#loading').hidden=true
   resize()
   repaint()
 })
 interact(renderer.domElement)
 $('#loading').hidden=!prepared
 return true
 }catch(e){
   console.error(e)
   renderer?.dispose()
   renderer=null;model=null
   $('#loading').textContent='无法显示 3D，请检查浏览器 WebGL 2。仍可使用腰平取景。'
   if(viewing)note('浏览器未能启动 3D，可以继续腰平拍摄',true)
   return false
 }
}
function route(){
   const hash=location.hash.slice(1)
   if(!fieldEntry()&&!initBody())return
   if(hash==='e100')launchRoll()
   if(hash==='still'||hash==='finder'){
     proof=false
     if(cinema)present(false)
     lab.choose(hash==='still'?'still':'lake')
     switchFinder(true)
   }
   if(hash==='film'||hash==='film-demo'||hash==='unload'){
     if(!cinema)present(true)
     selectShot('rear',false)
     if(hash==='film-demo'&&state.doorOpen&&!reduced.matches){
       demoTimer=setTimeout(()=>{stopFilm();playFilm()},1350)
       partAction()
     }
   }
   if(Object.hasOwn(shots,hash)){if(!cinema)present(true);selectShot(hash,false)}
   if(/^part(?:[1-9]|[12][0-9]|3[01])$/.test(hash))choosePart(+hash.slice(4))
}
if(engineering){
if(fieldEntry())$('#loading').hidden=true
else if(initBody()&&(document.body.hasAttribute('data-cinema')||location.hash==='#showcase'))present(true)
if(fieldEntry()||model)route()
window.addEventListener('hashchange',route)
}else bootSite()
resize()
new ResizeObserver(resize).observe(panel)
new ResizeObserver(resize).observe(area)

// The public build has three destinations. The calibration fixtures only
// exist in the offline study build. No public hash can open them.
function studioLight(dt,enabled,tracking){
 const live=page==='show'&&enabled&&tracking
 const phase=.78*Math.sin(travel*.365-.61)
 stage.userData.illuminate(page==='show'?2:0,phase)
 return live
}
function positionPin(w,h){
 const pin=$('#lessonPin'),id=lesson.pin
 if(!id||part||page!=='learn'){pin.hidden=true;return}
 const pose=entry(id)
 const v=new T.Vector3(pose.x,pose.y,pose.z)
 if(id===7&&!state.hood)v.set(0,84,-42)
 if(id===1&&shot==='wheel')v.set(wheelSign*54,wheelY,wheelZ)
 if(id===2)v.set(-54,3,-6)
 if(id===19||id===3||id===24)v.z+=model.panel.position.z-parkedStandard
 if(id===1&&shot==='side')v.x=Math.abs(v.x)
 cam.updateMatrixWorld()
 v.project(cam)
 const x=(v.x+1)*.5*w, y=(1-v.y)*.5*h
 const seen=Math.abs(shortest(yaw-rig.yaw))+Math.abs(pitch-rig.pitch)<.075&&
   Math.abs(shortest(yaw-(lessonPose?.yaw??yaw)))<.93&&Math.abs(pitch-(lessonPose?.pitch??pitch))<.77
 pin.hidden=!seen||x<21||x>w-21||y<21||y>h-21
 if(!pin.hidden){pin.style.left=x+'px';pin.style.top=y+'px'}
}
function showLesson(camera,s){
 const key={ground:'hood',lock:'side'}[s.view]||s.view
 selectShot(key,false)
 if(s.view==='ground'){bedView='screen';pitch=1.53;yaw=Math.PI}
 if(s.view==='hood'){yaw=-.33;pitch=camera.hood?.44:.66}
 if(s.view==='wheel'){wheelSign=1;yaw=1.02;pitch=.24}
 if(s.view==='lock'){yaw=1.43;pitch=.1;zoom=1.21}
 if(s.view==='mount'){yaw=camera.detached?-.58:camera.catchOpen?.39:camera.safety?.49:.74;pitch=camera.catchOpen?.18:.13}
 if(s.view==='exposure'&&s.action==='aperture'){bedView='irisSide';exposurePose()}
 if(s.view==='rear'){pitch=.025;yaw=Math.PI;backView='gateView'}
 if(s.view==='release'){yaw=-1.14;pitch=.11}
 lessonPose={yaw,pitch}
 if(camera.hood)refreshScreen(false)
 repaint()
}
function bootSite(){
 const exhibit=rollCamera
 let active,chosen='body',shootingView=true
 const visual=$('#views')
 const choose=id=>{
   chosen=id
   if(exhibit.hood)refreshScreen(false)
   selectShot(id,moving)
   if(id==='hood'){
     pitch=exhibit.hood?1.235:.64;yaw=exhibit.hood?Math.PI-.21:-.37
     motion(false)
     if(exhibit.hood)breeze.wake()
   }
   else if(id!=='body')motion(false)
 }
 aimShow=choose
 openFinder=()=>{proof=false;shootingView=true;navigate('e100')}
 for(const b of all('[data-shot]'))b.onclick=()=>choose(b.dataset.shot)
 const adopt=camState=>{
   state=camState
   model?.settle(state)
   if(stage)stage.userData.shadowKey=null
   repaint()
 }
 lesson=fieldGuide({
   adopt,show:showLesson,
   preview:(s,target)=>sceneReady(s)&&drawScene(target,s,false,0),
   animate(s,step){
     const a=step.action
     if(!a)return 0
     sound(a,s)
     model.react(a,s)
     if(a==='focus'||a==='hood'||a==='magnifier')refreshScreen(false)
     if(a==='lift'){yaw=-.48;pitch=.12}
     if(a==='swap'){yaw=.35;pitch=.2}
     repaint()
     if(reduced.matches)return 105
     return filmTimes[a]??(a==='advance'?windTime(s):a==='door'||a==='latch'?1030:
       ({hood:820,magnifier:460,lift:780,swap:1390,...catchTiming})[a]||530)
   },
   shoot(){navigate('e100')}
 })
 function display(hash){
   sound.stop()
   // Browser navigation can change the view behind a modal. Close nested
   // slide and album dialogs in top-down order, keeping all exposures.
   for(const dialog of all('dialog[open]').reverse())dialog.close()
   const method=['e100','still','finder','camera'].includes(hash)?'shoot':
    ['guide','manual','start','load','film','film-demo','take','change','unload'].includes(hash)||/^part([1-9]|[12][0-9]|3[01])$/.test(hash)?'learn':'show'
   if(method==='shoot'&&(rollCamera.doorOpen||rollCamera.latchUnlocked||rollCamera.cap||rollCamera.unlocked||rollCamera.crank)&&hash!=='camera'){
     const back=rollCamera.doorOpen||rollCamera.latchUnlocked
     const target=back?'rear':rollCamera.crank?'crank':rollCamera.unlocked?'mount':'glass'
     if(page!=='show'){
       if(!model)return withBody(()=>display(hash))
       display('showcase')
     }
     history.replaceState(null,'','#showcase')
     choose(target)
     return note(back?'请先合上并锁紧后盖':rollCamera.crank?'请先完成过片，折回摇柄':rollCamera.unlocked?'合上固定卡，转回 LOCK 后即可拍摄':'先取下镜头盖',true)
   }
   if((method!=='shoot'||hash==='camera')&&!model)return withBody(()=>display(hash))
   if(['e100','finder','still'].includes(hash))shootingView=true
   else if(active==='shoot')shootingView=viewing
   if(part)closePart(false)
   lesson.leave()
   motion(false)
   if(viewing){
     viewing=false
     panel.prepend(area)
     panel.classList.remove('viewing')
     $('#finder').hidden=true
     area.hidden=false
   }
   for(const id of ['#note','#hit','#fieldActions','#loupe','#meter'])$(id).hidden=true
   $('#loading').hidden=method==='shoot'||!!model
   document.body.classList.remove('shooting','film-mode','terminal-view')
   active=page=method
   document.body.dataset.page=page
   document.body.classList.toggle('cinema',cinema=page==='show')
   for(const b of all('#primary button')){
     if(b.dataset.page===page)b.setAttribute('aria-current','page')
     else b.removeAttribute('aria-current')
   }
   visual.hidden=$('#detail').hidden=page!=='show'
   $('#showHint').hidden=$('#operate').hidden=true
   if(page!=='shoot'){
     panel.append($('#note'))
     $('#plus').hidden=$('#minus').hidden=false
   }
   if(page==='learn'){
     lesson.enter(hash==='film'||hash==='film-demo'?'load':hash,hash==='film-demo')
     if(hash.startsWith('part'))choosePart(+hash.slice(4))
   }else if(page==='show'){
     adopt(exhibit)
     moving=!reduced.matches&&!state.hood&&!state.crank&&!state.latchUnlocked&&!state.unlocked
     choose(['glass','hood','crank','rear','body'].includes(hash)?hash:chosen)
   }else{
     adopt(rollCamera)
     if(state.hood)manualFocus=true
     selectShot('body',false)
     if(hash==='still'||hash==='finder'){
       lab.choose(hash==='still'?'still':'lake')
       proof=false
     }
     if(!state.frame&&!state.crank)finishAdvance(state)
     if(hash==='camera'||state.unlocked||state.crank||!shootingView&&model)switchFinder(false)
     else {switchFinder(true);if(state.frame===13&&!$('#gallery')?.open)gallery()}
   }
   window.scrollTo(0,0)
   resize()
 }
 function navigate(hash){
   if(bulb)return
   if(hash!==location.hash.slice(1))history.pushState(null,'','#'+hash)
   display(hash)
 }
 $('#shootRoll').onclick=()=>{
   if(page==='shoot'&&viewing)return
   shootingView=true
   if(page==='shoot')return switchFinder(true)
   navigate('e100')
 }
 $('#manual').onclick=()=>{
   if(page==='learn')return part?closePart():$('#chapters').click()
   navigate('guide')
 }
 $('#exhibit').onclick=()=>{
   chosen='body'
   navigate('showcase')
 }
 window.addEventListener('hashchange',()=>{
   finishBulb()
   const apply=()=>display(location.hash.slice(1))
   if(preparingGPU)afterBody=apply
   else apply()
 })
 $('#reset').onclick=()=>{
   if(viewing){pan=state.tilt=0;state.spot=null;sync();return}
   if(part)return choosePart(part.id)
   if(page==='learn')return showLesson(state,lesson.step)
   if(page==='show'){motion(false);return choose(chosen)}
   selectShot('body',false)
 }
 rollCamera.act('speed',250)
 languages()
 display(location.hash.slice(1))
 // Hold the same camera's first rendered frame until the live canvas has
 // drawn. Direct finder links skip both the still and the full mesh.
 const opening=$('#opening')
 const reveal=()=>{
   if(document.body.classList.contains('preparing'))return requestAnimationFrame(reveal)
   if(!model||reduced.matches)return opening.remove()
   opening.classList.add('ready')
   setTimeout(()=>opening.remove(),300)
 }
 requestAnimationFrame(reveal)
}

// Exhibition shortcuts operate the real controls. They only supply a larger
// touch target for a small lever, wheel or latch. No pose changes film state.
function showCategory(id){
 return {mount:'glass',exposure:'glass',cock:'glass',release:'glass',wheel:'body',side:'body',rail:'body'}[id]||id
}
function showControls(){
 if(page!=='show'||!model||!cinema)return
 $('#showHint').hidden=!moving||shot!=='body'
 const s=state,box=$('#operate')
 const crank=s.crank||!s.frame||s.frame===13||s.locked&&s.exposures&&s.mode==='roll'
 const protect=s.frame>0&&s.frame<13,access=s.latchUnlocked||s.doorOpen
 const wind=[s.handleLabel,'wind'],hood=[s.hood?'合上取景罩':'展开取景罩','hood']
 const review=['正片夹','gallery'],look=['腰平取景','finder']
 const red=[s.redWindow?'遮住红窗':'打开红窗','redWindow']
 const release=s.exposures&&!s.locked&&s.mode==='roll'?['解除过片锁','fire']:!s.cocked?['下拨上弦','cock']:
   [s.speed==='B'?'按住曝光':'释放快门','fire']
 let primary,other,extra
 const detail=$('#detail span')
 const status=protect?'E100   /   '+pad(delayedFrame??s.frame)+' – 12':s.lens+' MM   '+lensLabel()
 detail.textContent=shot==='glass'||shot==='mount'?s.lens+' MM   '+lensLabel():
  access||s.crank||s.frame||s.focus?status:shots[shot].caption
 document.body.classList.toggle('film-mode',shot==='rear'&&s.doorOpen)
 if(moving&&!access&&!s.unlocked&&!s.crank){box.hidden=true;return}
 if(access){
   primary=[s.backLabel,s.backAction]
   if(!s.needsLock&&!s.doorOpen)other=['锁紧后盖','door']
   if(shot!=='rear')other=['机背','seeRear']
 }else if(s.unlocked||shot==='mount'&&!s.crank){
   primary=nextMountStep()
   if(!s.unlocked)other=['双镜头','seeGlass']
   else if(s.detached)other=['装回原组','lift']
   else if(!s.catchOpen&&!changed)other=['转回 LOCK','unlock']
   else if(s.catchOpen&&!changed)other=['扣回固定卡','catch']
 }else if(s.crank){
   primary=wind
   if(shot!=='crank')other=['摇柄','seeCrank']
 }else if(s.cap){
   primary=['取下连体镜头盖','cap']
 }else if(shot==='rear'){
   primary=protect?red:[s.backLabel,s.backAction]
   if(protect)other=['装卷练习','lesson']
   else other=red
 }else if(shot==='crank'){
   primary=crank?wind:release
   if(photos.size)other=review
   if(s.frame>0&&s.frame<13&&!s.exposures)extra=look
 }else if(shot==='hood'){
   primary=s.hood?look:hood
   if(s.hood){other=hood;extra=[s.magnified?'收起放大镜':'翻起放大镜','magnifier']}
 }else if(shot==='exposure'){
   const index=stops(s.lens)
   other=['双镜头','seeGlass']
   extra=['ƒ/'+s.aperture,'aperture',index[(index.indexOf(s.aperture)+1)%index.length]]
   primary=[speedText(s.speed),'speed',speeds[(speeds.indexOf(s.speed)+1)%speeds.length]]
 }else if(shot==='glass'){
   other=['换镜组','seeMount']
   extra=['光圈与快门','seeExposure']
   primary=s.frame===13?wind:!s.cocked&&!s.exposures?release:crank?wind:release
 }else{
   primary=crank&&s.frame?wind:!s.frame&&!s.cocked?hood:crank?wind:release
   if(photos.size)other=review
   if(s.hood)extra=look
 }
 box.hidden=false
 const busy=performance.now()<Math.max(filmEnd,windEnd,swapEnd)
 for(const [id,spec] of [['#showOther',other],['#showExtra',extra],['#partAction',primary]]){
   const b=$(id)
   b.hidden=!spec
   if(!spec){delete b.dataset.trigger;b.onclick=null;continue}
   const [label,key,value]=spec
   if(b.textContent!==label)b.textContent=label
   b.dataset.trigger=key
   b.disabled=busy
   b.onclick=()=>{
     if(page!=='show'||bulb)return
     motion(false)
     if(key==='finder')return openFinder()
     if(key==='gallery')return gallery()
     if(key==='lesson'){location.hash='load';return}
     if(key.startsWith('see'))return aimShow(key.slice(3).toLowerCase())
     if(shot==='exposure'&&['speed','aperture'].includes(key)){
       bedView=key==='aperture'?'irisSide':'side';exposurePose()
     }
     if(key==='wind'&&shot!=='crank'&&s.frame!==13)aimShow('crank')
     const closed=key==='unlock'&&s.unlocked
     const done=act(key,value)
     if(done&&closed)aimShow('glass')
   }
 }
}
