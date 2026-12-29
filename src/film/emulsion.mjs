import {densityTable,channel} from './e100.mjs'

// The browser holds the last high-resolution slide until transport. For
// intentional re-exposures, undo its display transfer to estimate the
// incident dose. Add that energy, then use the same reversal response.
// Values clipped to clear film or D-max cannot be recovered exactly.
let pair
export function combination(){
 if(pair)return pair
 const byColour=[]
 for(let c=0;c<3;c++){
   const inverse=new Float64Array(256)
   for(let k=0;k<256;k++){
     let start=0,end=1023
     while(start<1023&&densityTable[4*start+c]<k)start++
     while(end>0&&densityTable[4*end+c]>k)end--
     inverse[k]=k<=densityTable[c]?0:2**((start+end)*8/1023-9)
   }
   const lookup=new Uint8Array(65536)
   for(let i=0;i<256;i++)for(let j=0;j<256;j++)lookup[i*256+j]=channel(inverse[i]+inverse[j],c)
   byColour.push(lookup)
 }
 return pair=byColour
}
export function combine(canvas,previous){
 const [r,g,b]=combination()
 const size=canvas.width
 const ctx=canvas.getContext('2d')
 const shot=ctx.getImageData(0,0,size,size)
 const now=shot.data
 const old=previous.getContext('2d').getImageData(0,0,size,size).data
 for(let i=0;i<now.length;i+=4){
   now[i]=r[now[i]*256+old[i]]
   now[i+1]=g[now[i+1]*256+old[i+1]]
   now[i+2]=b[now[i+2]*256+old[i+2]]
 }
 ctx.putImageData(shot,0,0)
}

// Reject an empty render or an entirely clear/opaque frame. No automatic
// exposure correction. Leave visible silhouettes and high-key work intact.
let test
export function blankFrame(canvas){
 const n=110
 if(!test){
   test=document.createElement('canvas')
   test.width=test.height=n
 }
 const ctx=test.getContext('2d',{willReadFrequently:true})
 ctx.clearRect(0,0,n,n)
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(canvas,0,0,n,n)
 const p=ctx.getImageData(0,0,n,n).data
 let high=0,low=255,valid=0
 for(let i=0;i<p.length;i+=4){
   const y=(p[i]+p[i+1]*2+p[i+2])*.25
   if(p[i+3]===255)valid++
   if(y>high)high=y
   if(y<low)low=y
 }
 if(valid===0)return '取景画面未就绪，请重试'
 if(high<=11)return '画面全黑，请开大光圈或放慢快门'
 if(low>=252)return '画面全白，请收小光圈或加快快门'
 return ''
}
