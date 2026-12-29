import {zipSync,strToU8} from 'three/addons/libs/fflate.module.js'
import {tr} from '../i18n/i18n.mjs'
import {pad,evText} from './e100.mjs'
const $=s=>document.querySelector(s)
const fullName=shot=>shot.name+'.jpg'
function textOf(shot){
 return shot.info+(shot.count>1?' ×'+shot.count:'')
}
const distance=d=>d===Infinity?'∞':(d/1000).toFixed(d<10000?2:1)+' m'

// One full-size canvas is enough for intentional multiple exposures.
// Retain JPEGs and smaller proof prints on the light table.
export function keepSlide(photos,shot){
 const {canvas}=shot
 shot.src=canvas.toDataURL('image/jpeg',.976)
 const proof=document.createElement('canvas')
 proof.width=proof.height=500
 const g=proof.getContext('2d')
 g.imageSmoothingQuality='high';g.drawImage(canvas,0,0,500,500)
 shot.proof=proof
 shot.small=proof.toDataURL('image/jpeg',.94)
 for(const item of photos.values())if(item.canvas){
   item.canvas.width=item.canvas.height=1
   item.canvas=null
 }
}

function sheet(items,roll){
 const c=document.createElement('canvas')
 c.width=2256;c.height=2020
 const g=c.getContext('2d')
 const text=(label,x,y,size,colour='#e7b25d')=>{
   g.fillStyle=colour;g.font=size+'px Menlo, monospace';g.fillText(label,x,y)
 }
 g.fillStyle='#121212';g.fillRect(0,0,c.width,c.height)
 text('MAMIYA C3',72,86,45,'#efede6')
 text('KODAK EKTACHROME  E100',430,85,33)
 text('120    6 × 6    ROLL '+pad(roll),1756,84,28,'#d3d3cf')
 g.strokeStyle='#373735';g.beginPath();g.moveTo(72,121);g.lineTo(2184,121);g.stroke()
 for(let i=0;i<12;i++){
   const x=72+(i%4)*537,y=160+Math.floor(i/4)*604
   const shot=items.find(s=>s.frame===i+1)
   g.fillStyle='#090909';g.fillRect(x,y,500,500)
   if(shot)g.drawImage(shot.proof,x,y,500,500)
   else{g.strokeStyle='#393633';g.strokeRect(x+1,y+1,498,498)}
   text(pad(i+1)+'  ▸',x,y+536,24)
   if(shot){
     text(textOf(shot),x+103,y+536,19,'#e8e7e4')
     text('EV '+shot.ev.toFixed(1)+'    '+evText(shot.delta)+'    '+distance(shot.distance),x+103,y+568,18,'#aeadac')
   }
 }
 const src=c.toDataURL('image/jpeg',.96)
 c.width=c.height=1
 return src
}
const bytes=url=>Uint8Array.from(atob(url.split(',')[1]),v=>v.charCodeAt(0))
function download(href,name){
 const a=document.createElement('a')
 a.href=href;a.download=name
 a.click()
}

function bundle(frames,roll,cover){
 const data={}
 const rows=[tr('卷号,格号,场景,机身,胶卷,ISO,镜组 mm,光圈,曝光时长 s,对焦距离 m,测光方式,测光 EV,相对测光 EV,皮腔损失 EV,电子闪光,曝光次数')]
 for(const item of frames){
   data[fullName(item)]=bytes(item.src)
   rows.push([roll,item.frame,tr(item.at),'Mamiya C3','Ektachrome E100',100,item.lens,item.aperture,
     Number(item.seconds.toPrecision(6)),item.distance===Infinity?'∞':(item.distance/1000).toFixed(3),
     tr(item.metering),item.ev.toFixed(2),item.delta.toFixed(2),item.loss.toFixed(2),tr(item.flash?'有':'无'),item.count].join(','))
 }
 data['C3-R'+pad(roll)+'-contact.jpg']=bytes(cover)
 data['exposures.csv']=strToU8('\uFEFF'+rows.join('\r\n'))
 const blob=new Blob([zipSync(data,{level:0})],{type:'application/zip'})
 const url=URL.createObjectURL(blob)
 download(url,'C3-E100-R'+pad(roll)+'.zip')
 setTimeout(()=>URL.revokeObjectURL(url),45000)
}
function inspect(frames,index){
 const slide=$('#slide'),prev=$('#backOne'),next=$('#forwardOne')
 const image=$('#positive'),pane=$('#slideImage')
 const big=on=>{
   pane.classList.toggle('large',on)
   pane.setAttribute('aria-label',on?'缩小正片':'放大正片')
   const gate=$('#projector')
   if(on){
     gate.scrollLeft=(image.width-gate.clientWidth)/2
     gate.scrollTop=(image.height-gate.clientHeight)/2
   }else gate.scrollTo(0,0)
 }
 const change=n=>{
   if(n<0||n>=frames.length)return
   index=n
   const shot=frames[index]
   big(false)
   $('#slideTitle').textContent='E100　/　'+shot.at
   image.src=shot.src
   image.alt=shot.at+' 第 '+shot.frame+' 格'
   $('#slideNum').textContent='R'+pad(shot.roll)+'　'+pad(shot.frame)+' / 12'
   $('#shotData').textContent=textOf(shot)+' · '+distance(shot.distance)
   $('#shotMeter').textContent=shot.metering+' EV '+shot.ev.toFixed(1)+'　'+evText(shot.delta)+
     (shot.loss>.08?'　皮腔补偿 '+evText(shot.loss):'')+
     (shot.flash?'　X 同步':'')+(shot.seconds>10?'　长曝按线性估算':'')
   $('#saveSlide').href=shot.src
   $('#saveSlide').download=fullName(shot)
   prev.disabled=index===0
   next.disabled=index===frames.length-1
 }
 prev.onclick=()=>change(index-1)
 next.onclick=()=>change(index+1)
 pane.onclick=()=>big(!pane.classList.contains('large'))
 slide.onkeydown=e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();change(index+(e.key==='ArrowRight'?1:-1))
   }
 }
 slide.onclose=()=>{big(false);image.removeAttribute('src')}
 change(index)
 slide.showModal()
}
export function lightTable(items,current,another,complete){
 const gallery=$('#gallery'),holder=$('#rolls'),buttons=$('#sheets')
 const menu=$('#rollSelect')
 const groups=[...new Set(items.map(i=>i.roll))].sort((a,b)=>b-a)
 menu.hidden=!groups.length
 menu.replaceChildren(...groups.map(n=>new Option('第 '+pad(n)+' 卷',n)))
 $('#anotherRoll').hidden=!complete
 $('#anotherRoll').onclick=()=>{gallery.close();another()}
 function refresh(){
   const roll=+menu.value
   buttons.replaceChildren()
   holder.replaceChildren()
   const frames=items.filter(i=>i.roll===roll).sort((a,b)=>a.frame-b.frame)
   if(!frames.length){
     const p=document.createElement('p')
     p.textContent='先调焦和测光，再上弦、按快门。第一张正片会出现在这里。'
     holder.append(p);return
   }
   const print=document.createElement('button')
   print.textContent='保存印样 ↓'
   const all=document.createElement('button')
   all.textContent='下载本卷 ↓'
   buttons.append(print,all)
   let cover
   print.onclick=()=>download(cover??=sheet(frames,roll),'C3-R'+pad(roll)+'-contact.jpg')
   all.onclick=()=>bundle(frames,roll,cover??=sheet(frames,roll))
   for(const [index,shot] of frames.entries()){
     const figure=document.createElement('figure')
     const button=document.createElement('button')
     button.setAttribute('aria-label','放大第 '+shot.frame+' 格')
     button.onclick=()=>inspect(frames,index)
     const img=new Image()
     img.src=frames.length<3?shot.src:shot.small
     img.alt=shot.at+' 第 '+shot.frame+' 格'
     const top=document.createElement('div')
     top.className='edge'
     const mark=document.createElement('b')
     mark.textContent='E100　'+pad(shot.frame)
     const stamp=document.createElement('span')
     stamp.textContent=evText(shot.delta)
     const focus=document.createElement('span')
     focus.className='atDistance';focus.textContent=distance(shot.distance)
     top.append(mark,focus,stamp)
     button.title=shot.at+' · '+textOf(shot)+' · '+distance(shot.distance)
     const caption=document.createElement('figcaption')
     caption.textContent=textOf(shot)
     const place=document.createElement('div')
     place.textContent=shot.at
     const link=document.createElement('a')
     link.href=shot.src;link.download=fullName(shot);link.textContent='保存 ↓'
     link.setAttribute('aria-label','保存第 '+shot.frame+' 格')
     place.append(link)
     button.append(img)
     figure.append(top,button,caption,place)
     holder.append(figure)
   }
   gallery.scrollTop=0
 }
 if(groups.includes(current))menu.value=String(current)
 menu.onchange=refresh
 gallery.onclose=()=>{holder.replaceChildren();buttons.replaceChildren();menu.onchange=null}
 refresh()
 if(!gallery.open)gallery.showModal()
}
