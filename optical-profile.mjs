// Reconstructed glass, in the board's mm coordinates (+Z towards subject).
// The group order follows Mamiya's cutaways (C-system 80/2.8 and the older
// four-element 105/3.5). Curvatures, axial spacings and indices were fitted
// to focal length, register, the silhouette and aperture/field constraints.
// The digits retain the numerical solution, not manufacturing precision.
// Each row = vertex, rim Z, radius, effective index *after* refraction.
// At a bonded interface the row is shared by both pieces of glass.
export const section={
  80:[
    [21.802895,19.073735,14.61,1.808],
    [16.332811,16.567438,14.61,1],
    [11.562755,12.489994,13.386,1.495],
    [8.593018,11.661586,13.386,1.710115],
    [7.159881,4.579228,13.386,1],
    [-.237048,.385219,13.04,1.579769],
    [-3.731681,-4.635957,13.04,1.805563],
    [-11.790261,-9.537575,13.04,1]
  ],
  105:[
    [30.770548,26.582414,15.8,1.764822],
    [21.303174,21.302676,15.8,1],
    [19.621446,20.256251,13.386,1.632054],
    [13.182336,9.363042,13.386,1],
    [.54,-.623301,13.04,1.658958],
    [-.812,-3.61598,13.04,1.611168],
    [-7.64,-7.134001,13.04,1]
  ]
}
export const irisZ=1.53, shutterZ=3.77
// Unfold the 45° mirror. The ground glass at y=75.75 is optically at
// z=-48. The loaded emulsion is at -47.876. This small shim belongs to
// the reconstructed pair and is not an original factory adjustment.
export const finderOffset=-.124

// A marked f-number specifies the entrance pupil, not the diameter of
// the opening between blades. Trace a collimated marginal ray up to the
// actual stop. The first intersection is evaluated relative to the vertex
// plane to avoid cancellation on nearly flat faces.
export function irisOpening(mm,fraction){
  let h=mm*fraction/(mm===80?5.6:7),slope=0,z=section[mm][0][0],n=1
  for(const [vertex,edge,r,next] of section[mm]){
    if(vertex<irisZ)break
    const sag=edge-vertex, k=-2*sag/(r*r+sag*sag)
    const c=Math.cos(slope),s=Math.sin(slope)
    h+=(z-vertex)*s/c
    const b=c-k*h*s
    const t=k*h*h/(b+Math.sqrt(b*b-k*k*h*h))
    z=vertex-t*c
    h+=t*s
    const normal=-Math.asin(k*h)
    slope=normal+Math.asin(n/next*Math.sin(slope-normal))
    n=next
  }
  return h+(z-irisZ)*Math.tan(slope)
}

// Fraction of a cosine-weighted hemisphere seen from the axial film point.
// With the lens extended the film sees a smaller angular aperture. The
// measured stock albedo and the actual incident lighting are still handled
// by the material shader. Circular approximation to the five-sided pupil.
export function exitCone(banks,distance){
  let slope=Infinity
  for(const {toFilm:[b,d],openingRadius:r} of banks)
    slope=Math.min(slope,r/Math.abs(b+d*distance))
  return 1/(1+1/(slope*slope))
}
