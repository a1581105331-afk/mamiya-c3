// Millimetres. X across the body, Y up, Z towards the subject.
// Coordinates fitted to IMG_4475–77, the open scan and the 80 mm museum
// example. These are display datums, not toleranced factory dimensions.
export const sideX=42             // outer leather another 3.02 on each side
export const cheekZ=-14.38
export const halfCheekDepth=35.6
export const railX=38.25         // upright before its 1.79 mm outer flange
export const parkedStandard=32.32
export const bedOverhang=19.55
export const wheelZ=29.62
export const wheelY=-56.4
// Existing travel estimate. No measured factory pinion pitch is available.
export const focusRadiansPerMM=.108
export const wheelOuter=59.5     // measured across both crowns
export const hoodZ=-15.25
export const hoodRise=.54
export const axleZ=-32           // both roll centres and both pull knobs
// Sum of height and forward distance from the upper spool axis at
// the inner tangent of its 45° roof, before the rolled finishing edge.
export const takeupRoof=18.178
export const crankZ=-14
export const opticalPitch=50
export const maxDraw=Object.freeze({80:60,105:33})
export function drawMM(focus,mm=80){return focus*maxDraw[mm]}
export const scanDraw=57         // extension inferred for the open Object Capture set

// The same folding mirror serves both sides of the finder mechanism.
// The receiving screen remains on the body with the hood removed.
export const hoodDatum=7.5+hoodRise
export const glassHeight=opticalPitch-7+48+hoodZ
// In the mirror plane, origin on the viewing axis. The upper edge is
// longer than the lower to leave room for the taking chamber underneath.
export const mirrorBed=Object.freeze({
  offset:3.11,halfLength:31,halfWidth:25.703,
  rail:25.755,lip:.41,clip:24.194,clipAt:25.04,clipHalf:2.813
})
