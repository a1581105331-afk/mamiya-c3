// The D55 capture / D50 transmission model is shared with the desktop
// camera. Bake the phone display rendering once, outside the WebView.
import {lightTable} from '../../src/film/positive.mjs'

function ramp(a,b,v){
  const t=Math.min(1,Math.max(0,(v-a)/(b-a)))
  return t*t*(3-2*t)
}

// Display intent, not additional measurements of the Kodak stock. The
// input has already been white-balanced, sharpened and tone-mapped by the
// phone. Work on the light-table result, never on an auto-normalised frame.
function slide(r,g,b){
  const y=.2126*r+.7152*g+.0722*b
  const c=Math.max(r,g,b)-Math.min(r,g,b)
  const density=ramp(3,67,y)*(1-ramp(76,141,y))
  const light=ramp(112,193,y)*(1-ramp(194,252,y))
  const white=ramp(182,250,y)
  const middle=ramp(9,74,y)*(1-ramp(188,251,y))
  const blue=ramp(4,68,b-r)*ramp(-5,45,b-g)
  const cyan=ramp(8,73,Math.min(g,b)-r)
  const green=ramp(-8,44,g-r)*ramp(1,48,g-b)
  const red=ramp(20,98,r-g)*ramp(-8,37,b-g+26)
  const amber=ramp(6,64,r-b)*ramp(-5,47,g-b)
  const skin=ramp(6,31,r-g)*ramp(-3,17,g-b)*(1-ramp(84,139,r-b))
    *(1-ramp(.61,.9,(g-b)/Math.max(1,r-b)))
  // Slide blacks and a luminous upper midrange. Keep a soft toe, paper
  // white and the 18% pivot independent of the contents of the scene.
  const l=y-(9.5-7*skin)*density+(9-3*skin)*light-1.5*white
    -middle*(12*blue+4*cyan+7*green+2*red)
  const vivid=(1-ramp(52,155,c))*(1-.96*skin)
  const sat=1+(.26*vivid+.12*blue+.055*green-.06*red-.135*skin)*middle
  // Subtle cool separation of reflected skylight from direct daylight.
  // Keep the warm axis of cheeks and the most saturated primaries stable.
  const cool=density*(1-.85*skin)*(.25+.75*ramp(5,38,c))
  const u=(r-y)*sat-3*cool+2*light+middle*(-8*blue-4*cyan-6*green+3*red+3*amber-3*skin)
  const v=(g-y)*sat+.7*cool+.7*light+middle*(2*blue+2*cyan-2*red-2*amber)
  const w=(b-y)*sat+4*cool-1.9*light+middle*(4*blue+13*green+3*cyan-2*red-amber+2*skin)
  // Reduce chroma toward the gamut boundary as a vector. Hard clipping
  // channels one at a time flattens saturated objects and changes hue.
  const room=Math.min((254-l)/Math.max(.001,u,v,w),(l-1)/Math.max(.001,-u,-v,-w))
  const k=room>=1.2?1:Math.max(0,room-.2*(room/1.2)**6)
  return [l+u*k,l+v*k,l+w*k]
}

export function slideTable(){
  const model=lightTable()
  const table=new Uint8ClampedArray(model.length)
  for(let i=0;i<model.length;i+=3)
    table.set(slide(model[i]*256,model[i+1]*256,model[i+2]*256),i)
  return table
}
