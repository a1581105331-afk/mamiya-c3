import {speeds,stops,asaValues} from '../../src/camera/mechanics.mjs'
import {t} from './words.mjs'

// Indexed stops only. Bulb requires a separate press-and-hold gesture.
const timed=speeds.slice(1)
export const values=(key,unit)=>key==='speed'?timed:key==='asa'?asaValues:stops(unit.lens)
export const reading=(key,v)=>key==='aperture'?'ƒ/'+v:key==='speed'?(v===1?'1 s':'1/'+v+' s'):'ASA '+v
export const nextStop=(key,unit)=>{
  const list=values(key,unit)
  return list[(list.indexOf(unit[key])+1)%list.length]
}

// An alternate path to the same mechanism, including all its interlocks.
// Native selects expose each stop without having to enlarge the barrel.
export function controlsSheet(el,unit,advance,backLabel,run){
  el.replaceChildren()
  let group
  function section(title){
    const h=document.createElement('h3')
    h.textContent=t(title);group=document.createElement('div');group.className='group'
    el.append(h,group)
  }
  function action(key,caption,pressed){
    const b=document.createElement('button')
    b.dataset.part=key
    b.textContent=t(caption)
    if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed))
    b.onclick=()=>run(key)
    group.appendChild(b)
  }
  function dial(key){
    const label=document.createElement('label'),select=document.createElement('select'),v=document.createElement('strong')
    const title=key==='asa'?'ASA':t(key)
    select.setAttribute('aria-label',title);select.dataset.part=key
    for(const n of values(key,unit))select.add(new Option(reading(key,n),n))
    select.value=String(unit[key])
    v.textContent=key==='asa'?unit.asa:reading(key,unit[key])
    label.append(title,v,select)
    select.onchange=()=>run(key,+select.value)
    group.appendChild(label)
  }
  section('handling')
  dial('aperture');dial('speed')
  action(advance[0],advance[1])
  action('cock',unit.cocked?'aim':'cock',unit.cocked)
  action('fire','bodyFire')
  action('trip','direct')
  section('viewing')
  action('hood',unit.hood?'foldHood':'showHood',unit.hood)
  action('magnifier',unit.magnified?'lower':'raise',unit.magnified)
  action('sports',unit.sport?'sportsDown':'sportsUp',unit.sport)
  action('focus',unit.focus?'focusFar':'focusNear')
  action('ground','inspect')
  action('exposure','zoomRings')
  section('filmBack')
  action('load',backLabel)
  if(unit.latchUnlocked&&!unit.doorOpen&&!unit.needsLock)action('door','secureBack')
  action('redWindow',unit.redWindow?'redClose':'redOpen',unit.redWindow)
  action('multi',unit.mode==='roll'?'multi':'single',unit.mode==='multi')
  dial('asa')
  section('board')
  action('unlock',unit.unlocked?'doLock':'doUnlock',unit.unlocked)
  action('safety',unit.safety?'safetyDone':'pushSafety',unit.safety)
  action('catch',unit.catchOpen?'closeClip':'openClip',unit.catchOpen)
  action('lift',unit.detached?'seatPair':'liftPair',unit.detached)
  if(unit.detached)action('swap',t('changePair')+' '+(unit.lens===80?105:80)+' mm')
  action('toggleFlash',unit.flash?'removeFlash':'plugFlash',unit.flash)
  action('toggleCable',unit.cable?'removeCable':'plugCable',unit.cable)
  action('mx',t('mxMode')+' · '+unit.mx)
}
