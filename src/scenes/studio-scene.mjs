import {opticalPitch} from '../camera/dimensions.mjs'
// A small still life traced once per lens position. Inverse Z is stored in
// alpha for the optical pass. No float render targets or downloaded assets.
const fragment=`#version 300 es
precision highp float;
uniform float eye,flash;
out vec4 color;
in vec2 uv;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p); u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
const vec3 jar=vec3(-.080,.087,.635);
const vec3 a=vec3(.042,.042,.466);
const vec3 b=vec3(.128,.038,.588);
const vec3 c=vec3(-.035,.027,.372);
vec3 o,d,n,p,tint;
float t,kind;
void ell(vec3 center,vec3 rad,float id){
 vec3 k=(o-center)/rad,v=d/rad;
 float h=dot(k,v),q=dot(v,v),disc=h*h-q*(dot(k,k)-1.);
 if(disc>0.){
    float z=(-h-sqrt(disc))/q;
    if(z>0.&&z<t){t=z;kind=id;n=normalize((o+z*d-center)/(rad*rad));}
 }
}
void stem(vec3 start,vec3 end,float r){
 vec3 u=end-start,m=o-start;
 float a0=dot(u,u),a1=dot(u,d),a2=dot(u,m);
 float aa=a0*dot(d,d)-a1*a1,bb=a0*dot(m,d)-a2*a1,cc=a0*(dot(m,m)-r*r)-a2*a2;
 float det=bb*bb-aa*cc;
 if(det<0.)return;
 float z=(-bb-sqrt(det))/aa,h=(a2+z*a1)/a0;
 if(z<t&&h>0.&&h<1.){t=z;n=normalize(m+d*z-u*h);kind=6.;}
}
void leaf(vec3 f,vec3 e,float w,float roll){
 vec3 u=normalize(e-f),v=normalize(cross(u,vec3(0,roll,1)));
 vec3 norm=cross(u,v);
 float z=dot(f-o,norm)/dot(d,norm);
 if(z<=0.||z>=t)return;
 vec3 h=o+d*z-f;
 float x=dot(h,u)/length(e-f),y=dot(h,v)/w;
 if(x<=0.||x>=1.)return;
 float arch=sin(x*3.14159);
 y+=.15*arch;
 if(abs(y)>arch*(1.1-.32*x))return;
 t=z; n=normalize(norm+.36*sign(y)*v+.45*(x-.4)*u);
 if(n.z>0.)n=-n;
 kind=7.;
 float vein=exp(-abs(y)*43.)+.16*pow(abs(cos((x-.105*abs(y))*32.)),14.);
 tint=mix(vec3(.017,.065,.015),vec3(.235,.326,.048),x*.6+.39*vein+.12*sign(y)+.06*noise(h.xy*1300.));
}
void orange(vec3 v,float r){
 ell(v,r*vec3(1.09,1.,1.04),3.);
 vec3 tip=v+vec3(0.,r*.955,-.23*r);
 ell(tip,vec3(.007,.002,.007),6.);
 stem(tip,tip+vec3(-.002,.005,0.),.0019);
}
float shadow(vec3 center,vec3 l,float r){
 vec3 k=center-p;float h=dot(k,l);
 return h<0.?1.:smoothstep(r-.001-h*.105,r+.001+h*.105,length(k-h*l));
}
float contact(vec3 v,float r){
 return smoothstep(0.,r*1.65,distance(p.xz,v.xz));
}
// Kiln-fired porcelain decoration parameterized by height and azimuth.
vec3 plum(vec3 glz,vec2 pos,vec2 center,float r,float angle){
 vec2 x=(pos-center)/r;
 float size=length(x);
 if(size>1.1)return glz;
 float a=atan(x.y,x.x)+angle;
 float petals=pow(.5+.5*cos(5.*a),.32);
 float edge=.39+.61*petals;
 if(size>edge)return glz;
 vec3 ivory=mix(vec3(.4,.481,.413),vec3(.92,.889,.687),.22+.64*size+.18*petals);
 if(size<.14||size<.39&&cos(12.*a)>.95)return vec3(.884,.474,.107);
 return ivory;
}
float line(vec2 p0,vec2 start,vec2 end){
 vec2 l=end-start;
 return length(p0-start-l*clamp(dot(l,p0-start)/dot(l,l),0.,1.));
}
void main(){
 o=vec3(0,eye,-.088);
 vec2 s=(uv-.5)*vec2(1.16,.8);
 d=vec3(s.x,s.y-.147,1.+.147*s.y);
 t=1.28/d.z;kind=0.;n=vec3(0,0,-1);
 if(d.y<0.&&-o.y/d.y<t){t=-o.y/d.y;kind=1.;n=vec3(0,1,0);}
 ell(jar,vec3(.069,.089,.069),2.);
 ell(jar+vec3(0,.067,0),vec3(.032,.062,.032),2.);
 ell(jar+vec3(0,.121,0),vec3(.027,.009,.027),2.);
 ell(jar+vec3(0,-.081,0),vec3(.033,.014,.033),2.);
 orange(b,.038);orange(a,.042);orange(c,.027);
 vec3 root=jar+vec3(.0,.126,0);
 vec3 fork=vec3(-.049,.252,.639);
 stem(root,fork,.0021);
 stem(fork,vec3(.069,.300,.704),.00128);
 stem(fork,vec3(-.103,.333,.677),.001);
 stem(root,vec3(-.174,.278,.678),.00128);
 leaf(vec3(-.129,.246,.654),vec3(-.222,.221,.617),.015,.21);
 leaf(vec3(-.148,.26,.664),vec3(-.203,.306,.637),.018,.52);
 leaf(fork,vec3(-.008,.314,.607),.014,.66);
 leaf(vec3(-.069,.281,.652),vec3(-.128,.292,.629),.016,-.42);
 leaf(vec3(-.029,.260,.650),vec3(.061,.239,.615),.016,-.19);
 leaf(vec3(.035,.285,.685),vec3(.093,.346,.696),.017,.81);
 leaf(vec3(.065,.296,.696),vec3(.145,.288,.706),.013,-.42);
 leaf(a+vec3(0,.044,-.01),vec3(-.013,.074,.401),.014,-.48);
 leaf(a+vec3(0,.044,-.01),vec3(.095,.107,.46),.013,.5);
 leaf(c+vec3(0,.028,-.006),vec3(-.087,.037,.343),.011,.76);
 p=o+t*d;
 vec2 st=p.xy+p.z*vec2(1.35,-.37);
 float grain=noise(st*2870.)-.5;
 float broad=noise(st*24.)-.5;
 float ao=1.;
 vec3 light=normalize(vec3(-.83,1.,-.62));
 float lit=1.;
 if(kind<1.5){
   vec2 q=kind<.5?p.xy:p.xz;
   float stone=.09*broad+.062*(noise(q*185.)-.5)+.095*grain;
   if(kind<.5){
      float x=p.x-.47*p.y+.16;
      float y=p.y+.13*p.x;
      float bars=smoothstep(.009,.131,abs(fract(x*2.6+.65)-.5))
        *smoothstep(.026,.088,abs(y-.23));
      lit=smoothstep(-.47,-.22,x)*smoothstep(-.48,-.22,-x)*bars;
      tint=vec3(.60,.542,.405)+stone;
      ao=.56+.44*smoothstep(0.,.42,p.y);
   }else{
      lit=shadow(jar,light,.075)*shadow(a,light,.044)*shadow(b,light,.041)*shadow(c,light,.029);
      lit*=.13+.87*smoothstep(-.061,.0,p.z*.56-p.x-.111);
      ao=(.18+.82*contact(jar,.062))*(.08+.92*contact(a,.038))*(.1+.9*contact(b,.036))*(.09+.91*contact(c,.025));
      tint=vec3(.511,.413,.292)+stone+.04*noise(vec2(14.,431.)*q);
   }
 }else if(kind==2.){
   float ridges=sin(p.y*1780.+noise(st*87.));
   float edge=1.-abs(dot(n,normalize(d)));
   tint=mix(vec3(.007,.041,.048),vec3(.047,.248,.218),.52+.31*broad+.16*grain+.09*ridges+.28*edge);
   vec2 pos=vec2(atan(p.x-jar.x,jar.z-p.z)*.069,p.y)*1000.;
   vec2 left=vec2(-84,47),mid=vec2(-34,86),end=vec2(27,99);
   if(min(min(line(pos,left,mid),line(pos,mid,end)),min(line(pos,mid,vec2(-18,114)),line(pos,vec2(-8,92),vec2(17,75))))<.71)
     tint=vec3(.47,.308,.127);
   tint=plum(tint,pos,vec2(-46,77),9.4,1.1);
   tint=plum(tint,pos,vec2(-28,94),12.3,.41);
   tint=plum(tint,pos,vec2(-18,114),5.3,1.37);
   tint=plum(tint,pos,vec2(11,81),6.6,.44);
   tint=plum(tint,pos,vec2(4,97),9.4,.28);
   tint=plum(tint,pos,vec2(26,99),4.8,.67);
   if(abs(p.y-.16)<.0009||abs(p.y-.164)<.0005||abs(p.y-.205)<.0011||abs(p.y-.21)<.0006||abs(p.y-.015)<.0008)tint=vec3(.66,.396,.136);
   n=normalize(n+vec3(.027*grain,.036*ridges+.022*grain,0));
   ao=.17+.83*smoothstep(.004,.047,p.y);
 }else if(kind==3.){
   float pits=pow(noise(p.xy*850.+p.z*194.),4.);
   tint=mix(vec3(.92,.096,.002),vec3(1.,.321,.008),.49+.74*broad+.34*grain);
   tint*=.965-.27*pits+.12*grain;
   n=normalize(n+vec3(pits-.18,grain,noise(st*1857.)-.5)*.17);
   lit=shadow(jar,light,.07);
   ao=.15+.85*smoothstep(0.,.041,p.y);
 }else if(kind==6.)tint=vec3(.094,.102,.015);
 vec3 ray=normalize(d);
 float cosine=max(dot(n,light),0.);
 vec3 base=vec3(.225,.285,.34)*(.83+.17*n.y)+vec3(.27,.147,.065)*max(-n.y,0.);
 vec3 direct=vec3(1.48,1.173,.77)*cosine*lit;
 float fill=flash*min(2.5,.21/dot(p-o,p-o));
 vec3 rgb=tint*(base*ao+direct*sqrt(ao)+fill*max(0.,-dot(n,ray))*vec3(.97,1.,1.08));
 if(kind==2.||kind==3.||kind==7.){
   vec3 r=reflect(ray,n);
   float spec=max(0.,dot(r,light));
   float window=smoothstep(.945,.988,-r.x*.76-r.z*.65)*smoothstep(-.22,.17,r.y);
   float gloss=kind==2.?1.:.16;
   rgb+=gloss*(vec3(1.,.94,.8)*(.22*pow(spec,9.)+.66*pow(spec,90.)+.53*window)
            +vec3(.234,.265,.302)*pow(max(0.,1.+dot(n,ray)),4.));
   rgb+=fill*gloss*pow(max(0.,-dot(ray,r)),36.)*.54;
 }
 color=vec4(sqrt(max(vec3(0.),rgb/(.88+rgb*.36))),.145/t);
}`

const optical=taps=>`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D src;
uniform vec4 optics;
uniform float flip;
float coc(float alpha){
 return abs(optics.x-optics.y*alpha)*optics.z;
}
void main(){
 vec2 film=vec2((uv.x-.5)*flip,uv.y-.5);
 vec2 span=vec2(1.16,.8);
 vec2 st=.5+(film*(56./optics.y)+vec2(optics.w,0))/span;
 vec4 base=texture(src,st);
 float radius=coc(base.a);
 vec3 sum=base.rgb;
 float weight=1.;
 if(radius>.0003){
   vec2 dir=vec2(1,0);
   float a=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
   dir=vec2(cos(a*6.283),sin(a*6.283));
   for(int i=0;i<${taps};i++){
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     vec2 pos=st+dir*radius*sqrt((float(i)+a)/${taps}.)/span;
     vec4 tap=texture(src,pos);
     float w=1.-.84*smoothstep(.005,.026,base.a-tap.a);
     sum+=w*tap.rgb;weight+=w;
   }
 }
 color=vec4(sum/weight,1.);
}`

function setup(size) {
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'low-power'})
 if(!gl)return null
 const shader=(type,code)=>{
   const s=gl.createShader(type)
   gl.shaderSource(s,code);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   return s
 }
 const vertex=shader(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;
 void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`)
 const program=src=>{
   const p=gl.createProgram()
   gl.attachShader(p,vertex);gl.attachShader(p,shader(gl.FRAGMENT_SHADER,src));gl.linkProgram(p)
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
   return p
 }
 const trace=program(fragment), lens=program(optical(size<900?18:32))
 const uniform=(program,key)=>gl.getUniformLocation(program,key)
 const tex=gl.createTexture(),fb=gl.createFramebuffer()
 const w=Math.round(size*1.66),h=Math.round(size*1.144)
 gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
 for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE)
 for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
 let world
 return {canvas,gl,render(view,mm,extension,f,offset,flash){
   const worldKey=view?'upper':flash?'flash':'lower'
   if(world!==worldKey){
     gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
     gl.viewport(0,0,w,h);gl.useProgram(trace)
     gl.uniform1f(uniform(trace,'eye'),view ? .146+opticalPitch/1000 : .146)
     gl.uniform1f(uniform(trace,'flash'),flash?1:0)
     gl.drawArrays(gl.TRIANGLES,0,3)
     world=worldKey
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,size,size);gl.useProgram(lens)
   gl.uniform1f(uniform(lens,'flip'),view?-1:1)
   // Circle radius projected back through a thin lens; depth in 145 mm units.
   gl.uniform4f(uniform(lens,'optics'),extension*145/mm,mm+extension,mm/(290*f*(mm+extension)),offset*.18)
   gl.drawArrays(gl.TRIANGLES,0,3)
 }}
}

let renderer
export function drawStill(g,size,view,mm,extension,f,offset,flash){
 if(renderer===undefined||renderer?.gl.isContextLost()){
   try{
     renderer=setup(matchMedia('(pointer: coarse)').matches?768:1024)
   }catch(error){
     console.warn('当前设备无法渲染静物，改用湖景。',error)
     renderer=null
   }
 }
 if(!renderer)return false
 renderer.render(view,mm,extension,f,offset,flash)
 g.drawImage(renderer.canvas,0,0,size,size)
 return true
}
