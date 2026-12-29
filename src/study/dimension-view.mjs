import * as T from 'three'
import {buildModel,studio} from '../camera/model.mjs'
import {CameraC3} from '../camera/mechanics.mjs'
import {maxDraw,wheelY} from '../camera/dimensions.mjs'

const $=s=>document.querySelector(s)
const max=maxDraw[80]
const fmt=n=>String(Math.round(n*10)/10)
const css=document.createElement('style')
css.textContent=`
*{box-sizing:border-box}
:root{font:14px/1.55 "Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;--ink:#1a1d1f;--sub:#656969;--red:#b83d22;--line:#d8d9d7;--mono:"SFMono-Regular",Menlo,Consolas,monospace;color:var(--ink)}
body{min-width:300px}
header,main,footer{width:min(92%,1580px);margin:auto}
header,.brand,.group,.toggle,.tools,.presets,.readout,.footnote,.links,.viewtitle{display:flex;align-items:center}
header{min-height:94px;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line)}
h1,h2,p{margin:0}
h1{font-size:clamp(26px,2.2vw,36px);font-weight:600;letter-spacing:-.044em;line-height:1.1;white-space:nowrap}
.brand{gap:14px}
.logo{width:28px;height:39px}
.brand span{font-size:16px;font-weight:500;color:#535656;border-left:1px solid #bec1be;margin-left:5px;padding-left:19px}
.group{gap:28px;color:var(--sub)}
.type{font:500 13px var(--mono);letter-spacing:.02em}
button,input,summary{cursor:pointer;-webkit-tap-highlight-color:transparent;color:inherit;font:inherit}
button{border:0;background:none;padding:0}
button:focus-visible,summary:focus-visible,input:focus-visible,a:focus-visible{outline:2px solid var(--red);outline-offset:5px}
.toggle{gap:10px;padding:10px 0;color:var(--ink)}
.toggle i{width:36px;height:21px;border-radius:12px;background:#bbb;display:block;position:relative}
.toggle i:before{content:"";position:absolute;width:15px;height:15px;background:white;top:3px;left:3px;border-radius:50%;transition:transform .15s}
.toggle[aria-checked=true] i{background:var(--ink)}
.toggle[aria-checked=true] i:before{transform:translateX(15px)}
main{display:flex;flex-direction:column}
#stage{position:relative;isolation:isolate;height:clamp(474px,calc(100svh - 268px),885px);display:grid;grid-template-columns:1fr 1fr;background:radial-gradient(ellipse at center,#ededeb 0%,#fafaf8 69%) left center/50% 100%}
#stage:before{content:"";position:absolute;left:50%;width:1px;top:26px;bottom:26px;background:var(--line)}
#stage canvas,.pane svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#stage canvas{z-index:-1;display:block}
.pane{position:relative;min-width:0}
.pane:before{content:"";position:absolute;left:50%;transform:translateX(-50%);width:var(--shadow-width);top:var(--base);height:22px;margin-top:-11px;background:radial-gradient(ellipse,rgba(27,24,21,.22),transparent 70%);filter:blur(3px);z-index:-2}
.viewtitle{gap:11px;position:absolute;left:0;top:14px}
#side .viewtitle{left:5%}
.viewtitle i{font:500 13px var(--mono);color:var(--red);letter-spacing:.4px}
h2{font-size:16px;font-weight:550}
.unit{position:absolute;right:0;top:16px;font-size:12px;color:var(--sub)}
.pane svg text{font-weight:500;text-anchor:middle;dominant-baseline:central;letter-spacing:.01em}
.pane svg .num{font-family:var(--mono);font-weight:600;letter-spacing:0}
.loading{position:absolute;inset:0;display:grid;place-items:center;color:var(--sub)}
[hidden]{display:none!important}
.tools{padding:26px 0;gap:clamp(18px,3.2vw,64px);border-block:1px solid var(--line)}
.readout{gap:22px;white-space:nowrap;font-size:16px;font-weight:550}
.readout output{font:600 24px/1.1 var(--mono);color:var(--red);min-width:3.6em;text-align:right}
.readout small{font:500 14px var(--mono)}
.track{position:relative;flex:1;min-width:120px;height:48px}
input[type=range]{position:absolute;left:0;top:0;margin:0;appearance:none;-webkit-appearance:none;width:100%;height:29px;background:transparent;touch-action:pan-y}
input[type=range]::-webkit-slider-runnable-track{height:2px;background:linear-gradient(to right,var(--red) var(--pos),#bdc0be var(--pos))}
input[type=range]::-webkit-slider-thumb{appearance:none;width:17px;height:17px;margin-top:-7.5px;border-radius:50%;background:var(--red);box-shadow:0 0 0 3px #fafaf8}
input[type=range]::-moz-range-track{height:2px;background:#bdc0be}
input[type=range]::-moz-range-progress{height:2px;background:var(--red)}
input[type=range]::-moz-range-thumb{border-radius:50%;border:0;background:var(--red);width:17px;height:17px}
.ticks{position:absolute;top:26px;left:8.5px;right:8.5px;display:flex;justify-content:space-between;pointer-events:none;font:11px/1 var(--mono);color:var(--sub)}
.ticks span{width:0;display:grid;justify-content:center;gap:5px}
.ticks span:before{content:"";width:1px;height:5px;background:#a2a4a1;justify-self:center}
.presets{gap:8px}
.presets button{border-radius:22px;min-width:93px;padding:9px 16px;border:1px solid #c8cac8;white-space:nowrap;font-size:13px}
.presets button:hover{border-color:#565856}
.presets button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:white}
footer{color:var(--sub);font-size:13px;padding:23px 0 28px}
.footnote{justify-content:space-between;gap:18px}
.links{gap:22px;white-space:nowrap}
a,summary{color:#434849;text-underline-offset:3px}
summary{list-style:none;display:flex;align-items:center;gap:8px}
summary::-webkit-details-marker{display:none}
summary:after{content:"＋";font:16px/1 var(--mono)}
details[open] summary:after{content:"－"}
a:hover,summary:hover{color:var(--red)}
#notes{display:grid;grid-template-columns:repeat(3,1fr);gap:4%;font-size:14px;line-height:1.8;border-top:1px solid var(--line);padding-top:23px;margin-top:22px}
h3{font-size:14px;font-weight:600;color:var(--ink);margin:0 0 5px}
#notes a{display:inline-block;margin-top:8px}
@media(max-width:1020px){
  header,main,footer{width:94%}
  #stage{height:clamp(454px,calc(100svh - 250px),615px)}
  .viewtitle,#side .viewtitle{top:16px;left:16px}.unit{top:17px}.group{gap:18px}
  .tools{gap:20px}.readout{gap:6px}.presets button{min-width:auto;padding:8px 14px}
  .footnote{align-items:flex-start}.type{font-size:12px}
}
@media(max-width:750px){
  header,main,footer{width:91%}
  header{min-height:71px}
  .brand{gap:9px}.brand span{font-size:13px;padding-left:10px;margin:0}.logo{width:19px;height:29px}
  h1{font-size:23px}.type{display:none}.toggle{gap:6px;font-size:13px}
  .toggle i{width:30px;height:18px}.toggle i:before{width:12px;height:12px}.toggle[aria-checked=true] i:before{transform:translateX(12px)}
  #stage{height:auto;display:block;background-size:100% 50%;background-position:top}
  #stage:before{display:none}
  .pane{height:clamp(348px,102vw,546px)}
  #side{border-top:1px solid var(--line)}
  h2{font-size:14px}
  .viewtitle,#side .viewtitle{left:0;top:13px;gap:8px}
  .unit{top:14px}
  .tools{display:grid;grid-template-columns:1fr auto;gap:9px 12px;padding:11px 0 13px;position:sticky;top:0;background:#fafaf8;order:-1;z-index:1;border-top:0}
  .readout{font-size:14px;justify-content:flex-start}.readout output{min-width:0;font-size:19px;margin-left:7px}.readout small{font-size:12px}
  .track{grid-area:2/1/3/3;height:46px}.presets button{padding:6px 13px;font-size:12px}
  .footnote{display:block;font-size:12px}.links{margin-top:14px;justify-content:space-between}
  #notes{grid-template-columns:1fr;gap:18px}
  footer{padding:18px 0 30px;border-top:1px solid var(--line)}
}
@media(max-width:365px){.brand .logo{display:none}.presets button{padding-inline:10px}}
@media print{
 .tools,.toggle,.links,.loading{display:none}#stage{height:630px}header{min-height:70px}
}
`
document.head.append(css)
document.body.innerHTML=`
<header>
  <div class="brand">
    <svg class="logo" viewBox="0 0 28 39" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
      <rect x="2" y="2" width="24" height="35" rx="3"/>
      <path d="M2 6h24M6 33h16" stroke-width="1.15"/>
      <circle cx="14" cy="13" r="5"/><circle cx="14" cy="25" r="5.6"/>
      <circle cx="14" cy="25" r="2.8" stroke-width="1.15"/>
    </svg>
    <h1>Mamiya C3</h1><span>尺寸核对</span>
  </div>
  <div class="group">
    <span class="type">80 mm &nbsp; f/2.8</span>
    <button id="lines" class="toggle" role="switch" aria-checked="true">尺寸线<i></i></button>
  </div>
</header>
<main>
  <div id="stage">
    <section id="front" class="pane">
      <div class="viewtitle"><i>01</i><h2>正视图</h2></div>
      <svg role="img" aria-label="正面尺寸"></svg>
    </section>
    <section id="side" class="pane">
      <div class="viewtitle"><i>02</i><h2>摇柄侧视图</h2></div>
      <svg role="img" aria-label="侧面尺寸"></svg>
    </section>
    <span class="unit">单位 mm</span>
    <p class="loading" role="status">正在绘制正交视图…</p>
  </div>
  <section class="tools" aria-label="皮腔行程">
    <label for="extension" class="readout">皮腔伸出<output id="reading" for="extension"></output></label>
    <div class="track">
      <input id="extension" type="range" min="0" max="${max}" step="1" value="0" style="--pos:0%">
      <div class="ticks" aria-hidden="true">${Array.from({length:7},(_,i)=>'<span>'+max*i/6+'</span>').join('')}</div>
    </div>
    <div class="presets"><button id="min" aria-pressed="true">收尽</button><button id="max" aria-pressed="false">伸至最大</button></div>
  </section>
</main>
<footer>
  <div class="footnote">
    <p>两图为等比例正交投影，尺寸均为建模估值。整机深度含滤镜与后盖锁钮，裸筒深度从后盖饰皮量至上镜筒口。</p>
    <div class="links"><details><summary aria-controls="notes">测量说明</summary></details>
      <a href="https://muzeumcyfrowe.mnwr.pl/obiekt/aparat-fotograficzny-mamiya-c3" target="_blank" rel="noopener noreferrer">波兰馆藏记录 ↗</a>
    </div>
  </div>
  <section id="notes" hidden>
    <div><h3>宽度与高度</h3><p id="wh"></p></div>
    <div><h3>两种深度</h3><p id="depth"></p></div>
    <div><h3>馆藏与原厂资料</h3><p>波兰弗罗茨瓦夫国家博物馆记录的 C3 含旋钮宽 119 mm，高 168 mm，含镜头深 111 mm。馆方未注明深度是否计入滤镜与后盖锁钮。原厂折页列出机身最多可额外伸展 ${max} mm，这里用作滑轨行程上限。</p>
    <a href="https://ianbfoto.com/downloads/Brochures/Mamiya%20C3%20Professional%20Brochure.pdf#page=2" target="_blank" rel="noopener noreferrer">原厂折页 · 皮腔行程 ↗</a></div>
  </section>
</footer>
`

// Fit the two views to actual surface points. A transformed local bounding
// box overestimates the extent of a tilted cylinder or a rotated lever.
function measure(root){
  const b=new T.Box3(),p=new T.Vector3()
  root.traverseVisible(m=>{
    if(!m.isMesh||!m.geometry?.attributes.position||m.material.visible===false)return
    const v=m.geometry.attributes.position
    for(let i=0;i<v.count;++i)b.expandByPoint(p.fromBufferAttribute(v,i).applyMatrix4(m.matrixWorld))
  })
  if(b.isEmpty())throw Error('尺寸参考面不可见：'+root.name)
  return b
}

function calibrate(model){
  const {body}=model
  body.updateMatrixWorld(true)
  const node=name=>{
    const part=body.getObjectByName(name)
    if(!part)throw Error('找不到尺寸参考面：'+name)
    return part
  }
  const eye=name=>node(name).getWorldPosition(new T.Vector3()).y
  const all=measure(body)
  const barrel=measure(node('Viewing barrel 80'))
  const filter=measure(node('46 mm filter and retaining ring'))
  const back=measure(node('Back leather panel'))
  const lock=measure(node('12 · Backlid catch'))
  return {
    width:all.max.x-all.min.x,height:all.max.y-all.min.y,
    x0:all.min.x,x1:all.max.x,y0:all.min.y,y1:all.max.y,
    lock:lock.min.z,lockY:eye('12 · Backlid catch'),
    back:back.min.z,upper:eye('Viewing lens 80'),lower:eye('Taking lens 80'),
    barrel:barrel.max.z,barrelY:barrel.min.y,
    filter:filter.max.z,filterY:filter.max.y,
    start:model.panel.position.z
  }
}

const mobile=matchMedia('(max-width:750px)')
const stage=$('#stage'),extension=$('#extension')
let marked=true,queued=false
const ink='#262d30',accent='#b83d22'
function diagram(pane,w,h,scale,datum,travel,front){
  const svg=pane.querySelector('svg')
  svg.setAttribute('viewBox','0 0 '+w+' '+h)
  const low=datum.y0, high=datum.y1
  const middle=front?(datum.x0+datum.x1)/2:(datum.lock+datum.filter+travel)/2
  const yMid=(high+low)/2
  const centerY=h/2+12
  const X=mm=>w/2+(mm-middle)*scale
  const Y=mm=>centerY+(yMid-mm)*scale
  const bodyWidth=front?datum.width:datum.filter+travel-datum.lock
  pane.style.setProperty('--shadow-width',bodyWidth*scale+'px')
  pane.style.setProperty('--base',Y(low)+'px')
  const font=w<385?12:w<500?13:14
  const pointer=w<470?6:8
  let paths=''
  function line(x,y,xx,yy,tint=ink,opacity=.52,dashed=false){
    paths+='<path d="M'+x+' '+y+'L'+xx+' '+yy+'" stroke="'+tint+'" opacity="'+opacity+'"'+(dashed?' stroke-dasharray="3 3"':'')+'/>'
  }
  function dot(x,y,tint=accent){
    paths+='<circle cx="'+x+'" cy="'+y+'" r="3.2" fill="'+tint+'" stroke="#fff" stroke-width="1.2"/>'
  }
  // Arrows are independent of the camera zoom. Values are in model mm.
  function dimension(x,y,len,label,value,tint=ink,vertical=false){
    const d=pointer
    const labelSize=font-1
    const total=label.length*labelSize+(label?7:0)+value.length*(font+2)*.61
    const gap=total*.5+9
    const shift=(len-total)/2
    paths+='<g transform="translate('+x+' '+y+')'+(vertical?' rotate(-90)':'')+'" fill="'+tint+'">'
    line(0,0,len/2-gap,0,tint,.83)
    line(len/2+gap,0,len,0,tint,.83)
    paths+='<path d="M0 0L'+d+' -2.4V2.4Z M'+len+' 0l-'+d+' -2.4v4.8Z"/>'
    if(label)paths+='<text x="'+(shift+label.length*labelSize*.5)+'" y="0" font-size="'+labelSize+'">'+label+'</text>'
    paths+='<text class="num" x="'+(len-shift-value.length*(font+2)*.305)+'" y="0" font-size="'+(font+2)+'">'+value+'</text></g>'
  }
  const yBottom=Y(low)+31, yTop=Y(high)-27
  if(front){
    const left=X(datum.x0),right=X(datum.x1)
    const heightX=left-30,pitchX=right+17
    const topY=Y(high), baseY=Y(low)
    const upper=Y(datum.upper), lower=Y(datum.lower)
    for(const x of [left,right])line(x,Y(wheelY)+3,x,yBottom+6)
    dimension(left,yBottom,right-left,'总宽',fmt(datum.width))
    line(heightX-6,topY,X(-33),topY)
    line(heightX-6,baseY,X(-34),baseY)
    dimension(heightX,baseY,baseY-topY,'总高',fmt(datum.height),ink,true)
    for(const y of [upper,lower]){
      line(X(0),y,X(43),y,'#fafaf8',.67,true)
      line(X(43),y,pitchX+6,y,ink,.66)
      dot(X(0),y,ink)
    }
    dimension(pitchX,lower,lower-upper,'',fmt(datum.upper-datum.lower),ink,true)
    svg.setAttribute('aria-label','总宽 '+fmt(datum.width)+' 毫米，总高 '+fmt(datum.height)+' 毫米，两镜中心距 '+fmt(datum.upper-datum.lower)+' 毫米。')
  }else{
    const lock=X(datum.lock),rim=X(datum.filter+travel)
    const skin=X(datum.back),edge=X(datum.barrel+travel)
    const total=(datum.filter+travel-datum.lock).toFixed(1)
    const bare=(datum.barrel+travel-datum.back).toFixed(1)
    line(lock,yTop-6,lock,Y(datum.lockY),accent,.68)
    line(rim,yTop-6,rim,Y(datum.filterY),accent,.68)
    dot(lock,Y(datum.lockY));dot(rim,Y(datum.filterY))
    dimension(lock,yTop,rim-lock,'整机深度',total,accent)
    line(skin,Y(-38),skin,yBottom+6)
    line(edge,Y(datum.barrelY),edge,yBottom+6)
    dot(skin,Y(-38),ink);dot(edge,Y(datum.barrelY),ink)
    dimension(skin,yBottom,edge-skin,'裸筒深度',bare)
    svg.setAttribute('aria-label','含滤镜和后盖锁钮深 '+total+' 毫米，后盖饰皮至上镜裸筒深 '+bare+' 毫米。')
    $('#depth').textContent='后盖饰皮至上镜裸筒口为 '+bare+' mm。由后盖锁钮最外端量到上镜滤镜前缘为 '+total+' mm。两者相差 '+(total-bare).toFixed(1)+' mm。'
  }
  svg.innerHTML=paths
  svg.style.visibility=marked?'visible':'hidden'
  return {middle,y:yMid+12/scale}
}

function start(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.setClearColor(0,0)
  renderer.autoClear=false
  const scene=new T.Scene()
  studio(renderer,scene)
  scene.userData.illuminate(1,0)
  scene.userData.contactShadow.visible=false
  const state=new CameraC3()
  const model=buildModel(document.createElement('canvas'))
  scene.add(model.body)
  model.update(state,5000,3)
  const datum=calibrate(model)
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,1200)
  renderer.domElement.setAttribute('aria-hidden','true')
  stage.prepend(renderer.domElement)
  $('#wh').textContent='两侧调焦轮最外缘之间为 '+fmt(datum.width)+' mm。取景罩收起后，机底至顶部最高点为 '+fmt(datum.height)+' mm。两镜头中心距为 '+fmt(datum.upper-datum.lower)+' mm。'
  const panes=[$('#front'),$('#side')]
  const readout=$('#reading')
  function render(){
    queued=false
    const rect=stage.getBoundingClientRect(),W=stage.clientWidth,H=stage.clientHeight
    if(!W||!H)return
    const dpr=Math.min(2.25,Math.max(1.4,devicePixelRatio||1),3400/Math.max(W,H))
    if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr)
    if(renderer.domElement.width!==Math.floor(W*dpr)||renderer.domElement.height!==Math.floor(H*dpr))
      renderer.setSize(W,H,false)
    state.focus=Number(extension.value)/max
    model.update(state,5000,3)
    const travel=model.panel.position.z-datum.start
    const sizes=panes.map(el=>el.getBoundingClientRect())
    const scale=Math.min(...sizes.map(r=>(r.height-(mobile.matches?130:134))/datum.height),
      (sizes[0].width-100)/datum.width,(sizes[1].width-54)/(datum.filter+max-datum.lock))
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setScissorTest(true)
    panes.forEach((el,i)=>{
      const r=sizes[i],w=r.width,h=r.height
      const center=diagram(el,w,h,scale,datum,travel,i===0)
      camera.left=-(camera.right=w/(2*scale))
      camera.bottom=-(camera.top=h/(2*scale))
      if(i===0){
        camera.position.set(center.middle,center.y,600)
        camera.lookAt(center.middle,center.y,0)
      }else{
        camera.position.set(-600,center.y,center.middle)
        camera.lookAt(0,center.y,center.middle)
      }
      camera.updateProjectionMatrix()
      renderer.setViewport(r.left-rect.left,rect.bottom-r.bottom,w,h)
      renderer.setScissor(r.left-rect.left,rect.bottom-r.bottom,w,h)
      renderer.render(scene,camera)
    })
    renderer.setScissorTest(false)
    $('.loading').hidden=true
    document.body.dataset.ready='true'
  }
  function repaint(){
    if(queued)return
    queued=true
    requestAnimationFrame(render)
  }
  function setDraw(n){
    extension.value=String(n)
    extension.style.setProperty('--pos',100*n/max+'%')
    extension.setAttribute('aria-valuetext',n+' 毫米')
    readout.innerHTML=n+'<small> mm</small>'
    $('#min').setAttribute('aria-pressed',String(n===0))
    $('#max').setAttribute('aria-pressed',String(n===max))
    repaint()
  }
  $('#min').onclick=()=>setDraw(0)
  $('#max').onclick=()=>setDraw(max)
  extension.oninput=()=>setDraw(Number(extension.value))
  $('#lines').onclick=()=>{
    marked=!marked
    $('#lines').setAttribute('aria-checked',String(marked))
    panes.forEach(p=>p.querySelector('svg').style.visibility=marked?'visible':'hidden')
  }
  $('details').ontoggle=()=>{$('#notes').hidden=!$('details').open}
  new ResizeObserver(repaint).observe(stage)
  window.addEventListener('resize',repaint)
  renderer.domElement.addEventListener('webglcontextrestored',repaint)
  setDraw(0)
}

try{start()}catch(error){
  $('.loading').textContent='无法绘制三维视图。请使用已启用 WebGL 2 的浏览器。'
  console.error(error)
}
