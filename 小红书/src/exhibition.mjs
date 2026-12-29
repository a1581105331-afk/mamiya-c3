import {chapters,doStep,practiceCamera} from '../../src/guide/lessons.mjs'
import {CameraC3} from '../../src/camera/mechanics.mjs'
import {t,code} from './words.mjs'
import {pad,releaseBlock} from '../../src/film/e100.mjs'
import {controlsSheet,nextStop,reading,values} from './part-controls.mjs'
const $=id=>document.getElementById(id)
const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
let load
function loadRenderer(){
  if(!load)load=new Promise((yes,no)=>{
    const src=document.createElement('script')
    src.src='./studio.js'
    src.onload=()=>yes(window.C3Studio)
    src.onerror=()=>{load=null;src.remove();no(Error('studio unavailable'))}
    document.head.appendChild(src)
  })
  return load
}
export function exhibition(actions){
  let tab='',mode='body',section=0,step=0,unit=new CameraC3(),studio=null
  let done=false,practice=practiceCamera(0),timer,locked=false,failed=false,stamp=0
  const port=$('visualPort'),poster=$('poster')
  const portrait=matchMedia('(orientation:portrait)')
  const status=$('modelState'),parts=$('parts')
  const stages=['readingModel','buildingBody','buildingLenses','lighting','rendering']
  let stage=0,detail='',part=0,frame=false,booting=false,paused=false,wake,watchdog,recovering=false
  const active=()=>tab&&!paused&&!document.hidden
  const waiting=()=>!failed&&!frame
  let detailView='',feedback='',feedbackTimer,mountStep='',suggestion=null
  function hint(){
    const b=$('partList'),label=$('partLabel')
    b.hidden=!frame
    b.disabled=!frame||locked
    label.toggleAttribute('data-active',frame&&!!feedback)
    set('partLabel',frame?feedback||t('drag'):t(failed?'stillHint':'skipWait'))
  }
  function tell(message=''){
    clearTimeout(feedbackTimer)
    feedback=message
    hint()
    if(message)feedbackTimer=setTimeout(()=>tell(),3200)
  }
  // A host can capture the initial page long after the GPU has finished,
  // and may omit canvas pixels completely. Keep the supersampled still at
  // rest. Only an actual change of pose switches to the warmed live scene.
  let atRest=true
  function engage(){
    if(!frame||!atRest||guided())return
    atRest=false
    port.removeAttribute('data-cover')
    poster.hidden=true
    studio?.refit()
  }
  port.addEventListener('wheel',engage,{capture:true,passive:true})
  function placeProgress(){
    // While the pose controls are disabled, use their space for progress.
    // Leave the camera unobstructed at every note capture time.
    const below=portrait.matches&&!guided()&&!frame
    const parent=below?parts:port
    if(status.parentElement!==parent)parent.appendChild(status)
    parts.toggleAttribute('data-wait',below)
  }
  portrait.addListener(placeProgress)
  function loading(){
    const pending=waiting()
    port.dataset.state=failed?'still':frame?'ready':'loading'
    port.setAttribute('aria-busy',String(pending))
    const cover=atRest&&!guided()&&mode==='body'
    port.toggleAttribute('data-cover',cover)
    status.toggleAttribute('data-still',failed)
    poster.hidden=frame&&!cover
    placeProgress()
    status.hidden=frame
    $('loadAgain').hidden=!failed
    $('loadAgain').disabled=!failed
    set('loadTitle',t(failed?'still':recovering?'restoring':'loading'))
    set('loadCount',pad(stage+1)+' / '+pad(stages.length))
    set('loadStep',t(failed?'unavailable3d':detail||stages[stage]))
    // Indicate completed stages only. The current stage can take a different
    // amount of time on each GPU, so there is no time-based percentage.
    $('loadMeter').style.transform='scaleX('+((stage+part)/stages.length)+')'
    hint()
  }
  function watch(){
    clearTimeout(watchdog)
    if(active()&&waiting())watchdog=setTimeout(failure,25000)
  }
  function failure(){
    if(failed)return
    stamp++;failed=true;booting=frame=recovering=false;load=null
    clearTimeout(watchdog)
    if(wake)wake()
    studio?.dispose();studio=null
    ready()
    if(tab)show()
  }
  // A phone camera request, a help sheet and a background tab all park the
  // SAME assembly. A later return continues with the next unfinished part.
  async function checkpoint(id,step,fraction=0,caption=''){
    const changed=stage!==step
    if(id===stamp&&(changed||caption!==detail||fraction!==part)){
      stage=step;part=fraction;detail=caption
      loading()
    }
    watch()
    if(changed)await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))
    else await new Promise(r=>setTimeout(r,0))
    while(id===stamp&&!active())await new Promise(resolve=>wake=()=>{wake=null;resolve()})
    if(id!==stamp)throw Error('discarded scene')
  }
  async function mount(){
    if(booting||studio||failed||!active())return
    const id=++stamp
    booting=true
    watch()
    try{
      const mod=await loadRenderer()
      if(id!==stamp)return
      await checkpoint(id,1)
      const built=await mod.attach(port,$('hero'),{
        state,stage:(...args)=>checkpoint(id,...args),
        draw(){
          if(id!==stamp||frame||!active())return
          clearTimeout(watchdog)
          frame=true;recovering=false;show()
        },
        fail(){if(id===stamp)failure()},
        suspended(){
          if(id!==stamp)return
          frame=false;recovering=true;stage=3;detail='';part=0
          show();watch()
        },
        engage,
        canTap:()=>id===stamp&&active()&&frame,
        locked:()=>locked,
        busy:()=>guided()?actions.notice('tipFinish'):tell(t('tipFinish')),
        target:()=>guided()&&!done?matchesStep:null,
        tap:tapPart
      })
      if(id!==stamp){built.dispose();return}
      studio=built;booting=false
      if(!active())studio.suspend()
      refresh(true)
    }catch{if(id===stamp)failure()}
  }
  const guided=()=>tab==='guide'
  const group=()=>chapters[section]
  const current=()=>group().steps[step]
  const state=()=>guided()?practice:unit
  const view=()=>guided()?current().view:detailView||mode
  const sequences=[
    ['hood','showHood','foldHood'],['magnifier','raise','lower'],
    ['focus','focusNear','focusFar']
  ]
  const crankSteps=chapters[2].steps.filter(x=>x.action==='advance')
  function advanceCommand(){
    if(!unit.crank&&unit.frame===13)return ['reload','new']
    return ['advance',crankSteps[unit.crank].label]
  }
  // Free handling and the manual use separate cameras. Read the real
  // transport position on every tap, including after returning from a lesson.
  const filmLabels={transfer:'移到上仓',insertRoll:'装入 120 胶卷',thread:'穿入背纸',
    align:'摇到红点',unload:'取出胶卷',door:'合上后盖',multi:'转到 ROLL FILM'}
  function backCommand(){
    const a=unit.backAction
    if(a!=='latch')return [a,filmLabels[a]]
    if(unit.needsLock)return [a,'secureBack']
    if(!unit.latchUnlocked)return [a,'unlockBack']
    return [a,unit.frame>0&&unit.frame<13?'openReset':'openBack']
  }
  function command(){
    if(suggestion)return suggestion
    if(unit.unlocked){
      if(unit.detached)return ['swap',t('changePair')+' '+(unit.lens===80?105:80)+' mm']
      if(unit.catchOpen)return mountStep==='seated'?['catch','closeClip']:['lift','liftPair']
      if(mountStep==='clipped')return ['unlock','doLock']
      return unit.safety?['catch','openClip']:['safety','pushSafety']
    }
    if(unit.latchUnlocked)return backCommand()
    if(mode==='rear')return unit.crank?advanceCommand():backCommand()
    if(mode==='crank'){
      if(!unit.crank&&unit.frame===13)return advanceCommand()
      if(unit.exposures&&!unit.locked&&unit.mode==='roll')return ['fire','releaseCrank']
      if(!unit.crank&&unit.frame&&!unit.locked)return unit.cocked?['fire','fire']:['cock','cock']
      return advanceCommand()
    }
    if(detailView==='ground')return ['ground','screenBack']
    if(mode==='glass')return sequences[2]
    if(mode==='hood'&&unit.sport)return ['sports','sportsDown']
    if(mode==='hood'&&unit.hood)return sequences[1]
    return sequences[0]
  }
  function show(){
    $('parts').hidden=guided()
    $('lesson').hidden=!guided()
    $('logo').setAttribute('aria-label',guided()?t('home'):'Mamiya C3')
    $('slides').querySelector('span').textContent=t('album')
    $('modelAction').hidden=guided()||failed
    $('cameraActions').hidden=guided()&&done&&section===chapters.length-1
    const cta=actions.cta()
    $('return').querySelector('span').textContent=t(cta)
    $('return').querySelector('use').setAttribute('href',cta==='view'?'#film':'#camera')
    for(const b of document.querySelectorAll('[data-view]')){
      if(b.tagName!=='BUTTON')continue
      b.setAttribute('aria-pressed',String(b.dataset.view===mode))
      b.disabled=!frame
    }
    loading()
    $('modelAction').disabled=locked||!frame
    if(guided()){
      const item=current()
      set('chapter',t(group().name)+' ')
      set('pages',pad(step+1)+' / '+pad(group().steps.length)+'   ·   '+t('page')+' '+item.page+(code()==='zh'?' 页':code()==='ja'?'頁':''))
      set('heading',done?t(group().name+'完成'):t(item.title))
      set('bodyText',done?t(item.after):t(item.copy))
      $('chapters').disabled=waiting()||locked
      $('previous').disabled=locked||waiting()||(!step&&!done)
      $('go').disabled=locked||waiting()
      set('go',done?section===chapters.length-1?t(cta):t('下一章 · '+chapters[section+1].name):t(item.label))
      $('chapters').textContent=''
      chapters.forEach((c,i)=>$('chapters').add(new Option(t(c.name),i)))
      $('chapters').value=String(section)
    }else{
      const [a,on,off]=command()
      set('modelAction',t(off&&(a==='magnifier'?unit.magnified:unit[a])?off:on))
    }
  }
  function ready(){
    clearTimeout(timer);locked=false
  }
  function refresh(reset=false){
    show()
    studio?.set(state(),view(),guided(),reset)
  }
  function pauseFor(action,next){
    if(action)actions.sound(action,state())
    const time=studio?studio.react(action):0
    // Stepping a dial should never discard the following tap. Mechanical
    // strokes, on the other hand, must complete before another press.
    if(!guided()&&['aperture','speed','asa','mx','multi'].includes(action))return show()
    locked=true;show()
    timer=setTimeout(()=>{
      locked=false
      if(!tab)return
      if(next)next()
      else show()
    },Math.max(85,time))
  }
  function resume(){
    paused=false
    if(!active())return
    watch()
    if(wake)wake()
    if(studio)studio.resume()
    else mount()
  }
  function suspend(){
    paused=true;clearTimeout(watchdog)
    studio?.suspend()
  }
  function enter(name){
    ready()
    $('toast').hidden=true
    suggestion=null
    tell()
    tab=name;$('shell').dataset.view=name
    if(tab==='guide')practice=practiceCamera(section,step+(done?1:0))
    refresh(true)
    resume()
  }
  $('loadAgain').onclick=()=>{
    if(!failed||!active())return
    stage=0;failed=false;detail='';part=0
    show();mount()
  }
  function reset(index,n=0){
    if(!guided())return
    ready()
    section=index;step=n;done=false
    practice=practiceCamera(index,n)
    refresh(true)
  }
  $('return').onclick=actions.shoot
  $('chapters').onchange=e=>reset(+e.target.value)
  $('previous').onclick=()=>reset(section,Math.max(0,step-(done?0:1)))
  function goStep(){
    if(!guided()||locked||waiting())return
    $('toast').hidden=true
    if(done){
      if(section===chapters.length-1)return actions.shoot()
      return reset(section+1)
    }
    const item=current()
    const result=doStep(practice,item)
    if(!result.ok)return reset(section,step)
    pauseFor(item.action,()=>{
      if(step===group().steps.length-1)done=true
      else step++
      refresh()
    })
  }
  $('go').onclick=goStep
  function matchesStep(a){
    const item=current(),expected=item.action||item.view
    if(a===expected)return true
    if(expected==='lift'||expected==='swap')return a==='glass'
    if(expected==='focus'&&item.view==='ground')return a==='ground'||a==='magnifier'
    if(expected==='align')return a==='advance'
    if(expected==='door')return a==='latch'||a==='hinge'
    return false
  }
  function selectView(view){
    if(!frame)return
    ready()
    tell()
    engage()
    mode=view;detailView='';suggestion=null
    // Tapping the selected preset also restores its angle and zoom.
    refresh(true)
  }
  for(const b of document.querySelectorAll('#parts [data-view]'))b.onclick=()=>selectView(b.dataset.view)
  // All controls use the same display camera. Its roll, settings and
  // release lock are independent of the phone camera and saved exposures.
  const presets={advance:'crank',reload:'crank',redWindow:'rear',multi:'crank',
    latch:'rear',door:'rear',unload:'rear',transfer:'rear',insertRoll:'rear',thread:'rear',align:'rear',
    hood:'hood',magnifier:'hood',sports:'hood',ground:'hood',toggleCable:'body',toggleFlash:'body'}
  const closeups={cock:'cock',fire:'release',trip:'release',speed:'exposure',aperture:'exposure',
    exposure:'exposure',mx:'exposure',focus:'wheel',ground:'ground',asa:'lock',unlock:'lock',
    safety:'lock',catch:'mount',lift:'mount',swap:'mount'}
  function aim(action){
    const detail=closeups[action]
    mode=presets[action]||(['release','cock'].includes(detail)?'crank':detail==='wheel'?'body':'glass')
    detailView=detail||''
    engage()
    refresh(true)
  }
  function resultText(action){
    switch(action){
      case 'speed':case 'aperture':return t(action)+' · '+reading(action,unit[action])
      case 'asa':return reading(action,unit.asa)
      case 'mx':return t('mxMode')+' · '+unit.mx
      case 'multi':return t(unit.mode==='roll'?'modeRoll':'modeMulti')
      case 'focus':return t(unit.focus?'atNear':'atInfinity')
      case 'cock':return t('aim')
      case 'fire':case 'trip':return t(action==='trip'?'direct':'bodyFire')+' · '+t('shot')
      case 'reload':case 'advance':return (unit.frame<=12?pad(unit.frame)+' / 12':t('end'))+' · '+
        t(!unit.crank&&unit.frame&&unit.frame<13?(unit.cocked?'fire':'cock'):advanceCommand()[1])
      case 'redWindow':return t(unit.redWindow?'redShown':'redCovered')
      case 'latch':return t(unit.doorOpen?'backOpen':unit.latchUnlocked?'backReady':'backLocked')
      case 'door':return t(unit.needsLock?'backShut':'backLocked')
      case 'unload':return t('unloaded')
      case 'transfer':return t('moved')
      case 'insertRoll':return t('inserted')
      case 'thread':return t('threaded')
      case 'align':return t('aligned')
      case 'hood':return t(unit.hood?'hoodOpened':'hoodClosed')
      case 'magnifier':return t(unit.magnified?'loupeOn':'loupeOff')
      case 'sports':return t(unit.sport?'sportsUp':'sportsDown')
      case 'unlock':return t(unit.unlocked?'boardFree':'boardLocked')
      case 'safety':return t('pinFree')
      case 'catch':return t(unit.catchOpen?'clipFree':'clipped')
      case 'lift':case 'swap':return unit.lens+' mm · '+t(unit.detached?'boardOut':'seated')
      case 'toggleFlash':return t(unit.flash?'flashOn':'flashOff')
      case 'toggleCable':return t(unit.cable?'cableOn':'cableOff')
      default:return ''
    }
  }
  function operate(action,value,fromSheet=false){
    if(action==='load')action=unit.backAction
    if(action==='spool')return tell(t('spoolPin'))
    if(action==='hinge'&&!unit.doorOpen)return tell(t('hingeName'))
    // Only the controls sheet can deliberately relock a closed back.
    // The broad leather panel stays passive, even with the catch released.
    if(action==='door'&&!unit.doorOpen&&!fromSheet)
      return tell(t(unit.needsLock?'backShut':unit.latchUnlocked?'backReady':'backLocked'))
    if(unit.doorOpen&&['hinge','latch'].includes(action))action='door'
    if(action==='advance'&&unit.backAction==='align')action='align'
    if(action==='hoodScrew')return tell(t('hoodScrew'))
    if(action==='counter')return tell(t('frameNo')+' · '+(unit.frame>12?t('end'):pad(unit.frame)+' / 12'))
    if(action==='exposure'){aim('exposure');return tell(t('zoomGlass'))}
    if(action==='ground'&&detailView==='ground'&&!fromSheet)return selectView('hood')
    if(action==='ground'&&unit.hood){aim('ground');return tell(t('inspect'))}
    if(action==='ground')action='hood'
    if(action==='cableFire')action='fire'
    // A blocked press identifies the missing step and offers it on the
    // large button. It never performs a prerequisite or fires by itself.
    const block=key=>{
      const next={
        windFirst:advanceCommand(),cockFirst:['cock','cock'],fireFirst:['fire','fire'],
        goRoll:['multi','single'],releaseCrank:['fire','releaseCrank'],
        toInfinity:['focus','focusFar'],toUnlock:['unlock','doUnlock'],
        hoodFirst:['hood','showHood'],sportFirst:['sports','sportsDown'],
        removeFlash:['toggleFlash','removeFlash'],end:['reload','new'],
        pushSafety:['safety','pushSafety'],openClip:['catch','openClip'],
        seatPair:['lift','seatPair'],closeClip:['catch','closeClip']
      }
      suggestion=next[key]||null
      tell(t(key));show()
    }
    if(unit.unlocked&&action==='latch')return block('toLock')
    if(action==='latch'&&unit.crank&&!unit.needsLock)return block('windFirst')
    if(unit.latchUnlocked&&(
      ['advance','fire','trip','reload','unlock'].includes(action)||
      (action==='multi'&&unit.crank)||
      (unit.doorOpen&&action in filmLabels&&action!=='multi'&&action!==unit.backAction)
    )){
      suggestion=backCommand()
      tell(t(suggestion[1]));return show()
    }
    if(!unit.crank&&unit.frame===13&&['advance','fire','trip','cock'].includes(action)){
      if(action!=='advance')return block('end')
      action='reload'
    }
    if(unit.unlocked&&['advance','fire','trip','focus','toggleFlash'].includes(action))return block('toLock')
    if(action==='unlock'){
      if(unit.crank)return block('windFirst')
      if(unit.focus)return block('toInfinity')
      if(unit.flash)return block('removeFlash')
      if(unit.detached)return block('seatPair')
      if(unit.catchOpen)return block('closeClip')
    }
    if(['safety','catch','lift','swap'].includes(action)&&!unit.unlocked)return block('toUnlock')
    if(action==='safety'&&unit.safety)return block('safetyDone')
    if(action==='catch'&&!unit.safety)return block('pushSafety')
    if(action==='catch'&&unit.detached)return block('seatPair')
    if(action==='lift'&&!unit.catchOpen)return block('openClip')
    if(action==='swap'&&!unit.detached)return block('liftPair')
    if(action==='magnifier'&&unit.sport)return block('sportFirst')
    if(action==='magnifier'&&!unit.hood)return block('hoodFirst')
    if(action==='cock'&&unit.cocked)return block('lensReady')
    if(action==='multi'&&unit.mode==='multi'&&unit.exposures&&!unit.locked&&unit.cocked)return block('fireFirst')
    // In ROLL, the lens-side release bypasses the transport interlock.
    // The next body press only frees the crank and cannot expose again.
    if(unit.exposures&&!unit.locked&&unit.mode==='roll'){
      if(action==='fire'){
        suggestion=null
        unit.act('fire')
        tell(t('unlockedCrank'))
        return show()
      }
      if(['advance','trip','cock'].includes(action))return block('releaseCrank')
    }
    if((action==='fire'||action==='trip')&&releaseBlock(unit,action))
      return block(unit.crank||!unit.frame||unit.locked&&unit.mode==='roll'?'windFirst':'cockFirst')
    if(action==='advance'&&!unit.crank&&unit.frame&&!unit.locked){
      if(unit.mode==='multi'&&unit.exposures)return block('goRoll')
      return block(unit.cocked?'fireFirst':'cockFirst')
    }
    if(action==='focus')value=unit.focus?0:.76
    if(action==='speed'||action==='aperture')value??=nextStop(action,unit)
    if(action==='multi'&&unit.doorOpen&&unit.mode==='multi')aim('door')
    else if(fromSheet||['lift','swap','toggleFlash','toggleCable'].includes(action))aim(action)
    if(action==='asa'&&value!==undefined){
      const list=values('asa',unit)
      if(!list.includes(value))return
      const turns=(list.indexOf(value)-list.indexOf(unit.asa)+list.length)%list.length
      for(let i=0;i<turns;i++)unit.act('asa')
    }else if(!unit.act(action,value).ok)return block('tipFinish')
    suggestion=null
    if(action==='swap'||action==='lift')mountStep=unit.detached?'detached':'seated'
    if(action==='catch')mountStep=unit.catchOpen?'':'clipped'
    if(action==='unlock')mountStep=''
    if(action==='hood'&&!unit.hood&&detailView==='ground'){
      detailView=''
      studio?.set(unit,mode,false,false)
    }
    engage()
    tell(resultText(action))
    pauseFor(action,null)
  }
  function tapPart(action){
    if(guided()){
      if(done)return
      if(matchesStep(action))return goStep()
      return actions.notice(t('selectPart')+' · '+t(current().label))
    }
    // A miss on a cover or body never invokes the selected view's action.
    if(!action)return tell(t('stillPart'))
    if(action==='glass'){
      if(unit.catchOpen)return operate(unit.detached?'swap':'lift')
      if(mode==='glass'&&!detailView)return operate('exposure')
      selectView('glass')
      return tell(t('zoomGlass'))
    }
    operate(action)
  }
  $('partList').onclick=()=>{
    if(!frame||locked||guided())return
    controlsSheet($('controlsSheet'),unit,advanceCommand(),backCommand()[1],(action,value)=>{
      actions.close()
      operate(action,value,true)
    })
    actions.open('controlsSheet',t('parts'))
  }
  $('modelAction').onclick=()=>{
    if(locked||!frame||guided())return
    const action=command()[0]
    const reframe=action==='advance'&&mode==='rear'||unit.latchUnlocked&&mode!=='rear'
    operate(action,undefined,!!suggestion||reframe)
  }
  return {
    enter,translate(){tell();show()},
    exit(){actions.sound.stop();ready();tab='';suspend()},
    resume,suspend,
    resize(){studio?.resize()}
  }
}
