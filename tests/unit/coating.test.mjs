// Check forward and return paths against the full two-polarisation
// expressions, including the very last fraction of a degree near TIR.
import * as T from 'three'
import assert from 'node:assert/strict'
import {thinFilms} from '../../src/optics/coating.mjs'
import {section} from '../../src/optics/optical-profile.mjs'

function exact(a,b,u,nm,channel){
  const s=a*a*(1-u*u)
  if(s>=b*b)return 1
  const v=Math.sqrt(1-s/(b*b))
  if(nm===0){
    const h=a*u,g=b*v,j=b*u,k=a*v
    return .5*(((h-g)/(h+g))**2+((j-k)/(j+k))**2)
  }
  const f=1.379,m=Math.sqrt(1-s/(f*f))
  const angle=4*Math.PI*f*nm*m/[614,538,457][channel]
  const wave=Math.cos(angle)*Math.exp(-.5*(angle*[.151,.143,.132][channel])**2)
  let sum=0
  for(const q of [1,-1]){
    const x=u*a**q,y=m*f**q,z=v*b**q
    const r=(x-y)/(x+y),t=(y-z)/(y+z)
    sum+=(r*r+t*t+2*r*t*wave)/(1+(r*t)**2+2*r*t*wave)
  }
  return sum/2
}
let peak=0,avg=0,n=0
for(const design of Object.values(section)){
 const rows=[{w:1.51},{w:1},...design.map(a=>({w:a[3]}))]
 const coats=[96,93]
 for(let i=2,l=0;i<rows.length;i++){
   if(rows[i].w===1)coats.push([94,89,87][l++])
   else coats.push(rows[i-1].w===1?[89,98,90][l]:0)
 }
 const {image:{data,width}}=thinFilms(rows,coats,rows.length)
 for(let i=0;i<rows.length;i++){
   const left=i===0?1:rows[i-1].w,right=rows[i].w
   for(const [a,b]of [[left,right],[right,left]])for(let j=0;j<=1536;j++){
     const u=j/1536
     const angle=a>b?Math.sqrt(Math.max(0,1-(a/b)**2*(1-u*u))):u
     const p=(width-1)*angle,k=Math.min(width-2,Math.floor(p))
     for(let c=0;c<3;c++){
       const offset=4*(i*width+k)+c
       const f=T.MathUtils.lerp(...[offset,offset+4].map(t=>T.DataUtils.fromHalfFloat(data[t])),p-k)
       const err=Math.abs(f-exact(a,b,u,coats[i],c))
       peak=Math.max(peak,err)
       avg+=err;n++
     }
   }
 }
}
console.log(n,'reflectance comparisons, mean',avg/n,'peak',peak)
assert.ok(avg/n<.00002&&peak<.00036)

