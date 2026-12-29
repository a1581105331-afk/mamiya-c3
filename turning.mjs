import * as T from 'three'
const pi=Math.PI,half=pi/2

// Rotation about the optical axis is specified as seen from the back.
// The two notches have floors and opposing tool faces, including at
// a grazing view. Leave the clear bore used by optical-stops unchanged.
export function castellated(parent,profile,angle,gap,metal,name,edgeName='Rear · spanner slot'){
  function shape(parent,g,material){
    const part=new T.Mesh(g,material)
    parent.add(part)
    return part
  }
  const path=profile.map(([r,z])=>new T.Vector2(r,z))
  const crossSection=new T.Shape(path)
  const loop=[...path,path[0]]
  for(const bearing of [angle,angle+pi]){
    const a=bearing+half+gap/2,b=bearing+half+pi-gap/2
    const surface=new T.LatheGeometry(loop,111,a,b-a).rotateX(half)
    shape(parent,surface,metal).name=name
    for(const side of [0,1]){
      const cap=new T.ShapeGeometry(crossSection)
      cap.rotateX(half).rotateZ((side?b:a)-half)
      if(side){
        const index=cap.index.array
        for(let j=0;j<index.length;j+=3)[index[j],index[j+2]]=[index[j+2],index[j]]
        cap.computeVertexNormals()
      }
      shape(parent,cap,metal).name=edgeName
    }
  }
}


// Interlock adjacent circles even if the number of divisions differs.
// The engraved barrel, tooth land and helical bore have distinct pitches.
// Angles grow counter-clockwise seen from +Z, profiles run back to front.
function stitch(tri,a,b){
  let i=0,j=0
  while(i<a.length||j<b.length){
    const v=a[i%a.length],w=b[j%b.length]
    if(j===b.length||(i<a.length&&(i+1)*b.length<=(j+1)*a.length)){
      tri.push(v,a[++i%a.length],w)
    }else{
      tri.push(v,b[++j%b.length],w)
    }
  }
}

// IMG_4470 has ~291 periods around the clear filter. IMG_4500 shows the
// continuous shoulder under the 46 mm mark. Only the very front lip has
// teeth. The crest and root terminate at different axial positions.
export const filterLip={count:291,back:23.226,front:27.947,outer:23.45,segments:288}
export function filterReed(thread){
  const {count,outer,segments,front}=filterLip
  const p=[],tri=[]
  function circle(n,r,z){
    return Array.from({length:n},(_,i)=>{
      const a=2*pi*i/n
      p.push(r*Math.cos(a),r*Math.sin(a),z)
      return p.length/3-1
    })
  }
  let last=circle(segments,outer,front)
  function connect(ring){
    stitch(tri,last,ring)
    last=ring
  }
  const tooth=[[0,0],[.076,.039],[.377,.927],[.45,1],[.55,1],[.623,.927],[.924,.039]]
  const meridian=[
    [23.45,28.017,.012,.019],
    [23.378,28.079,.116,.042],
    [23.237,28.182,.284,.048],
    [23.145,28.313,.372,.086],
    [23.109,28.434,.336,.034],
    [23.096,28.508,.219,.002]
  ]
  for(const [r,z,dr,dz] of meridian){
    const row=[]
    for(let i=0;i<count;i++)for(const [phase,level] of tooth){
      const a=2*pi*(i+phase)/count,rr=r+level*dr
      p.push(rr*Math.cos(a),rr*Math.sin(a),z+level*dz)
      row.push(p.length/3-1)
    }
    connect(row)
  }
  connect(circle(2*thread.steps,23.066,28.51))
  connect(circle(thread.steps,23.011,28.394))
  connect(circle(thread.steps,thread.major,thread.to))
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(tri)
  g.computeVertexNormals()
  const n=g.attributes.normal
  for(let i=0;i<segments;i++){
    const a=i*2*pi/segments
    n.setXYZ(i,Math.cos(a),Math.sin(a),0)
  }
  for(const i of last)n.setXYZ(i,-p[3*i]/thread.major,-p[3*i+1]/thread.major,0)
  return g
}

// The black taking lens has two opposing wrench slots that reach into
// the lettered face. Build the slot floor and the outer rim from one
// meridian, and return the exact perimeter cut into the engraved ring.
export function bezel(parent,material,face,viewing,inner){
  const label=viewing?'Viewing':'Taking'
  const outline=[]
  const R=20.54
  const base=[[inner,0],[inner,-.576],[inner+.046,-.644],[21.084,-.644],[21.137,-.614]]
  const edge=[...base,[21.178,-.55],[21.178,-.235],[21.16,-.17],[21.08,-.05],[20.94,0],
    [20.78,0],[20.70,-.037],[20.59,0],[R,0]]
  const slit=[...base,[21.178,-.55],[21.178,-.507],[21.146,-.467],[21.113,-.46],[19.304,-.46],
    [19.227,-.442],[19.18,-.393],[19.158,-.325],[19.158,-.064],[19.114,-.012],[19.077,0]]
  const path=profile=>profile.map(([r,h])=>new T.Vector2(r,face+h))
  function mount(g,name){
    const o=new T.Mesh(g,material)
    o.name=label+' · '+name;parent.add(o)
  }
  function section(profile,a,b,n,name){
    mount(new T.LatheGeometry(path(profile),n,a,b-a).rotateX(half),name)
    const r=profile.at(-1)[0]
    for(let i=0;i<=n;i++){
      const t=a+(b-a)*i/n
      outline.push([r*Math.sin(t),-r*Math.cos(t)])
    }
  }
  if(viewing){
    section(edge,0,2*pi,224,'outer bezel')
    outline.pop()
    return outline
  }
  const side=new T.Shape(path([...edge.slice(base.length),...slit.slice(base.length+1).reverse()]))
  const theta=.938,gap=.043
  for(const bearing of [theta,theta+pi]){
    const a=bearing-gap/2,b=bearing+gap/2
    section(slit,a,b,5,'wrench seat')
    section(edge,b,a+pi,112,'outer bezel')
    for(const [angle,flip] of [[a,true],[b,false]]){
      const g=new T.ShapeGeometry(side)
      g.rotateX(half).rotateZ(angle-half)
      if(flip){
        const t=g.index.array
        for(let j=0;j<t.length;j+=3)[t[j],t[j+2]]=[t[j+2],t[j]]
        g.computeVertexNormals()
      }
      mount(g,'wrench flank')
    }
  }
  return outline
}
