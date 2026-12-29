import {densityTable,clamp} from '../film/e100.mjs'
import {lightTable} from '../film/positive.mjs'
import {frontPlane} from '../optics/focus.mjs'
import {opticalPitch} from '../camera/dimensions.mjs'
import {farField,hasPlanes} from './field-planes.mjs'
import {meadowGeometry} from './field-source.mjs'
import {quad,stems,botany,print as develop} from './field-shaders.mjs'

const horizon=[-32,-32,-32,-32,300,-32,-306,-332,262]
const abscissa=[.5,.5,.5,.50,.506,.5,.5,.5,.5]
function cameraFrame(yaw,pitch){
 const x=Math.sin(yaw),z=Math.cos(yaw),b=Math.sin(pitch),c=Math.cos(pitch)
 return [z,-x*b,x*c, 0,c,b, -x,-z*b,z*c]
}

function setup(){
 const canvas=document.createElement('canvas')
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power',preserveDrawingBuffer:false})
 if(!gl)return null
 const W=gl.getParameter(gl.MAX_TEXTURE_SIZE)
 const shader=(type,code)=>{
   const s=gl.createShader(type)
   gl.shaderSource(s,code);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   return s
 }
 function make(v,f){
   const p=gl.createProgram(),vs=shader(gl.VERTEX_SHADER,v),fs=shader(gl.FRAGMENT_SHADER,f)
   gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p)
   gl.deleteShader(vs);gl.deleteShader(fs)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   const u={}
   for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
     const {name}=gl.getActiveUniform(p,i)
     u[name]=gl.getUniformLocation(p,name)
   }
   return {u,activate:()=>gl.useProgram(p)}
 }
 function bind(unit,tex){
   gl.activeTexture(gl.TEXTURE0+unit)
   gl.bindTexture(gl.TEXTURE_2D,tex)
 }
 function texture(unit,mips=false){
   const t=gl.createTexture()
   bind(unit,t)
   const tex=gl.TEXTURE_2D
   gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
   gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(tex,k,gl.CLAMP_TO_EDGE)
   return t
 }
 function load(unit,tex,image,reverse=false){
   bind(unit,tex)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,reverse)
   gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
   gl.generateMipmap(gl.TEXTURE_2D)
 }
 function surface(unit,mips){
   const tex=texture(unit,mips),fb=gl.createFramebuffer(),z=gl.createRenderbuffer()
   let size=0
   function resize(side){
     if(size===side)return
     bind(unit,tex)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
     if(mips)gl.generateMipmap(gl.TEXTURE_2D)
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.bindRenderbuffer(gl.RENDERBUFFER,z)
     gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,side,side)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
     gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z)
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Field framebuffer unavailable')
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
     size=side
   }
   resize(1)
   return {tex,fb,resize}
 }
 const film=texture(0)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1024,1,0,gl.RGBA,gl.UNSIGNED_BYTE,densityTable)
 // RGB8 cubical daylight viewer, blue is the fastest axis in memory.
 const viewer=gl.createTexture(),T=gl.TEXTURE_3D
 gl.activeTexture(gl.TEXTURE0+8)
 gl.bindTexture(T,viewer)
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(T,k,gl.LINEAR)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(T,k,gl.CLAMP_TO_EDGE)
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
 gl.texImage3D(T,0,gl.RGB8,17,17,17,0,gl.RGB,gl.UNSIGNED_BYTE,Uint8Array.from(lightTable(),v=>Math.round(v*256)))
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
 const env=texture(1,true)
 const surround=texture(6,true),matte=texture(7,true)
 function maskLayer(side,height,data=null){
   bind(7,matte)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,side,height,0,gl.RED,gl.UNSIGNED_BYTE,data)
   gl.generateMipmap(gl.TEXTURE_2D)
 }
 function emptyLayer(){
   maskLayer(1,1)
   bind(6,surround)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   gl.generateMipmap(gl.TEXTURE_2D)
 }
 emptyLayer()
 const atlas=surface(2,true),central=surface(3,false)
 const box=make(quad,develop)
 box.activate()
 for(const [i,k] of ['film','env','flowers','sharp'].entries())gl.uniform1i(box.u[k],i)
 gl.uniform1i(box.u.backdrop,6)
 gl.uniform1i(box.u.matte,7)
 gl.uniform1i(box.u.viewer,8)
 let plants,leaf,lastField,layerUsed
 function initialise(ids){
   leaf=make(stems,botany)
   leaf.activate()
   gl.uniform1i(leaf.u.albedo,4)
   gl.uniform1i(leaf.u.relief,5)
   load(4,texture(4,true),ids[1],true)
   load(5,texture(5,true),ids[2],true)
   plants=meadowGeometry().map(({vertices,indices})=>{
     const vao=gl.createVertexArray()
     gl.bindVertexArray(vao)
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
     gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
     gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
     const att=(index,n,type,offset,unit=true)=>{
       gl.enableVertexAttribArray(index)
       gl.vertexAttribPointer(index,n,type,unit,18,offset)
     }
     att(0,3,gl.SHORT,0,false)
     att(1,2,gl.UNSIGNED_SHORT,6)
     att(2,3,gl.BYTE,10)
     att(3,4,gl.BYTE,13)
     gl.bindVertexArray(null)
     return {vao,n:indices.length}
   })
 }
 // A tile is a complete rasterized view, with its own z-buffer region.
 // Geometry comes from the CC0 Namaqualand Gazania LOD0 meshes.
 const garden=[
   [0,  11,-260, 923,2.23, -.08, .594],
   [1,-202,-412, 1042,2.45, -1.02, .38],
   [2, 184,-435, 1012,2.11, 1.42, .72],
   [2,-107,-491, 820,1.67, .26, .42],
   [1, 191,-462, 873,2.01, 1.2, .31],
   [0, 437,-515,1405,2.21,-1.67, .50],
   [1,-465,-511,1340,2.16,-.27, .49]
 ].map(([i,x,y,z,s,a,b])=>{
   const c=Math.cos(a)*s,d=Math.sin(a)*s,h=Math.cos(b),g=Math.sin(b)
   return {i,root:[x,y,z],basis:[c,d*g,d*h,-d,c*g,c*h,0,s*h,-s*g]}
 })
 function meadow(images,state,optical,frame,pose,viewing,quality){
   if(!plants)initialise(images)
   const {u}=leaf
   leaf.activate()
   const [f,v,e,n]=frame
   const light=state.light
   const sun=light.i===3
   const flash=!optical&&state.flash&&state.mx==='X'
   const shutter=optical?.001:pose.time
   const spread=Math.min(.049,.157*shutter)*light.wind
   const fine=quality==='shot',fast=quality==='drag'||quality==='thumb'
   const moving=quality==='live'
   const slices=fine?8:fast?3:moving?4:5
   const side=Math.min(Math.floor(W/slices),fine?448:fast?246:moving?320:392)
   const centre=fine?Math.min(W,1728):fast?512:1024
   central.resize(centre)
   atlas.resize(side*slices)
   gl.enable(gl.DEPTH_TEST)
   gl.depthMask(true)
   gl.clearDepth(1)
   gl.clearColor(0,0,0,0)
   gl.uniform4fv(u.lens,frame)
   gl.uniformMatrix3fv(u.view,false,pose.basis)
   gl.uniform3f(u.eye,0,viewing?opticalPitch/2:-opticalPitch/2,pose.front)
   gl.uniform2f(u.air,light.phase+.54+(state.moment||0)*light.wind,light.wind)
   gl.uniform3f(u.sun,-.147,.098,.984)
   gl.uniform3f(u.skylight,...(sun?[.39,.51,.73]:[.75,.88,1.06]))
   gl.uniform3f(u.rim,...(sun?[3.3,2.26,1.2]:[.68,.55,.46]))
   gl.uniform3f(u.cameraLight,.86,.95,1.1)
   gl.uniform1f(u.strobe,flash?1/Math.max(.01,2**pose.exposure):0)
   function draw(x,y,size,px,py,time){
     gl.viewport(x,y,size,size)
     gl.uniform3f(u.samplePos,px,py,time)
     for(const {i,basis,root} of garden){
       const {vao,n}=plants[i]
       gl.bindVertexArray(vao)
       gl.uniformMatrix3fv(u.basis,false,basis)
       gl.uniform3fv(u.root,root)
       gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,0)
     }
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,central.fb)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform1f(u.inset,1)
   draw(0,0,centre,0,0,0)
   gl.bindFramebuffer(gl.FRAMEBUFFER,atlas.fb)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform1f(u.inset,.92)
   const total=slices*slices,entrance=f/(2*n)
   const polygon=clamp((n-(f===80?2.8:3.5))/3)
   for(let j=0;j<total;j++){
     const a=j*2.39996323
     const sector=(a+.62831853)%1.25663706-.62831853
     const r=entrance*Math.sqrt((j+.5)/total)*(1+polygon*(.93/Math.cos(sector)-1))
     const sec=((j*17%total+.5)/total-.5)*Math.min(3,shutter)
     draw(j%slices*side,Math.floor(j/slices)*side,side,r*Math.cos(a),r*Math.sin(a),sec)
   }
   gl.bindVertexArray(null)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.disable(gl.DEPTH_TEST)
   bind(2,atlas.tex)
   gl.generateMipmap(gl.TEXTURE_2D)
   return [slices,side,spread,0]
 }
 function render(images,state,pose){
   const {size,quality,optical,pan,viewing,mirror}=pose
   const {light,lens:f}=state
   const close=state.scene==='meadow'
   const i=light.i
   if(lastField!==images[0]){
     load(1,env,images[0])
     if(hasPlanes(i)){
       const {mask,c:surroundImage}=farField(images[0],i)
       maskLayer(surroundImage.width,surroundImage.height,mask)
       gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
       load(6,surround,surroundImage)
       gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
       surroundImage.width=surroundImage.height=1
       layerUsed=true
     }else if(layerUsed){
       emptyLayer();layerUsed=false
     }
     lastField=images[0]
   }
   if(canvas.width!==size)canvas.width=canvas.height=size
   const aperture=optical?(f===80?2.8:3.5):state.aperture
   const ext=pose.ext
   const frame=[f,f+ext,ext,aperture]
   const tilt=close?-.062:Math.atan(-horizon[i]/2607.59459)+(i===7?.063:0)
   const yaw=.291*clamp(pan,-1,1)
   pose.basis=cameraFrame(yaw,tilt+clamp(state.tilt||0,-1,1)*.073)
   // Match the principal-plane offsets used for subjectDistance.
   pose.front=frontPlane(f,ext)
   const dims=close?meadow(images,state,optical,frame,pose,viewing,quality):[1,1,0,0]
   box.activate()
   const u=box.u
   gl.viewport(0,0,size,size)
   gl.uniform4fv(u.lens,frame)
   gl.uniform4fv(u.atlas,dims)
   gl.uniform4f(u.scan,size,pose.exposure,optical?.001:pose.time,light.phase+state.frame*23.59)
   gl.uniform4f(u.timeLight,light.warmth,light.drift,light.wind,light.phase+(state.moment||0)*light.wind)
   gl.uniform1f(u.viewBrightness,2**clamp(.183*(light.ev-12)-.40*pose.loss-(f===105?.37:0),-1.68,.55))
   gl.uniform2f(u.origin,abscissa[i],.5-horizon[i]/2432)
   gl.uniformMatrix3fv(u.view,false,pose.basis)
   gl.uniform1i(u.place,i)
   gl.uniform1i(u.meadow,close)
   gl.uniform1i(u.optical,optical)
   gl.uniform1f(u.front,pose.front)
   gl.uniform1f(u.flash,!optical&&state.flash&&state.mx==='X'?1/Math.max(.002,2**pose.exposure):0)
   gl.uniform1f(u.flip,mirror?-1:1)
   gl.uniform1f(u.parallax,viewing?0:opticalPitch)
   gl.uniform1i(u.count,quality==='shot'?72:quality==='drag'||quality==='thumb'?14:quality==='live'?21:36)
   if(quality!=='thumb'&&quality!=='drag'&&size>=72&&(pose.mirror||!state.probe)&&!state.flash){
     const key=[state.scene,state.rollSeed,i,light.ev,f,ext,pan,state.tilt,viewing].join('|')
     if(state.probe?.key!==key){
       const side=72
       const grid=new Uint8Array(side*side*4)
       gl.uniform1i(u.sensing,1)
       gl.uniform1f(u.flip,-1)
       gl.viewport(0,0,side,side)
       gl.drawArrays(gl.TRIANGLES,0,3)
       gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,grid)
       gl.viewport(0,0,size,size)
       gl.uniform1f(u.flip,mirror?-1:1)
       state.probe={key,side,grid}
     }
   }
   gl.uniform1i(u.sensing,0)
   gl.drawArrays(gl.TRIANGLES,0,3)
   return canvas
 }
 return {gl,render}
}
let body
export function fieldRender(images,state,pose){
 if(!images?.length)return null
 if(body?.gl.isContextLost())body=undefined
 if(body===undefined){
   try{body=setup()}catch(e){console.warn('Field optics:',e);body=null}
 }
 if(!body)return null
 try{return body.render(images,state,pose)}
 catch(e){console.warn('Field rendering:',e);body=null;return null}
}
