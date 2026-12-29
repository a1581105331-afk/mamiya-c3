// Meridian sections of the black Sekor barrel. These datums also drive
// the real turned surfaces and the small circular light traps in model.mjs.
// Axial coordinates refer to the removable board, in mm.
export const blackCellDepth=1.5
export const blackCells={
 viewing:{face:22.09,rim:16.705,throat:12.55,foot:19.21,count:9,band:2.946,drop:2.23},
 taking:{face:20.46,rim:16.824,throat:15.27,foot:18.12,count:8,band:1.994,drop:1.977}
}
export function bezelStops({face,rim,throat,foot},exit){
  const f=face+blackCellDepth,b=foot+blackCellDepth
  return [[b-.42,throat-.84],[b+.035,throat-.55],[f-.19,rim],[f,rim+.34],exit]
}

// A stop belongs to an AIR gap. Indices are the number of optical surfaces
// preceding that gap, after merging cement joints. Avoid imposing an external
// pupil on a ray still travelling inside the glass. The 46 mm filter has its
// own retainer outside the plane glass and a second set of rings beneath it.
export function takingStops(mm){
  return mm===80?{
    0:bezelStops(blackCells.taking,[22.89,21.61]),
    2:[[16.534,14.345],[16.471,14.07],[15.92,13.839],[13.485,13.749],[13.46,13.05],[12.526,13.184]],
    5:[[4.562,13.12],[4.447,12.44],[4.354,12.173]]
  }:{
    0:[[30.25,16.14],[26.713,15.62]],
    2:[[21.283,14.86],[21.109,14.46],[20.672,14.34],[20.64,13.67],[20.286,13.357]],
    4:[[9.32,12.38],[7.53,12.33],[4.354,12.173]]
  }
}
export function rearStops(mm){
  return mm===80?{
    0:[[-9.76,12.918],[-9.641,12.934]],
    3:[[.38,12.45],[.68,12.45],[.958,12.149]]
  }:{
    0:[[-9.76,12.87],[-9.585,12.849],[-7.18,12.849]],
    3:[[-.445,12.25],[.68,12.25],[.958,12.149]]
  }
}
export function viewingStops(mm){
  if(mm===80)return {
    0:[[28.98,21.3],[29.91,23]],
    2:[[20.012,11.71],...bezelStops(blackCells.viewing,[26.52,21.06])],
    4:[[16.41,14.344],[16.347,14.07],[15.788,13.839],[13.425,13.749],[13.403,13.054],[12.402,13.169]],
    7:[[4.438,13.12],[4.364,12.44],[4.285,11.329],[.388,11.329]],
    10:[[-9.785,12.811],[-9.871,12.728],[-10.25,12.38]]
  }
  return {
    0:[[30.25,16.28],[29.611,16.238],[26.645,15.636],[26.569,15.663]],
    2:[[21.159,14.86],[20.983,14.46],[20.527,14.34],[20.498,13.67],[20.162,13.357]],
    4:[[9.187,12.38],[9.014,12.33],[8.971,11.921],[-.485,11.921],[-.591,12.292]],
    7:[[-7.371,12.811],[-7.457,12.728],[-10.25,12.38]]
  }
}
export function reverseStops(stops,count){
  return Object.fromEntries(Object.entries(stops).map(([i,planes])=>[count-i,planes]))
}

// Only the lower convex chain of the radial profile bounds a straight
// segment: |ray.xy(z)| is convex. Keep both extremes (at each end of the
// gap the ray can start or end on a curved surface). No angular lookup map.
export function pupilHull(profile){
  const chain=[]
  for(const point of [...profile].sort(([a,r],[b,t])=>a-b||r-t)){
    if(chain.length&&chain.at(-1)[0]===point[0])continue
    while(chain.length>=2){
      const [z0,r0]=chain.at(-2),[z1,r1]=chain.at(-1)
      if((r1-r0)*(point[0]-z1)<(point[1]-r1)*(z1-z0))break
      chain.pop()
    }
    chain.push(point)
  }
  return chain
}
