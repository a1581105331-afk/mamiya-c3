// On the accordion a light-space texel can contain an entire half fold.
// Integrate the part of each rectangular luminaire visible over the two
// adjacent rounded crests. External occluders are sampled on the envelope.
// All axes are taken through the model/view matrix, also during an orbit.
export function fabricCoordinates(shader,support){
  shader.uniforms.c3Pitch={value:support}
  shader.vertexShader='attribute vec4 c3Web; varying vec3 c3Out,c3Long; varying vec2 c3Section;\n'+
    shader.vertexShader.replace('c3Point=position;c3Face=normal;',`
      c3Point=vec3(uv,0.); c3Face=vec3(0.,0.,1.);
      c3Out=normalMatrix*vec3(c3Web.xy,0.);
      c3Long=normalMatrix*vec3(0.,0.,1.);
      c3Section=c3Web.zw;`)
  shader.fragmentShader='#define C3_FOLDS\nuniform vec2 c3Pitch; varying vec3 c3Out,c3Long; varying vec2 c3Section;\n'+shader.fragmentShader
}

export const foldLight=`
#ifdef C3_FOLDS
vec3 c3Lo,c3Hi;
vec3 c3Hem(vec3 outward,vec3 span,float run,float rise,float r){
  // Tangent from the receiver to the outer circle at the adjacent ridge.
  float q=sqrt(max(0.,run*run+rise*rise-r*r));
  float horizontal=max(0.,run*q-rise*r);
  float vertical=max(0.,rise*q+run*r);
  return normalize(max(.000001,horizontal)*outward-vertical*span);
}
void c3Valley(){
  vec3 forward=normalize(c3Long),outward=normalize(c3Out);
  float pitch=c3Pitch.x,r=c3Pitch.y,axial=c3Section.y;
  float height=c3Section.x-r;
  float t=mod(axial+pitch,2.*pitch);
  c3Lo=c3Hem(outward,-forward,t,height,r);
  c3Hi=c3Hem(outward,forward,2.*pitch-t,height,r);
  if(axial<pitch)c3Lo=outward;
  if(axial>15.*pitch)c3Hi=outward;
}
// Intersections are computed in light space, before projection to the
// hemisphere. A quadrilateral clipped twice has at most six sides.
// Clipping at the shading horizon adds one final vertex.
int c3HalfSpace(inout vec3 polygon[7],int count,vec3 plane){
  vec3 dst[7],a=polygon[count-1];
  float sa=dot(plane,a);
  int k=0;
  for(int j=0;j<7;j++){
    if(j>=count)break;
    vec3 b=polygon[j];
    float sb=dot(plane,b);
    if((sa>0.)!=(sb>0.))dst[k++]=mix(a,b,sa/(sa-sb));
    if(sb>0.)dst[k++]=b;
    a=b;sa=sb;
  }
  for(int j=0;j<7;j++){
    if(j>=k)break;
    polygon[j]=dst[j];
  }
  return k;
}
bool c3ClipLamp(vec3 p,vec3 u,vec3 v,vec3 N,mat3 shape,out vec3 diffuse,out vec3 glossy){
  float lo=dot(p,c3Lo),dl=abs(dot(u,c3Lo))+abs(dot(v,c3Lo));
  float hi=dot(p,c3Hi),dh=abs(dot(u,c3Hi))+abs(dot(v,c3Hi));
  if(lo<=-dl||hi<=-dh)return false;
  vec3 polygon[7];
  polygon[0]=p+u-v;polygon[1]=p-u-v;
  polygon[2]=p-u+v;polygon[3]=p+u+v;
  int count=4;
  if(lo<dl)count=c3HalfSpace(polygon,count,c3Lo);
  if(count<3)return false;
  if(hi<dh)count=c3HalfSpace(polygon,count,c3Hi);
  if(count<3)return false;
  if(dot(p,N)<abs(dot(u,N))+abs(dot(v,N)))count=c3HalfSpace(polygon,count,N);
  if(count<3)return false;
  vec3 first=polygon[count-1],a=normalize(first),h=normalize(shape*first);
  diffuse=vec3(0.);glossy=vec3(0.);
  for(int i=0;i<7;i++){
    if(i>=count)break;
    vec3 b=normalize(polygon[i]),k=normalize(shape*polygon[i]);
    diffuse+=LTC_EdgeVectorFormFactor(a,b);
    glossy+=LTC_EdgeVectorFormFactor(h,k);
    a=b;h=k;
  }
  return true;
}
#endif
`

