// Finder shortcuts follow the same CameraC3 interlocks as the moving parts.
// The model itself still supports mechanical study of the release linkage.
import {meter,evText,speedText,focusAt,clamp} from './e100.mjs'
import {drawMM} from '../camera/dimensions.mjs'
import {subjectDistance} from '../optics/focus.mjs'
import {stops} from '../camera/mechanics.mjs'

export const subject={street:4180,pond:32100,arcade:9850,night:Infinity,lake:Infinity,meadow:620,harbour:23000,still:1220,photo:1104}
export function startFocus(state){
 return focusAt(state.lens,subject[state.scene]||Infinity)
}
export function finishAdvance(state){
 let result
 for(let i=0;i<4;i++){
   result=state.act('advance')
   if(!result.ok||state.crank===0)break
 }
 return result
}
export function switchPair(s,mm){
 if(s.lens===mm)return {ok:true}
 if(s.unlocked||s.detached||s.catchOpen)return {ok:false,message:'请先在机身上完成换镜'}
 if(s.exposures&&!s.locked&&s.mode==='roll')return {ok:false,message:'先按机身快门解除过片锁'}
 if(s.flash)return {ok:false,message:'请先从机身上拆下闪光同步线'}
 if(s.cap)return {ok:false,message:'请先取下镜头盖'}
 if(s.crank)return {ok:false,message:'请先折回摇柄'}
 const original={aperture:s.aperture,speed:s.speed,distance:subjectDistance(s.lens,drawMM(s.focus,s.lens))}
 // Simulate an assistant changing the entire board including its shutter.
 for(const action of ['focus','unlock','safety','catch','lift','swap','catch','unlock']){
   const r=s.act(action,0)
   if(!r.ok)return r
 }
 const aperture=Math.max(original.aperture,stops(s.lens)[0])
 s.act('aperture',aperture)
 s.act('speed',original.speed)
 if(s.cap)s.act('cap')
 s.act('focus',focusAt(s.lens,original.distance))
 return {ok:true,message:mm+' mm 镜组已锁紧'+(aperture!==original.aperture?' · 最大光圈 ƒ/3.5':'')}
}
const $=s=>document.querySelector(s)
export function buildMeter(){
 const strip=$('#meterRuler')
 for(let i=-12;i<=12;i++){
   const tick=document.createElement('i')
   if(i%4===0)tick.textContent=(i>0?'+':'')+String(i/4).replace('-', '−')
   strip.append(tick)
 }
}
export function updateMeter(s,reading,holding){
 const m=meter(s,reading)
 const {delta,best}=m
 const easy=!s.flash&&s.scene!=='photo'&&s.probe&&!s.magnified
 const spot=!!(easy&&s.spot)
 const area=$('#spot'),method=$('#meterMode')
 method.disabled=!easy
 method.textContent=easy?(spot?'点测光':'平均测光'):'环境光'
 method.setAttribute('aria-pressed',String(spot))
 area.hidden=!spot
 if(spot){area.style.left=100*s.spot.x+'%';area.style.top=100*s.spot.y+'%'}
 const b=s.speed==='B'&&!holding
 $('#reading').textContent='EV '+m.reading.toFixed(1)
 $('#deviation').textContent=(b?'按 1 秒预览':Math.abs(delta)<.4?'接近标准':delta<0?'欠曝':'过曝')+'  '+evText(delta)
 const style=$('#meter').style
 style.setProperty('--pin',100*(clamp(delta,-3,3)+3)/6+'%')
 style.setProperty('--tone',Math.abs(delta)<.4?'#c4e7bf':Math.abs(delta)<1.6?'#f2c980':'#ff905d')
 const value=m.bulbTime
 $('#advice').textContent=s.speed==='B'?'建议按住 '+(value<.01?'< 0.01':value.toFixed(2))+' 秒':
   '建议  ƒ/'+best.aperture+'  ·  '+speedText(best.speed)
 $('#condition').textContent=spot?'点表头恢复平均':m.loss>=.09?'已含皮腔 '+evText(m.loss):easy?'轻点画面测光':'ISO 100'
 $('#meter').title='外置测光表 · '+s.light.name+' · ISO 100'+(s.flash?' · 仅环境光':'')+' · 皮腔补偿 '+evText(m.loss)
 return m
}

