import * as T from 'three'

// Filter the fabric in lamp space. In the linearly transformed cosine
// frame the projected density on a card at q = p + u*x + v*y is
// c * max(0,q.z) / |q|^4. Integrating the denominator over the other
// coordinate gives a scaled (1+t²)^(-3/2) marginal. Integrate each axis
// against the *finite* source, retaining the peak displacement and fade.
// The table contains angular response only. No material or view is baked.
let response
const nx=192,ny=56
export function diffuserResponse(){
  if(response)return response
  const count=144,samples=new Float64Array(count*4)
  const smooth=t=>t>=1?1:t<=0?0:t*t*(3-2*t)
  for(let i=0;i<count;i++){
    const x=(i+.5)*2/count-1
    for(let k=0;k<4;k++){
      const broad=k>1,y=k%2
      const fade=y?broad?.64:.43:broad?.83:.22
      const slope=y?broad?1.15:.8:broad?1.45:1.2
      const t=(x+(y?-.23:.28))*slope
      const a=.062/(broad?2.55:1.63)
      samples[i*4+k]=smooth((1-Math.abs(x))/fade)*(a+2**(-t*t))/(1+a)
    }
  }
  const buf=new Uint8ClampedArray(nx*ny*4)
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const q=(x+.5)*2/nx-1,centre=1.5*q/Math.sqrt(1-q*q)
    const width=2**(10*(y+.5)/ny-6)
    let mass=0,x0=0,y0=0,x1=0,y1=0
    for(let i=0;i<count;i++){
      const t=(i+.5)*2/count-1-centre
      const a=t*t+width*width
      const weight=1/(a*Math.sqrt(a))
      x0+=weight*samples[i*4];y0+=weight*samples[i*4+1]
      x1+=weight*samples[i*4+2];y1+=weight*samples[i*4+3]
      mass+=weight
    }
    const at=(y*nx+x)*4
    buf[at]=255*x0/mass;buf[at+1]=255*y0/mass
    buf[at+2]=255*x1/mass;buf[at+3]=255*y1/mass
  }
  response=new T.DataTexture(new Uint8Array(buf.buffer),nx,ny)
  response.name='Silk · angular integrals'
  response.minFilter=response.magFilter=T.LinearFilter
  response.needsUpdate=true
  return response
}
export const silkShader=`
#ifdef C3_SILK
uniform sampler2D c3Silk;
float c3Fabric(vec3 p,vec3 u,vec3 v,float halfWidth){
  vec3 normal=cross(u,v);
  float area2=max(1.e-12,dot(normal,normal));
  vec2 centre=vec2(dot(normal,cross(v,p)),dot(normal,cross(p,u)))/area2;
  vec2 span2=vec2(dot(u,u),dot(v,v));
  float height=abs(dot(p,normal))/area2;
  vec2 width=height*sqrt(span2.yx);
  // A finite second axis truncates the lobe. The conditional first
  // moment on [-1,1] is 4*centre/(a+b)^2, where a and b are distances
  // from the marginal pole to either end. Project the remaining shift
  // onto the other axis and match its width to the narrower slice.
  vec2 a=sqrt((centre-1.)*(centre-1.)+width*width);
  vec2 b=sqrt((centre+1.)*(centre+1.)+width*width);
  vec2 clipped=1.-4./((a+b)*(a+b));
  vec2 shift=clipped.yx*centre.yx;
  centre+=dot(u,v)*shift/span2;
  width=sqrt(width*width+shift*shift*area2/(span2*span2))*(1.-.19*clipped.yx);
  vec2 s=.5+.5*centre*inversesqrt(centre*centre+2.25);
  vec2 t=.6+.1*log2(max(vec2(.015625),width));
  vec2 x=textureLod(c3Silk,vec2(s.x,t.x),0.).rb;
  vec2 y=textureLod(c3Silk,vec2(s.y,t.y),0.).ga;
  float k=smoothstep(14.,54.,halfWidth);
  return (1.692+.92*k)*mix(x.x,x.y,k)*mix(y.x,y.y,k);
}
#endif
`

