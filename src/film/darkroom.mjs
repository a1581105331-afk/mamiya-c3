// Keep the scene and the film separate. Time is stable while the user
// changes lenses, reframes, meters or brackets the same subject.
import {locations,illumination,randomRoll} from './e100.mjs'
import samples from '../../assets/field/scenes.webp'
const $=s=>document.querySelector(s)
const notes={
 street:'试着把黄色车漆和橱窗都留在画面里，观察明暗层次。',
 meadow:'近处有风。试试大光圈移焦，再减慢快门看花瓣的轨迹。',
 lake:'快门越慢，水纹越柔和。留意天空的亮度。',
 harbour:'试试让船身保留细节，同时观察阴影的变化。',
 pond:'长焦镜组能收紧构图，拍一扇窗和它的倒影。',
 arcade:'天窗和门厅的光比很大，试试保留高光细节。',
 night:'蓝调时刻的光线较暗，试试低速快门。',
 still:'对准桌上的小羊，再把焦点移到后方的彩色线团。',
 photo:'照片以单个平面呈现。只在当前页面处理，关闭后清除。'
}
export function shootingLab(state,onChange){
  const d=$('#darkroom'),file=$('#photoFile'),help=$('#sourceHelp p')
  const lightFor=key=>illumination(state.rollSeed,key,state.times[key]||0)
  const tiles=new Map()
  const strip=new Image()
  function reflect(){
    const {scene,light}=state
    $('#sceneButton span').textContent=locations[scene]+' · '+light.name
    if(!d.open)return
    $('#fieldTime').textContent=locations[scene]+' · '+light.name+'　·　ISO 100'
    $('#nextLight').hidden=!['meadow','lake','harbour'].includes(scene)
    $('#nextLight').textContent='换到'+['夕照','晴日','日出','曙光'][light.i]
    for(const [name,button] of tiles){
      button.setAttribute('aria-pressed',name===scene)
      const canvas=button.querySelector('canvas')
      const g=canvas.getContext('2d')
      if(name==='photo'){
        button.querySelector('svg').style.display=state.userPhoto?'none':''
        button.querySelector('span').textContent=state.userPhoto?'我的照片':'导入照片'
        if(state.userPhoto){
          const img=state.userPhoto,w=img.width,h=img.height,z=Math.min(w,h)
          g.drawImage(img,(w-z)/2,(h-z)/2,z,z,0,0,240,240)
        }
      }else if(strip.naturalWidth){
        const idx=lightFor(name).i+(name==='meadow'?7:0)
        g.drawImage(strip,idx*240,0,240,240,0,0,240,240)
      }
    }
    $('#replacePhoto').hidden=!state.userPhoto
    help.textContent=notes[scene]
  }
  strip.onload=reflect
  function choose(value,change='scene'){
    state.moment=0
    $('#note').hidden=true
    state.scene=value
    state.light=lightFor(value)
    reflect()
    onChange(change)
  }
  state.scene='street'
  function newRoll(seed=randomRoll()){
    state.rollSeed=seed
    state.moment=0
    state.probe=null;state.spot=null
    state.times={}
    state.light=lightFor(state.scene)
    reflect()
  }
  for(const [value,name] of Object.entries(locations)){
    const b=document.createElement('button')
    b.dataset.scene=value
    b.innerHTML='<canvas width="240" height="240"></canvas>'+(value==='photo'?'<svg><use href="#i-plus"/></svg>':'')+'<span>'+name+'</span>'
    $('#scenes').append(b)
    tiles.set(value,b)
    b.onclick=()=>{
      if(value==='photo'&&!state.userPhoto)return file.click()
      if(state.scene!==value)choose(value)
    }
  }
  $('#nextLight').onclick=()=>{
    const key=state.scene==='meadow'?'lake':state.scene
    state.times[key]=(state.times[key]||0)+1
    if(key==='lake')state.times.meadow=state.times.lake
    choose(state.scene,'time')
  }
  $('#replacePhoto').onclick=()=>file.click()
  file.onchange=async()=>{
    const f=file.files[0]
    if(!f)return
    const url=URL.createObjectURL(f)
    try{
      const image=new Image()
      image.src=url
      await image.decode()
      const source=document.createElement('canvas')
      const scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight))
      source.width=Math.max(1,Math.round(image.naturalWidth*scale))
      source.height=Math.max(1,Math.round(image.naturalHeight*scale))
      source.getContext('2d').drawImage(image,0,0,source.width,source.height)
      state.userPhoto=source
      choose('photo')
    }catch{help.textContent='此浏览器无法读取这张照片，请选择 JPEG 或 PNG。'}
    finally{URL.revokeObjectURL(url);file.value=''}
  }
  $('#sceneButton').onclick=()=>{if(!strip.src)strip.src=samples;d.showModal();reflect()}
  newRoll()
  return {choose,newRoll}
}

