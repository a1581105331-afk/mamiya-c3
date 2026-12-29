import * as T from 'three'
import Clipper from 'clipper-lib'
import assert from 'node:assert/strict'
import {irisOpening} from '../../src/optics/optical-profile.mjs'
import {stops} from '../../src/camera/mechanics.mjs'
import {buildOptics} from '../../src/optics/optics.mjs'
import {opticBench} from '../../src/study/bench.mjs'

// Cover the full shutter clear aperture with projections of the five
// closed leaves, including drilled openings and the actual layer offsets.
// A set difference finds narrow slits that isolated ray samples can miss.
function checkClosedBank(blades){
  const {Clipper:C,ClipType,PolyType,PolyFillType}=Clipper
  const scale=1e5,v=new T.Vector3(),n=256
  const xy=(x,y)=>({X:Math.round(scale*x),Y:Math.round(scale*y)})
  const R=12.173/Math.cos(Math.PI/n)
  const bore=Array.from({length:n},(_,i)=>xy(R*Math.cos(i*2*Math.PI/n),R*Math.sin(i*2*Math.PI/n)))
  const sectors=blades.filter(o=>o.name.startsWith('Shutter')).map(o=>{
    const {shape,holes}=o.geometry.parameters.shapes.extractPoints(12)
    return [shape,...holes].map(path=>path.map(p=>{
      v.set(p.x,p.y-o.parent.position.y,0).applyMatrix4(o.matrixWorld)
      return [v.x,v.y+16,v.z-3.77]
    }))
  })
  let count=0
  for(const inclination of [0,15,30,45]){
    const slope=Math.tan(inclination*Math.PI/180)
    for(let j=0;j<(inclination?36:1);j++){
      const xx=slope*Math.cos(Math.PI*j/18),yy=slope*Math.sin(Math.PI*j/18)
      const c=new C(),open=[]
      c.AddPath(bore,PolyType.ptSubject,true)
      for(const s of sectors)for(const [k,points] of s.entries()){
        const edge=points.map(([x,y,z])=>xy(x-z*xx,y-z*yy))
        if(C.Orientation(edge)!==(k===0))edge.reverse()
        c.AddPath(edge,PolyType.ptClip,true)
      }
      c.Execute(ClipType.ctDifference,open,PolyFillType.pftNonZero,PolyFillType.pftNonZero)
      const area=open.reduce((sum,path)=>sum+Math.abs(C.Area(path)),0)/(scale*scale)
      if(area>1e-8)throw Error('Shutter light leak '+inclination+'° '+(j*10)+'° '+area+' mm²')
      count++
    }
  }
  return count
}

const readout=[]
for(const mm of [80,105]){
  const root=new T.Group(), train=buildOptics(root,mm)
  const glass=[],blades=[]
  root.traverse(o=>{
    if(o.userData.opticalGlass)glass.push(o)
    if(/^(Iris|Shutter) blade \d$/.test(o.name))blades.push(o)
  })
  assert.equal(blades.length,10)
  const sub=root.getObjectByName('Shutter · sub-blade 730-2034')
  assert.equal(sub.userData.gauge,.07)
  assert.deepEqual(train.shutter.pivots.map(o=>o.children[0].userData.gauge),[.04,.04,.05,.05,.04])
  const count=mm===80?5:4
  assert.equal(glass.length,mm===80?11:8)
  assert.equal(glass.filter(o=>o.userData.action==='aperture').length,count)
  for(const g of glass){
    assert.equal(g.material.transmission,1)
    assert.ok(g.material.thickness>0)
    const [a,b]=g.userData.surfaces
    assert.ok(a[1]>b[1])
  }
  const d=new T.Vector3(0,0,-1)
  function intercepts(x,y,parts=blades){
    return new T.Raycaster(new T.Vector3(x,y-16,40),d).intersectObjects(parts,false)
  }
  train.drive(.5,0)
  root.updateMatrixWorld()
  assert.equal(intercepts(.09,.03,glass).length,count)
  assert.match(intercepts(0,0)[0].object.name,/^Shutter blade/)
  assert.equal(checkClosedBank(blades),109)
  for(const f of stops(mm)){
    const fraction=stops(mm)[0]/f
    train.drive(fraction,1)
    root.updateMatrixWorld()
    assert.equal(intercepts(0,0).length,0)
    let radius=13
    for(let i=0;i<12;i++){
      const r=i*Math.PI/30
      let low=0,high=12.5
      for(let j=0;j<11;j++){
        const mid=(low+high)/2
        if(intercepts(mid*Math.sin(r),mid*Math.cos(r)).length)high=mid
        else low=mid
      }
      radius=Math.min(radius,high)
    }
    assert.ok(Math.abs(radius-irisOpening(mm,fraction))<.085,'Unexpected iris radius at f/'+f)
  }
  // Sweep the real stamped contours through the full cam stroke. Fivefold
  // symmetry lets us test one sector and all four neighbouring shafts.
  // Exploding and operating the real parts on the bench cannot change the
  // aperture or shutter position in normal use or mutate any surface.
  const stage=new T.Scene(),bench=opticBench({optics:()=>train},stage)
  stage.add(root)
  const save=()=>{
    const parts=[]
    root.traverse(o=>parts.push([o.position.toArray(),o.rotation.toArray(),o.visible,o.matrixAutoUpdate,o.layers.mask,o.material?.id]))
    return parts
  }
  train.drive(.42,0)
  const before=save()
  for(const mode of ['all','glass','shutter','iris']){
    bench.pose(mm,{mode,split:true,open:true,aperture:16},4)
    stage.updateMatrixWorld()
    const visible=[]
    stage.traverseVisible(o=>{if(o.userData.opticalGlass)visible.push(o)})
    assert.equal(visible.length,mode==='all'||mode==='glass'?count:0)
    if(mode==='glass'){
      const ranges=visible.map(o=>new T.Box3().setFromObject(o,true))
      for(let i=1;i<count;i++)assert.ok(ranges[i].max.z<ranges[i-1].min.z)
    }
    bench.reset()
    stage.updateMatrixWorld()
    assert.deepEqual(save(),before)
    assert.equal(train.iris.fraction,.42)
    assert.equal(train.shutter.fraction,0)
  }
  if(mm!==80)continue
  for(const [name,bank,maxR] of [['Shutter',train.shutter,12.173],['Iris',train.iris,12.149]]){
    const blade=blades.find(o=>o.name===name+' blade 1')
    const edge=blade.geometry.parameters.shapes.getPoints(12)
    const pin=blade.parent.position.y,step=2*Math.PI/5
    let outside=0,pinGap=99,postGap=99
    const driver=root.getObjectByName(name+' · driving pin 1')
    const post=root.getObjectByName(name+' · shouldered post 1')
    assert.ok(post&&driver)
    function inside(x,y){
      let hit=false
      for(let i=1;i<edge.length;i++){
        const p=edge[i-1],q=edge[i]
        if((p.y>y)!==(q.y>y)&&x<(q.x-p.x)*(y-p.y)/(q.y-p.y)+p.x)hit=!hit
      }
      return hit
    }
    for(let k=0;k<=100;k++){
      bank.drive(k/100)
      root.updateMatrixWorld()
      const w=driver.getWorldPosition(new T.Vector3())
      if(name==='Iris'){
        const local=bank.track.worldToLocal(w.clone())
        assert.ok(Math.abs(local.y-11.9)<.00001&&local.x>4.82&&local.x<13.38)
      }else{
        const local=bank.pivots[0].worldToLocal(w.clone())
        const x=local.x-1.01,y=local.y-2.22
        assert.ok(Math.abs(y*Math.cos(.667)-x*Math.sin(.667))<.00001&&Math.hypot(x,y)<.493)
      }
      const a=blade.parent.rotation.z,u=pin*Math.sin(a),v=pin*(1-Math.cos(a))
      for(const p of edge)outside=Math.max(outside,Math.hypot(p.x+u,p.y-v))
      // Probe fixed shoulder posts and the adjacent moving drive pins
      // in the coordinate system of each physical stamped outline.
      for(const [point,start,r] of [[post.getWorldPosition(new T.Vector3()),0,.63],[w,1,name==='Iris'?.403:.465]]){
        for(let j=start;j<5;j++){
          const local=bank.pivots[j].worldToLocal(point.clone())
          const x=local.x,y=local.y+pin
          assert.ok(!inside(x,y))
          for(let i=1;i<edge.length;i++){
            const p=edge[i-1],q=edge[i],dx=q.x-p.x,dy=q.y-p.y
            const t=Math.max(0,Math.min(1,((x-p.x)*dx+(y-p.y)*dy)/(dx*dx+dy*dy||1)))
            postGap=Math.min(postGap,Math.hypot(p.x+t*dx-x,p.y+t*dy-y)-r-.011)
          }
        }
      }
      for(let j=1;j<5;j++){
        const x=-pin*Math.sin(step*j-a)-u,y=pin*Math.cos(step*j-a)+v
        assert.ok(!inside(x,y),'Adjacent post inside '+name+' leaf')
        for(let i=1;i<edge.length;i++){
          const p=edge[i-1],q=edge[i],dx=q.x-p.x,dy=q.y-p.y
          const t=Math.max(0,Math.min(1,((x-p.x)*dx+(y-p.y)*dy)/(dx*dx+dy*dy||1)))
          pinGap=Math.min(pinGap,Math.hypot(p.x+t*dx-x,p.y+t*dy-y)-.55-.011)
        }
      }
      for(let direction=0;direction<72;direction++){
        const dirs=Array.from({length:5},(_,j)=>step*(direction/72+j))
        const dx=dirs.map(Math.cos),dy=dirs.map(Math.sin)
        let pastEdge=false
        for(let r=0;r<maxR;r+=.1){
          let covered=false
          for(let j=0;j<5;j++)if(inside(r*dx[j]-u,r*dy[j]+v)){covered=true;break}
          if(k===0)assert.ok(covered,'Light leak across closed '+name)
          if(!covered&&pastEdge)assert.fail('Gap between '+name+' leaves at '+k+'%')
          if(covered)pastEdge=true
        }
      }
    }
    assert.ok(outside+.011<24.04)
    assert.ok(pinGap>.035,'Adjacent post clearance '+pinGap)
    assert.ok(postGap>.025,'Actuator or standoff inside leaf '+postGap)
    readout.push([name,'travel to',outside.toFixed(2),'mm, post clearance',pinGap.toFixed(3),'mm'].join(' '))
  }
}
console.log(readout.join('\n'))
