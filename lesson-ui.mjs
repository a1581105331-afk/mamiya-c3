import {chapters,doStep,practiceCamera,partName,booklet} from './lessons.mjs'

const $=s=>document.querySelector(s)
const fmt=n=>String(n).padStart(2,'0')

// One practice body and progress cursor. It never owns the roll, light table,
// or the user's exposure controls. Back reconstructs the previous mechanism
// state by replaying the booklet actions, including the spare shutter.
export function fieldGuide(hooks){
 let index=0,cursor=0,active=false,auto=false,busy=false,finished=false
 let camera,timeout,stamp=0
 const chapter=()=>chapters[index],here=()=>chapter().steps[cursor]
 const dialog=$('#syllabus'),play=$('#autoLesson'),go=$('#lessonGo')
 function schedule(fn,delay){
   clearTimeout(timeout)
   const expected=stamp
   timeout=setTimeout(()=>{if(active&&stamp===expected)fn()},delay)
 }
 function playback(value){
   auto=value
   play.setAttribute('aria-pressed',auto)
   play.setAttribute('aria-label',play.title=auto?'暂停演示':'连续演示')
   if(!busy){
     clearTimeout(timeout)
     if(auto&&!finished)schedule(proceed,Math.min(5150,Math.max(2600,here().copy.length*90)))
   }
 }
 function progress(){
   const c=chapter(),s=here()
   const n=cursor+1
   $('#chapters span').textContent=fmt(index+1)+'　'+c.name
   $('#lessonCount').textContent=fmt(n)+' / '+fmt(c.steps.length)
   $('#lessonTrack i').style.width=n/c.steps.length*100+'%'
   $('#lessonPart').textContent=finished?'MAMIYA C3   /   完成':partName(s.id)
   $('#lessonTitle').textContent=finished?c.name+'完成':s.title
   $('#lessonCopy').textContent=finished?s.after:s.copy
   $('#lessonResult').textContent=busy?(s.action==='fire'?'练习正片 · 不计入实拍胶卷':'正在演示 · '+s.label):
      finished?'练习进度与实拍胶卷分开保存。':''
   const source=$('#lessonRef')
   source.textContent='原版手册 · 第 '+s.page+' 页 ↗'
   source.href=booklet+'#page='+(s.page+2)
   go.querySelector('span').textContent=finished?
    (index===chapters.length-1?'拍摄 E100':'下一章 · '+chapters[index+1].name):s.label
   go.disabled=busy
   $('#lessonBack').disabled=!finished&&!index&&!cursor
   $('#lessonPin span').textContent=s.id||''
   $('#lessonPin').setAttribute('aria-label',s.label)
   $('#lessonPin').hidden=true
   $('#demoPhoto').hidden=!busy||s.action!=='fire'
   play.hidden=finished
   $('#lesson').dataset.step=c.key+'-'+n
   $('#lesson').classList.toggle('finished',finished)
 }
 function position(){
   const s=here()
   hooks.show(camera,s)
   progress()
   playback(auto)
 }
 function reset(target=0,at=0,animate=false){
   stamp++
   clearTimeout(timeout)
   busy=false
   finished=false
   index=target
   cursor=at
   auto=animate
   camera=practiceCamera(index,cursor)
   active=true
   hooks.adopt(camera)
   position()
 }
 function proceed(){
   if(!active||busy||dialog.open)return
   if(finished){
     if(index<chapters.length-1)return reset(index+1)
     return hooks.shoot()
   }
   if(document.hidden||document.querySelector('dialog[open]'))return playback(false)
   const step=here()
   if(step.action==='fire'&&!hooks.preview(camera,$('#demoPhoto'))){
     playback(false)
     $('#lessonResult').textContent='练习场景正在加载，请稍后再试。'
     return
   }
   const result=doStep(camera,step)
   if(!result.ok){
     playback(false)
     $('#lessonResult').textContent=result.message
     return
   }
   const delay=hooks.animate(camera,step)
   if(!step.action)return next()
   busy=true
   progress()
   schedule(next,delay+(step.action==='fire'?2200:auto?660:190))
 }
 function next(){
   busy=false
   if(cursor+1<chapter().steps.length){
     cursor++
     position()
   }else{
     finished=true
     playback(false)
     progress()
   }
 }
 function leave(){
   stamp++
   active=false
   clearTimeout(timeout)
   playback(false)
   $('#lessonPin').hidden=true
   $('#lesson').hidden=true
 }
 function enter(key,animate=false){
   const target=chapters.findIndex(c=>c.key===key)
   $('#lesson').hidden=false
   if(target<0&&camera&&!busy&&finished){
     active=true
     hooks.adopt(camera)
     position()
     return
   }
   reset(target<0?index:target,target<0?Math.min(cursor+(busy?1:0),chapter().steps.length-1):0,animate)
 }
 $('#lessonBack').onclick=()=>{
   if(busy||finished)return reset(index,cursor)
   if(cursor>0)return reset(index,cursor-1)
   if(index>0)reset(index-1,chapters[index-1].steps.length-1)
 }
 for(const el of [go,$('#lessonPin')])el.onclick=()=>{playback(false);proceed()}
 play.onclick=()=>playback(!auto)
 $('#chapters').onclick=()=>{
   playback(false)
   for(const b of $('#chapterList').children)b.setAttribute('aria-current',+b.dataset.chapter===index?'step':'false')
   dialog.showModal()
 }
 for(const [i,c] of chapters.entries()){
   const b=document.createElement('button')
   b.dataset.chapter=String(i)
   b.innerHTML='<i>'+fmt(i+1)+'</i><span><b>'+c.name+'</b><small>'+c.summary+'</small></span><svg><use href="#i-left"/></svg>'
   b.onclick=()=>{dialog.close();reset(i)}
   $('#chapterList').append(b)
 }
 $('#readTips').onclick=()=>{dialog.close();$('#guide').showModal()}
 document.addEventListener('visibilitychange',()=>{if(active&&document.hidden)playback(false)})
 return {enter,leave,pause(){playback(false)},get pin(){return active&&!busy&&!finished?here().id:0},get step(){return active?here():null}}
}

