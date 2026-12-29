import {projectDyes,toneTable} from '../film/positive.mjs'
import {opticalPitch} from '../camera/dimensions.mjs'
import {illumination,meter,channel,clamp} from '../film/e100.mjs'
import {asset,outdoor,fieldImages} from './field-source.mjs'
import {fieldRender} from './field-camera.mjs'

const cache=new WeakMap()
export const screenStamp=canvas=>cache.get(canvas)
const sheet=(w,h=w)=>{
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
export function sceneReady(state){
 return !outdoor(state)?!!state.userPhoto:!!fieldImages(state)
}
export async function prepareScreen(state){
 state.scene??='lake'
 state.light??=illumination(1230,state.scene)
 if(outdoor(state)){
   const layer=asset(state.light.i)
   await layer.image.decode()
   layer.ready=true
 }
}
function mip(plate,i) {
  const levels=plate.levels
  while(levels.length<=i) {
    const source=levels[levels.length-1]
    const half=sheet(Math.ceil(source.width/2),Math.ceil(source.height/2))
    const c=half.getContext('2d')
    c.drawImage(source,0,0,half.width,half.height)
    levels.push(half)
  }
  return levels[i]
}

// A photo remains a flat subject at one metre. Keep its own pyramid so a
// new selection immediately invalidates the finder even at the same size.
const photos=new WeakMap()
let serial=0
function photoPlane(c){
  if(!c?.width||!c.height)return null
  if(!photos.has(c))photos.set(c,{levels:[c],id:++serial})
  return photos.get(c)
}
function drawPhoto(g,photo,size,view,scale,offset,lens,extension,stop,flash){
  const image=photo.levels[0]
  g.fillStyle='#161616'
  g.fillRect(0,0,size,size)
  const distance=1000
  const target=lens*lens/(distance-lens)
  const blur=Math.abs(extension-target)*80/(lens+target)/stop
  const level=Math.max(0,Math.log2((1+blur*1.4)*Math.min(image.width,image.height)/1000/scale))
  const k=Math.floor(level)
  const factor=size*scale*1.09/Math.min(image.width,image.height)
  const w=factor*image.width,h=factor*image.height
  const x=(size-w)/2-offset*Math.min((w-size)/2,.25*w)
  const y=(size-h)/2+(view?1:-1)*size*scale*40*opticalPitch/56/distance
  g.save()
  if(view){g.translate(size,0);g.scale(-1,1)}
  g.drawImage(mip(photo,k),x,y,w,h)
  g.globalAlpha=level-k
  g.drawImage(mip(photo,k+1),x,y,w,h)
  g.restore()
  if(flash){
    // A single flat subject has no depth map. Use a broad fill and falloff.
    g.save()
    const light=g.createRadialGradient(size*.54,size*.42,0,size*.54,size*.42,size*.74)
    light.addColorStop(0,'#cbe1ff42')
    light.addColorStop(1,'#b4d9ff08')
    g.globalCompositeOperation='screen'
    g.fillStyle=light;g.fillRect(0,0,size,size)
    g.restore()
  }
}

// For an imported LDR scan we only know display RGB, not scene radiance.
// Treat it as a diffusely lit flat subject and match the same density table.
function developLDR(g,size,pose,state,raw=false){
 const {exposure,optical}=pose
 const pixels=g.getImageData(0,0,size,size)
 const p=pixels.data
 const daylight=[1+state.light.warmth,1,1-state.light.warmth]
 if(optical){
   const screen=Uint8ClampedArray.from({length:256},(_,i)=>{
     const t=i/255
     const v=raw?2**((i-120)/16):(t<=.04045?t/12.92:((t+.055)/1.055)**2.4)/.18
     return 255*Math.pow((.221*v+.006)/(1+.17238*v),.455)
   })
   for(let i=0;i<p.length;i+=4){
     p[i]=screen[p[i]]
     p[i+1]=screen[p[i+1]]
     p[i+2]=screen[p[i+2]]
   }
 }else{
   const curves=daylight.map((power,c)=>raw?
     Uint16Array.from({length:256},(_,i)=>Math.min(4095,Math.round(
       channel(2**((i-120)/16+exposure)*power,c)*4096/255))):
     toneTable(exposure+Math.log2(power))[c].slice(0,256))
   projectDyes(pixels,curves)
 }
 g.putImageData(pixels,0,0)
}
function copy(g,canvas,size,reverse){
 g.save()
 if(reverse){g.translate(size,0);g.scale(-1,1)}
 g.drawImage(canvas,0,0,size,size)
 g.restore()
}

// A restrained focusing-screen surface. Screen markings never enter a slide.
let frost
function groundGlass(g,size,state,optical){
 g.save()
 if(optical){
   if(!frost){
     const c=sheet(389)
     const ctx=c.getContext('2d')
     const data=ctx.createImageData(389,389)
     let s=20841
     const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
     for(let i=0;i<data.data.length;i+=4){
       const x=rand()+rand()+rand()-1.5
       data.data[i]=data.data[i+1]=data.data[i+2]=x>0?255:0
       data.data[i+3]=Math.abs(x)*17
     }
     ctx.putImageData(data,0,0);frost=c
   }
   g.fillStyle=g.createPattern(frost,'repeat')
   g.fillRect(0,0,size,size)
   const shade=g.createRadialGradient(size*.5,size*.50,size*.17,size*.5,size*.5,size*.72)
   shade.addColorStop(0,'rgba(12,19,27,0)')
   shade.addColorStop(.77,'rgba(8,13,14,.09)')
   shade.addColorStop(1,'rgba(6,13,17,.43)')
   g.fillStyle=shade
   g.fillRect(0,0,size,size)
   g.fillStyle='#13201f75'
   for(const y of [.110,.222])g.fillRect(0,Math.round(y*size),size,Math.max(1.2,size*.0014))
 }
 if(state.unlocked){
   g.fillStyle='#bb2c1ffa'
   g.fillRect(0,0,size,size*.085)
   g.fillStyle='#fd8566'
   g.fillRect(0,size*.084,size,1.5)
 }
 g.restore()
}

// Only used on a browser without a working WebGL2 context. Keep the same
// photographed location, meter, aperture, focus direction and film curve.
function fallback(g,image,state,pose){
 const {size,mirror,optical,pan,ext}=pose
 const {lens,light,aperture}=state
 const span=2*2607.595*Math.atan(28/(lens+ext))
 const srcX=(image.width-span)*.5+pan*733
 const srcY=(image.height-span)*.5-(state.tilt||0)*184
 const w=size*image.width/span,h=size*image.height/span
 const d=optical?(lens===80?2.8:3.5):aperture
 const coc=Math.min(size*.094,ext*size/(56*d*4.2))
 g.save()
 if(mirror){g.translate(size,0);g.scale(-1,1)}
 if(coc>.35)g.filter='blur('+coc+'px)'
 g.drawImage(image,-srcX*size/span,-srcY*size/span,w,h)
 g.restore()
 developLDR(g,size,pose,state,true)
}

export function drawScene(canvas,state,view=true,pan=0,options={}){
 const {lens,focus,aperture,speed,unlocked,scene,light}=state
 const {proof=false,quality=view?'proof':'shot'}=options
 const size=canvas.width
 const optical=view&&(!proof||unlocked)
 const photo=scene==='photo'?photoPlane(state.userPhoto):null
 const flash=!optical&&!!state.flash&&state.mx==='X'
 const offset=clamp(pan,-1,1)
 const pose={...meter(state),size,quality,optical,pan:offset,viewing:optical,mirror:view}
 const images=fieldImages(state)
 const key=[size,view,optical,quality,lens,focus,pan,state.tilt,!!state.cap,!!state.detached,unlocked,optical?'':aperture,
   optical?0:pose.time,state.moment,scene,light.i,light.seed,light.ev,photo?.id,flash,!!images,optical?'':state.frame].join('/')
 if(cache.get(canvas)===key)return canvas
 const g=canvas.getContext('2d')
 const {ext}=pose
 const stop=optical?(lens===105?3.5:2.8):aperture
 g.save()
 g.setTransform(1,0,0,1,0,0)
 g.imageSmoothingEnabled=true
 g.imageSmoothingQuality='high'
 if(state.cap||state.detached||!images){
   g.fillStyle='#080909'
   g.fillRect(0,0,size,size)
 }else if(outdoor(state)){
   const image=fieldRender(images,state,pose)
   if(image)copy(g,image,size,false)
   else fallback(g,images[0],state,pose)
 }else{
   g.save()
   if(view&&!optical){g.translate(size,0);g.scale(-1,1)}
   if(photo)drawPhoto(g,photo,size,optical,(lens+ext)/80,offset,lens,ext,stop,flash)

   g.restore()
   developLDR(g,size,pose,state)
 }
 if(view&&images)groundGlass(g,size,state,optical)
 g.restore()
  cache.set(canvas,key)
  return canvas
}
