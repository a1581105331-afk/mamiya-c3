// The phone delivers a tone-mapped sRGB image. Approximate scene exposure
// once, then apply the user-selected shutter, aperture and field loss.
// The same daylight viewer is used for live proof, stills and the roll.
import {clamp,greyH,code} from './e100.mjs'
import {capture,projection} from './daylight.mjs'

const smooth=x=>(x=clamp(x),x*x*(3-2*x))
const encode=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055
const decode=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
// Bounded inverse display shoulder. The pivot at 18% remains fixed for
// every phone, zoom, spot position and scene. No per-frame white balance.
const levels=Float32Array.from({length:256},(_,i)=>{
  const stops=Math.log2(Math.max(1e-6,decode(i/255))/.18)
  return stops+.76*smooth(-stops/4.4)+.91*Math.max(0,stops/2.474)**2.13
})
let key,channels
export function toneTable(ev){
  const e=Math.round(ev*100)
  if(e===key)return channels
  if(!channels)channels=[0,1,2].map(()=>new Uint16Array(17*256))
  for(let row=0,k=0;row<=16;row++){
    const shift=greyH+(e*.01-row/36)*Math.LOG10E*Math.LN2
    for(let i=0;i<256;i++,k++){
      const h=shift+levels[i]*Math.LOG10E*Math.LN2
      const r=code(h,0),g=code(h,1),b=code(h,2)
      const a=.21*r+.72*g+.07*b
      // Align the three neutral wedges while retaining a small part of
      // their different toe and shoulder slopes. Q8 cube coordinates.
      channels[0][k]=Math.min(4095,Math.round(4096*(.82*a+.18*r)))
      channels[1][k]=Math.min(4095,Math.round(4096*(.82*a+.18*g)))
      channels[2][k]=Math.min(4095,Math.round(4096*(.82*a+.18*b)))
    }
  }
  key=e
  return channels
}

// Light-table simulation. Each of the three exposed densities contributes
// to the absorption at all wavelengths. The capture matrix is local to
// daylight grey, so temper it at the edges of the already-processed gamut.
function transmit(c,m,y){
  let red=0,green=0,blue=0
  for(let j=0;j<projection.length;j++){
    const q=projection[j]
    const energy=10**(-c*q[3]-m*q[4]-y*q[5])
    red+=energy*q[0];green+=energy*q[1];blue+=energy*q[2]
  }
  return [red,green,blue]
}
const radius=x=>-Math.log10(.003+decode(x)*.997)
const gamma=x=>encode(clamp((x-.003)/.997))
const hue=(r,g,b)=>.2126*r+.7152*g+.0722*b
function viewer(r,g,b){
  const d0=radius(r),d1=radius(g),d2=radius(b),mid=(d0+d1+d2)/3
  const lum=hue(r,g,b),range=Math.max(r,g,b)-Math.min(r,g,b)
  const spread=1.36-.27*smooth(range)
  const a=capture.map(m=>mid+spread*(m[0]*d0+m[1]*d1+m[2]*d2-mid))
  const p=transmit(a[0],a[1],a[2])
  const u=transmit(mid,mid,mid),t=10**(-mid)
  const pr=gamma(p[0]/u[0]*t),pg=gamma(p[1]/u[1]*t),pb=gamma(p[2]/u[2]*t)
  const l=hue(pr,pg,pb)
  // Compensate for the mobile ISP's existing colour transform, keeping
  // daylight neutrals and the warm skin axis stable across the wedge.
  const film=.48-.31*smooth(range/.9)
  const sat=1.10-.145*smooth(range/.9)
  const cold=(1-smooth(lum/.83))*(.5+.5*smooth(lum/.18))
  const balance=1-smooth(range/.45)
  const blackLift=1-smooth(lum/.094)
  const edge=smooth((lum-.83)/.17)*balance
  const cc=(v,w)=>lum+((1-film)*(v-lum)+film*(w-l))*sat
  let x=cc(r,pr),y=cc(g,pg),z=cc(b,pb)
  const sky=smooth((b-r)/.35)*smooth((b-g)/.17)
  const foliage=smooth((g-r)/.22)*smooth((g-b)/.23)
  x-=.027*sky+.021*foliage
  y+=.024*sky+.006*foliage
  z+=.033*foliage+.019*sky
  return [
    clamp(x*255-3.6*cold+6*blackLift-1*edge,0,255),
    clamp(y*255+1.1*cold+5*blackLift-1*edge,0,255),
    clamp(z*255+6*cold+4*blackLift-2*edge,0,255)
  ]
}
// Only 17³ samples are needed because optical density has already been
// evaluated at full precision. No spectral loops run inside a video frame.
let grid
export function lightTable(){
  if(grid)return grid
  grid=new Float32Array(17*17*17*3)
  let i=0
  for(let r=0;r<=16;r++)for(let g=0;g<=16;g++)for(let b=0;b<=16;b++){
    const result=viewer(r/16,g/16,b/16)
    for(let c=0;c<3;c++)grid[i++]=result[c]/256
  }
  return grid
}

// Shared CPU projection for imported photographs and WebGL fallback.
export function projectDyes(pixels,[r,g,b],shade=null,seed=null){
  const {data:p,width:n}=pixels
  const cube=lightTable()
  let rng=(seed||1)>>>0
  // Tetrahedral interpolation. The four points always include both ends
  // of the grey diagonal. No 8-bit quantisation between curve and viewer.
  const R=867,G=51,B=3
  for(let k=0,i=0;k<n*n;k++,i+=4){
    const j=shade?shade[k]<<8:0
    const u=r[j+p[i]],v=g[j+p[i+1]],w=b[j+p[i+2]]
    const base=(u>>8)*R+(v>>8)*G+(w>>8)*B
    const x=u&255,y=v&255,z=w&255
    let a,b1,c,h,m,l
    if(x>=y){
      if(y>=z){a=R;b1=G;c=B;h=x;m=y;l=z}
      else if(x>=z){a=R;b1=B;c=G;h=x;m=z;l=y}
      else {a=B;b1=R;c=G;h=z;m=x;l=y}
    }else if(x>=z){a=G;b1=R;c=B;h=y;m=x;l=z}
    else if(y>=z){a=G;b1=B;c=R;h=y;m=z;l=x}
    else {a=B;b1=G;c=R;h=z;m=y;l=x}
    const k1=base+a,k2=k1+b1,k3=k2+c
    const e0=256-h,e1=h-m,e2=m-l
    let noise=0
    if(seed!==null){
      rng=(Math.imul(rng,1664525)+1013904223)>>>0
      // Very fine grain for the 56 mm gate. Only developed frames have
      // grain. Keep both clear highlights and D-max quiet.
      const t=v/4096
      noise=(((rng>>16)&255)+(rng>>>24)-255)*(.002+.032*t*(1-t))
    }
    p[i]=e0*cube[base]+e1*cube[k1]+e2*cube[k2]+l*cube[k3]+noise
    p[i+1]=e0*cube[base+1]+e1*cube[k1+1]+e2*cube[k2+1]+l*cube[k3+1]+noise
    p[i+2]=e0*cube[base+2]+e1*cube[k1+2]+e2*cube[k2+2]+l*cube[k3+2]+noise
  }
  return pixels
}
