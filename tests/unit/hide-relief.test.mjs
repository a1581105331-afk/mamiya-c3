import assert from 'node:assert/strict'
import * as T from 'three'
import {embossHide,workingHide} from '../../src/materials/hide-relief.mjs'

// Exercise a complete period, including distorted shapes near the perimeter.
// Every cap triangle must face out and together they must cover the blank once.
for(const sx of [1,.681]){
  const w=35.5*sx,h=33.3
  const blank=new T.BoxGeometry(w,h,.72).toNonIndexed()
  const surface=embossHide(blank,null,.36,w,h,true,h/2,sx)
  for(const mesh of [surface,workingHide(surface),workingHide(surface,true)]){
    const {position:p,normal:n}=mesh.attributes,f=mesh.index.array
    let area=0,zMax=0,count=0
    for(let i=0;i<f.length;i+=3){
      const a=f[i],b=f[i+1],c=f[i+2]
      if(Math.min(n.getZ(a),n.getZ(b),n.getZ(c))<.1)continue
      const signed=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-
        (p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a))
      assert.ok(signed>=-1e-6,'Reversed stamp triangle '+signed)
      area+=signed*.5
      zMax=Math.max(zMax,p.getZ(a),p.getZ(b),p.getZ(c))
      count++
    }
    assert.ok(count>11000)
    assert.ok(Math.abs(area-w*h)<.05,'Gap around die '+(area-w*h))
    assert.ok(Math.abs(zMax-.36)<1e-6)
  }
}
console.log('Leather relief · both pitches, both moving meshes and stationary mesh passed')
