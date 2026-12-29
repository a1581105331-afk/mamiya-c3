import assert from 'node:assert/strict'
import {finderResolution,cleanFinder} from '../src/finder.mjs'
import {prove,sample,reference} from '../src/film.mjs'
import {develop} from '../src/slide.mjs'
import {nextFrameTime} from '../src/phone.mjs'

// A single stall should not resize the live canvas. Increase quality only
// when there is both sustained time to spare and real source detail.
const scale=finderResolution()
const size=()=>scale.size(404,3,1080)
assert.equal(size(),864)
scale.measure(217)
assert.equal(size(),864)
for(let i=0;i<80;i++){size();scale.measure(5)}
assert.equal(size(),864)
assert.equal(scale.size(315,2,1080),630)
assert.equal(scale.size(404,3,719),718)
assert.equal(scale.size(404,3,480),480)
for(let i=0;i<120;i++){size();scale.measure(58)}
assert.equal(size(),540)
assert.equal(scale.interval(),46)
for(let i=0;i<45;i++){size();scale.measure(5)}
assert.ok(size()>540)
assert.equal(scale.interval(),32)
const accepted=(times,gap)=>{
  let next=0,frames=0
  for(const time of times)if(time>=next){next=nextFrameTime(time,next,gap);frames++}
  return frames
}
const even=Array.from({length:60},(_,i)=>1000+i*1000/60)
const jitter=Array.from({length:15},(_,i)=>[1000+i*200/3,1050+i*200/3]).flat()
assert.equal(accepted(jitter,scale.interval()),30)
assert.ok(accepted(even,scale.interval())<=32)
assert.equal(accepted(even,46),20)
assert.equal(accepted(even,0),60)

const width=128,make=fn=>{
  const data=new Uint8ClampedArray(width*width*4)
  for(let i=0;i<width*width;i++)data.set(fn(i%width,Math.floor(i/width)),i*4)
  return {data,width}
}
const copy=p=>({data:p.data.slice(),width:p.width})
const fixed=p=>{
  const q=copy(p)
  cleanFinder(q)
  assert.deepEqual(q,p)
}
fixed(make(()=>[55,60,86,255]))
fixed(make((x,y)=>[x<64?16:217,y<64?205:9,x<64?79:212,255]))
fixed(make((x,y)=>x===32||y===96?[231,225,240,255]:[22,29,35,255]))

let seed=772
const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>28)-7.5
const input=make((x,y)=>{
  const v=79+noise()
  return [v+noise(),v+noise(),v+noise(),(x+y)%256]
})
const filtered=copy(input)
cleanFinder(filtered)
// Verify the rolling two-row window against a direct, non-mutating 3×3
// calculation. In particular, do not bleed filtered neighbours forward.
const p=input.data
for(let y=1;y<width-1;y++)for(let x=1;x<width-1;x++){
  const i=4*(y*width+x),s=4*width
  const diff=[0,1,2].map(c=>{
    let v=-9*p[i+c]
    for(const row of [-s,0,s])for(const column of [-4,0,4])v+=p[i+row+column+c]
    return v
  })
  const horizontal=[-s,0,s].reduce((sum,dy)=>sum+p[i+dy-3]-p[i+dy+5],0)
  const slope=Math.max(2*Math.abs(horizontal),5*Math.abs(p[i-s+1]-p[i+s+1]))
  const delta=Math.max(slope,...diff.map(Math.abs))
  const limit=9*[27,29,28,24,20,17,15,13][p[i+1]>>5]
  const t=Math.max(0,Math.min(1,(delta/limit-.36)/.64))
  const strength=Math.round(177*(1-t*t*(3-2*t)))
  for(let c=0;c<3;c++)assert.equal(filtered.data[i+c],Math.round(p[i+c]+diff[c]*strength/2048))
}
const energy=p=>{
  let l=0,c=0
  for(let i=0;i<p.data.length;i+=4){
    const a=p.data
    l+=((a[i]+2*a[i+1]+a[i+2])/4-79)**2
    c+=(a[i]-a[i+2])**2
    assert.equal(a[i+3],input.data[i+3])
  }
  return [l,c]
}
const before=energy(input),after=energy(filtered)
assert.ok(after.every((e,k)=>e<before[k]*.55))
// Neither reusing scanlines nor switching resolutions may retain a frame.
cleanFinder(make(()=>[200,150,90,255]))
const again=copy(input)
cleanFinder(again)
assert.deepEqual(again,filtered)
cleanFinder({width:6,data:new Uint8ClampedArray(144)})
fixed(make(()=>[123,127,111,255]))

// Meter and original-comparison frame use unfiltered input. A clean
// preview is deterministic and never gets the developed slide's grain.
let output
const context={canvas:{width},getImageData:()=>copy(input),putImageData:a=>{output=a}}
for(const quick of [true,false]){
  const s={lens:80,aperture:5.6,speed:125,focus:0,light:{ev:reference},quick},spot={x:.4,y:.6}
  const {pixels,...meter}=sample(context,s,spot)
  const {pixels:rendered,...reading}=prove(context,s,spot,true,true)
  assert.deepEqual(reading,meter)
  assert.deepEqual(output,develop(copy(filtered),s,meter.exposure))
  assert.deepEqual(rendered,output)
  assert.deepEqual(pixels,input)
  output=null
  assert.deepEqual(prove(context,s,spot,false,false).pixels,input)
  assert.equal(output,null)
  prove(context,s,spot,true)
  assert.deepEqual(output,develop(copy(input),s,meter.exposure))
}
console.log('Finder resolution, texture, noise, meter and original comparison OK')
