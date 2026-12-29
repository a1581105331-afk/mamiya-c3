// 80 mm push-on twin cap. Distances are measured from the lens board in mm.
// Only the upper half of the cap and its rim are visible in IMG_4497/4498.
function capOutline(T,inset){
  const angle=.251,fillet=1.34,r=25.58-inset
  const cx=(r+fillet+inset-25*Math.sin(angle))/Math.cos(angle)
  const path=new T.Shape()
  const arc=(x,y,r,a,b,steps)=>{
    for(let i=0;i<=steps;i++){
      const t=a+(b-a)*i/steps
      const X=x+r*Math.cos(t),Y=y+r*Math.sin(t)
      if(path.curves.length===0 && i===0)path.moveTo(X,Y)
      else path.lineTo(X,Y)
    }
  }
  arc(0,34,r,-angle,Math.PI+angle,92)
  arc(-cx,9,fillet+inset,angle,-angle,6)
  arc(0,-16,r,Math.PI-angle,2*Math.PI+angle,92)
  arc(cx,9,fillet+inset,Math.PI+angle,Math.PI-angle,6)
  path.closePath()
  return path
}

// A periodic relief map made from overlapping, slightly elongated granules.
// The spacing is independent of both the outline and the camera's covering.
function pebbleGrain(T,mat){
  const n=384,height=new Float32Array(n*n),pixels=new Uint8Array(n*n*4)
  let seed=4497
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const at=(x,y)=>((y+n)%n)*n+(x+n)%n
  for(let i=0;i<39;i++)for(let j=0;j<27;j++){
    const x0=(j+.9*random())*n/27,y0=(i+.85*random())*n/39
    const a=8.7+4*random(),b=5.9+2.5*random(),skew=.6*random()-.3
    const peak=.64+.36*random()
    for(let y=Math.floor(y0-12);y<y0+12;y++)for(let x=Math.floor(x0-a);x<x0+a;x++){
      const dx=x-x0,dy=y-y0+skew*dx
      const dome=1-(dx/a)**2-(dy/b)**2
      if(dome>0){
        const k=at(x,y)
        height[k]=Math.max(height[k],peak*Math.sqrt(dome))
      }
    }
  }
  for(let i=0;i<height.length;i++)height[i]+=.13*(random()-.5)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*at(x,y)
    const dx=1.25*(height[at(x-1,y)]-height[at(x+1,y)])
    const dy=1.25*(height[at(x,y-1)]-height[at(x,y+1)])
    const s=127/Math.sqrt(1+dx*dx+dy*dy)
    pixels[i]=128+s*dx;pixels[i+1]=128+s*dy
    pixels[i+2]=128+s;pixels[i+3]=255
  }
  const grain=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  grain.name='Fine pebbled leatherette'
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.repeat.set(1/15.6,1/15.6)
  grain.magFilter=T.LinearFilter
  grain.minFilter=T.LinearMipmapLinearFilter
  grain.generateMipmaps=true
  grain.anisotropy=4
  grain.needsUpdate=true
  return mat(0x211e1d,.055,.51,{normalMap:grain})
}

function wordmark(cap,{T,shape,silver,dark}){
  // Individual stamped shapes, including the counters in both As.
  const M=[[-2.23,-2.17],[-1.86,2.17],[-.61,2.17],[0,.17],[.61,2.17],[1.86,2.17],
    [2.23,-2.17],[1.23,-2.17],[1.01,.33],[.31,-2.17],[-.31,-2.17],[-1.01,.33],[-1.23,-2.17]]
  const A=[[-1.74,-2.17],[-.6,2.17],[.6,2.17],[1.74,-2.17],[.66,-2.17],[.49,-1.46],[-.49,-1.46],[-.66,-2.17]]
  const I=[[-.49,-2.17],[-.49,2.17],[.49,2.17],[.49,-2.17]]
  const Y=[[-1.66,2.17],[-.55,2.17],[0,.76],[.55,2.17],[1.66,2.17],[.5,-.45],[.5,-2.17],[-.5,-2.17],[-.5,-.45]]
  const outlines=[M,A,M,I,Y,A].map((points,i)=>{
    const cx=[-11.62,-6.19,-.75,4.11,7.87,12.1][i]
    const vec=([x,y])=>new T.Vector2(cx+x,y)
    const glyph=new T.Shape(points.map(vec))
    glyph.closePath()
    if(points===A){
      const cut=new T.Path([[-.41,-.69],[.41,-.69],[.03,.99],[-.03,.99]].map(vec))
      cut.closePath();glyph.holes.push(cut)
    }
    return glyph
  })
  const relief=(m,z,depth,size)=>shape(cap,new T.ExtrudeGeometry(outlines,{
    depth,bevelSegments:3,bevelThickness:size,bevelSize:size,steps:1
  }),m,0,34,z)
  relief(dark,32.18,.065,.162).name='Stamped letter seats'
  relief(silver,32.32,.46,.096).name='Raised MAMIYA lettering'
}

export function buildLensCap(set,tools){
  const {T,group,mat,shape,rolledPlate,half,dark,rubber}=tools
  const cap=group(set,0,0,0,'cap')
  cap.name='Twin lens cap'
  cap.visible=false
  const lacquer=mat(0x171718,.43,.298)
  // Two open, felt-lined sockets. The rear edge of the deeper socket
  // stops ahead of the moving aperture ring and the tapered shoulder.
  function socket(y,z,inner,outer){
    function turn(profile,m,name){
      const points=profile.map(([r,h])=>new T.Vector2(r,h))
      const g=new T.LatheGeometry(points,120).rotateX(half)
      shape(cap,g,m,0,y,0).name=name
    }
    turn([[inner,z+.12],[inner+.11,z],[outer-.18,z],[outer-.055,z+.045],
      [outer,z+.17],[outer,30.37],[outer+.05,30.46],[outer+.14,30.54],
      [outer+.14,30.74],[inner,30.74],[inner,z+.12]],lacquer,'Rolled cap skirt')
    turn([[inner+.03,z+.39],[inner+.03,z+3.91],[inner-.19,z+3.91],
      [inner-.26,z+3.79],[inner-.26,z+.55],[inner-.15,z+.39],[inner+.03,z+.39]],
      rubber,'Friction lining')
  }
  socket(34,20.53,24.01,24.68)
  socket(-16,17.18,23.43,24.41)
  // Single pressed backplate and a narrower rolled edge, with a dark
  // parting line between the two. All outlines share the same tangents.
  rolledPlate(cap,lacquer,capOutline(T,.21),30.72,.65,.21).name='Twin backing plate'
  rolledPlate(cap,dark,capOutline(T,.84),31.58,.19,.06).name='Cap reveal'
  const rim=capOutline(T,.92)
  rim.holes.push(capOutline(T,2.71))
  rolledPlate(cap,lacquer,rim,31.86,.7,.19).name='Raised double rim'
  rolledPlate(cap,pebbleGrain(T,mat),capOutline(T,3.24),31.86,.18,.125).name='Recessed leatherette'
  wordmark(cap,tools)
  return cap
}
