// The source is a phone ISP's rendered sRGB frame, NOT linear HDR or a
// calibrated light meter. Pick one explicit reference pair for a middle grey
// input. Never normalise the exposure to the user's spot or shutter setting.
import {develop,projectSlide} from './slide.mjs'
import {cleanFinder} from './finder.mjs'
import {clamp, meter} from '../../src/film/e100.mjs'

export const reference = Math.log2(5.6 * 5.6 * 125)
const rgb = new Float32Array(256)
for (let i=0; i<256; i++){
  const s=i/255
  rgb[i]=(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)
}
export function surface(n,read=true){
  const c=document.createElement('canvas')
  c.width=c.height=n
  return c.getContext('2d',{alpha:false,willReadFrequently:read})
}
export function dimensions(source){
  if(!source)return [0,0]
  if('videoWidth' in source)return source.readyState<2?[0,0]:[source.videoWidth,source.videoHeight]
  if('naturalWidth' in source)return [source.naturalWidth,source.naturalHeight]
  return [source.width,source.height]
}
// Always crop using decoded pixels. On iOS the stream can rotate without
// restarting or changing constraints. Metadata dimensions may briefly be 0.
export function framing(w,h,lens=80,x=.5,y=.5){
  const size=Math.min(w,h)*80/lens
  return {x:(w-size)*x,y:(h-size)*y,size}
}
export function project(g,src,s){
  const [w,h]=dimensions(src)
  if(!w||!h)throw Error('noFrame')
  const c=framing(w,h,s.lens,s.panX,s.panY)
  const n=g.canvas.width
  // Use the same resampling quality for both the imported raster and
  // the preview of an equivalent image.
  if(!('videoWidth' in src))g.imageSmoothingQuality='high'
  g.drawImage(src,c.x,c.y,c.size,c.size,0,0,n,n)
}
let meterGrid,filmGrid
function gridFor(n){
  if(filmGrid?.n===n)return filmGrid
  if(meterGrid?.n===n)return meterGrid
  const cells=Math.min(72,n),pitch=n/cells
  const index=new Uint32Array(cells*cells),weight=new Float32Array(index.length)
  for(let row=0,k=0;row<cells;row++)for(let col=0;col<cells;col++,k++){
    const x=(col+.5)*pitch,y=(row+.5)*pitch
    index[k]=4*(Math.floor(y)*n+Math.floor(x))
    weight[k]=.26+.74*Math.exp(-8*((x/n-.5)**2+(y/n-.5)**2))
  }
  const grid={n,index,weight}
  if(n<gateSize)meterGrid=grid
  else if(n===gateSize)filmGrid=grid
  return grid
}
export function readLight(p,n,spot=null){
  const cx=(spot?spot.x:.5)*n,cy=(spot?spot.y:.5)*n
  let mass=0,signal=0,max=0,min=1
  // A fixed grid normalised to the gate keeps the reading independent of
  // preview resolution. Reject empty frames using the entire frame even
  // if the operator is measuring a very dark or very bright detail.
  const grid=gridFor(n)
  for(let k=0;k<grid.index.length;k++){
    const i=grid.index[k]
    const l=.2126*rgb[p[i]]+.7152*rgb[p[i+1]]+.0722*rgb[p[i+2]]
    if(l>max)max=l
    if(l<min)min=l
    if(spot)continue
    const weight=grid.weight[k]
    signal+=weight*clamp(Math.log2(Math.max(.002,l)/.18),-4.8,2.47)
    mass+=weight
  }
  if(spot){
    // Match the meter's 10.5%-wide circle and soften its rim. Adjacent
    // taps then vary continuously instead of adding a whole column of
    // samples on a high-contrast boundary.
    const r=n*.0525,inv=1/(r*r)
    const right=Math.min(n,Math.ceil(cx+r)),bottom=Math.min(n,Math.ceil(cy+r))
    const left=Math.max(0,Math.floor(cx-r)),top=Math.max(0,Math.floor(cy-r))
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const q=((x+.5-cx)**2+(y+.5-cy)**2)*inv
      if(q>=1)continue
      const i=4*(y*n+x)
      const l=.2126*rgb[p[i]]+.7152*rgb[p[i+1]]+.0722*rgb[p[i+2]]
      const weight=(1-q)*(1-q)
      signal+=weight*clamp(Math.log2(Math.max(.002,l)/.18),-4.8,2.47)
      mass+=weight
    }
  }
  return {reading:reference+(mass?signal/mass:0),max,min}
}
export function sample(g,s,spot){
  const n=g.canvas.width
  const pixels=g.getImageData(0,0,n,n)
  if(s.quick){
    // Respect the phone's own AE (or the imported exposure). Only check
    // for an empty input. No scene average, target grey or second AE.
    let dark=true,white=true
    const p=pixels.data,grid=gridFor(n).index
    for(let k=0;k<grid.length&&(dark||white);k++){
      const i=grid[k]
      const l=.2126*rgb[p[i]]+.7152*rgb[p[i+1]]+.0722*rgb[p[i+2]]
      if(l>=.003)dark=false
      if(l<=.978)white=false
    }
    return {pixels,invalid:dark?'black':white?'white':'',exposure:0,delta:null}
  }
  const l=readLight(pixels.data,n,spot)
  return {pixels,invalid:l.max<.003?'black':l.min>.978?'white':'',...meter(s,l.reading)}
}

// One gate size keeps grain and the anti-aliasing kernel independent of DPR.
export const gateSize=1080
export function prove(g,s,spot,preview,clean=false){
  const m=sample(g,s,spot)
  if(clean)cleanFinder(m.pixels)
  if(preview)develop(m.pixels,s,m.exposure)
  if(preview||clean)g.putImageData(m.pixels,0,0)
  return m
}
// Look for information on the developed emulsion as well as the input.
// A fully clear slide reaches the viewer's white point below code 255.
// Average small blocks so that isolated noise cannot spend a frame.
export function blankSlide({data:p,width:n}){
  let low=255,high=0
  const pitch=Math.max(4,Math.floor(n/110))
  for(let y=0;y<n-3;y+=pitch)for(let x=0;x<n-3;x+=pitch){
    let value=0
    for(let v=y;v<y+4;v++){
      const start=(v*n+x)*4
      for(let i=start;i<start+16;i+=4)value+=p[i]+p[i+1]*2+p[i+2]
    }
    value/=64
    if(value<low)low=value
    if(value>high)high=value
    if(high>11&&low<247)return ''
  }
  return high<=11?'black':'white'
}
// Retain only a JPEG of the actual shutter-time crop, never the camera
// stream, full input file or its metadata. The optional reference image
// can finish encoding after the slide is already available.
export function referenceJPEG(canvas){
  return new Promise(resolve=>{
    try{
      if(typeof canvas.toBlob==='function'){
        canvas.toBlob(blob=>resolve(blob?.size?blob:null),'image/jpeg',.936)
      }else resolve(canvas.toDataURL('image/jpeg',.936))
    }catch{resolve(null)}
  })
}
let thumb
const yieldToUI=()=>new Promise(resolve=>setTimeout(resolve,0))
export async function expose(g,out,s,spot,seed,current,release){
  // Default to a short tap handler. Read the shutter-time canvas once
  // and validate that frame before giving feedback or spending a slot.
  if(!release?.audible)await yieldToUI()
  if(!current())return
  let deadline=performance.now()+9
  const m=sample(g,s,spot)
  if(m.invalid)throw Error(m.invalid)
  release?.accept()
  if(release?.audible){
    await yieldToUI()
    if(!current())return
    deadline=performance.now()+9
  }
  const project=projectSlide(m.pixels,s,m.exposure,seed)
  while(!project(deadline)){
    await yieldToUI()
    if(!current())return
    deadline=performance.now()+9
  }
  const invalid=blankSlide(m.pixels)
  if(invalid)throw Error(invalid)
  out.putImageData(m.pixels,0,0)
  const src=out.canvas.toDataURL('image/jpeg',.956)
  if(!src.startsWith('data:image/jpeg;base64,')||src.length<100)throw Error('decode')
  if(!thumb){
    thumb=surface(270,true)
    thumb.imageSmoothingQuality='medium'
  }
  thumb.drawImage(out.canvas,0,0,270,270)
  const small=thumb.canvas.toDataURL('image/jpeg',.91)
  if(!small.startsWith('data:image/jpeg;base64,')||small.length<100)throw Error('decode')
  return {src,small,frame:s.frame,quick:!!s.quick,aperture:s.quick?null:s.aperture,speed:s.quick?null:s.speed,lens:s.lens,delta:m.delta,
    side:g.canvas.width,spot:Boolean(spot)}
}
// Slow virtual exposures integrate actual, distinct video frames, averaging
// energy in linear light before the reversal curve. A file has only one frame.
export function integrator(n,g=surface(n)){
  const energy=new Float32Array(3*n*n)
  let count=0
  return {
    get count(){return count},
    add(src,s){
      project(g,src,s)
      const p=g.getImageData(0,0,n,n).data
      for(let i=0,k=0;i<p.length;i+=4,k+=3){
        energy[k]+=rgb[p[i]];energy[k+1]+=rgb[p[i+1]];energy[k+2]+=rgb[p[i+2]]
      }
      count++
    },
    finish(){
      if(!count)throw Error('noFrame')
      const out=g.createImageData(n,n),p=out.data
      const transfer=new Uint8ClampedArray(4097)
      for(let i=0;i<transfer.length;i++){
        const v=i/4096
        transfer[i]=255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)
      }
      const sc=4096/count
      for(let i=0,k=0;i<p.length;i+=4,k+=3){
        p[i]=transfer[Math.round(energy[k]*sc)];p[i+1]=transfer[Math.round(energy[k+1]*sc)]
        p[i+2]=transfer[Math.round(energy[k+2]*sc)];p[i+3]=255
      }
      g.putImageData(out,0,0)
      return g
    },
    discard(){g.canvas.width=1}
  }
}
