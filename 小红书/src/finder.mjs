// Viewfinder processing only. Never filter a camera frame destined for
// the emulsion, the meter, a slow exposure or the original comparison.
const sides=[540,648,756,864]
export function finderResolution(){
  let level=sides.length-1,ceiling=sides[level],slow=0,fast=0,cost=0
  return {
    size(width,dpr,available){
      ceiling=Math.min(Math.max(540,Math.round(width*dpr)),available||864,864)
      return Math.max(2,Math.floor(Math.min(ceiling,sides[level])/2)*2)
    },
    measure(ms){
      // Ignore isolated exposure changes and WebKit warm-up spikes. Only
      // increase resolution when there is room for the next pixel count.
      cost=cost*.84+Math.min(65,ms)*.16
      slow=cost>23?slow+1:0
      fast=cost<13&&ceiling>sides[level]?fast+1:0
      if(level>0&&slow>=12){
        do{level--}while(level>0&&sides[level]>=ceiling)
      }else if(level<sides.length-1&&fast>=32)level++
      else return
      cost=16;slow=fast=0
    },
    interval(){return level===0&&cost>32?46:32}
  }
}

// A 3×3 estimate in the camera's sRGB space. Pull isolated, small
// departures back towards their neighbourhood before colour expansion.
// Real edges stay sharp. There is no temporal history to trail a pan.
const gain=new Uint8Array(8*512)
for(let l=0;l<8;l++){
  const limit=[27,29,28,24,20,17,15,13][l]*9
  for(let i=0;i<limit;i++){
    const t=Math.max(0,(i/limit-.36)/.64)
    gain[l*512+i]=Math.round(177*(1-t*t*(3-2*t)))
  }
}
let rows=[]
export function cleanFinder({data,width:n}){
  // Each output is a convex blend of byte values. Avoid doing additional
  // clamping on every store and keep the original ImageData buffer.
  const p=new Uint8Array(data.buffer,data.byteOffset,data.byteLength)
  const row=n*4
  if(rows[0]?.length!==row)rows=[new Uint8Array(row),new Uint8Array(row)]
  let above=rows[0],here=rows[1]
  above.set(p.subarray(0,row))
  for(let y=1;y<n-1;y++){
    const start=y*row
    here.set(p.subarray(start,start+row))
    // Reuse vertical sums as the window moves. Two scanlines of scratch
    // storage are sufficient even at the highest preview resolution.
    const next=start+row
    let leftR=above[0]+here[0]+p[next],leftG=above[1]+here[1]+p[next+1],leftB=above[2]+here[2]+p[next+2]
    let midR=above[4]+here[4]+p[next+4],midG=above[5]+here[5]+p[next+5],midB=above[6]+here[6]+p[next+6]
    for(let x=4;x<row-4;x+=4){
      const i=start+x,u=i+row
      const rightR=above[x+4]+here[x+4]+p[u+4]
      const rightG=above[x+5]+here[x+5]+p[u+5]
      const rightB=above[x+6]+here[x+6]+p[u+6]
      const r=here[x],g=here[x+1],b=here[x+2]
      const dr=leftR+midR+rightR-9*r,dg=leftG+midG+rightG-9*g,db=leftB+midB+rightB-9*b
      // Keep the high side of an edge from bleeding into the dark side,
      // even if the centre sample happens to be near the window mean.
      const slope=Math.max(Math.abs(leftG-rightG)*2,Math.abs(above[x+1]-p[u+1])*5)
      leftR=midR;leftG=midG;leftB=midB
      midR=rightR;midG=rightG;midB=rightB
      const diff=Math.max(Math.abs(dr),Math.abs(dg),Math.abs(db),slope)
      if(diff>=261)continue
      const w=gain[((g>>5)<<9)+diff]
      p[i]=r+((dr*w+1024)>>11)
      p[i+1]=g+((dg*w+1024)>>11)
      p[i+2]=b+((db*w+1024)>>11)
    }
    const tmp=above;above=here;here=tmp
  }
}
