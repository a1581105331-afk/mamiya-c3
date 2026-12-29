// Camera convention: looking along +Z, Y upwards. All coordinates in mm.
// The viewing pupil and taking pupil share the lens board, 50 mm apart.
export const quad=`#version 300 es
out vec2 st;
void main(){
 st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(st*2.-1.,0.,1.);
}`

export const stems=`#version 300 es
precision highp float;
layout(location=0)in vec3 vertex;
layout(location=1)in vec2 uv;
layout(location=2)in vec3 normal;
layout(location=3)in vec4 tangent;
uniform mat3 basis,view;
uniform vec3 root,eye;
uniform vec4 lens;
uniform vec3 samplePos;
uniform vec2 air;
uniform float inset;
out vec3 n,t,p;
out vec2 coord;
out float signBit,base,depthRatio;
void main(){
 coord=uv;
 p=basis*(vertex/64.)+root;
 n=basis*normal;
 t=basis*tangent.xyz;
 signBit=-tangent.w;
 // Finite exposure samples integrate the flex of stems in a crosswind.
 float height=clamp((p.y-root.y)/195.,0.,1.25);
 float phase=air.x+root.x*.009+p.y*.004+samplePos.z*air.y;
 float bow=height*height*(sin(phase*6.14)*4.8+sin(phase*11.64)*1.75);
 float gust=height*height*sin(phase*4.73+root.z*.031)*1.52;
 p+=vec3(bow,-abs(bow)*.07+gust*.36,bow*.13+gust);
 base=height;
 vec3 point=view*(p-eye);
 float d=point.z;
 depthRatio=clamp(.15+202./d,.17,.998);
 // One ray origin on the entrance pupil. At d=f(f+e)/e every
 // aperture sample projects to the same position on the film.
 vec2 film=point.xy*lens.y+samplePos.xy*(d*lens.z/lens.x-lens.y);
 gl_Position=vec4(film*inset/28.,d*1.02-85.,d);
}`

export const botany=`#version 300 es
precision highp float;
in vec2 coord;
in vec3 n,t,p;
in float signBit,base,depthRatio;
uniform sampler2D albedo,relief;
uniform vec3 sun,skylight,rim,eye;
uniform vec3 cameraLight;
uniform float strobe,inset;
out vec4 color;
void main(){
 vec4 dye=texture(albedo,coord);
 if(dye.a<.47)discard;
 vec3 norm=normalize(n),tang=normalize(t-norm*dot(norm,t));
 vec3 b=signBit*cross(norm,tang);
 vec3 detail=texture(relief,coord).rgb*2.-1.;
 vec3 N=normalize(mat3(tang,b,norm)*vec3(detail.xy*.68,detail.z));
 vec3 V=normalize(eye-p);
 if(dot(N,V)<0.)N=-N;
 float cosine=dot(N,sun);
 float light=max(0.,cosine);
 float sky=clamp(.77+.23*N.y,.34,1.);
 vec3 reflectance=pow(max(dye.rgb,vec3(.001)),vec3(2.18));
 // Broad skylight, transmitted sunlight through petals, wax highlight.
 float sss=max(0.,-cosine)*(.31+.65*dye.r);
 float spec=pow(max(0.,dot(N,normalize(V+sun))),25.)*.29;
 float ambient=mix(.30,1.,smoothstep(.04,.6,base));
 vec3 e=skylight*(sky*ambient)+rim*(light+sss)*(.52+.48*ambient);
 vec3 flux=(reflectance*e+spec*rim*.19)*5.55;
 vec3 F=eye-p+vec3(46.,60.,0.);
 flux+=strobe*cameraLight*(reflectance+.012)*3.0e6/dot(F,F)*max(0.,dot(N,normalize(F)));
 // sqrt encoded for compact multi-pupil storage. Keep transparency
 // separate so the bokeh cannot develop dark fringes on a bright sky.
 color=vec4(sqrt(max(vec3(0.),flux))*.30,inset<.99?1.:depthRatio);
}`

// Distant scene radiance. These are measured angular fields, not cube maps.
// Local plane estimates only affect distant parallax and circle of confusion.
// The sky never moves with the wave exposure, and always focuses at infinity.
export const print=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 st;
out vec4 color;
uniform sampler2D env,film,flowers,sharp,backdrop,matte;
uniform highp sampler3D viewer;
uniform float front,flash,viewBrightness;
uniform vec4 lens; // focal length, extension plus f, extension, entrance f-stop
uniform vec4 scan; // screen size, exposure stops, seconds, emulsion phase
uniform vec4 timeLight; // warmth, gradient, wind, phase
uniform vec4 atlas; // samples across, side, crop, sampling LOD
uniform mat3 view;
uniform vec2 origin;
uniform float flip,parallax;
uniform bool optical,meadow,sensing;
uniform int place;
uniform int count;
const float pixelsPerRad=2607.59459;
const vec2 size=vec2(3520.,2432.);
const vec2 span=vec2(pixelsPerRad)/size;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float driftwood(vec2 p){
 float x=p.x,y=p.y;
 float left=.333-.0065*smoothstep(.51,.66,y)+.008*smoothstep(.87,1.,y);
 float right=.605-.011*smoothstep(.50,.61,y)-.012*smoothstep(.735,.92,y);
 float width=.0032+.0068*max(y-.55,0.);
 return min(abs(x-left)-width,abs(x-right)-1.29*width);
}
float water(vec2 p){
 float x=p.x,y=p.y;
 if(place==0||place==1){
   float deck=.714-.63*max(0.,y-.717);
   float boat=smoothstep(.626,.658,y);
   float rope=1.-smoothstep(.75,.81,y)*smoothstep(.49,.58,x);
   return boat*rope*(1.-smoothstep(deck-.037,deck,x));
 }
 if(place==2||place==3){
   float lake=smoothstep(.52,.551,y);
   float logs=1.-smoothstep(.747,.873,y+.22*max(0.,x-.61));
   return lake*smoothstep(-.0004,.0021,driftwood(p))*mix(1.,logs,smoothstep(.39,.595,x));
 }
 if(place==5)return smoothstep(.617,.661,y);
 if(place==7)return smoothstep(.753,.784,y)*smoothstep(.025,.08,x-(y-.78)*1.38);
 return 0.;
}
// Intersect a water plane, then evaluate three crossing deep-water waves
// with angular frequency sqrt(g*k). The original ripples supply the fine
// reflection structure. No motion is applied to the sky, boat or shore.
vec3 ripples(vec3 d,float mask){
 vec2 world=1.53*d.xz/max(.048,-d.y+.015);
 vec3 k=vec3(8.72,19.27,31.52);
 vec3 phases=k*vec3(dot(world,vec2(.82,.572)),dot(world,vec2(-.34,.94)),dot(world,vec2(.19,.982)));
 vec3 u=sin(phases-sqrt(9.81*k)*timeLight.w);
 float scale=(place==2||place==3)?1.:place==5?.78:.46;
 float a=mask*scale*smoothstep(.016,.097,-d.y);
 // Long exposures average specular flicker as well as displacement.
 float residual=1./(1.+scan.z*scan.z*38.);
 return vec3(1.48*u.x+.61*u.z,1.18*u.x+.65*u.y+.29*u.z,
             .052*u.x+.073*u.y+.036*u.z)*a*residual;
}
float invDepth(vec2 p,vec3 d){
 float land=max(0.,-d.y)/1580.;

 if(place==6)return max(land,min(.00042,.0012*abs(p.x-.5))+.000031);
 if(place==0||place==1)return max(land*.72,.000045*smoothstep(.48,.57,p.y));
 if(place==5)return max(land*.5,.000026*smoothstep(.18,.52,p.y));
 if(place==2||place==3){
   float dx=min(abs(p.x-.323),abs(p.x-.607+.11*(p.y-.48)));
   return max(land*.53,.00021*(1.-smoothstep(.004,.017,dx))*smoothstep(.2,.41,p.y));
 }
 return max(land*.42,.000018*smoothstep(.26,.69,p.y));
}
vec3 ray(vec2 delta){
 return normalize(transpose(view)*vec3(delta*56./lens.y,1.));
}
vec2 spherical(vec3 d){
 return vec2(atan(d.x,d.z),-asin(d.y))*span+origin;
}
vec3 flux(vec2 p,float lod){
 vec3 encoded=textureLod(env,p,lod).rgb;
 return exp2((255.*encoded-120.)*.0625);
}
// Vehicle and woolshop. A measured silhouette separates two approximate
// depth surfaces. Each pupil sample can see a different side of this
// boundary. This keeps a focused silhouette crisp against a defocused wall.
vec3 farRay(vec2 p,float level){
 vec4 b=textureLod(backdrop,p,0.);
 if(b.a>.996)return flux(p,level);
 for(int j=1;j<=7;j++){
   if(b.a>.34)break;
   b=textureLod(backdrop,p,float(j));
 }
 return exp2((255.*clamp(b.rgb/max(.01,b.a),0.,1.)-120.)*.0625);
}
float reciprocal(float distance){
 return 1./max(220.,distance-front);
}
vec3 layered(vec2 p,vec3 d,float level,float rnd){
 bool wool=place==8;
 float distance=wool?
    1208.-210.*smoothstep(.506,.658,p.y)+375.*abs(p.x-.51):
    4100.+2760.*(p.x-.47)-600.*(p.y-.55);
 float z=reciprocal(distance);
 float floorZ=max(0.,-d.y)/(wool?259.:1480.);
 float wall=wool?3280.+1280.*abs(p.x-.52):8240.+5400.*(p.x-.45);
 float farZ=max(floorZ,reciprocal(wall));
 // The table is slightly closer along its edges. Its change in depth
 // should not cross the box at the visible contact with the wood.
 float blend=smoothstep(wool?.50:.60,wool?.67:.80,p.y);
 farZ=mix(min(z,farZ),farZ,blend);
 vec2 nearUV=p+vec2(0.,parallax*span.y*z);
 vec2 baseUV=p+vec2(0.,parallax*span.y*farZ);
 if(sensing){
   float n=textureLod(matte,nearUV,1.).r;
   return mix(farRay(baseUV,3.25),flux(nearUV,3.25),n);
 }
 float focus=lens.z/(lens.x*lens.y);
 float pupil=lens.x*.5/lens.w;
 float r=pupil*(z-focus)*pixelsPerRad;
 float rb=pupil*(farZ-focus)*pixelsPerRad;
 // Early-outs away from the subject, and on the focal surface.
 float checkLOD=clamp(log2(1.+abs(r)*1.28),0.,7.);
 float edge=1.-textureLod(matte,nearUV,checkLOD).r;
 bool middle=edge<.001;
 bool beyond=edge>.999;
 float radius=middle?abs(r):beyond?abs(rb):max(abs(r),abs(rb));
 float burst=flash*.95;
 vec3 nearLit=vec3(1.)+vec3(.91,.97,1.13)*(burst*2.1e6*z*z);
 vec3 farLit=vec3(1.)+vec3(.91,.97,1.13)*(burst*2.1e6*farZ*farZ);
 if(radius<.62){
   if(middle)return flux(nearUV,level)*nearLit;
   if(beyond)return farRay(baseUV,level)*farLit;
 }
 int taps=min(count,max(6,int(6.+radius*3.5)));
 float root=sqrt(float(taps));
 float aLOD=max(level,log2(max(1.,abs(r)/root)));
 float bLOD=max(level,log2(max(1.,abs(rb)/root)));
 float polygon=smoothstep(0.,3.,lens.w-(lens.x==80.?2.8:3.5));
 vec2 u=vec2(cos(rnd*6.2831853),sin(rnd*6.2831853));
 vec3 acc=vec3(0.);
 for(int j=0;j<80;j++){
   if(j>=taps)break;
   float a=(float(j)+rnd)/float(taps);
   u=mat2(-.737369,.67549,-.67549,-.737369)*u;
   float angle=mod(atan(u.y,u.x)+.6283185,1.256637)-.6283185;
   vec2 offset=u*sqrt(a)*mix(1.,.93/cos(angle),polygon)/size;
   vec2 q=nearUV+offset*r;
   float m=middle?1.:beyond?0.:textureLod(matte,q,max(0.,aLOD-1.)).r;
   if(m>.001)acc+=flux(q,aLOD)*(m*nearLit);
   if(m<.999)acc+=farRay(baseUV+offset*rb,bLOD)*((1.-m)*farLit);
 }
 return acc/float(taps);
}
vec3 landscape(vec2 uv,float rnd){
 vec3 d=ray(uv);
 vec2 angular=spherical(d);
 float shift=place==6?.000147:place<=1?.000035:.000014;
 if(place!=8&&place!=4)angular.y+=parallax*span.y*shift;
 float z=invDepth(angular,d);
 float radius=.5*abs(lens.z-lens.x*lens.y*z)/(lens.w*56.);
 float erosion=pixelsPerRad*56./lens.y;
 float angle=pixelsPerRad*atan(56./lens.y);
 float level=max(0.,log2(angle/scan.x)-.35);
 float blur=radius*erosion;
 vec2 dry=angular;
 float waterLine=water(angular);
 float current=place==2||place==3?1.:place==7?.27:.53;
 float wave=waterLine*current*min(61.,scan.z*159.*timeLight.z);
 vec3 ripple=vec3(0.);
 if(!sensing&&waterLine>0.){
   ripple=ripples(d,waterLine);
   angular+=ripple.xy/size;
 }
 vec3 linear;
 if(place==4||place==8)linear=layered(angular,d,level,rnd);
 else if(sensing)linear=flux(angular,3.22);
 else if(max(blur,wave)<.65){
   linear=flux(angular,level);
   // Average very small log quantisation steps in low-contrast open sky.
   // Keep actual shadow detail, horizon edges, windows and clouds intact.
   if((place<4||place==7)&&angular.y<.54){
     vec3 encoded=textureLod(env,angular,level).rgb;
     vec3 low=textureLod(env,angular,4.55).rgb;
     vec3 middle=textureLod(env,angular,2.45).rgb;
     float contrast=length(low-encoded)+length(middle-encoded);
     float plain=1.-smoothstep(.008,.021,contrast);
     linear=mix(linear,exp2((255.*mix(middle,low,.85)-120.)*.0625),plain);
   }
 }
 else{
   // Energy is averaged before the nonlinear reversal response. Mip
   // selection fills gaps between the disks only for large defocus.
   int taps=count;
   float lod=max(level,log2(max(blur*.95,wave*.42)/sqrt(float(taps))));
   // A patch contains many short-lived highlights. A common translation
   // would stamp the same trail around every specular reflection. Integrate
   // a spread of directions instead, broader along the local wave front.
   float angleSurface=.18*sin(angular.x*36.+angular.y*79.)+.12;
   mat2 flow=mat2(1.,angleSurface,-angleSurface,1.);
   vec2 phase=vec2(cos(rnd*12.33),sin(rnd*12.33));
   vec2 unit=vec2(cos(rnd*6.2831853),sin(rnd*6.2831853));
   vec3 acc=vec3(0);
   float total=0.;
   bool maskTree=wave>.5&&(place==2||place==3)&&driftwood(angular)<.017;
   for(int j=0;j<80;j++){
     if(j>=taps)break;
     float a=(float(j)+rnd)/float(taps);
     unit=mat2(-.737369,.67549,-.67549,-.737369)*unit;
     vec2 filterPoint=unit*(blur*sqrt(a));
     if(wave>.02){
       phase=mat2(-.243798,.969826,-.969826,-.243798)*phase;
       float t=fract(a*7.31+rnd*.02);
       float radial=sqrt(-2.*log(max(.021,t)));
       filterPoint+=wave*flow*(phase*radial*vec2(.208,.107));
     }
     vec2 at=angular+filterPoint/size;
     float weight=maskTree?smoothstep(-.0002,.0025,driftwood(at)):1.;
     acc+=flux(at,lod)*weight;
     total+=weight;
   }
   linear=total>.01?acc/total:flux(angular,level);
 }
 // Smooth, spatially varying sky fill. The photographed key light
 // is authoritative and a new seed cannot move its recorded shadows.
 linear*=1.+ripple.z;
 if((place==2||place==3)&&waterLine>.0&&blur<3.&&angular.x>.458){
   float g=textureLod(env,dry,level).g*255.;
   float local=textureLod(env,dry,4.).g*255.;
   float cut=85.-clamp((dry.y-.54)*75.,0.,23.);
   float sticks=(1.-smoothstep(cut-5.,cut+1.,g))*smoothstep(8.,22.,local-g);
   linear=mix(linear,flux(dry,level),sticks*(1.-smoothstep(1.,3.,blur)));
 }
 float Y=dot(linear,vec3(.2126,.7152,.0722));
 float key=smoothstep(.22,1.8,Y);
 float balance=(angular.x-.5)*1.28+(angular.y-.5)*.6;
 vec3 ambient=vec3(.79,.96,1.19);
 float cloud=(.1+timeLight.y)*(.75+.25*balance);
 linear=linear*exp2(timeLight.y*(balance*2.+key-.42));
 linear=mix(linear,ambient*sqrt(max(linear,vec3(0.))),cloud*.53);
 return linear*vec3(1.+timeLight.x,1.,1.-timeLight.x);
}

// Near-field tile atlas: rasterized from distinct positions on the
// physical pupil at stratified shutter times. Depth-test each view.
vec3 flora(vec3 background,vec2 screen){
 vec4 focused=textureLod(sharp,screen,0.);
 float z=focused.a>.16?(focused.a-.15)/202.:1./496.;
 float blur=.5*abs(lens.z-lens.x*lens.y*z)/(lens.w*56.);
 vec3 sum=vec3(0.);
 float through=0.;
 vec2 q=clamp(screen,vec2(.001),vec2(.999));
 float n=atlas.x;
 float gaussian=min(3.5,max(0.,log2(.4+atlas.y*max(blur,atlas.z)/n)));
 for(int i=0;i<64;i++){
   if(float(i)>=n*n)break;
   float row=floor(float(i)/n);
   vec2 tile=vec2(float(i)-row*n,row);
   vec2 p=(tile+.04+.92*q)/n;
   vec4 sampleValue=textureLod(flowers,p,gaussian);
   float alpha=sampleValue.a;
   sum+=sampleValue.rgb*sampleValue.rgb/max(.025,alpha);
   through+=alpha;
 }
 float k=1./(n*n);
 vec3 multi=background*(1.-k*through)+sum*(k/.09);
 // Restore the original focal-plane detail when every pupil ray coincides.
 float weight=(1.-smoothstep(.58,2.25,blur*scan.x))*step(.16,focused.a);
 weight*=smoothstep(.91,.99,k*through)*(1.-smoothstep(.003,.012,scan.z));
 return mix(multi,focused.rgb*focused.rgb/.09,weight);
}
vec3 table(vec3 ratio){
 vec3 q=clamp((log2(max(ratio,vec3(.00001)))+9.)/16.,0.,1.);
 q=(q*1023.+.5)/1024.;
 return vec3(textureLod(film,vec2(q.r,.5),0.).r,
             textureLod(film,vec2(q.g,.5),0.).g,
             textureLod(film,vec2(q.b,.5),0.).b);
}
void main(){
 vec2 sensor=(st-.5)*vec2(flip,1.);
 float grain=hash(gl_FragCoord.xy+scan.w*vec2(.0121,1.009));
 vec3 light=landscape(sensor,grain);
 if(sensing){
   // Log-luminance of the matching field of view, before the iris,
   // bellows, time integration and the reversal curve. No auto-gain.
   if(meadow){
     vec4 leaf=textureLod(sharp,sensor+.5,0.);
     if(leaf.a>.15)light=leaf.rgb*leaf.rgb/.09;
   }
   float y=dot(light,vec3(.2126,.7152,.0722));
   color=vec4(clamp(.5+log2(max(.0001,y))/16.,0.,1.),0.,0.,1.);
   return;
 }
 if(meadow)light=flora(light,sensor+.5);
 // Relative vignetting for a flat gate. Stop-dependent mechanical falloff
 // is small at the edge and mildest when the taking lens is stopped down.
 float radial=dot(sensor,sensor)*pow(56./lens.y,2.);
 light*=1./((1.+radial)*(1.+radial));
 light*=1.-.39*radial/(lens.w/2.8);
 vec3 rgb;
 if(optical){
   // A bright, diffuse waist-level screen with limited contrast and a
   // darkened perimeter. No film, shutter or taking-stop compensation.
   vec3 v=light*.221*viewBrightness;
   rgb=pow((v+.006)/(1.+v*.78),vec3(.455));
   rgb=rgb*.986+vec3(.017,.018,.02);
 }else{
   // The scene is linear. The same daylight projection as on the phone
   // follows the E-6 wedge, without any inverse phone tone mapping.
   vec3 wedge=table(light*exp2(scan.y));
   rgb=textureLod(viewer,(wedge.bgr*16.+.5)/17.,0.).rgb;
   float n0=hash(gl_FragCoord.yx+scan.w*.515);
   float n1=hash(gl_FragCoord.xx+gl_FragCoord.yx*.46-scan.w*.49);
   float n2=hash(gl_FragCoord.xy*.39+scan.w*.26);
   float gn=(grain+n0+n1+n2-2.)*1.73205;
   // Kodak diffuse RMS granularity 8 at D=1 and 48 micrometres. A display
   // pixel spans roughly 56 mm / scan.x of 120 film. Low chroma variance.
   float area=clamp(.048*scan.x/56.,.24,1.6);
   vec3 strength=rgb*.008*2.302585*.46*area;
   rgb+=strength*(.84*gn+.16*vec3(n0,n1,n2)-.08)*(1.-smoothstep(.87,1.,rgb));
 }
 color=vec4(rgb,1.);
}`
