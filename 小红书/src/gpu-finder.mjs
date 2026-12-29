import {toneTable} from '../../src/film/positive.mjs'
import {viewerCube} from './slide.mjs'
import {framing} from './film.mjs'

// Keep the video frame, spatial filtering and E100 proof on the GPU.
// A single triangle covers the viewfinder. No full-frame readback, depth
// buffer, antialiasing buffer, preserved drawing buffer or camera history.
const vertex=`#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.0-p.y);
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);
}`
const fragment=`#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D camera;
uniform highp usampler2D tones;
uniform highp sampler3D viewer;
uniform vec4 crop;
uniform vec2 pitch;
uniform float falloff;
in vec2 uv;
out vec4 pixel;

vec3 clean(vec2 p){
  vec2 x=vec2(pitch.x,0.0), y=vec2(0.0,pitch.y);
  vec3 c=texture(camera,p).rgb;
  vec3 l=texture(camera,p-x).rgb+texture(camera,p-x-y).rgb+texture(camera,p-x+y).rgb;
  vec3 r=texture(camera,p+x).rgb+texture(camera,p+x-y).rgb+texture(camera,p+x+y).rgb;
  vec3 t=texture(camera,p-y).rgb,b=texture(camera,p+y).rgb;
  vec3 mean=(l+r+b+t+c)/9.0;
  vec3 d=abs(c-mean);
  float edge=max(abs(l.g-r.g)*2.0,abs(t.g-b.g)*5.0)/9.0;
  float dist=max(max(d.r,d.g),max(d.b,edge));
  float shadow=1.0-smoothstep(0.26,0.86,c.g);
  float range=mix(13.0,31.0,shadow);
  return mix(c,mean,(0.74+0.12*shadow)*(1.0-smoothstep(0.36,1.0,dist*255.0/range)));
}

// Identical 17^3 table and tetrahedral interpolation as the saved JPEG.
// The contiguous axis in the source table is blue. The other axes are G,R.
vec3 convert(vec3 q){
  ivec3 base=ivec3(q);
  vec3 f=fract(q);
  float hi=max(f.x,max(f.y,f.z)),lo=min(f.x,min(f.y,f.z));
  float mid=f.x+f.y+f.z-hi-lo;
  const ivec3 X=ivec3(1,0,0),Y=ivec3(0,1,0),Z=ivec3(0,0,1);
  ivec3 a=base+(hi==f.x?X:(hi==f.y?Y:Z));
  ivec3 b=base+ivec3(1)-(lo==f.z?Z:(lo==f.y?Y:X));
  return texelFetch(viewer,base,0).rgb*(1.0-hi)
    +texelFetch(viewer,a,0).rgb*(hi-mid)
    +texelFetch(viewer,b,0).rgb*(mid-lo)
    +texelFetch(viewer,base+ivec3(1),0).rgb*lo;
}
void main(){
  vec2 p=crop.xy+uv*crop.zw, v=uv-0.5;
  ivec3 c=ivec3(clean(p)*255.0+0.5);
  int k=min(16,int(72.0*log2(1.0+dot(v,v)*falloff)+0.5));
  vec3 q=vec3(texelFetch(tones,ivec2(c.b,k+34),0).r,
              texelFetch(tones,ivec2(c.g,k+17),0).r,
              texelFetch(tones,ivec2(c.r,k),0).r)/256.0;
  pixel=vec4(convert(q),1.0);
}`

export function gpuFinder(canvas){
  let gl,program,ready=false,unavailable=false,parallel,params
  let camera,tones,viewer,evKey=null,checkUpload=true
  const rows=new Uint16Array(256*51)
  function release(){
    canvas.hidden=true
    if(camera)gl.deleteTexture(camera)
    camera=null
    if(canvas.width!==1)canvas.width=canvas.height=1
  }
  function abandon(){
    release()
    if(tones)gl.deleteTexture(tones)
    if(viewer)gl.deleteTexture(viewer)
    if(program)gl.deleteProgram(program)
    program=tones=viewer=params=evKey=null
    ready=false;unavailable=true
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    unavailable=true;ready=false
    program=camera=tones=viewer=params=evKey=null
    canvas.hidden=true
  })
  canvas.addEventListener('webglcontextrestored',()=>{unavailable=false})
  function compile(){
    gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
      preserveDrawingBuffer:false,powerPreference:'low-power'})
    if(!gl){unavailable=true;return}
    parallel=gl.getExtension('KHR_parallel_shader_compile')
    program=gl.createProgram()
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type)
      gl.shaderSource(shader,code)
      gl.compileShader(shader)
      gl.attachShader(program,shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
  }
  function texture(unit,target,filter){
    const handle=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(target,handle)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,filter)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,filter)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    return handle
  }
  function initialise(){
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('finder shader')
    gl.useProgram(program)
    gl.disable(gl.DITHER)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    const loc=name=>gl.getUniformLocation(program,name)
    params={crop:loc('crop'),pitch:loc('pitch'),falloff:loc('falloff')}
    for(const [i,name] of ['camera','tones','viewer'].entries())gl.uniform1i(loc(name),i)
    viewer=texture(2,gl.TEXTURE_3D,gl.NEAREST)
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB8,17,17,17,0,gl.RGB,gl.UNSIGNED_BYTE,viewerCube)
    tones=texture(1,gl.TEXTURE_2D,gl.NEAREST)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.R16UI,256,51)
    ready=true
  }
  function draw(video,s,ev,n){
    if(unavailable)return false
    try{
      if(!program)compile()
      if(!program)return false
      if(!ready){
        if(parallel&&!gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR))return null
        initialise()
      }
      if(canvas.width!==n){canvas.width=canvas.height=n;gl.viewport(0,0,n,n)}
      const w=video.videoWidth,h=video.videoHeight
      if(!camera){
        camera=texture(0,gl.TEXTURE_2D,gl.LINEAR)
        checkUpload=true
      }
      // Let WebKit import the video directly, including changes in orientation.
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video)
      const key=Math.round(ev*100)
      if(key!==evKey){
        const tables=toneTable(ev)
        for(let i=0;i<3;i++)rows.set(tables[i],i*256*17)
        gl.activeTexture(gl.TEXTURE1)
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,51,gl.RED_INTEGER,gl.UNSIGNED_SHORT,rows)
        gl.activeTexture(gl.TEXTURE0)
        evKey=key
      }
      const {x,y,size}=framing(w,h,s.lens,s.panX,s.panY)
      gl.uniform4f(params.crop,x/w,y/h,size/w,size/h)
      gl.uniform2f(params.pitch,size/w/n,size/h/n)
      gl.uniform1f(params.falloff,(56/s.lens)**2*(.61+1.25/s.aperture))
      gl.drawArrays(gl.TRIANGLES,0,3)
      if(checkUpload){
        checkUpload=false
        if(gl.getError()!==gl.NO_ERROR)throw Error('finder upload')
      }
      if(canvas.hidden)canvas.hidden=false
      return true
    }catch{
      abandon()
      return false
    }
  }
  return {draw,release,get available(){return !unavailable}}
}
