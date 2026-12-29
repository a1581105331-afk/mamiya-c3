import assert from 'node:assert/strict'
import {slideTable} from '../tools/slide-table.mjs'
import {develop,falloff,projectSlide} from '../src/slide.mjs'
import {blankSlide,sample} from '../src/film.mjs'
import {toneTable} from '../../src/film/positive.mjs'

const state={lens:80,aperture:5.6}
const patch=(v,ev=0)=>{
  const data=new Uint8ClampedArray([...(Array.isArray(v)?v:[v,v,v]),255])
  develop({data,width:1},state,ev)
  return Array.from(data.slice(0,3))
}
for(const ev of [-4,-2,-1,0,1,2,3]){
  let last=[0,0,0]
  for(let i=0;i<256;i++){
    const p=patch(i,ev)
    assert.ok(p.every((v,k)=>v>=last[k]),'reversed neutral wedge')
    assert.ok(Math.max(...p)-Math.min(...p)<=12,'excessive colour on neutral')
    last=p
  }
}
assert.ok(patch(118).every(x=>Math.abs(x-118)<=6))
assert.ok(Math.max(...patch(0))<10)
assert.ok(Math.min(...patch(255))>=248)
for(const level of [45,85,118,150,205]){
  const closed=patch(level,-1),normal=patch(level),open=patch(level,1)
  assert.ok(normal.every((v,k)=>v>closed[k]&&v<open[k]),'one-stop response')
}
for(const tone of [[115,82,68],[194,150,130],[188,148,119]]){
  const [r,g,b]=patch(tone)
  assert.ok(r>g&&g>b&&r-b<tone[0]-tone[2]+18,'skin chroma')
  assert.ok([r,g,b].every((v,i)=>Math.abs(v-tone[i])<16),'skin change')
}
const sky=patch([95,117,157]),leaf=patch([72,120,61])
assert.ok(sky[2]-sky[0]>100&&sky[2]<220&&sky[0]>15)
assert.ok(leaf[1]>leaf[2]&&leaf[2]>leaf[0]&&leaf[0]>10)

// Compare every band to the original physical formula, including odd
// dimensions, wide-open corners and reusing buffers when the lens changes.
for(const n of [17,396,540,864,1080]){
  for(const [lens,aperture] of [[80,2.8],[105,3.5],[80,5.6],[105,32]]){
    const map=falloff(n,lens,aperture)
    const factor=(56/(lens*n))**2*(.61+1.25/aperture),m=(n-1)*.5
    for(let k=0;k<n*n;k++){
      const r2=((k%n-m)**2+(Math.floor(k/n)-m)**2)*factor
      if(map[k]!==Math.min(16,Math.round(72*Math.log2(1+r2))))assert.fail('radial band '+k)
    }
  }
}

// An independent scalar interpolator guards packed red/blue arithmetic.
const width=129,cube=slideTable(),source=new Uint8ClampedArray(width*width*4)
let random=83
for(let i=0;i<source.length;i++){
  random=(Math.imul(random,1664525)+1013904223)|0
  source[i]=i%4===3?255:random>>>24
}
const frame=()=>({width,data:source.slice()})
const dest=develop(frame(),state,0),shade=falloff(width,80,5.6)
const curves=toneTable(0)
for(let i=0,k=0;i<source.length;i+=4,k++){
  const v=curves.map((a,c)=>a[(shade[k]<<8)+source[i+c]])
  const step=[289,17,1]
  const base=v.reduce((n,q,j)=>n+(q>>8)*step[j],0)
  const order=[0,1,2].sort((a,b)=>(v[b]&255)-(v[a]&255))
  const [h,m,l]=order.map(axis=>(v[axis]&255)/256)
  const points=[base,base+step[order[0]],base+307-step[order[2]],base+307]
  for(let c=0;c<3;c++){
    const sum=[1-h,h-m,m-l,l].reduce((a,w,j)=>a+w*cube[points[j]*3+c],0)
    assert.equal(dest.data[i+c],Math.round(sum))
  }
  assert.equal(dest.data[i+3],255)
}
const shot=develop(frame(),state,0,832),sliced=frame()
const step=projectSlide(sliced,state,0,832)
let slices=0
while(!step(-1))slices++
assert.ok(slices>=4)
assert.deepEqual(sliced.data,shot.data)
assert.notDeepEqual(shot.data,develop(frame(),state,0,833).data)
assert.equal(blankSlide(shot),'')
for(const [value,key] of [[0,'black'],[255,'white'],[126,'']]){
  const flat=frame()
  flat.data.fill(value)
  for(let i=3;i<flat.data.length;i+=4)flat.data[i]=255
  const g={canvas:{width},getImageData:()=>flat}
  const m=sample(g,{quick:true},null)
  assert.equal(m.invalid,key)
  assert.equal(m.exposure,0)
  assert.equal(m.delta,null)
  assert.equal(blankSlide(flat),key)
  if(!key){
    // The blank-input check precedes lens falloff. Test the second guard
    // separately with a valid input and a fully saturated exposure.
    for(const [ev,result] of [[-8,'black'],[0,''],[6,'white']]){
      const slide=develop({width,data:flat.data.slice()},state,ev,99)
      assert.equal(blankSlide(slide),result)
    }
  }
}
console.log('PASS: E100 grey, skin, exposure, falloff, 16641 RGB patches, grain, yielding, blank frames')
