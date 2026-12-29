import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {projectDyes,lightTable,toneTable} from '../../src/film/positive.mjs'
import {capture,projection} from '../../src/film/daylight.mjs'
import {chapters,practiceCamera,doStep} from '../../src/guide/lessons.mjs'
import {cueFor,pawlIndex} from '../../src/audio/mechanical-sound.mjs'
import {cues} from '../../src/audio/cues.mjs'

// A daylight wedge must never reverse direction, even close to D-min.
assert.equal(projection.length,61)
for(const row of capture)assert.ok(Math.abs(row.reduce((a,b)=>a+b,0)-1)<1e-6)
const cube=lightTable()
assert.equal(cube.length,3*17**3)
assert.ok(cube.every(v=>v>=0&&v<=255/256))
function positive(patch,ev=0){
 const data=new Uint8ClampedArray([...(Array.isArray(patch)?patch:[patch,patch,patch]),255])
 const pixels={data,width:1}
 projectDyes(pixels,toneTable(ev))
 assert.equal(data[3],255)
 return Array.from(data.slice(0,3))
}
const steps=Array.from({length:256},(_,i)=>positive(i))
for(const [k,step] of steps.entries()){
 assert.ok(Math.max(...step)-Math.min(...step)<=8)
 if(k)for(let c=0;c<3;c++)assert.ok(step[c]>=steps[k-1][c])
}
assert.ok(Math.max(...steps[0])<10)
assert.ok(Math.min(...steps[255])>=248)
assert.ok(steps[118].every(c=>Math.abs(c-118)<4))
for(const v of [40,90,118,170,202]){
 const under=positive(v,-1),neutral=positive(v),over=positive(v,1)
 for(let k=0;k<3;k++)assert.ok(under[k]<neutral[k]&&neutral[k]<over[k])
}
const sky=positive([85,154,217]),skin=positive([184,145,123]),leaf=positive([45,94,51])
assert.ok(sky[2]>sky[1]&&sky[1]>sky[0]&&sky[2]<248)
assert.ok(skin[0]>skin[1]&&skin[1]>skin[2]&&skin[0]<222)
assert.ok(leaf[1]>leaf[2]&&leaf[2]>leaf[0])

// Validate every cue and every accepted mechanical step of the five chapters.
let last=0
for(const [name,[offset,duration]] of Object.entries(cues)){
 assert.ok(offset-last>.08&&duration>0,name)
 last=offset+duration
 const bytes=readFileSync('assets/audio/'+name+'.mp3')
 assert.ok(bytes.length>520&&bytes.toString('ascii',0,3)==='ID3',name)
}
assert.ok(readFileSync('assets/audio/camera-foley.mp3').length>100000)
// Splitting a rotation into fine or coarse steps preserves all contacts.
assert.ok(Math.abs(cues.gear[1]/16-.055)<.00005)
assert.ok(cues.reverse[1]>.56)
for(const angle of [.001,3.19,4.48,16.79,18.96]){
 for(const samples of [10,60,120,960]){
   let count=0
   for(let i=0;i<samples;i++){
     const start=pawlIndex(i/samples,angle),end=pawlIndex((i+1)/samples,angle)
     assert.ok(end>=start)
     count+=end-start
   }
   assert.equal(count,pawlIndex(1,angle))
 }
}
assert.equal(pawlIndex(1,0),0)
assert.equal(pawlIndex(.5,4*Math.PI),27)
assert.equal(cueFor('fire',{speed:'B'}),'release')
assert.equal(cueFor('close',{}),'close')
for(const n of [1,2,4,8,15]){
 const name=cueFor('fire',{speed:n})
 assert.ok(cues[name][1]>1/n&&cues[name][1]<1/n+.23,name)
}
for(const [i,lesson] of chapters.entries()){
 const camera=practiceCamera(i)
 for(const step of lesson.steps){
   const result=doStep(camera,step)
   assert.ok(result.ok,step.title)
   if(step.action)assert.ok(cues[cueFor(step.action,camera)],step.title)
 }
}
console.log('E100 daylight response, 256 neutral steps, exposure and 35 cues across five lessons passed')
