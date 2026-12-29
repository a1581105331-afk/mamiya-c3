import {spool as format} from './stock.mjs'
// 120 take-up spool. X is the shaft, and the paper leader enters along -Z.
export function buildSpool(parent,tools){
  const {T,group,shape,mat}=tools
  const spool=group(parent)
  spool.name='120 · Empty spool'
  const resin=mat(0x211d1b,.07,.364)
  const positions=[],normals=[],indices=[]
  const radius=4.9, end=21.46, slot=19.25
  const surface=y=>Math.sqrt(radius*radius-y*y)
  function vertex(x,y,z,nx,ny,nz){
    positions.push(x,y,z)
    normals.push(nx,ny,nz)
    return positions.length/3-1
  }
  function quad(a,b,c,d){
    indices.push(a,b,c,c,b,d)
  }
  // Extrude along X for the core and along Z for the moulded centre tabs.
  function rail(x0,x1,profile,front=false,slope=0){
    function put(x,y,z,nx,ny,nz){
      if(front){
        const up=nz+slope*nx
        const len=Math.hypot(nx,ny,up)
        vertex(y,z,x+slope*(Math.sign(z)*1.23-z),ny/len,up/len,nx/len)
      }else vertex(x,y,z,nx,ny,nz)
    }
    const points=profile.map(([y,z])=>new T.Vector2(y,z))
    if(T.ShapeUtils.isClockWise(points))points.reverse()
    for(let i=0;i<points.length;i++){
      const a=points[i], b=points[(i+1)%points.length]
      const dy=b.x-a.x, dz=b.y-a.y, length=Math.hypot(dy,dz)
      for(const v of [a,b])for(const x of [x0,x1])
        put(x,v.x,v.y,0,dz/length,-dy/length)
      const k=positions.length/3-4
      quad(k,k+2,k+1,k+3)
    }
    const start=positions.length/3
    for(const p of points){
      put(x0,p.x,p.y,-1,0,0)
      put(x1,p.x,p.y,1,0,0)
    }
    for(const face of T.ShapeUtils.triangulateShape(points,[])){
      const [a,b,c]=face.map(i=>start+2*i)
      indices.push(c,b,a,a+1,b+1,c+1)
    }
  }
  // The moulded centre section joins two hollow bosses. Both ends of
  // the spool can take the drive key. A deeper cylindrical bore receives
  // the retracting or fixed support pin.
  const tau=2*Math.PI
  function flange(side){
    const {flange:r,inside,half,core,bore,keyHalfWidth:w,keyLength:l,keyDepth,boreDepth}=format
    const root=group(spool)
    root.rotation.y=side*Math.PI/2
    root.name=side<0?'120 · left spool end':'120 · right spool end'
    const circle=(s,r)=>s.absarc(0,0,r,0,tau)
    function key(edge){
      const W=w+edge,L=l*.5+edge,R=bore+edge,a=Math.acos(W/R)
      const cut=new T.Path()
      cut.absarc(0,0,R,-a,a)
      cut.lineTo(W,L);cut.lineTo(-W,L)
      cut.absarc(0,0,R,Math.PI-a,Math.PI+a)
      cut.lineTo(-W,-L);cut.lineTo(W,-L);cut.closePath()
      return cut
    }
    function make(name,outline,hole,start,stop,e){
      if(hole)outline.holes.push(hole)
      const g=new T.ExtrudeGeometry(outline,{depth:stop-start-2*e,bevelSize:e,
        bevelThickness:e,bevelSegments:3,curveSegments:45})
      shape(root,g,resin,0,0,start+e).name=name
    }
    const stock=(r,e)=>circle(new T.Shape(),r-e)
    make('120 · keyway flange',stock(r,.13),key(.13),inside,half,.13)
    make('120 · key socket',stock(core,.043),key(.043),half-keyDepth,inside,.043)
    // Solid endcap of the blind bore. The two recesses in the moulding
    // and a web along the parting line continue to the key socket.
    const stem=half-boreDepth
    make('120 · end web',stock(core,.08),null,end,stem,.08)
    const web=new T.Shape()
    const a=Math.acos(2.756/(core-.069)),R=core-.069
    web.absarc(0,0,R,a,Math.PI-a)
    for(const sign of [-1,1]){
      web.lineTo(sign*3.615,2.212)
      web.lineTo(sign*3.699,1.29)
      web.lineTo(sign*5.422,1.29)
      web.lineTo(sign*5.422,-1.29)
      web.lineTo(sign*3.699,-1.29)
      web.lineTo(sign*3.615,-2.212)
      if(sign<0)web.absarc(0,0,R,Math.PI+a,tau-a)
    }
    web.closePath()
    make('120 · blind bearing',web,circle(new T.Path(),bore+.069),stem,half-keyDepth,.069)
    // Short bridges across the moulding recesses.
    for(const d of [stem+.476,half-keyDepth-.366])
      make('120 · moulding rib',stock(core,.059),circle(new T.Path(),bore+.079),d-.235,d+.235,.059)
  }
  for(const side of [-1,1]){
    flange(side)
    // The inset bridges stop exactly at the two ends of the leader slot.
    const [lo,hi]=side<0?[-end,-slot]:[slot,end]
    rail(lo,hi,[[-.85,-4.36],[-.57,-4.27],[.65,-3.72],[.85,-3.72],
      [.85,3.72],[.65,3.72],[-.57,4.27],[-.85,4.36]])
    rail(side*20.89-.57,side*20.89+.57,[[-.85,-4.7],[.85,-4.7],[.85,4.7],[-.85,4.7]])
    function rib(a,b,section){
      rail(a,b,section.map(([y,z])=>[y*side,z]))
    }
    rib(-end,end,[[.85,-4.64],[.96,-surface(.96)],[1.15,-surface(1.15)],[1.23,-4.66],
      [1.23,4.66],[1.15,surface(1.15)],[.96,surface(.96)],[.85,4.64]])
    // The two rows are blind pockets with a sloping lower ledge. Only
    // the space between the lips is open through the full core diameter.
    const floor=side>0
      ? [[1.23,3.13],[1.43,3.08],[2.38,2.7],[2.49,2.62],[3.84,2.58]]
      : [[1.23,1.96],[2.25,2.1],[2.45,2.13],[3.64,2.74],[3.84,2.78]]
    rib(-end,end,[...floor,...floor.slice().reverse().map(([y,z])=>[y,-z])])
    // Cylindrical winding lands, stepped back at the ends of the moulding.
    const arc=[]
    for(let i=-4;i<=4;i++)arc.push([radius*Math.cos(i*.13),radius*Math.sin(i*.13)])
    rib(-end,end,arc)
    rib(-21.46,21.46,[[3.84,-2.87],[3.92,-surface(3.92)],arc[0],arc[8],
      [3.92,surface(3.92)],[3.84,2.87]])
    const web=[[1.23,-4.66],[2.61,-surface(2.61)],[3.84,-surface(3.84)],
      [3.84,surface(3.84)],[2.61,surface(2.61)],[1.23,4.66]]
    // The upper row has a pair of supports either side of the centre,
    // while the lower row has a single central spine.
    for(const x of side>0?[-4.08,4.08]:[0])rib(x-.22,x+.22,web)
    for(const dir of [-1,1]){
      for(const x of [12.43,19.47])rib(dir*x-.22,dir*x+.22,web)
    }
  }
  // Shallow gussets at the slot mouth leave the full 1.7 mm throat clear.
  rail(2.31,4.16,[[-3.52,2.42],[-3.42,1.97],[-1.87,1.23],[1.87,1.23],
    [3.42,1.97],[3.52,2.42]],true,.47)
  rail(2.1,4.51,[[-.88,1.23],[.88,1.23],[.88,2.58],[.75,2.71],[-.75,2.71],[-.88,2.58]],true,.32)
  rail(4.3,4.57,[[-.4,1.68],[.4,1.68],[.4,1.84],[-.4,1.84]],true,.36)
  rail(2.32,4.2,[[-3.11,-1.23],[-1.47,-1.79],[1.47,-1.79],[3.11,-1.23]],true,.51)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setIndex(indices)
  geometry.scale(1,format.core/radius,format.core/radius)
  shape(spool,geometry,resin,0,0,0).name='Moulded slotted core and flanges'
  return spool
}
