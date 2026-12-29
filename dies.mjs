// Centreline tracings for the small engraved and enamelled markings.
// Cap height is ten drawing units. The round-ended cutter produces the
// complete outline, including counters, before cutting any camera part.
// Coordinates here alone run down the page to match the reference prints.
import Clipper from 'clipper-lib'

const raw={
 '0':[6.2,'M3.1 0 C.8 0 0 1.7 0 4.95 C0 8.3 .8 10 3.1 10 C5.4 10 6.2 8.3 6.2 4.95 C6.2 1.7 5.4 0 3.1 0 Z'],
 '1':[3.45,'M.4 1.71 L3 0 L3 10'],
 '2':[6.25,'M.13 2.24 C.74 -.81 6.11 -.91 6.11 2.67 Q6.1 4.2 4.28 5.84 L0 10 L6.25 10'],
 '3':[6.27,'M.13 .12 L5.98 .12 L2.4 4.21 C7.59 3.35 7.38 9.98 3.13 10 Q1.08 10 -.01 8.38'],
 '4':[6.7,'M5.12 10 L5.12 0 L0 6.94 L6.7 6.94'],
 '5':[6.2,'M5.71 0 L.91 0 L.44 4.66 C1.08 4.16 1.94 3.88 3.05 3.88 C7.22 3.88 7.14 10 3.14 10 Q1.08 10 .04 8.43'],
 '6':[6.12,'M5.34 .76 C4.04 -.48 .34 -.84 .01 4.88 C-.26 8.44 .94 10 3.26 10 C7.09 10 7.25 3.92 3.14 3.92 Q.88 3.92 .03 6.33'],
 '7':[6.02,'M0 0 L6 0 L1.67 10'],
 '8':[6.25,'M3.12 4.57 C-.74 4.57 -.42 0 3.12 0 C6.86 0 6.95 4.57 3.12 4.57 Z M3.12 4.57 C7.36 4.57 7.25 10 3.12 10 C-1.08 10 -1.03 4.57 3.12 4.57 Z'],
 '9':[6.12,'M.67 9.27 C2.72 11.13 5.78 9.56 6.06 5.09 C6.32 1.65 5.04 0 2.94 0 C-.88 0 -1.3 6.19 2.95 6.19 Q5.32 6.19 6.05 3.89'],
 A:[8.35,'M0 10 L4.06 0 L4.31 0 L8.35 10 M1.51 6.79 L6.84 6.79'],
 B:[6.85,'M0 4.59 L3.75 4.59 C7.33 4.59 7.24 0 3.57 0 L0 0 L0 10 L3.71 10 C7.91 10 7.91 4.59 3.75 4.59'],
 C:[7.87,'M7.82 1.22 C5.41 -1.12 0 -.28 0 5 C0 10.05 4.91 11.35 7.87 8.58'],
 D:[7.35,'M0 10 L0 0 L2.46 0 C9 0 9.09 10 2.46 10 Z'],
 E:[6.42,'M6.26 0 L0 0 L0 10 L6.42 10 M0 4.68 L5.33 4.68'],
 F:[6.38,'M6.38 0 L0 0 L0 10 M0 4.83 L5.29 4.83'],
 G:[8.24,'M7.85 1.33 C5.36 -1.29 0 -.11 0 5 C0 10 4.84 11.3 8.23 8.52 L8.23 5.34 L4.91 5.34'],
 H:[7,'M0 0 L0 10 M7 0 L7 10 M0 4.81 L7 4.81'],
 I:[.85,'M.425 0 L.425 10'],
 J:[5.92,'M5.92 0 L5.92 6.86 C5.92 10.5 1.61 11.09 0 8.5'],
 K:[7.25,'M0 0 L0 10 M7.1 0 L0 6.64 M3.07 3.89 L7.25 10'],
 L:[6.26,'M0 0 L0 10 L6.26 10'],
 M:[9.44,'M0 10 L.35 0 L4.65 9.83 L9.06 0 L9.44 10'],
 N:[7.5,'M0 10 L0 0 L7.5 10 L7.5 0'],
 O:[8.98,'M4.49 0 C-1.5 0 -1.5 10 4.49 10 C10.48 10 10.48 0 4.49 0 Z'],
 P:[6.58,'M0 10 L0 0 L3.45 0 C7.65 0 7.65 5.7 3.45 5.7 L0 5.7'],
 R:[6.89,'M0 10 L0 0 L3.47 0 C7.62 0 7.62 5.39 3.47 5.39 L0 5.39 M3.23 5.39 L6.89 10'],
 S:[6.81,'M6.34 1.12 C4.73 -.65 .29 -.44 .29 2.32 C.29 5.42 6.74 4.17 6.74 7.46 C6.74 10.54 2.18 10.92 0 8.65'],
 T:[7.28,'M0 0 L7.28 0 M3.64 0 L3.64 10'],
 U:[7.16,'M0 0 L0 6.42 C0 11.19 7.16 11.19 7.16 6.42 L7.16 0'],
 V:[8.35,'M0 0 L4.15 10 L8.35 0'],
 W:[11.4,'M0 0 L2.76 10 L5.69 .59 L8.56 10 L11.4 0'],
 X:[7.29,'M0 0 L7.29 10 M7.29 0 L0 10'],
 Y:[7.91,'M0 0 L3.96 5.37 L7.91 0 M3.96 5.37 L3.96 10'],
 Z:[6.74,'M0 0 L6.74 0 L0 10 L6.74 10'],
 e:[6.14,'M.18 6.13 L6.06 6.13 C6.06 1.22 .04 1.19 .04 6.53 C.04 9.82 3.9 10.98 5.83 9.08'],
 f:[4.57,'M4.57 .13 C2.23 -.33 1.93 .45 1.93 2.44 L1.93 10 M0 3.32 L4.35 3.32'],
 i:[1,'M.5 3.31 L.5 10 M.5 .11 L.5 .16'],
 l:[.85,'M.425 0 L.425 10'],
 m:[9.12,'M0 3.12 L0 10 M0 4.77 C.73 2.31 4.56 2.06 4.56 5.06 L4.56 10 M4.56 4.89 C5.36 2.02 9.12 2.29 9.12 4.96 L9.12 10'],
 o:[6.18,'M3.09 3.04 C-1.03 3.04 -1.03 10 3.09 10 C7.22 10 7.22 3.04 3.09 3.04 Z'],
 p:[6.08,'M0 3 L0 12.79 M0 6.48 C0 1.67 6.08 1.75 6.08 6.48 C6.08 11.18 0 11.31 0 6.48 Z'],
 r:[3.67,'M0 3.26 L0 10 M0 5.64 Q.95 3.02 3.67 3.02'],
 t:[4.08,'M1.64 .77 L1.64 8.01 Q1.64 10.34 4.08 9.84 M0 3.18 L3.99 3.18'],
 u:[5.8,'M0 3 L0 7.28 C0 11.08 5.8 10.73 5.8 6.89 M5.8 3 L5.8 10'],
 x:[5.85,'M0 3.2 L5.85 10 M5.85 3.2 L0 10'],
 '-':[4.77,'M0 6.01 L4.77 6.01'],
 '–':[6.8,'M0 5 L6.8 5'],
 '=':[6.51,'M0 4.03 L6.51 4.03 M0 7.04 L6.51 7.04'],
 '/':[4.94,'M0 10 L4.94 0'],
 '.':[.79,'M.35 9.72 L.35 9.91'],
 ',':[1.35,'M1.35 9.58 L0 11.56'],
 ':':[.79,'M.35 9.33 L.35 9.5 M.35 3.77 L.35 3.94'],
 '·':[.79,'M.35 5.3 L.35 5.48'],
 '×':[6.8,'M0 2.37 L6.8 9.16 M0 9.16 L6.8 2.37'],
 '∞':[12.2,'M6.1 5.36 C.58 -4.8 -3.95 15.38 6.1 5.36 C11.51 -4.7 16.25 15.4 6.1 5.36 Z'],
 ' ':[3.78,'']
}
// Dedicated pantograph strokes from the two black 80 mm name rings.
// Narrow I, deep straight-legged M, reverse hook on the italic f and
// paired high dots belong to this die, not to the ASA or shutter scale.
const sekor={
 M:[9.22,'M0 10 L0 0 L.22 0 L4.61 9.84 L9 0 L9.22 0 L9.22 10'],
 A:[8.26,'M0 10 L4.09 0 L4.21 0 L8.26 10 M1.44 6.61 L6.86 6.61'],
 I:[.01,'M.005 0 L.005 10'],
 K:[7.2,'M0 0 L0 10 M7 0 L.02 6.35 M2.85 3.74 L7.2 10'],
 Y:[7.8,'M0 0 L3.9 5.68 L7.8 0 M3.9 5.68 L3.9 10'],
 R:[7.05,'M0 10 L0 .02 L3.91 .02 C7.95 .02 7.85 5.44 3.85 5.44 L0 5.44 M3.13 5.44 L7.05 10'],
 '1':[3.35,'M0 1.94 Q2.49 1.61 2.87 0 L2.91 0 L2.91 10'],
 '2':[6.6,'M.12 2.52 C.31 -.9 6.48 -1.09 6.48 2.52 C6.48 5.66 .14 6.12 .05 10 L6.56 10'],
 f:[5.82,'M5.82 .34 C3.42 -.33 2.95 .04 2.95 2.39 L2.95 8.17 Q2.95 10.89 0 9.77 M.65 3.37 L5.52 3.37'],
 '-':[5.53,'M0 5.85 L5.53 5.85'],
 ':':[.01,'M.005 7.46 L.005 7.72 M.005 2.41 L.005 2.67'],
 '.':[.01,'M.005 9.61 L.005 9.88'],
 '=':[6.56,'M0 3.55 L6.56 3.55 M0 6.6 L6.56 6.6'],
 m:[9.18,'M0 3 L0 10 M0 5.03 C.02 2.2 4.59 1.9 4.59 4.89 L4.59 10 M4.59 5.03 C4.59 2.21 9.18 1.91 9.18 4.93 L9.18 10']
}
const cache=new Map()
// All polygon operations run at 0.0001 mm. This is numerical precision,
// independent of the accuracy of the dimensions estimated in the photos.
export const unit=10000
export const pt=(x,y)=>({X:Math.round(x*unit),Y:Math.round(y*unit)})
function parse(path){
 const ts=path.match(/[MLQCZ]|-?(?:\d*\.)?\d+/g)??[]
 let i=0,p=[],x,y
 const strokes=[]
 const num=()=>Number(ts[i++])
 while(i<ts.length){
   const op=ts[i++]
   if(op==='Z'){strokes.at(-1).closed=true;continue}
   const a=num(),b=num()
   if(op==='M'){p=[];strokes.push({points:p,closed:false})}
   if(op==='Q'||op==='C'){
     const c=num(),d=num(),cubic=op==='C',e=cubic?num():c,f=cubic?num():d
     const steps=Math.max(3,Math.min(10,Math.ceil((Math.hypot(a-x,b-y)+Math.hypot(c-a,d-b)+Math.hypot(e-c,f-d))*.6)))
     for(let j=1;j<steps;j++){
       const t=j/steps,s=1-t
       p.push(cubic?pt(x*s**3+3*a*t*s*s+3*c*t*t*s+e*t**3,y*s**3+3*b*t*s*s+3*d*t*t*s+f*t**3):
         pt(x*s*s+2*a*t*s+c*t*t,y*s*s+2*b*t*s+d*t*t))
     }
     x=e;y=f
   }else{x=a;y=b}
   p.push(pt(x,y))
 }
 return strokes
}
function glyph(ch,weight,style){
 const id=style+':'+ch+':'+weight
 if(cache.has(id))return cache.get(id)
 const data=(style==='sekor'&&sekor[ch])||raw[ch]
 if(!data)throw Error('Missing die for '+ch)
 const paths=[]
 if(data[1]){
   const offset=new Clipper.ClipperOffset(2.4,unit*.092)
   for(const stroke of parse(data[1])){
     offset.AddPath(stroke.points,Clipper.JoinType.jtRound,stroke.closed?Clipper.EndType.etClosedLine:Clipper.EndType.etOpenRound)
   }
   offset.Execute(paths,weight*unit/2)
 }
 const result={width:data[0]+weight,paths}
 cache.set(id,result)
 return result
}

// x,y are the centre of the inscription, Y upwards. The same outlines can
// be used for milled grooves, inlaid enamel and raised screen-printing.
export class Dies {
 constructor(){this.inks=new Map()}
 add(paths,color){
   if(!this.inks.has(color))this.inks.set(color,[])
   this.inks.get(color).push(...paths)
   return this
 }
 word(value,x,y,h,color,options={}){
   const {weight=1.52,tracking=.135*h,angle=0,aspect=1,width=0,radial=0}=options
   const chars=[...String(value)],type=chars.map(ch=>glyph(ch,weight,options.style))
   const sy=h/(10+weight),nominal=type.reduce((n,d)=>n+d.width*sy,0)
   const sx=width?(width-tracking*(type.length-1))/nominal:aspect
   if(sx<=0)throw Error('Die too narrow '+value)
   let along=-(nominal*sx+tracking*(type.length-1))/2
   for(let i=0;i<type.length;i++){
     const {width:w,paths}=type[i],advance=w*sy*sx
     const centre=along+advance*.5
     const a=angle-(radial?centre/radial:0),co=Math.cos(a),si=Math.sin(a)
     const cx=x+(radial?-Math.sin(a)*radial:co*centre),cy=y+(radial?Math.cos(a)*radial:si*centre)
     const scale=chars[i]==='f'&&radial?(options.style==='sekor'?.228:.16):0
     this.add(paths.map(loop=>loop.map(p=>{
       const v=sy*(5-p.Y/unit),u=sx*sy*(p.X/unit-(w-weight)/2)+scale*v
       return pt(cx+co*u-si*v,cy+si*u+co*v)
     }).reverse()),color)
     along+=advance+tracking
   }
   return this
 }
 arc(text,r,angle,h,color,options={}){
   const {reverse=false}=options
   return this.word(text,0,0,h,color,{...options,radial:reverse?-r:r,angle:(reverse?Math.PI:0)-angle})
 }
 polygon(coords,color){
   const path=coords.map(v=>pt(...v))
   if(!Clipper.Clipper.Orientation(path))path.reverse()
   return this.add([path],color)
 }
 stroke(coords,width,color,closed=false){
   const off=new Clipper.ClipperOffset(2.1,unit*Math.min(.01,width*.09))
   off.AddPath(coords.map(v=>pt(...v)),Clipper.JoinType.jtRound,closed?Clipper.EndType.etClosedLine:Clipper.EndType.etOpenRound)
   const out=[]
   off.Execute(out,width*unit/2)
   return this.add(out,color)
 }
 dot(x,y,r,color){
   return this.polygon(Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8)]),color)
 }
}
