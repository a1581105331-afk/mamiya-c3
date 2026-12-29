// A single shaft runs along X. Viewed from either face the same physical
// rotation appears reversed. The tangent at +Y moves toward the lenses.
// Measure angles in that common YZ plane and keep the picked depth fixed.
import * as T from 'three'
import {wheelY,wheelZ,maxDraw,focusRadiansPerMM} from '../camera/dimensions.mjs'
const clamp=t=>Math.max(0,Math.min(1,t))
export function wheelDrag(hit,eye,rect,focus,lens){
 if(!hit)return
 const {width,height,left,top}=rect
 const at=new T.Vector3(hit.x,wheelY,wheelZ),r=hit.clone().sub(at)
 const axis=new T.Plane(new T.Vector3(1,0,0),-hit.x)
 const ray=new T.Raycaster(),cursor=new T.Vector2(),point=new T.Vector3()
 // The inspection camera can still be easing toward its final position.
 // Pin this pointer to the projection under which it first made contact.
 const cam=eye.clone()
 const direction=eye.position.clone().sub(hit).normalize()
 const travel=maxDraw[lens]*focusRadiansPerMM
 const radius=r.length()
 if(radius>4.1&&Math.abs(direction.x)>.37){
   let prev=Math.atan2(r.z,r.y)
   return (x,y)=>{
     cursor.set((x-left)*2/width-1,1-(y-top)*2/height)
     ray.setFromCamera(cursor,cam)
     if(!ray.ray.intersectPlane(axis,point)||point.sub(at).length()<3.35){
       prev=null
       return focus
     }
     const angle=Math.atan2(point.z,point.y)
     if(prev!=null){
       const delta=Math.atan2(Math.sin(angle-prev),Math.cos(angle-prev))
       focus=clamp(focus+delta/travel)
     }
     prev=angle
     return focus
   }
 }
 // Edge-on, the projection of the wheel face degenerates to a line.
 // Project the tangent of the picked flute instead. A drag starting on
 // the dead centre retains a straight fine adjustment.
 const origin=hit.clone().project(cam)
 const delta=hit.clone().add(new T.Vector3(0,-r.z,r.y)).project(cam).sub(origin)
 const v=new T.Vector2(delta.x*width*.5,-delta.y*height*.5)
 if(radius<=4.1||v.length()<7)v.set(1,-1).normalize().multiplyScalar(51)
 const scale=1/(v.lengthSq()*travel)
 let lastX=left+width*(1+origin.x)*.5,lastY=top+height*(1-origin.y)*.5
 return (x,y)=>{
   focus=clamp(focus+((x-lastX)*v.x+(y-lastY)*v.y)*scale)
   lastX=x;lastY=y
   return focus
 }
}
