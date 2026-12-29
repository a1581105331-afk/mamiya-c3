import * as T from 'three'

// Front retaining rings, from the outer land through each turned
// corrugation to the glass seat, then back along the underside. The
// ridge radii are fitted to 4470 and 4484. Depths are reconstructed.
export function retainerProfile({face,rim,throat,foot,count,band,drop},viewing){
  const outer=rim+.484
  const path=[
    [outer,face-.16],[outer,face-.064],[outer-.021,face-.021],
    [outer-.064,face-.004],[rim+.304,face-.004],[rim+.225,face-.036],
    [rim+.096,face-.162],[rim+.054,face-.184]
  ]
  const pitch=band/count,rise=drop/count
  const section=[[0,0],[.068,-.017],[.198,-.006],[.468,.092],[.578,.176],
    [.648,.289],[.79,.976],[.843,1.086],[.903,1.11],[.967,1.047]]
  for(let j=0;j<count;j++)for(const [x,y] of section)
    path.push([rim-(j+x)*pitch,face-.19-(j+y)*rise])
  const r=rim-band,z=face-.19-drop
  path.push([r,z])
  if(viewing){
    path.push(
      [r-.103,z+.006],[r-.155,z-.015],[r-.204,z-.076],
      [r-.262,z-.104],[r-.408,z-.104],[r-.479,z-.147],
      [throat+.324,foot+.09],[throat+.272,foot+.061],
      [throat+.139,foot+.061],[throat+.06,foot+.042],[throat,foot],
      [throat-.084,foot-.08],[throat-.09,foot-.16],
      [throat-.18,foot-.18],[throat-.24,foot-.11],[throat-.31,foot+.035],
      [throat-.4,foot+.067],[throat-.55,foot+.067],[throat-.63,foot+.021],
      [throat-.68,foot-.065],[throat-.68,foot-.28],[throat-.73,foot-.36],
      [throat-.84,foot-.42],[throat-.84,foot-.698],[throat-.806,foot-.711],
      [throat-.665,foot-.711],[throat+.333,foot-.586],[throat+2.086,foot-.524],
      [16.707,foot-.524],[17.097,foot-.416],[outer,foot-.221])
  }else{
    path.push(
      [r-.056,z+.002],[r-.097,z-.014],[r-.17,z-.098],
      [throat-.7,foot-.126],[throat-.703,foot-.27],[throat-.74,foot-.36],
      [throat-.84,foot-.42],[throat-.84,foot-.46],[throat-.76,foot-.484],
      [throat-.55,foot-.52],[throat+.233,foot-.52],
      [15.569,17.665],[16.334,19.407],[16.384,19.485],
      [outer-.129,19.587],[outer,19.689])
  }
  return path
}

export function turnRetainer(cell,viewing,segments=192){
  const profile=retainerProfile(cell,viewing)
  const g=new T.LatheGeometry([...profile,profile[0]].map(p=>new T.Vector2(...p)),segments)
  // For narrow tool marks the two incident facets often have very
  // different widths. Bisect their angles, not their lengths.
  const n=g.attributes.normal,p=g.attributes.position,size=profile.length
  const side=profile.map(([r,z],i)=>{
    const [x,y]=profile[(i+1)%size]
    return new T.Vector2(y-z,r-x).normalize()
  })
  for(let j=0;j<size;j++){
    const average=side[(j+size-1)%size].clone().add(side[j]).normalize()
    for(let i=0;i<=segments;i++){
      const k=i*(size+1)+j
      const scale=average.x/profile[j][0]
      n.setXYZ(k,p.getX(k)*scale,average.y,p.getZ(k)*scale)
      if(!j)n.setXYZ(k+size,n.getX(k),n.getY(k),n.getZ(k))
    }
  }
  // The burnisher rides on the raised edges of the fine steps. The
  // bottoms and return faces retain the coarser black finish.
  const finish=new Uint8Array(p.count)
  const pass=[.69,1,1,.96,.68,.19,.02,0,.07,.31]
  for(let j=0;j<p.count;j++){
    const k=j%(size+1)-8
    const grade=k>=0&&k<cell.count*pass.length?pass[k%pass.length]:.54
    finish[j]=Math.round(255*grade)
  }
  g.setAttribute('c3Polish',new T.BufferAttribute(finish,1,true))
  return g.rotateX(Math.PI/2)
}
