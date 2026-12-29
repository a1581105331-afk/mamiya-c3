import * as T from 'three'
import assert from 'node:assert/strict'
import {blackCells,blackCellDepth} from '../../src/optics/optical-stops.mjs'
import {retainerProfile,turnRetainer} from '../../src/camera/lens/retainer.mjs'
import {finderOffset,section} from '../../src/optics/optical-profile.mjs'

const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(a-x)*(v-y)
const square=v=>v*v
function clearance(p,a,b){
  const x=p[0]-a[0],y=p[1]-a[1],dx=b[0]-a[0],dy=b[1]-a[1]
  const s=Math.min(1,Math.max(0,(x*dx+y*dy)/(dx*dx+dy*dy)))
  return Math.hypot(x-s*dx,y-s*dy)
}

for(const [name,cell] of Object.entries(blackCells)){
  const viewing=name==='viewing'
  const profile=retainerProfile(cell,viewing),n=profile.length
  const g=turnRetainer(cell,viewing)
  const {position,normal,c3Polish}=g.attributes
  let gap=Infinity,area=0,crests=0,overGlass=Infinity
  const [apex,edge,r]=section[80][0],sag=apex-edge
  const radius=(r*r+sag*sag)/(2*sag),centre=apex-radius+(viewing?finderOffset:0)
  const steps=position.count/(n+1)-1
  for(let i=0;i<n;i++){
    const a=profile[i],b=profile[(i+1)%n]
    area+=cross([0,0],a,b)
    if(c3Polish.getX(i)>.999&&c3Polish.getX((i+n-1)%n)<.99)crests++
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue
      const c=profile[j],d=profile[(j+1)%n]
      assert.ok(!(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0),
        name+' self-intersection '+i+'/'+j)
      gap=Math.min(gap,clearance(a,c,d),clearance(b,c,d),clearance(c,a,b),clearance(d,a,b))
    }
    for(let k=0;k<=20;k++){
      const rho=(a[0]+k*(b[0]-a[0])/20)*Math.cos(Math.PI/steps)
      const z=a[1]+k*(b[1]-a[1])/20+blackCellDepth
      if(rho<=r)overGlass=Math.min(overGlass,z-centre-Math.sqrt(square(radius)-square(rho)))
    }
  }
  assert.ok(area>0&&gap>1e-4,'Open or reversed meridian')
  assert.equal(crests,cell.count)
  assert.ok(overGlass>0,'Pinched front glass')
  // For the taking lens the narrowest inscribed polygon must pass a
  // parallel marginal ray at f/2.8, even halfway between radial stations.
  const opening=Math.min(...profile.map(a=>a[0]))*Math.cos(Math.PI/steps)
  assert.ok(opening>(viewing?11.70:80/(2*2.8)))
  const ids=[],points=new Map(),edges=new Map(),faces=g.index.array
  for(let i=0;i<position.count;i++){
    const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*1e5)).join('/')
    if(!points.has(key))points.set(key,points.size)
    ids.push(points.get(key))
    assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5)
  }
  for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
    const a=ids[faces[i+j]],b=ids[faces[i+(j+1)%3]]
    assert.notEqual(a,b)
    const key=a<b?a+'/'+b:b+'/'+a
    const val=edges.get(key)??0,bit=a<b?1:2
    assert.equal(val&bit,0,'Two faces use the same edge in the same direction')
    edges.set(key,val|bit)
  }
  assert.equal(points.size,n*steps)
  assert.equal(edges.size,points.size+faces.length/3)
  for(const value of edges.values())assert.equal(value,3,'Torn or reversed surface')
  console.log(name,crests,'ridges',faces.length/3,'faces',opening.toFixed(4),'mm clear radius',overGlass.toFixed(5),'mm computed sag clearance')
}
