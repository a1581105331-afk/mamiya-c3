import {windowY,cutout,makeRuby} from './ruby.mjs'
import {pressureLift} from '../transport/stock.mjs'
import {millFinish} from '../../render/lighting.mjs'
import {sideX} from '../dimensions.mjs'
import {backAxis,buildBackMount,backReturn} from './back-mount.mjs'
import {buildPressure} from './pressure.mjs'
import {buildChamber} from './chamber.mjs'
import {buildFilm} from '../transport/film.mjs'
// Local +Z faces the photographer, so the catch travels to screen right.
export function buildRear(body,tools,studs,castingLimit){
  const {T,box,coveredStrip,mat,shape,group,screw,plate,disk,ring,ridge,leather,black,rubber,enamel,
    chrome,silver,satin,nickel,red,dark,brass,half,pi}=tools
  const back=group(body,0,0,-44)
  back.rotation.y=pi
  back.name='C3 rear casting'
  const sides=[-1,1]
  const lacquer=millFinish(mat(0x181719,.55,.204),'enamel')
  const slideMetal=millFinish(mat(0xd8d2c6,.762,.358),'frost')
  const felt=mat(0x040406,.02,.84)
  for(const s of sides){
    const width=sideX+1.9-35.76
    box(back,silver,s*(35.76+width/2),.35,2.44,width,131.6,7.13,2.41)
    box(back,black,s*35.84,-1.12,3.74,.3,125.2,1.56,.127)
  }
  box(back,enamel,0,63.32,1.29,65.6,5.44,5.7,.84)
  box(back,black,0,60.56,3.58,64.6,.66,1.32,.19)
  const backMount=buildBackMount(back,tools,backAxis.z-back.position.z)
  const {door}=backMount
  const rolled=backReturn(backMount,lacquer,tools)
  const shell=cutout(new T.Shape(),0,-1.25,70.046,121.58,1.78)
  shell.holes.push(cutout(new T.Path(),0,windowY-4,11.81,31.35,1.23))
  skin(door,shell,lacquer,-2.23,2.34,.45).name='Pierced back shell'

  // The leather is cut around both fittings. The slide can disappear
  // between the black casting and the hide, leaving just its stud exposed.
  const wy=windowY-4,ly=48.32
  function oval(path,x,y,a,b,bow){
    path.moveTo(x-a,y+b)
    path.lineTo(x+a,y+b)
    path.quadraticCurveTo(x+a+bow,y,x+a,y-b)
    path.lineTo(x-a,y-b)
    path.quadraticCurveTo(x-a-bow,y,x-a,y+b)
    path.closePath()
    return path
  }
  function skin(p,path,m,z,depth,edge=.12){
    const geo=new T.ExtrudeGeometry(path,{depth,bevelSize:edge,bevelThickness:edge,bevelSegments:2,curveSegments:12})
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++)
      uv.setXY(i,position.getX(i)/61+.5,(position.getY(i)+65)/123)
    return shape(p,geo,m,0,0,z)
  }
  const cut=new T.Shape()
  cut.moveTo(-32.176,rolled.end)
  cut.lineTo(-32.176,55.68)
  cut.quadraticCurveTo(-32.176,57.38,-30.466,57.38)
  cut.lineTo(-11.7,57.38)
  cut.quadraticCurveTo(-10.28,57.38,-10.1,55.86)
  cut.lineTo(-8.57,42.93)
  cut.quadraticCurveTo(-8.29,41.46,-6.97,41.46)
  cut.lineTo(6.97,41.46)
  cut.quadraticCurveTo(8.29,41.46,8.57,42.93)
  cut.lineTo(10.1,55.86)
  cut.quadraticCurveTo(10.28,57.38,11.7,57.38)
  cut.lineTo(30.466,57.38)
  cut.quadraticCurveTo(32.176,57.38,32.176,55.68)
  cut.lineTo(32.176,rolled.end)
  cut.closePath()
  cut.holes.push(oval(new T.Path(),0,wy,4.253,7.829,2.972))
  rolled.panel(cut)

  const latch=group(door,0,ly,0,'latch')
  latch.name='12 · Backlid catch'
  const lip=oval(new T.Shape(),0,0,6.96,5.42,1.81)
  lip.holes.push(oval(new T.Path(),0,0,6.42,4.91,1.71))
  skin(latch,lip,lacquer,.59,.94,.15)
  skin(latch,oval(new T.Shape(),0,0,6.56,5.05,1.72),dark,.54,.18,.04)
  box(latch,enamel,0,0,.89,13.34,3.82,.3,.14)
  box(latch,felt,0,0,1.06,9.67,2.44,.21,.1)
  const arrow=[[-4.16,-.85],[.92,-.85],[.92,-1.61],[3.96,0],[.92,1.61],[.92,.85],[-4.16,.85]]
  plate(latch,nickel,0,7.52,.57,arrow,.22,.095)
  plate(latch,enamel,0,7.52,.83,arrow.map(([x,y])=>[x*.956,y*.91]),.15,.045)
  const knob=group(latch)
  disk(knob,nickel,0,0,1.47,2.09,1.35)
  ridge(knob,chrome,0,0,2.85,3.92,2.49,21,.51)
  // The scallops run across the front face to a smooth inset hub.
  const spokes=[]
  for(let i=0;i<21;i++){
    const a=2*pi*i/21
    const pt=(r,b,z)=>[r*Math.cos(b),r*Math.sin(b),z]
    const center=pt(2.13,a,4.38),outer=pt(3.8,a,4.57)
    for(const s of sides){
      const b=a+s*pi/21,outerEdge=pt(3.42,b,4.08),innerEdge=pt(2.04,b,4.08)
      const f=s>0?[center,outer,outerEdge,outerEdge,innerEdge,center]:[center,outerEdge,outer,outerEdge,center,innerEdge]
      spokes.push(...f.flat())
    }
  }
  const facets=new T.BufferGeometry()
  facets.setAttribute('position',new T.Float32BufferAttribute(spokes,3))
  facets.computeVertexNormals()
  shape(knob,facets,silver,0,0,0)
  disk(knob,nickel,0,0,4.12,2.21,.39)
  ring(knob,chrome,0,0,4.35,1.94,.13)
  disk(knob,satin,0,0,4.38,1.75,.15)
  disk(knob,nickel,-2.99,0,4.48,.74,.18)
  disk(knob,red,-2.99,0,4.61,.62,.16)

  const port=group(door,0,wy,0,'redWindow')
  port.name='13 · Sliding ruby window'
  const rim=oval(new T.Shape(),0,0,3.82,7.36,2.97)
  rim.holes.push(oval(new T.Path(),0,0,3.09,6.46,2.51))
  skin(port,rim,lacquer,.731,1.247,.164).name='Check window · enamel bezel'
  // IMG_4487/4488. The thumb stud and the U-shaped cutout move
  // together. Even at full travel, silver still surrounds the window.
  // Removable guide, recessed below the leather. Both runs of the slide
  // disappear under solid lips without traversing the leather or casting.
  const carrier=cutout(new T.Shape(),0,0,10.62,30.17,.76)
  carrier.holes.push(new T.Path().absarc(0,4,3.325,0,pi*2,true))
  skin(port,carrier,dark,-2.529,1.878,.085).name='Ruby carrier · machined recess'
  function ringSeat(title,m,profile){
    const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),96).rotateX(half)
    shape(port,g,m,0,4,0).name=title
  }
  ringSeat('Check window · stepped sleeve',millFinish(mat(0x9e958b,.76,.39),'turned'),[
    [1.89,-2.701],[1.893,-2.625],[2.399,-2.557],[2.476,-2.48],[3.144,-2.452],
    [3.188,-2.41],[3.188,-.432],[3.138,-.36],[2.85,-.36],
    [2.819,-.395],[2.819,-1.113],[2.677,-1.144],[2.557,-1.144],
    [1.683,-2.532],[1.647,-2.701],[1.89,-2.701]])
  ringSeat('Check window · rolled outer lip',dark,[
    [3.13,-.36],[3.139,-.227],[3.057,-.108],[2.77,-.086],
    [2.649,-.138],[2.578,-.265],[2.864,-.265],[2.864,-.36],[3.13,-.36]])
  makeRuby(port)
  const slide=group(port)
  slide.name='Ruby sliding shutter'
  const tongue=new T.Shape()
  tongue.moveTo(-4.59,-6.86)
  tongue.lineTo(-4.59,14.22)
  tongue.lineTo(-2.74,14.22)
  tongue.lineTo(-2.74,11.56)
  tongue.absarc(0,11.56,2.74,pi,2*pi,false)
  tongue.lineTo(2.74,14.22)
  tongue.lineTo(4.59,14.22)
  tongue.lineTo(4.59,-6.86)
  tongue.closePath()
  skin(slide,tongue,slideMetal,.034,.17,.07).name='Check window · forked slide'
  disk(slide,nickel,0,3.68,1.093,1.53,1.674)
  disk(slide,chrome,0,3.68,2.28,1.35,.81)
  ring(slide,silver,0,3.68,2.67,1.17,.15)
  disk(slide,slideMetal,0,3.68,2.72,.94,.18)

  // The pressure plate faces the film. Its ribs and the ruby glass are
  // visible from above when the back has swung down on its lower hinge.
  const inner=group(door,0,0,-2.7)
  inner.rotation.y=pi
  const compress=buildPressure(inner,tools)
  buildChamber(body,tools,castingLimit)
  const {pose}=buildFilm(back,tools,studs)
  function updateBack(open=0,catchTurn=0,shift=0,window=0,stage=0,shade=0,registered){
    backMount.reset(open*backAxis.max)
    knob.rotation.z=-half*catchTurn
    knob.position.x=2.95*shift
    slide.position.y=-7.36*window
    pose(stage,shade,open>.001,registered)
    compress(stage===4&&registered!=null?pressureLift(registered):0)
  }
  updateBack()
  return {updateBack,backMount}
}
