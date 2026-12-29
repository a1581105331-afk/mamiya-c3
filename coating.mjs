// Directional reflectance of a coated dielectric. Trace the lower-index
// side once. For the opposite direction, Snell reciprocity gives the same
// reflectance at the transmitted cosine. This also resolves the steep part
// near critical incidence, without interpolation across total reflection.
import * as T from 'three'

const resolution=512
const nmRGB=[614,538,457]
const widths=[.151,.143,.132]
const layer=1.379
function response(ni,nt,c,nm,store,offset){
  const transverse=ni*ni*(1-c*c)
  const t=Math.sqrt(Math.max(0,1-transverse/(nt*nt)))
  const film=nm>0?layer:nt
  const m=Math.sqrt(Math.max(0,1-transverse/(film*film)))
  const rs=(a,b)=>(a-b)/(a+b)
  const s1=rs(ni*c,film*m),s2=rs(film*m,nt*t)
  const p1=rs(c/ni,m/film),p2=rs(m/film,t/nt)
  const reflect=(a,b,phase)=>(a*a+b*b+2*a*b*phase)/(1+a*a*b*b+2*a*b*phase)
  for(let i=0;i<3;i++){
    const angle=4*Math.PI*film*m*nm/nmRGB[i]
    const phase=Math.cos(angle)*Math.exp(-.5*(angle*widths[i])**2)
    const f=.5*(reflect(s1,s2,phase)+reflect(p1,p2,phase))
    // Three's conversion truncates. Pick the closer half-sample so
    // that repeated interfaces have no systematic negative bias.
    const bits=T.DataUtils.toHalfFloat(f)
    const lo=T.DataUtils.fromHalfFloat(bits),hi=T.DataUtils.fromHalfFloat(bits+1)
    store[offset+i]=2*f>lo+hi?bits+1:bits
  }
  store[offset+3]=0x3c00
}
export function thinFilms(rows,coats,count){
  const t=new Uint16Array((resolution+1)*count*4)
  let n=1
  for(let i=0;i<count;i++){
    const other=rows[i].w,lo=Math.min(n,other),hi=Math.max(n,other)
    if(coats[i]>0&&lo>layer)throw Error('Low-index film requires evanescent treatment')
    for(let j=0;j<=resolution;j++){
      const k=4*(i*(resolution+1)+j)
      if(n===other&&coats[i]===0)continue
      response(lo,hi,j/resolution,coats[i],t,k)
    }
    n=other
  }
  const curve=new T.DataTexture(t,resolution+1,count,T.RGBAFormat,T.HalfFloatType)
  curve.name='Interface reflectance · cos θ × surface'
  curve.minFilter=curve.magFilter=T.LinearFilter
  curve.needsUpdate=true
  return curve
}
export const coatedSurface=`
uniform highp sampler2D lensResponse;
vec3 coatingC3(int i,float ni,float nt,float mu){
  if(ni>nt){
    float sin2=(ni*ni)*(1.-mu*mu)/(nt*nt);
    mu=sqrt(max(0.,1.-sin2));
  }
  vec2 at=vec2(mu*${resolution}.,float(i))+.5;
  return textureLod(lensResponse,at/vec2(${resolution+1}.,lensControl.y),0.).rgb;
}
`
