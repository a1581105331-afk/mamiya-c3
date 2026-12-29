import assert from 'node:assert/strict'
import {screwThread,threadRadius,tripodThread,cableThread,filterThread,silverFilterThread,ferruleThread} from '../../src/camera/threads.mjs'

const turn=Math.PI*2
for(const s of [tripodThread,filterThread,silverFilterThread,cableThread,ferruleThread]){
  const g=screwThread(s)
  const p=g.attributes.position,n=g.attributes.normal
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=Math.hypot(x,y),k=Math.atan2(y,x)
    assert.ok(Math.abs(threadRadius(s,z,k)-r)<.000005)
    assert.ok((x*n.getX(i)+y*n.getY(i))*(s.outer?1:-1)>0)
    // Test fully formed flanks at both endpoints of the helical step.
    const runout=s.pitch*.335
    if(z>s.from+runout&&z+.093<s.to-runout){
      const other=threadRadius(s,z+.093,k+turn*.093/s.pitch)
      assert.ok(Math.abs(other-r-(s.taper||0)*.093)<.000005)
    }
  }
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2)
    assert.ok(a!==b&&b!==c&&a!==c)
  }
  g.dispose()
}
// Sweep the taper in both the axial and angular directions. The male
// thread's phase changes with lift. After breakaway it must clear the bore.
let min=Infinity
for(let j=0;j<112;j++){
  const lift=j/111*3.39
  const spin=lift*turn/ferruleThread.pitch
  for(let i=0;i<=230;i++){
    const z=ferruleThread.from+(ferruleThread.to-ferruleThread.from)*i/230
    if(z+lift>cableThread.to)continue
    for(let k=0;k<32;k++){
      const u=k*turn/32
      const gap=threadRadius(cableThread,z+lift,u+spin)-threadRadius(ferruleThread,z,u)
      min=Math.min(min,gap)
    }
  }
}
assert.ok(min>.05)
console.log('Threaded fittings, right-hand lead and taper engagement passed. Minimum radial clearance in the model',min.toFixed(3),'mm')
