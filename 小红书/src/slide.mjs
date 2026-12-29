import {toneTable} from '../../src/film/positive.mjs'
import {slideTable} from '../tools/slide-table.mjs'

// A 17³ viewer fits in 14.4 KiB before packing. The release includes its
// bytes, not the spectral integration. The fallback lets the source run
// unbundled with identical results in calibration tests.
const rgb=typeof __C3_SLIDE__==='string'
  ? Uint8Array.from(atob(__C3_SLIDE__),c=>c.charCodeAt(0))
  : slideTable()
export const viewerCube=rgb
const rb=new Int32Array(17**3),green=new Int32Array(17**3)
for(let i=0,j=0;i<rb.length;i++,j+=3){
  rb[i]=rgb[j]|(rgb[j+2]<<16)
  green[i]=rgb[j+1]
}

// The radial exposure bands are the inverse of round(72 log2(1+r²)).
// Rasterise their horizontal spans, instead of taking a log per pixel.
// One slot for the viewfinder, one for the 1080-pixel film gate.
const cache=[{},{}]
export function falloff(n,lens,aperture){
  const slot=cache[+(n>960)]
  if(slot.n===n&&slot.lens===lens&&slot.aperture===aperture)return slot.map
  const map=slot.n===n?slot.map:new Uint8Array(n*n)
  const factor=(56/(lens*n))**2*(.61+1.25/aperture)
  const mid=(n-1)*.5,half=Math.ceil(n/2)
  const radii=Array.from({length:16},(_,k)=>(2**((k+.5)/72)-1)/factor)
  for(let y=0;y<half;y++){
    const dy=(y-mid)**2,base=y*n
    let left=half
    for(let k=0;k<=16&&left;k++){
      if(k<16&&radii[k]<=dy)continue
      const x=k===16?0:Math.max(0,Math.floor(mid-Math.sqrt(radii[k]-dy))+1)
      if(x>=left)continue
      map.fill(k,base+x,base+left)
      map.fill(k,base+n-left,base+n-x)
      left=x
    }
    if(y!==n-1-y)map.copyWithin((n-1-y)*n,base,base+n)
  }
  Object.assign(slot,{n,lens,aperture,map})
  return map
}

const stride=new Int32Array([289,17,1,0])
const grain=Int32Array.from({length:256},(_,i)=>Math.round(.6+12.5*(i/255)*(1-i/255)))
// The weights over the four vertices sum to 256. A channel's weighted
// sum can never reach 65536, so red and blue can share one 32-bit word.
// Only quantise at the final write, after adding fine luminance grain.
export function develop(pixels,s,ev,seed=null){
  projectSlide(pixels,s,ev,seed)()
  return pixels
}
export function projectSlide(pixels,s,ev,seed){
  const [r,g,b]=toneTable(ev),shade=falloff(pixels.width,s.lens,s.aperture)
  const p=pixels.data,amplitude=seed===null?null:grain
  let rng=(seed||1)|0,start=0
  // Keep loop trip counts bounded even during a cold WebKit launch.
  // Processing order and the grain generator are continuous across blocks.
  return function run(deadline=0){
    while(start<shade.length){
      const end=Math.min(start+4096,shade.length)
      rng=projectBlock(p,r,g,b,shade,amplitude,rng,start,end)
      start=end
      if(deadline&&start<shade.length&&performance.now()>=deadline)return false
    }
    return true
  }
}
function projectBlock(p,r,g,b,shade,amplitude,rng,start,end){
  for(let i=start<<2,k=start;k<end;i+=4,k++){
    const j=shade[k]<<8
    const u=r[j+p[i]],v=g[j+p[i+1]],w=b[j+p[i+2]]
    const base=(u>>8)*289+(v>>8)*17+(w>>8),last=base+307
    // Store the axis index in two spare bits to break ties on the
    // diagonal. The first and last vertices are common to all tetrahedra.
    const x=(u&255)<<2,y=((v&255)<<2)|1,z=((w&255)<<2)|2
    const hi=Math.max(x,y,z),lo=Math.min(x,y,z)
    const a=base+stride[hi&3],c=last-stride[lo&3]
    const h=hi>>2,l=lo>>2,m=(x+y+z-hi-lo)>>2
    const t=256-h,f=h-m,d=m-l
    const pair=(Math.imul(t,rb[base])+Math.imul(f,rb[a])+Math.imul(d,rb[c])+Math.imul(l,rb[last]))|0
    const mid=t*green[base]+f*green[a]+d*green[c]+l*green[last]
    let bias=128
    if(amplitude){
      rng=(Math.imul(rng,1664525)+1013904223)|0
      bias+=(((rng>>16)&255)+(rng>>>24)-255)*amplitude[v>>4]
    }
    p[i]=((pair&65535)+bias)>>8
    p[i+1]=(mid+bias)>>8
    p[i+2]=((pair>>>16)+bias)>>8
  }
  return rng
}
