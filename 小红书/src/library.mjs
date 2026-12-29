import {t,code} from './words.mjs'
import {pad,speedText,evText} from '../../src/film/e100.mjs'
import {saveImage} from './host.mjs'
import {surface} from './film.mjs'
import {compareButton} from './compare.mjs'

const $=q=>document.getElementById(q)
const set=(id,value)=>$(id).textContent=value
const details=frame=>frame.lens+' mm   '+(frame.quick?'E100':'ƒ/'+frame.aperture+'   '+speedText(frame.speed))
const rollName=n=>[t('roll'),pad(n),code()==='zh'?'卷':''].join(' ').trim()

async function contact(frames,index){
  const g=surface(1,false),canvas=g.canvas
  canvas.width=1350;canvas.height=1860
  g.fillStyle='#101012';g.fillRect(0,0,1350,1860)
  function mark(text,x,y,size,color='#f2bc72'){
    g.font=size+'px monospace';g.fillStyle=color;g.fillText(text,x,y)
  }
  mark('Mamiya C3',51,68,36,'#efefec')
  mark('KODAK EKTACHROME E100',431,67,25)
  mark('120  /  ROLL '+pad(index+1),1055,67,23,'#dedee0')
  for(let k=0;k<12;k++){
    const x=51+(k%3)*423,y=109+Math.floor(k/3)*431
    const shot=frames[k]
    g.fillStyle='#08080a';g.fillRect(x,y,401,376)
    if(shot){
      const image=new Image()
      await new Promise((yes,no)=>{image.onload=yes;image.onerror=no;image.src=shot.src})
      g.drawImage(image,x+12,y,376,376)
      image.removeAttribute('src')
      mark(details(shot),x+73,y+406,19,'#f0efec')
    }
    mark(pad(k+1),x+12,y+406,20)
  }
  const src=canvas.toDataURL('image/jpeg',.94)
  canvas.width=canvas.height=1
  return src
}

export function library(rolls,actions){
  let index=0,pos=0,cover=null,saving=false,sheetView=false
  const overlay=$('overlay'),library=$('library'),reader=$('reader')
  const frames=()=>rolls[index]
  const reference=$('original'),hold=$('compareSlide')
  const release=compareButton(hold,held=>{reference.hidden=!held})
  let url=null,generation=0
  function resetComparison(){
    generation++
    release()
    hold.hidden=reference.hidden=true
    reference.removeAttribute('src')
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  async function compare(shot,id){
    try{
      const photo=await shot.original
      if(!photo||id!==generation)return
      reference.src=typeof photo==='string'?photo:(url=URL.createObjectURL(photo))
      await reference.decode()
      if(id===generation&&reference.naturalWidth===shot.side)hold.hidden=false
    }catch{if(id===generation)resetComparison()}
  }
  function strip(which){
    resetComparison()
    index=which
    cover=null
    const list=$('strip')
    list.textContent=''
    for(let k=0;k<12;k++){
      const photo=frames()[k],item=document.createElement('button')
      const pic=document.createElement(photo?'img':'i')
      if(photo){pic.src=photo.small;pic.alt='E100 '+pad(k+1);item.onclick=()=>read(k)}
      else item.disabled=true
      const tag=document.createElement('span');tag.textContent=pad(k+1)
      if(photo){
        const meta=document.createElement('small')
        meta.textContent=photo.quick?t('quick'):evText(photo.delta)
        tag.appendChild(meta)
      }
      item.append(pic,tag)
      list.appendChild(item)
    }
    $('contact').disabled=!frames().length
    $('loadRoll').hidden=!actions.ended()||which!==rolls.length-1
    const select=$('rollSelect')
    select.textContent=''
    rolls.forEach((_,i)=>select.add(new Option(rollName(i+1),i)))
    select.value=String(index)
    $('rollChoice').hidden=rolls.length<2
    set('rollTitle',rollName(index+1)+'  ⌄')
    actions.open('library',t('album')+'   '+pad(index+1))
  }
  function read(which,contactSheet=false){
    if(!contactSheet&&!frames()[which])return
    sheetView=contactSheet
    if(!sheetView)pos=which
    const shot=frames()[pos]
    $('zoomBox').classList.remove('zoom')
    $('zoomBox').scrollTop=$('zoomBox').scrollLeft=0
    $('positive').src=sheetView?cover:shot.src
    resetComparison()
    if(!sheetView)compare(shot,generation)
    $('prev').disabled=sheetView||pos===0
    $('next').disabled=sheetView||pos===frames().length-1
    const suffix=sheetView?pad(frames().length)+' / 12':pad(pos+1)+' / 12'
    set('exif',sheetView?'EKTACHROME E100\n'+rollName(index+1):details(shot)+'\n'+
      (shot.quick?t('quick'):t(shot.spot?'spot':'average')+'  '+evText(shot.delta))+'  ·  '+shot.side+' × '+shot.side)
    actions.open('reader',(sheetView?t('cover'):'E100')+'    '+suffix)
  }
  async function store(){
    if(saving||overlay.hidden||reader.hidden)return
    try{
      saving=$('save').disabled=true
      const res=await saveImage(sheetView?cover:frames()[pos].src)
      actions.notice(res)
    }finally{saving=$('save').disabled=false}
  }
  $('save').onclick=store
  $('contact').onclick=async()=>{
    const wanted=index
    $('contact').disabled=true
    try{
      const result=cover||await contact(frames(),index)
      if(!overlay.hidden&&!library.hidden&&index===wanted){cover=result;read(0,true)}
    }catch{actions.notice('saveFailed')}
    finally{$('contact').disabled=false}
  }
  $('prev').onclick=()=>{if(!sheetView)read(pos-1)}
  $('next').onclick=()=>{if(!sheetView)read(pos+1)}
  $('leave').onclick=()=>strip(index)
  $('positive').onclick=()=>{
    const el=$('zoomBox')
    if(el.classList.toggle('zoom')){
      el.scrollTop=(el.scrollHeight-el.clientHeight)/2
      el.scrollLeft=(el.scrollWidth-el.clientWidth)/2
    }
  }
  $('loadRoll').onclick=()=>{actions.close();actions.newRoll()}
  $('rollSelect').onchange=e=>strip(+e.target.value)
  return {
    open(){strip(rolls.length-1)},
    clear(){resetComparison();cover=null;$('positive').removeAttribute('src');$('strip').textContent=''}
  }
}
