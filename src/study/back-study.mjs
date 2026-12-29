// A dry run uses the existing lower core and the same hardware. No film-
// counter action is sent while learning how to remove the interchangeable back.
import * as T from 'three'
import {backAxis} from '../camera/back/back-mount.mjs'
const positions=[0,.252,.512,1,.512]
const commands=['对捏双销','上转卡入槽','取下后盖','装回后盖','下拨复位']
const status=['双销已锁紧','双销已内收','双销已入槽','后盖已取下','两端已对齐']
export const backViews={
  pinView:{yaw:-.109,pitch:-1.22,swing:.54,title:'双销'},
  slotView:{yaw:.87,pitch:-.865,swing:.39,title:'卡槽'},
  lidView:{yaw:-1.208,pitch:-.275,swing:.486,title:'侧面全貌'}
}

export function backStudy(){
 let step=0,t=0,drag=null,contact
 const next=()=>(step+1)%positions.length
 const ready=()=>!drag&&t===positions[step]
 const lifting=()=>step===2||step===3
 const dim=new T.Vector3()
 function reset(){step=t=0;contact=drag=null}
 function state(camera){
   return {...camera,frame:0,loaded:false,filmStep:0,doorOpen:true,latchUnlocked:true,redWindow:false,crank:0,
     focus:0,detached:false,unlocked:false,catchOpen:false,safety:false,crankDrag:null,
     hood:false,magnified:false,sport:false,flash:false,cable:false}
 }
 function advance(){
   if(!ready())return false
   step=next()
   contact=null
   return true
 }
 function animate(mount,dt){
   const target=positions[step],d=target-t,was=t
   if(!drag)t=Math.abs(d)<=dt/2.215?target:t+Math.sign(d)*dt/2.215
   mount.pose(t)
   return was!==t||!!drag
 }
 function bounds(view,frame){
   const {z,y}=backAxis
   if(view==='slotView')return [10.56,y-1.39,z+.57,frame(15.6,18.4)]
   if(view==='lidView')return [0,-15,-49,frame(184,296)]
   const travel=T.MathUtils.smoothstep(t,.512,1)
   return [0,y-.86-7.23*travel,z+1.91-11*travel,frame(29.2+22*travel,51+39*travel)]
 }
 function hit(mount,ray,macro){
   const {fixed,hinge}=mount
   const saved=hinge.rotation.x
   try{
     mount.pose(t)
     for(const o of [fixed,hinge])o.updateWorldMatrix(true,true)
     const pick=ray.intersectObjects([fixed,hinge],true)[0]
     if(macro)return pick?.point
     if(!pick||!ready())return
     const lid=!!hinge.getObjectById(pick.object.id)
     if(lifting()?!lid:lid)return
     const side=Math.sign(pick.point.x)
     contact=lid?{part:hinge,x:0,y:0,z:0}:null
     if(!lid){
       // Use the moving tip on the same side, even on a touch near
       // the slot. The centre of the tube is a tap target as well.
       for(const p of fixed.children){
         if(!p.name.endsWith('sliding pin'))continue
         const lever=p.getObjectByName('31 · Release lever')
         if(Math.sign(lever.getWorldPosition(dim).x)===side)
           contact={part:lever,x:4.66,y:0,z:0}
       }
     }
     return 'changeBack'
   }finally{mount.reset(saved)}
 }
 function begin(mount,cam,width,height){
   if(!contact||!ready())return
   const start=t,end=step===4?positions[1]:positions[next()]
   const {part,x,y,z}=contact,save=mount.hinge.rotation.x
   function uv(u){
     mount.pose(u)
     part.updateWorldMatrix(true,false)
     const p=dim.set(x,y,z).applyMatrix4(part.matrixWorld).project(cam)
     return new T.Vector2(p.x*width/2,-p.y*height/2)
   }
   try{
     const a=uv(start),v=uv(end).sub(a),len=v.length()
     if(len<.015)return
     const h=Math.max(16,Math.min(125,len))
     drag={x:v.x/len/h,y:v.y/len/h,start,end,progress:0}
   }finally{mount.reset(save)}
 }
 function move(dx,dy){
   if(!drag)return
   const {x,y,start,end}=drag
   drag.progress=T.MathUtils.clamp(dx*x+dy*y,0,1)
   t=start+(end-start)*drag.progress
 }
 function finish(commit){
   if(!drag)return false
   const pass=commit&&drag.progress>.56
   drag=null
   if(pass)step=next()
   contact=null
   return pass
 }
 return {reset,state,advance,animate,bounds,hit,begin,move,finish,
   get grip(){return !!drag},
   get label(){return commands[step]},
   get status(){return '31   '+status[step]},
   get step(){return step},get travel(){return t}
 }
}
