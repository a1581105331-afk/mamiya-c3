// One hollow casting survives in every back / lens state. Rectangle at
// Y=-7 feeds the gate, a second tunnel at Y=43 folds up to the ground glass.
import {slottedWall} from './rollers.mjs'
import {parkedStandard,hoodZ,glassHeight,opticalPitch,mirrorBed} from '../dimensions.mjs'
export function buildChamber(body,tools,castingLimit){
  const {T,group,box,shape,black,rubber,enamel,mat,half}=tools
  const shell=group(body)
  shell.name='Open camera casting'
  const front=parkedStandard-10.89
  const section=new T.Shape()
  function rect(s,x1,x2,y1,y2){
    s.moveTo(x1,y1);s.lineTo(x2,y1);s.lineTo(x2,y2);s.lineTo(x1,y2);s.closePath()
    return s
  }
  function cast(s,depth,m,x,y,z,r=.16){
    return shape(shell,new T.ExtrudeGeometry(s,{depth,bevelSize:r,bevelThickness:r,bevelSegments:2}),m,x,y,z)
  }
  rect(section,-35.37,35.37,-66.58,21.77)
  section.holes.push(rect(new T.Path(),-26.52,26.52,-33.59,19.59))
  cast(section,front+18.92,rubber,0,0,-18.92).name='Taking chamber'
  for(const i of [-1,1]){
    const inside=32.33,outside=i<0?castingLimit:35.49
    const left=i<0?-outside:inside,right=i<0?-inside:outside
    slottedWall(shell,black,left,right,-35.3,21.3,-47.515,-18.665,-38.583,-34.421,16.42)
    box(shell,enamel,30.91*i,43.61,1.786,9.04,43.97,39.2,.53)
  }
  box(shell,enamel,0,60.85,-44.91,70.92,11.22,7.54,1.62)
  box(shell,enamel,0,64.39,17.64,70.92,4.11,7.21,.78)
  const viewY=opticalPitch-7, glassY=glassHeight
  // Equal optical distance from the standard to screen and film plane.
  const fold=glassY-viewY-48
  const mirror=group(shell,0,viewY,fold)
  mirror.name='Viewing mirror and spring carrier'
  mirror.rotation.x=-half/2
  const carrier=mat(0x202024,.34,.53)
  const silvered=mat(0xbababc,.989,.042,{envMapIntensity:.025})
  silvered.name='Silvered mirror'
  // The casting screens this internal mirror from the external strip lights.
  // Keep only the small amount of indirect studio light in the finder.
  silvered.customProgramCacheKey=()=> 'screened-mirror'
  silvered.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n reflectedLight.directSpecular=vec3(0.);reflectedLight.directDiffuse=vec3(0.);reflectedLight.indirectSpecular*=.009;reflectedLight.indirectDiffuse*=.009;')
  }
  const {offset:q,halfLength:h,halfWidth:w,rail,lip,clip,clipAt,clipHalf}=mirrorBed
  // First-surface mirror on a dark glass substrate. The backing is
  // thinner where the folded wall of the take-up well passes behind it.
  box(mirror,carrier,0,q,-1.17,2*(rail+.27),2*h+.36,.412,.143).name='Mirror · backing'
  box(mirror,black,0,q,-.52,2*w+.013,2*h+.044,.865,.077).name='Mirror · substrate'
  box(mirror,silvered,0,q,-.043,2*w,2*h,.086,.034).name='45 degree folding mirror'
  for(const i of [-1,1]){
    box(mirror,enamel,i*(rail+.241),q,(lip-.964)/2,.482,2*h+.14,lip+.964,.11).name='Mirror · edge channel'
    for(const j of [-1,1]){
      const span=rail+.455-clip
      box(mirror,carrier,i*(clip+span/2),q+j*clipAt,lip+.125,span,2*clipHalf,.25,.085).name='Mirror · spring clip'
      box(mirror,black,i*(clip+.275),q+j*clipAt,.205,.486,2*clipHalf-.181,.41,.093).name='Mirror · pressure pad'
    }
  }
  // The upper port and knife edges keep stray light off the mirror.
  const lining=mat(0x131313,.4,.7)
  for(let i=0;i<4;i++){
    const cut=rect(new T.Shape(),-26.4,26.4,-20.81,20.8)
    const r=19.94+i*.19
    cut.holes.push(rect(new T.Path(),-r,r,-r,r))
    cast(cut,i?1.04:1.54,lining,0,viewY,front-1.52-i*2.55,.096).name='Viewing light trap '+(i+1)
  }
  // Rear light seal, behind the mirror and clear of the upper take-up spool.
  box(shell,black,0,58.113,hoodZ-26.56,61.72,6.444,4.94,.27)
  return shell
}
