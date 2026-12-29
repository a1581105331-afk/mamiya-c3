import {strict as assert} from 'node:assert'
import * as T from 'three'
import {springSection,springHalfGauge,pressureTongue,springLength,lowerLength} from '../../src/camera/back/spring.mjs'
import {takeupRoof} from '../../src/camera/dimensions.mjs'
import {spool,rollRadius} from '../../src/camera/transport/stock.mjs'

let checked=0,largest=0,least=Infinity,longest=0
function sweep(supply){
  const section=springSection(supply)
  const expected=supply?lowerLength:springLength,steps=340
  const rest=section(0),Y0=rest.Y.slice(),Z0=rest.Z.slice()
  for(const roll of [0,spool.core,rollRadius]){
    let prev
    for(let i=0;i<=steps;i++){
      const u=i/steps,depth=roll?u*17:0
      const stock=roll||T.MathUtils.lerp(spool.core,rollRadius+.108,u)
      const height=(supply?-2.019:2.873)*Math.min(1,depth*depth/65)
      const {Y,Z}=section(stock+.146,height,depth)
      let arc=0,close=Infinity
      for(let j=1;j<Y.length;j++){
        const dy=Y[j]-Y[j-1],dz=Z[j]-Z[j-1]
        const len=Math.hypot(dy,dz)
        const t=T.MathUtils.clamp(((height-Y[j-1])*dy+(depth-Z[j-1])*dz)/(len*len),0,1)
        const d=Math.hypot(Y[j-1]+t*dy-height,Z[j-1]+t*dz-depth)-stock-springHalfGauge
        close=Math.min(close,d);arc+=len
        if(prev)largest=Math.max(largest,Math.hypot(Y[j]-prev.Y[j],Z[j]-prev.Z[j]))
        if(j<=3){
          assert.equal(Y[j],Y0[j]);assert.equal(Z[j],Z0[j])
        }else{
          assert.ok(Z[j]>-12.66&&Z[j]<12.5,'clears casting')
          if(!supply)assert.ok(Z[j]-Y[j]>-takeupRoof+.297,'clears bevel')
        }
      }
      longest=Math.max(longest,Math.abs(arc-expected))
      least=Math.min(least,close)
      if(!depth)assert.ok(close<.078,'tongue follows seated roll')
      if(i===steps&&roll){
        assert.deepEqual(Y,Y0)
        assert.deepEqual(Z,Z0)
      }
      checked++
      prev={Y:Y.slice(),Z:Z.slice()}
    }
  }
}

// Merge coincident normal seams for this check only. Every geometric
// edge needs exactly two incident faces with opposite winding, including
// the thin rolled lips and the inside of both bores.
function closed(g){
  const pos=g.attributes.position,norm=g.attributes.normal,map=new Map()
  const key=i=>[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(1e5*v)).join('/')
  const v=i=>new T.Vector3().fromBufferAttribute(pos,i)
  const n=i=>new T.Vector3().fromBufferAttribute(norm,i)
  function edge(i,j){
    const a=key(i),b=key(j)
    assert.notEqual(a,b)
    const name=a<b?a+'-'+b:b+'-'+a
    const used=map.get(name)??{count:0,sign:0}
    used.count++
    used.sign+=a<b?1:-1
    map.set(name,used)
  }
  const idx=g.index.array
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    edge(a,b);edge(b,c);edge(c,a)
    const normal=v(b).sub(v(a)).cross(v(c).sub(v(a)))
    assert.ok(normal.dot(n(a).add(n(b)).add(n(c)))>0,'inverted face '+i/3)
  }
  for(const [name,{count,sign}] of map){
    assert.equal(count,2,'edge '+name)
    assert.equal(sign,0,'orientation '+name)
  }
}
for(const supply of [true,false]){
  sweep(supply)
  const root=new T.Group(),obj=new T.Group()
  const press=pressureTongue(root,supply)
  const g=root.getObjectByName(supply?'Lower spring':'Polished spring tongue').geometry
  const free=g.attributes.position.array.slice()
  closed(g)
  for(const r of [spool.core,8.12,rollRadius+.069]){
    press(obj,r)
    closed(g)
  }
  obj.position.z=22;press(obj,rollRadius)
  assert.deepEqual(g.attributes.position.array,free,'fails to spring back')
}
assert.ok(largest<.24,'deflection jumped '+largest)
assert.ok(least>.015,'contact reserve '+least)
assert.ok(longest<1e-11)
console.log(checked+' bends, constant arc ±'+longest.toExponential(2)+' mm, minimum stock gap '+least.toFixed(3)+' mm, max step '+largest.toFixed(3)+' mm. Both solids closed.')

