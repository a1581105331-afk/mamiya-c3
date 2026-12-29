// Paraxial readout for the reconstructed lens pair, in millimetres.
// Reference entrance/exit pupils to the same emulsion and board as the
// shaded gate. No assumption that the stop is one focal length from film.
import {parkedStandard,axleZ} from '../camera/dimensions.mjs'
import {roll,feed} from '../camera/transport/stock.mjs'
import {section,irisZ,irisOpening,exitCone} from './optical-profile.mjs'

const register=parkedStandard+.45-(axleZ+feed.axle-feed.surface+roll.paper+roll.film)
const cache=new Map()

function conjugates(mm){
  if(cache.has(mm))return cache.get(mm)
  const rows=section[mm]
  // A unit slope launched at the board origin in incident air.
  let h=0,q=1,z=0,n=1
  for(const [v,e,r,next] of rows){
    h+=q*(z-v)/n
    q-=(next-n)*2*(v-e)/(r*r+(v-e)**2)*h
    z=v;n=next
  }
  const front=mm*q
  // Reverse ray, launched at the centre of the emulsion. Traverse
  // every rear glass interface including cement joints exactly once.
  function projection(draw){
    let h=0,q=1,z=-register-draw,n=1
    for(let i=rows.length-1;i>=0;i--){
      const [v,e,r]=rows[i]
      if(v>=irisZ)break
      const next=rows[i-1][3]
      h+=q*(v-z)/n
      q-=(next-n)*2*(e-v)/(r*r+(v-e)**2)*h
      z=v;n=next
    }
    return h+q*(irisZ-z)/n
  }
  const b=projection(0)
  const measures={front,toFilm:[b,projection(1)-b]}
  cache.set(mm,measures)
  return measures
}

// From the emulsion to H (object-side principal plane). This is NOT
// the distance to F, which is another focal length towards the subject.
export function frontPlane(mm,draw){
  return register+conjugates(mm).front+draw-mm
}
export function subjectDistance(mm,draw){
  return draw<=0?Infinity:frontPlane(mm,draw)+mm+mm*mm/draw
}

export function bellowsFactor(mm,draw,f){
  if(!draw)return 1
  const {toFilm}=conjugates(mm)
  const openingRadius=irisOpening(mm,(mm===80?2.8:3.5)/f)
  const stop=[{toFilm,openingRadius}]
  return exitCone(stop,0)/exitCone(stop,draw)
}
