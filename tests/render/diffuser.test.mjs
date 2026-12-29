// Sweep an ideal conductor through the reflection of the actual softboxes.
// The independent reference integrates the luminous fabric against the
// Smith-correlated GGX BRDF, in solid angle and in scene-linear units.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const source=`
import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {sharedLTC,lightSilk} from '../../src/render/card-light.mjs'
window.sweep=(cards,N)=>{
 RectAreaLightUniformsLib.init()
 const R=new T.WebGLRenderer(),S=new T.Scene()
 const C=new T.OrthographicCamera(-1,1,1,-1,1,150)
 C.position.z=100
 const lamp=new T.RectAreaLight(0xffffff,1,100,100)
 const mat=new T.MeshStandardMaterial({color:0xffffff,metalness:1,roughness:.2})
 const coupon=new T.Mesh(new T.PlaneGeometry(3,3),mat)
 const ltc=sharedLTC(T.ShaderChunk.lights_physical_pars_fragment)
 S.add(coupon,lamp)
 const target=new T.WebGLRenderTarget(N,8,{type:T.HalfFloatType})
 const samples=new Uint16Array(N*8*4)
 mat.onBeforeCompile=s=>{
   lightSilk(s)
   s.fragmentShader=ltc(s.fragmentShader).replace('c3Incident(geometryNormal,',\`
      geometryPosition=vec3(0.,0.,-100.);
      vec3 p=rectAreaLights[0].position-geometryPosition;
      float t=3.1*(gl_FragCoord.x/\${N}.-.5);
      vec3 l=normalize(p+t*(gl_FragCoord.y<4.?rectAreaLights[0].halfWidth:rectAreaLights[0].halfHeight));
      geometryViewDir=vec3(-l.xy,l.z);
      material.roughness=.16+mod(floor(gl_FragCoord.y),4.)*.075;
      c3Incident(geometryNormal,\`)
 }
 R.setRenderTarget(target)
 return cards.map(([w,h,d,a,roll])=>{
   lamp.width=w;lamp.height=h
   lamp.position.set(d*Math.sin(a),0,d*Math.cos(a))
   lamp.lookAt(0,0,0);lamp.rotateZ(roll)
   R.render(S,C)
   R.readRenderTargetPixels(target,0,0,N,8,samples)
   return Array.from({length:N*8},(_,i)=>T.DataUtils.fromHalfFloat(samples[i*4]))
 })
}
`
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const W=97
const cards=[[184,217,291,.24,.804],[54,237,251,.738,-.477],
             [6.48,95,267,.39,-.838],[73,204,240,.65,.148]]
function reference([w,h,d,a,roll],measured){
 const r=w/2,s=h/2,bank=smooth((r-14)/40)
 const cx=Math.cos(roll),sx=Math.sin(roll),ca=Math.cos(a),sa=Math.sin(a)
 const m=process.env.C3_DENSE?288:116
 const sources=[]
 for(let i=0;i<m;i++)for(let j=0;j<m;j++){
   const u=2*(i+.5)/m-1,v=2*(j+.5)/m-1
   const x=u*r*cx-v*s*sx,y=u*r*sx+v*s*cx
   const dist=Math.hypot(x,y,d)
   const ux=(u+.28)*(1.2+.25*bank),uy=(v-.23)*(.8+.35*bank)
   const gain=(.062+(1.63+.92*bank)*2**(-ux*ux-uy*uy))*
     smooth((1-Math.abs(u))/(.22+.61*bank))*smooth((1-Math.abs(v))/(.43+.21*bank))
   const nl=(d*ca-x*sa)/dist
   if(nl>0)sources.push([(x*ca+d*sa)/dist,y/dist,nl,w*h*d*nl*gain/(m*m*dist**3)])
 }
 const rows=[]
 for(let k=0;k<8;k++){
   const b=(.16+(k%4)*.075)**4
   let sum=0,deviation=0,energy=0,peak=0,error=0,sq=0
   let web=0,best=-1,reference=-1
   for(let i=0;i<W;i++){
     const t=3.1*((i+.5)/W-.5)
     const x=k<4?t*r*cx:-t*s*sx,y=k<4?t*r*sx:t*s*cx
     const len=Math.hypot(d,x,y)
     const vx=-(x*ca+d*sa)/len,vy=-y/len,nv=(d*ca-x*sa)/len
     const mask=Math.sqrt(b+(1-b)*nv*nv)
     let ref=0
     for(let n=0;n<sources.length;n++){
       const l=sources[n],nl=l[2],q=nl+nv
       const cos2=q*q/(2+2*(vx*l[0]+vy*l[1]+nv*nl))
       const ggx=1-(1-b)*cos2
       ref+=l[3]/(ggx*ggx*(nl*mask+nv*Math.sqrt(b+(1-b)*nl*nl)))
     }
     ref*=.5*b/Math.PI
     const val=measured[k*W+i]
     if(ref>peak){peak=ref;reference=i}
     if(val>web){web=val;best=i}
     sum+=ref;energy+=val;deviation+=Math.abs(val-ref)
     error=Math.max(error,Math.abs(val-ref));sq+=(val-ref)**2
   }
   rows.push([w,k,energy/sum,web/peak,deviation/sum,Math.sqrt(sq/W)/peak,error/peak,best-reference])
 }
 return rows
}
const {outputFiles}=await build({stdin:{contents:source,resolveDir:import.meta.dirname},bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-webgl','--ignore-gpu-blocklist']})
try{
 const pg=await browser.newPage(),errors=[]
 pg.on('console',v=>{if(v.type()==='error')errors.push(v.text().slice(0,1460))})
 await pg.addScriptTag({content:outputFiles[0].text})
 const samples=await pg.evaluate(({cards,W})=>window.sweep(cards,W),{cards,W})
 if(errors.length)throw Error(errors[0])
 const rows=cards.flatMap((card,i)=>reference(card,samples[i]))
 for(const row of rows)console.log(row.map(v=>v.toFixed(3)).join(' '))
 const error=rows.reduce((a,b)=>a+b[4],0)/rows.length
 console.log('Mean absolute error',error)
 assert.ok(error<.06)
 for(const row of rows){
   const [w,k,gain,peak,deviation,rms,max,offset]=row
   assert.ok(row.every(isFinite)&&Math.abs(gain-1)<.11&&Math.abs(peak-1)<.11)
   assert.ok(deviation<.106&&rms<.104&&max<.15)
   // The short axis of the narrow strip is virtually flat at this resolution.
   if(k>=4||w>7)assert.ok(Math.abs(offset)<=8)
 }
}finally{await browser.close()}

