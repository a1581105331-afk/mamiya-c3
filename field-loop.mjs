// Only run the animated subject while someone is composing a shot.
// Inactive tabs, dialogs, reduced motion and a closed finder do no work.
export function movingField(state,allowed,paint){
 const live=new Set(['lake','harbour','pond','night','meadow'])
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const fast=matchMedia('(hover:hover) and (pointer:fine)')
 let timer=0,last=0,activity=0,hold=0
 const active=()=>!reduce.matches&&!document.hidden&&performance.now()-activity<25000&&
     !document.querySelector('dialog[open]')&&live.has(state.scene)&&allowed()
 function draw(){
   timer=0
   if(!active()){last=0;return}
   const now=performance.now()
   if(now>hold){
     const dt=!last?0:Math.min(150,now-last)
     state.moment=(state.moment||0)+dt/1000
     paint()
   }
   last=now
   const interval=state.scene==='meadow'?(fast.matches?62:80):(fast.matches?85:115)
   timer=setTimeout(request,Math.max(0,interval-11-(performance.now()-now)))
 }
 function request(){timer=requestAnimationFrame(draw)}
 function wake(){
   activity=performance.now()
   if(!timer&&active())request()
 }
 function capture(){
   hold=performance.now()+620
 }
 for(const ev of ['pointerdown','pointerup','keydown','change','focus','visibilitychange','close']){
   document.addEventListener(ev,wake,true)
 }
 reduce.addEventListener('change',wake)
 return {wake,capture}
}
