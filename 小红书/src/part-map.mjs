import {Frustum,Matrix4,Mesh,NearestFilter,PerspectiveCamera,Scene,ShaderMaterial,WebGLRenderTarget} from 'three'

// Distances are measured from the nearest *visible edge* in CSS pixels.
// Small levers need more help than a full hood or a broad lens face. A
// closed back is deliberately passive even though it is one large mesh.
const padding={
  hood:7,magnifier:11,sports:9,ground:5,glass:5,
  focus:12,advance:14,multi:15,counter:13,
  fire:16,trip:18,cock:18,mx:15,aperture:14,speed:14,
  redWindow:11,latch:15,hinge:8,door:0,spool:12,hoodScrew:6,
  asa:10,unlock:10,safety:15,catch:13,
  toggleCable:14,toggleFlash:14,cableFire:15,
  transfer:14,insertRoll:15,thread:15,align:15,unload:14
}
const names=['','',...Object.keys(padding)]
const broad=new Set(['hood','glass','ground','door'])
const radius=22,side=radius*2+1
const wide=new Set(['advance','focus','redWindow','unlock','multi','spool','magnifier','sports','toggleFlash','cableFire'])
const codes=new Map(names.map((name,i)=>[name,i]))

// The desktop tag on the whole lower lens is 'aperture'. Only the actual
// aperture band and paddle should turn. Both optical axes share a board.
function controlFor(model,state){
  const spoolPins=new Set()
  model.body.traverse(p=>{
    if(p.name==='Spool knob leather')spoolPins.add(p.parent)
  })
  return surface=>{
    for(let part=surface;part;part=part.parent){
      if(part===model.pair)return 'glass'
      const a=part.userData.action,n=part.name
      if(n==='Frame counter'||n==='Frame counter · indexed wheel')return 'counter'
      if(n==='14 · Supply chamber')return state().doorOpen?'insertRoll':''
      if(n==='16 · Take-up chamber')return state().doorOpen?'thread':''
      if(n==='18 · Red start dot')return state().doorOpen?'align':''
      if(n==='Ground glass'||n==='Frosted screen substrate')return state().hood?'ground':''
      // The carrier also encircles the entire shutter. Only its roller
      // and cap are finger pieces, not a thin seam on the opposite side.
      if(n==='Cocking carrier · pressed arm')return 'glass'
      if(n==='Slide · two-pin locking head'||n==='Slide · underlay')return 'fire'
      if(n==='ASA and lens lock'||n.startsWith('ASA and lens lock ·'))return 'asa'
      if(spoolPins.has(part))return a||'spool'
      if(!a||a==='finder')continue
      if(a==='aperture'&&!n.startsWith('Aperture ring ')&&n!=='105 · stationary diaphragm scale')continue
      if(a==='wind')return 'advance'
      if((a==='magnifier'||a==='sports')&&!state().hood)return 'hood'
      if(a==='safety'&&n!=='23 · Catch lock')return ''
      if(codes.has(a))return a
    }
    return ''
  }
}

// Prefer a precise tap. Where a tiny metal control borders a large panel,
// the control can use a narrow margin on that panel. A guide may enlarge
// its current target, but never accepts an unrelated action.
function choose(pixels,point,touch,expected){
  const centre=pixels[4*(radius*side+radius)],direct=names[centre]||''
  if(!touch)return direct
  if(direct&&!broad.has(direct))return direct
  if(direct&&expected?.(direct))return direct
  const dist=new Float32Array(names.length).fill(Infinity)
  const count=new Uint16Array(names.length)
  for(let y=-radius;y<=radius;y++){
    if(point.y-y<0||point.y-y>=point.h)continue
    for(let x=-radius;x<=radius;x++){
      const id=pixels[4*((y+radius)*side+x+radius)]
      if(id<2||point.x+x<0||point.x+x>=point.w)continue
      const d=x*x+y*y
      if(d<dist[id])dist[id]=d
      count[id]++
    }
  }
  let best=Infinity,result=direct
  for(let i=2;i<names.length;i++){
    const a=names[i],d=Math.sqrt(dist[i])
    if(!Number.isFinite(d)||a===direct)continue
    const guided=expected?.(a)
    if(expected&&!guided)continue
    // A face-on lens or hood stays a reliable target. A one-pixel sliver
    // of a control seen at grazing incidence must not take over an edge.
    if(!guided&&direct&&direct!=='door'&&(broad.has(a)||a==='hinge'))continue
    let r=guided?radius:padding[a]
    if(!guided){
      if(direct&&direct!=='door')r=Math.min(r,wide.has(a)?6:9)
      if(direct==='glass'){
        if(a==='aperture'||a==='speed')r=count[i]>165?9:4
        if(a==='catch')r=4
      }
      if(direct==='hood'&&(a==='magnifier'||a==='sports'))r=Math.min(r,3)
      if(count[i]<5)r=Math.min(r,3)
      else if(count[i]<18)r=Math.min(r,9)
      if(!centre&&broad.has(a))r=Math.min(r,4)
    }
    if(!r||d>r)continue
    const score=d*(1+3/r)+(broad.has(a)?3:0)
    if(score<best){best=score;result=a}
  }
  return result
}

// Render a 45 x 45 ID patch only on a confirmed tap. Sharing geometry but
// never changing live materials avoids disturbing the optical passes. The
// depth buffer includes non-interactive parts, so a rear tap cannot select
// the front lens. The crop operates on the full camera projection including
// the note poster offset. Its size is independent of device pixel ratio.
export function partMap(renderer,model,state){
  const detect=controlFor(model,state),camera=new PerspectiveCamera(),scene=new Scene()
  const crop=new Matrix4(),frustum=new Frustum(),clip=new Matrix4()
  const pixels=new Uint8Array(side*side*4)
  const target=new WebGLRenderTarget(side,side,{minFilter:NearestFilter,magFilter:NearestFilter})
  const materials=new Map(),proxies=[]
  scene.matrixWorldAutoUpdate=false
  camera.matrixWorldAutoUpdate=false
  function material(id,face){
    const key=id*3+face
    if(!materials.has(key))materials.set(key,new ShaderMaterial({
      side:face,toneMapped:false,uniforms:{tag:{value:id/255}},
      vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform float tag;void main(){gl_FragColor=vec4(tag,0.,0.,1.);}'
    }))
    return materials.get(key)
  }
  function capture(source,point){
    camera.copy(source,false)
    camera.matrixWorldAutoUpdate=false
    const {x,y,w,h}=point
    crop.set(w/side,0,0,(w-2*x)/side,0,h/side,0,(2*y-h)/side,0,0,1,0,0,0,0,1)
    camera.projectionMatrix.premultiply(crop)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  function pick(point,touch,expected,warm=false){
    let n=0
    model.body.traverseVisible(mesh=>{
      if(!mesh.isMesh||!mesh.layers.test(camera.layers)||!mesh.material.visible||
         mesh.material.transparent&&!mesh.userData.action||!frustum.intersectsObject(mesh))return
      const m=material(codes.get(detect(mesh))??1,mesh.material.side)
      let p=proxies[n++]
      if(!p){
        p=new Mesh(mesh.geometry,m)
        p.frustumCulled=false
        p.matrixAutoUpdate=p.matrixWorldAutoUpdate=false
        proxies.push(p);scene.add(p)
      }
      p.visible=true;p.geometry=mesh.geometry;p.material=m
      p.matrixWorld.copy(mesh.matrixWorld)
    })
    if(!n)return ''
    for(let i=n;i<proxies.length;i++)proxies[i].visible=false
    const saved=renderer.getRenderTarget(),shadows=renderer.shadowMap.needsUpdate
    try{
      renderer.shadowMap.needsUpdate=false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
      if(warm)return
      renderer.readRenderTargetPixels(target,0,0,side,side,pixels)
    }finally{
      renderer.setRenderTarget(saved)
      renderer.shadowMap.needsUpdate=shadows
    }
    return choose(pixels,point,touch,expected)
  }
  function dispose(){
    target.dispose()
    for(const m of materials.values())m.dispose()
    proxies.length=0;scene.clear()
  }
  return {capture,pick,dispose}
}
