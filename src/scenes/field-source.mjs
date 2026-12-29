// Offline fields are embedded. Online fields are loaded only as needed.
// RGB stores log2 radiance relative to middle grey. Do NOT apply sRGB decode.
import pierEast from '../../assets/field/pier-east.webp'
import pierWest from '../../assets/field/pier-west.webp'
import blue from '../../assets/field/bay-blue.webp'
import gold from '../../assets/field/bay-gold.webp'
import street from '../../assets/field/street.webp'
import pond from '../../assets/field/pond.webp'
import arcade from '../../assets/field/arcade.webp'
import night from '../../assets/field/pier-night.webp'
import wool from '../../assets/field/wool.webp'
import petals from '../../assets/field/gazania.webp'
import normals from '../../assets/field/normals.webp'
import geometry from '../../assets/field/gazania.bin'

const sources=[pierEast,pierWest,blue,gold,street,pond,arcade,night,wool,petals,normals]
const cache=new Map()
let update=()=>{}
export const onReady=fn=>{update=fn}
export function asset(index){
 if(!cache.has(index)){
   // At full resolution one decoded panorama occupies ~33 MiB. Keep the
   // current scene and one recently used scene alongside the flower maps.
   const large=[...cache.keys()].filter(k=>k<9)
   if(index<9&&large.length>=2){
     const previous=cache.get(large[0])
     previous.image.onload=previous.image.onerror=null
     cache.delete(large[0])
   }
   const image=new Image()
   const record={image,ready:false,failed:false}
   cache.set(index,record)
   image.onload=()=>{record.ready=true;update()}
   image.onerror=()=>{
     if(!record.retried&&sources[index].startsWith('./')){
       record.retried=true
       setTimeout(()=>{if(cache.get(index)===record)image.src=sources[index]+'?retry=1'},450)
       return
     }
     record.failed=true;update()
   }
   image.src=sources[index]
 }
 const entry=cache.get(index)
 if(index<9){cache.delete(index);cache.set(index,entry)}
 return entry
}
export function outdoor(s){
 return s.scene!=='photo'
}
export function fieldImages(state){
 if(!outdoor(state))return []
 const keys=state.scene==='meadow'?[state.light.i,9,10]:[state.light.i]
 const records=keys.map(asset)
 return records.every(v=>v.ready)?records.map(v=>v.image):null
}
export function failedScene(s){
 return outdoor(s)&&[s.light.i,...(s.scene==='meadow'?[9,10]:[])].some(k=>cache.get(k)?.failed)
}
export function retryScene(){
 for(const [k,r] of cache)if(r.failed)cache.delete(k)
 update()
}
export function meadowGeometry(){
 const parts=[]
 const view=new DataView(geometry.buffer,geometry.byteOffset,geometry.byteLength)
 for(let p=0;p<geometry.length;){
   const verts=view.getUint32(p,true),n=view.getUint32(p+4,true)
   const first=p+8,end=first+verts*18
   parts.push({vertices:geometry.subarray(first,end),indices:new Uint16Array(geometry.buffer,geometry.byteOffset+end,n)})
   p=end+n*2
 }
 return parts
}
