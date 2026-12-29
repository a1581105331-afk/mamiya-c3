// Shared physical exposure model for the C3's meter, transparency and live proof.
// Reference: Kodak E-4000, Aug 2018, pp. 1–3. Daylight, EI 100, process E-6.
// https://kodakprofessional.com/sites/default/files/wysiwyg/pro/resources/e4000_ektachrome_100.pdf
import {drawMM,maxDraw} from '../camera/dimensions.mjs'
import {bellowsFactor,subjectDistance} from '../optics/focus.mjs'
import {speeds,stops} from '../camera/mechanics.mjs'

export const locations=Object.freeze({street:'街角',meadow:'花丛',lake:'湖岸',harbour:'码头',pond:'谐趣园',arcade:'拱廊',night:'夜港',still:'毛线店',photo:'我的照片'})
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const log2=Math.log2
export const pad=n=>String(n).padStart(2,'0')
export const speedText=s=>s==='B'?'B':s===1?'1 s':'1/'+s
export const evText=(v,unit=' EV')=>(Math.abs(v)<.05?'0.0':(v>0?'+':'−')+Math.abs(v).toFixed(1))+unit
export function randomRoll(){
 const a=new Uint32Array(1)
 if(globalThis.crypto?.getRandomValues)return globalThis.crypto.getRandomValues(a)[0]
 return Math.floor(Math.random()*4294967296)
}

// One roll owns one stable lighting plan. The seed is never used to change
// the meter independently of the incident energy that reaches the film.
function random(seed){
 return ()=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   return seed/4294967296
 }
}
export function illumination(seed,scene='lake',time=0){
 const coast=scene==='harbour'
 const fixed={street:4,pond:5,arcade:6,night:7,still:8}[scene]
 const r=random(seed+(coast?32768:0)+(fixed?(time*7021+fixed*897):0))
 const later=(r()>.5)!==!!(time%2)
 const i=fixed??(coast?(later?1:0):(later?3:2))
 // These are assumed field illumination levels, not EV metadata from the
 // panorama (the exposures used to stitch an HDRI have no absolute scale).
 const strength=(r()-.5)*1.36
 const warmth=(r()-.5)*.16
 const drift=(r()-.5)*.19
 const light=[13.84,11.48,9.84,12.58,13.41,13.06,9.72,6.74,9.21][i]+strength
 const K=[5700,4350,6800,4750,5600,6100,4200,3850,4950][i]
 const power=[.91,.58,.19,.84,.91,.45,.31,.16,.52][i]
 const wind=.70+.6*r()
 const phase=r()*6.283185
 const inRoom=scene==='photo'
 return {i,name:inRoom?'窗光':['晴日','夕照','曙光','日出','午后','薄云','天窗','蓝调时刻','窗光'][i],
   ev:inRoom?11.6+strength:light,
   warmth,drift,direct:power,wind,phase,seed,
   temperature:Math.round((inRoom?5500:K)*(1-warmth*1.4)/50)*50}
}
export function secondsOf(state){
 return state.speed==='B'?clamp(Number(state.bulbSeconds)||1,.0001,86400):1/state.speed
}
export function focusAt(mm,distance){
 if(distance===Infinity)return 0
 let lo=0,hi=1
 for(let j=0;j<23;j++){
   const mid=(lo+hi)/2
   if(subjectDistance(mm,maxDraw[mm]*mid)>distance)lo=mid
   else hi=mid
 }
 return Math.round((lo+hi)*500)/1000
}

// ISO 100 reflected-light reference, K=12.5. EV is the scene value before
// bellows correction. Positive delta means more light on the slide.
export function meter(state,reading=state.light.ev){
 const {lens,focus,aperture,speed}=state
 const time=secondsOf(state)
 const ext=drawMM(focus,lens)
 const loss=log2(bellowsFactor(lens,ext,aperture))
 const setting=log2(aperture*aperture/time)
 const delta=reading-setting-loss
 const exposure=state.light.ev-setting-loss
 let best
 for(const f of stops(lens)){
   const extra=log2(bellowsFactor(lens,ext,f))
   for(const s of speeds.slice(1)){
     const d=reading-log2(f*f*s)-extra
     // Stay at the chosen aperture whenever a match within half a stop is possible.
     const diff=Math.abs(d),distance=Math.abs(log2(f/aperture))*2
     const score=diff+(diff>.54?1:0)+(f===aperture?0:.34)+distance*.055
     if(!best||score<best.score)best={aperture:f,speed:s,delta:d,score}
   }
 }
 return {reading,loss,setting,delta,exposure,ext,time,best,
   bulbTime:aperture*aperture*2**(loss-reading),distance:subjectDistance(lens,ext)}
}

// Approximate Status A density samples read from the characteristic curves.
// x = log10(lux seconds), -2.8..0 in 0.1 steps. No film scan or LUT asset.
const dye=[
 [3.24,3.24,3.23,3.21,3.17,3.12,3.04,2.95,2.81,2.66,2.48,2.28,2.07,1.86,1.67,1.47,1.28,1.12,.984,.855,.731,.620,.522,.430,.351,.288,.233,.189,.156],
 [3.60,3.60,3.58,3.55,3.50,3.43,3.34,3.22,3.06,2.86,2.65,2.43,2.19,1.96,1.74,1.54,1.33,1.16,1.013,.876,.745,.629,.526,.433,.354,.289,.233,.189,.161],
 [3.75,3.74,3.72,3.67,3.61,3.51,3.39,3.23,3.04,2.82,2.59,2.35,2.11,1.87,1.65,1.45,1.26,1.09,.951,.814,.689,.577,.477,.392,.319,.256,.215,.181,.150]
]
export function density(logH,c){
 const d=dye[c]
 const n=clamp(28+logH*10,0,28)
 const i=Math.min(27,Math.floor(n))
 return d[i]+(d[i+1]-d[i])*(n-i)
}
export const greyH=Math.log10(.084)
const black=[0,1,2].map(c=>density(-2.8,c))
const clear=[0,1,2].map(c=>density(0,c))
const balance=clear.map((base,c)=>.744/(density(greyH,c)-base))
const plateau=black.map((x,c)=>10**(-(x-clear[c])*balance[c]))
const encode=v=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055
export function code(x,c){
  const t=10**(-(density(x,c)-clear[c])*balance[c])
  return encode(clamp((t-plateau[c])/(1-plateau[c])))
}
// Scene-referred log light, independent of the phone ISP compensation.
// Balance daylight grey before projecting the three dyes on a light table.
export const densityTable=new Uint8Array(1024*4)
for(let j=0;j<1024;j++){
 const h=greyH+Math.LOG10E*Math.LN2*(j*16/1023-9)
 const r=code(h,0),g=code(h,1),b=code(h,2)
 const a=.21*r+.72*g+.07*b
 for(const [i,v] of [r,g,b].entries())densityTable[j*4+i]=Math.round(255*(.82*a+.18*v))
 densityTable[j*4+3]=255
}
export function channel(v,c){
 return densityTable[4*Math.round(1023*clamp((log2(Math.max(v,.0001))+9)/16))+c]
}

// The physical body has a bypass release. This teaching session checks
// BEFORE touching the mechanism, including cable, lens and keyboard paths.
export function releaseBlock(s,action='fire'){
 if(!s.loaded||s.doorOpen||s.needsLock||s.latchUnlocked)return '先装好胶卷，合上并锁紧机背'
 if(s.unlocked||s.detached||s.catchOpen)return '请装好整组镜头，转回 LOCK'
 if(s.cap)return '先取下镜头盖'
 if(s.frame>12)return '胶卷已拍完，请换新卷'
 if(s.crank)return '请先完成过片，折回摇柄'
 if(s.frame<1)return '先过片至第 1 格'
 if(s.mode!=='multi'&&s.exposures)return s.frame===12?'已拍满 12 张，请收卷':'本格已曝光，请先过片'
 if(s.mode!=='multi'&&s.locked&&action==='fire')return '请先从镜侧补拍'
 if(!s.cocked)return '请先给快门上弦'
 return ''
}

// 72 x 72 reflected-luminance samples, logarithmic and centre-weighted.
// A 6% diameter spot is available on the waist-level image. Its reading
// feeds only the needle and the suggested exposure, never the sensor gain.
export function reflected(s){
 const {probe,spot,light}=s
 const available=probe&&!s.flash&&s.scene!=='photo'
 if(!available)return light.ev
 const {side,grid}=probe
 const x0=spot?.x??.5,y0=spot?.y??.5
 if(probe.last&&probe.last.spot===spot)return light.ev+probe.last.mean
 let sum=0,norm=0
 for(let y=0;y<side;y++){
   const dy=1-(y+.5)/side-y0
   for(let x=0;x<side;x++){
     const dx=(x+.5)/side-x0
     const r2=dx*dx+dy*dy
     if(spot&&r2>.001025)continue
     const w=spot?1:.26+.74*Math.exp(-8*r2)
     const sample=(grid[(y*side+x)*4]/255-.5)*16
     sum+=w*(spot?sample:clamp(sample,-4.5,4.5))
     norm+=w
   }
 }
 const mean=sum/Math.max(.01,norm)
 probe.last={spot,mean}
 return light.ev+mean
}
