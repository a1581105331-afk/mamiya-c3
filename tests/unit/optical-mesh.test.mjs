import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import assert from 'node:assert/strict'
import {polished} from '../../src/optics/optical-solid.mjs'
import {buildOptics} from '../../src/optics/optics.mjs'
import {opticalPitch,parkedStandard,hoodZ,glassHeight,axleZ,maxDraw} from '../../src/camera/dimensions.mjs'
import {subjectDistance,bellowsFactor} from '../../src/optics/focus.mjs'
import {feed,roll} from '../../src/camera/transport/stock.mjs'
import {irisOpening,irisZ,section,exitCone} from '../../src/optics/optical-profile.mjs'
import {stops} from '../../src/camera/mechanics.mjs'
const norm=v=>v.normalize()
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const point=(a,k)=>v().fromBufferAttribute(a,k)
const tree=o=>o.geometry.boundsTree??(o.geometry.boundsTree=new MeshBVH(o.geometry,{indirect:true}))

// Verify a single oriented closed shell, welding coincident points on
// the two chamfer seams (different normals, exactly the same geometry).
function checkSolid(geometry){
  const {position,normal}=geometry.attributes
  const vertices=new Map(),ids=[],edges=new Set()
  for(let i=0;i<position.count;i++){
    const a=point(position,i).toArray().join('/')
    if(!vertices.has(a))vertices.set(a,vertices.size)
    ids.push(vertices.get(a))
  }
  const ix=geometry.index.array
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j],b=ix[j+1],c=ix[j+2],p=point(position,a)
    const axis=point(position,b).sub(p).cross(point(position,c).sub(p))
    assert.ok(axis.dot(point(normal,a))>1e-9)
    for(const [x,y]of [[a,b],[b,c],[c,a]]){
      const code=ids[x]*vertices.size+ids[y]
      assert.ok(!edges.has(code))
      edges.add(code)
    }
  }
  for(const k of edges)assert.ok(edges.has(k%vertices.size*vertices.size+Math.floor(k/vertices.size)))
  assert.equal(vertices.size-edges.size/2+ix.length/3,2)
}

// Independent mesh test. Use the original triangle positions and interpolated
// polished normals. Do not call the sphere/plane function evaluated in GLSL.
function follow(cells,blockers,x,y,slope,datum,film,reverse=false){
  const ray=reverse?new T.Ray(v(0,0,datum),norm(v(0,slope,1))):
    new T.Ray(v(x,y-slope*(42-datum),42),norm(v(0,slope,-1)))
  let current=1,skip=false,atIris
  function advance(piece,interfaceIOR){
    const hit=tree(piece).raycastFirst(ray,T.DoubleSide,skip?.022:.0001)
    if(!hit)return false
    for(const other of blockers){
      if(tree(other).raycastFirst(ray,T.DoubleSide,.00001,hit.distance))return false
    }
    const ids=[hit.face.a,hit.face.b,hit.face.c]
    const {position,normal}=piece.geometry.attributes
    const triangle=new T.Triangle(...ids.map(i=>point(position,i)))
    const w=triangle.getBarycoord(hit.point,v())
    const n=norm(point(normal,ids[0]).multiplyScalar(w.x)
        .addScaledVector(point(normal,ids[1]),w.y).addScaledVector(point(normal,ids[2]),w.z))
    const d=ray.direction
    if(n.dot(d)>0)n.negate()
    const t=current/interfaceIOR,c=-n.dot(d),q=1-t*t*(1-c*c)
    // A bevel or the opaque ground cylinder is not a polished cap.
    if(q<0||Math.hypot(hit.point.x,hit.point.y)>piece.geometry.userData.polishedRadius+1e-5||Math.abs(n.z)<.8)return false
    if(ray.origin.z>irisZ&&hit.point.z<irisZ)atIris=ray.at((irisZ-ray.origin.z)/d.z,v())
    ray.origin.copy(hit.point)
    d.multiplyScalar(t).addScaledVector(n,t*c-Math.sqrt(q)).normalize()
    current=interfaceIOR
    return true
  }
  for(const [k,part] of cells.entries()){
    const next=cells[k+1]
    if(!skip&&!advance(part,part.material.ior))return null
    const bond=next&&Math.abs(part.userData.surfaces[reverse?0:1][0]-next.userData.surfaces[reverse?1:0][0])<.01
    if(!advance(part,bond?next.material.ior:1))return null
    skip=bond
  }
  const dz=(film-ray.origin.z)/ray.direction.z
  for(const o of blockers)if(tree(o).raycastFirst(ray,T.DoubleSide,.0001,dz))return null
  return {ray,atIris,sensor:ray.at(dz,v())}
}
// Check the closed volumes too. Coplanar cylindrical rim facets can
// return a false positive from an unbounded plane intersection. Reject
// disjoint triangle boxes independently, including along the board axis.
const identity=new T.Matrix4()
function separate(a,b){
  const ca=new T.Box3(),cb=new T.Box3()
  const touch=tree(a).bvhcast(tree(b),identity,{intersectsTriangles:(x,y)=>{
    ca.setFromPoints([x.a,x.b,x.c])
    cb.setFromPoints([y.a,y.b,y.c])
    return ca.intersectsBox(cb)&&x.intersectsTriangle(y)
  }})
  assert.ok(!touch,a.name+' touches '+b.name)
}
const filmZ=axleZ+feed.axle-feed.surface+roll.paper+roll.film
const foldedZ=hoodZ-(glassHeight-(opticalPitch-7))
const axis=parkedStandard+.45
for(const mm of [80,105]){
  const root=new T.Group(),t=buildOptics(root,mm)
  // Trace from the film through the actual cemented rear group to both
  // stops. Neither the glass nor the two pupil sizes are symmetric about
  // the aperture. A thin-lens bellows factor is not an independent oracle.
  const back=t.rear.children.filter(o=>o.userData.opticalGlass).reverse()
  assert.equal(back.length,2)
  function fromFilm(distance){
    return [t.shutter,t.iris].map(({ring})=>{
      const slope=.0016
      const test=follow(back,[],0,0,slope,-distance,ring.position.z,true)
      const projected=test.sensor.y/slope
      const [b,d]=ring.userData.toFilm
      assert.ok(Math.abs(b+distance*d-projected)<.011,'Stop projection '+projected)
      return projected
    })
  }
  assert.equal(subjectDistance(mm,0),Infinity)
  assert.ok(Math.abs(subjectDistance(mm,maxDraw[mm])-(mm===80?327.696:581.77))<.05)
  const z=axis-filmZ, openProjection=fromFilm(z), closeProjection=fromFilm(z+maxDraw[mm])
  const projectedCone=(banks,projection)=>{
    const slope=Math.min(...banks.map((a,i)=>a.openingRadius/projection[i]))
    return Math.sin(Math.atan(slope))**2
  }
  for(const f of stops(mm)){
    const full=stops(mm)[0]/f
    t.drive(full,1)
    const apertures=[t.shutter,t.iris].map(o=>o.ring.userData)
    const wide=exitCone(apertures,axis-filmZ)
    const extended=exitCone(apertures,axis-filmZ+maxDraw[mm])
    assert.ok(Math.abs(4*f*f*wide-1)<.052)
    assert.ok(extended>0&&extended<wide)
    assert.ok(Math.abs(wide/projectedCone(apertures,openProjection)-1)<.0003)
    assert.ok(Math.abs(extended/projectedCone(apertures,closeProjection)-1)<.0003)
    for(const fraction of [0,.17,.25,.41,.52,.66,.84,1]){
      const draw=fraction*maxDraw[mm]
      const factor=bellowsFactor(mm,draw,f)
      assert.ok(Math.abs(exitCone(apertures,z+draw)/wide*factor-1)<.00001)
    }
    t.drive(full,0)
    assert.equal(exitCone(apertures,axis-filmZ),0)
  }
  for(const finder of [false,true]){
    const cells=[],obstacles=[]
    const assembly=finder?[t.finder]:[t.front,t.mid,t.rear]
    for(const g of assembly)for(const part of g.children)if(part.isMesh){
      if(part.userData.opticalGlass)cells.push(part)
      else obstacles.push(part)
    }
    for(const [j,lens] of cells.entries()){
      assert.ok(lens.geometry.userData.polishedRadius<lens.userData.clearRadius)
      checkSolid(lens.geometry)
      const {entrySide,clearRadius,surfaces}=lens.userData
      if(entrySide){
        const g=polished(clearRadius,...surfaces,entrySide)
        checkSolid(g)
        const moving=new T.Mesh(g)
        moving.matrixWorld.copy(lens.matrixWorld)
        for(const other of [...cells,...obstacles])if(other!==lens)separate(moving,other)
      }
      for(const other of [...cells.slice(j+1),...obstacles])separate(lens,other)
    }
    const plate=(finder?foldedZ:filmZ)-axis
    const datum=section[mm][0][0]
    const trace=(x,y=0,tan=0,extra=obstacles)=>follow(cells,extra,x,y,tan,datum,plate)
    const h=.074,paraxial=trace(h)
    const {direction:d,origin:p}=paraxial.ray
    const f=h*d.z/d.x,focus=p.z-p.x*d.z/d.x
    assert.ok(Math.abs(f-mm)<.007,'Focal length '+f)
    assert.ok(Math.abs(plate-focus)<.008,'Infinity register '+focus)
    const r=finder&&mm===80?11.61:mm/(2*stops(mm)[0])
    let largest=0,irisMiss=0,miss=0
    for(let i=1;i<=60;i++){
      const h=r*i/60,angle=i*2.4
      const hit=trace(h*Math.cos(angle),h*Math.sin(angle))
      if(!hit){miss++;continue}
      const sensor=hit.sensor
      largest=Math.max(largest,Math.hypot(sensor.x,sensor.y))
      if(!finder)irisMiss=Math.max(irisMiss,Math.abs(Math.hypot(hit.atIris.x,hit.atIris.y)-irisOpening(mm,i/60)))
    }
    assert.equal(miss,0,'Clipped axial fan')
    assert.ok(largest<(mm===80?.078:.044),'Axial error '+largest)
    assert.ok(irisMiss<.003,'Physical iris target '+irisMiss)
    let maximum=0,traced=0
    for(const dist of [12,24,28,34,39.6]){
      let peak=0,sum=0,hits=0
      const tilt=dist/mm
      for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++){
        const hit=trace(i*r/10,j*r/10-tilt*(mm===80?12.5:15),tilt)
        if(!hit||(!finder&&Math.hypot(hit.atIris.x,hit.atIris.y)>irisOpening(mm,1)))continue
        const err=Math.hypot(hit.sensor.y-dist,hit.sensor.x)
        sum+=err*err;peak=Math.max(peak,err);hits++
      }
      const rms=Math.sqrt(sum/hits)
      assert.ok(hits>=100,'Insufficient clear aperture at '+dist)
      assert.ok(peak<.29,'Field error at '+dist+' mm = '+peak)
      assert.ok(rms<.112,'RMS at '+dist+' mm = '+rms)
      maximum=Math.max(maximum,rms)
      traced+=hits
    }
    console.log(mm+' mm '+(finder?'viewing':'taking')+' mesh, '+traced+' off-axis rays, max field RMS '+maximum.toFixed(3)+' mm')
  }
}
