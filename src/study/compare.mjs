import {scanDraw,maxDraw} from '../camera/dimensions.mjs'
import * as T from 'three'
import {buildModel, studio} from '../camera/model.mjs'
import {CameraC3} from '../camera/mechanics.mjs'
import {prepareScreen,drawScene} from '../scenes/scene.mjs'

const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const style = document.createElement('style')
style.textContent = `
*{box-sizing:border-box}
:root{color:#1e201e;font:14px/1.5 "Helvetica Neue","PingFang SC","Microsoft Yahei",sans-serif;--muted:#666861;--line:#d7d6d0;--red:#bc391f;--mono:"SFMono-Regular",Menlo,monospace}
body{height:100vh;height:100dvh;min-height:480px;display:flex;flex-direction:column}
h1,h2,p{margin:0}
header,footer,.title,.switch,.tools,.buttons,.zoom,nav,.caption{display:flex;align-items:center}
header,footer,.caption,.tools{justify-content:space-between}
header,footer{padding:0 3.1vw}
header{height:82px;border-bottom:1px solid var(--line);flex:none}
.title{gap:14px}
.mark{width:29px;height:38px;stroke-width:2.1}
h1{font:600 32px/1 "Helvetica Neue",Arial,sans-serif;letter-spacing:-1.65px}
.title span{font-weight:500;color:var(--muted);margin-left:4px;padding-left:18px;border-left:1px solid #bdbcb5}
svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round;flex:none}
button{font:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:inherit;gap:7px;padding:0;border:0;border-radius:24px;background:transparent;white-space:nowrap;-webkit-tap-highlight-color:transparent}
button:hover{color:var(--red)}
button:focus-visible,#stage:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.switch,.buttons,.zoom{padding:4px;background:#ffffffb0;border-radius:32px;border:1px solid #24231a24}
.switch{background:#efeee8;border-color:transparent}
.buttons button,.switch button{font-size:13px;font-weight:500;padding:8px 17px;min-height:35px;transition:background .14s,color .14s}
button[aria-pressed=true]{color:white;background:#20221f}
.swatch{width:13px;height:13px;border-radius:50%;background:linear-gradient(135deg,#f1c583,#a1472e 50%,#1d474a 51%,#7fbab8);box-shadow:inset 0 0 0 .5px #0001}
#gray .swatch{background:linear-gradient(135deg,#f2f1ef,#706e68)}
.switch button[aria-pressed=true] .swatch{box-shadow:0 0 0 1px #ffffff6b}
main{flex:1;position:relative;display:flex;flex-direction:column;isolation:isolate;overflow:hidden;background:linear-gradient(#ecebe6,#ecebe6 65%,#e2e1da)}
main:before{position:absolute;content:"";inset:0;background:radial-gradient(ellipse at 50% 46%,#f9f8f5 0%,#edece6 55%,#deddd6 100%) repeat-x left top / 50% 100%;z-index:-2}
main:after{position:absolute;left:50%;width:1px;top:0;bottom:0;content:"";background:#36393426;pointer-events:none;z-index:-1}
.caption{display:grid;grid-template-columns:1fr 1fr;position:absolute;top:0;width:100%;pointer-events:none}
.caption section{padding:clamp(20px,3vh,38px) 3.1vw;display:flex;align-items:baseline;gap:13px}
.caption i{font:500 13px/1 var(--mono);letter-spacing:1px;color:var(--red)}
h2{font-size:19px;letter-spacing:-.25px;font-weight:600}
.caption span{font-size:13px;color:var(--muted)}
#stage{position:absolute;inset:0;touch-action:none;cursor:grab;outline-offset:-3px!important;outline:none;overflow:hidden}
#stage canvas{display:block;width:100%;height:100%}
#stage:active{cursor:grabbing}
.tools{position:absolute;bottom:clamp(16px,3vh,30px);left:3.1vw;right:3.1vw;pointer-events:none}
.tools>*{pointer-events:auto}
.zoom{padding:2px 6px}
.zoom button{width:40px;height:40px}
#ratio{min-width:58px;font:13px var(--mono);text-align:center;font-variant-numeric:tabular-nums}
#reset{border-left:1px solid var(--line);border-radius:0 28px 28px 0;margin-left:3px;width:47px;height:25px}
footer{min-height:65px;gap:16px;color:var(--muted);font-size:13px;border-top:1px solid var(--line);flex:none}
footer span{display:inline-flex;align-items:center;gap:10px}
footer svg{width:18px;height:18px}
#status{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#1e201ef2;color:white;padding:12px 20px;border-radius:8px;text-align:center;pointer-events:none}
.touch{display:none}
@media (pointer:coarse){footer .touch{display:inline-flex}.mouse{display:none}}
@media(max-width:950px){
 .caption section{display:grid;grid-template-columns:auto 1fr;gap:2px 10px}
 .caption span{grid-column:2}
 footer{font-size:12px}
}
@media(max-width:710px){
 header{height:65px}
 h1{font-size:24px;letter-spacing:-1.2px}
 .mark{width:21px;height:28px}
 .title{gap:8px}
 .title span{border:0;padding:0;margin-left:1px;font-size:12px}
 .caption section{padding:20px 4vw;gap:4px 7px}
 .caption i{font-size:11px}
 h2{font-size:16px}
 .caption span{font-size:11px}
 .buttons button,.switch button{font-size:12px;min-height:32px;padding:5px 12px;gap:5px}
 .switch button{padding:5px 9px}
 .buttons,.switch{padding:3px}
 .tools{flex-direction:column;gap:14px;bottom:18px}
 .zoom{order:-1}
 .zoom button{width:38px;height:34px}
 footer{min-height:69px;flex-direction:column;justify-content:center;gap:3px;text-align:center;padding:9px 2vw;font-size:11px}
 footer svg{width:15px;height:15px}
 footer span{gap:6px}
}
@media(max-width:430px){.title span{display:none}.caption span{grid-column:1 / 3}.buttons button{padding-inline:13px}}
@media(max-width:365px){.swatch{display:none}.buttons button{padding-inline:10px}}
@media(max-width:1090px){.buttons button{padding-inline:11px}}
@media(max-width:710px){.buttons button{padding-inline:clamp(6px,2.7vw,13px)}}
@media(max-height:600px) and (min-width:711px){header{height:58px}footer{min-height:40px}.caption section{padding-top:12px}.tools{bottom:10px}.caption span{display:none}}
`
document.head.append(style)
document.body.insertAdjacentHTML('beforeend',`
<header>
  <div class="title"><svg class="mark" viewBox="0 0 31 40" aria-hidden="true"><rect x="2" y="2" width="26" height="36" rx="3"/><circle cx="15" cy="12" r="6"/><circle cx="15" cy="28" r="7"/><circle cx="15" cy="28" r="3.2" fill="#ce3f22" stroke="none"/></svg><h1>Mamiya C3</h1><span>扫描对照</span></div>
  <div class="switch" role="group" aria-label="扫描显示方式">
    <button id="color" aria-pressed="true"><i class="swatch"></i>原色</button>
    <button id="gray" aria-pressed="false"><i class="swatch"></i>灰模</button>
  </div>
</header>
<main>
  <div id="stage" tabindex="0" aria-label="两台相机同步旋转。方向键旋转，加减键缩放，数字零复位。"></div>
  <div class="caption">
    <section><i>01</i><h2>实机扫描</h2><span id="detail">4K 贴图 · 重建版</span></section>
    <section><i>02</i><h2>交互模型</h2><span>80 mm · 皮腔伸展</span></section>
  </div>
  <div class="tools">
    <nav class="buttons" aria-label="预设视角">
      <button data-pose="studio" aria-pressed="true">斜前</button>
      <button data-pose="front" aria-pressed="false">正面</button>
      <button data-pose="side" aria-pressed="false">摇柄</button>
      <button data-pose="scale" aria-pressed="false">标尺</button>
      <button data-pose="back" aria-pressed="false">背面</button>
      <button data-pose="top" aria-pressed="false">俯视</button>
      <button data-pose="base" aria-pressed="false">底面</button>
    </nav>
    <div class="zoom">
      <button id="minus" title="缩小" aria-label="缩小"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <output id="ratio">100%</output>
      <button id="plus" title="放大" aria-label="放大"><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button>
      <button id="reset" title="恢复初始视角" aria-label="恢复初始视角"><svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg></button>
    </div>
  </div>
  <div role="status" id="status">正在载入两台相机…</div>
</main>
<footer>
  <span><svg viewBox="0 0 24 24"><path d="M9 15l6-6M11 6l2-2a5 5 0 0 1 7 7l-3 3M13 18l-2 2a5 5 0 0 1-7-7l3-3"/></svg>视角同步<span class="mouse">拖动旋转 · 滚轮缩放 · Shift 拖动平移</span><span class="touch">单指旋转 · 双指缩放和平移</span></span>
  <p>两侧比例与姿态近似对齐，仅供外形对照。</p>
</footer>`)

function scanMesh() {
  const raw = atob($('#scan-data').textContent)
  const bytes = new Uint8Array(raw.length)
  for (let i=0; i<raw.length; ++i) bytes[i]=raw.charCodeAt(i)
  const data = new T.InterleavedBuffer(new Float32Array(bytes.buffer),8)
  const g = new T.BufferGeometry()
  for (const [key,count,offset] of [['position',3,0], ['normal',3,3], ['uv',2,6]]) {
    g.setAttribute(key,new T.InterleavedBufferAttribute(data,count,offset))
  }
  // Object Capture is Y-up, pointing nearly along -X. Align to two fitted
  // planar patches on the camera back and side, preserving the original mesh.
  const z = new T.Vector3(-.99784,-.03103,-.05783).normalize()
  const x = new T.Vector3(-.049,.00159,.9988)
  const y = z.clone().cross(x).normalize()
  x.crossVectors(y,z)
  const mesh = new T.Mesh(g,new T.MeshStandardMaterial({color:0x898989,roughness:.84,side:T.DoubleSide}))
  mesh.setRotationFromMatrix(new T.Matrix4().makeBasis(x,y,z).transpose())
  return mesh
}

// Use visible meshes only. The unused 105 mm unit shares the same hierarchy.
function bounds(obj) {
  const box = new T.Box3()
  obj.updateWorldMatrix(true,true)
  obj.traverseVisible(child=>{
    const g = child.geometry
    if (!g) return
    if (!g.boundingBox) g.computeBoundingBox()
    box.union(g.boundingBox.clone().applyMatrix4(child.matrixWorld))
  })
  return box
}
async function start() {
  const stage = $('#stage')
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = .97
  const scene = new T.Scene()
  studio(renderer,scene)
  const state = new CameraC3()
  state.hood = true
  state.focus = scanDraw/maxDraw[80]
  const screen = document.createElement('canvas')
  screen.width=screen.height=512
  await prepareScreen(state)
  drawScene(screen,state)
  const model = buildModel(screen)
  model.update(state,5000,3)
  const scan = scanMesh()
  const gray = scan.material
  const texture = await new T.TextureLoader().loadAsync('data:image/png;base64,'+$('#scan-color').textContent)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const color = new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false})
  scan.material = color
  const modelBox = bounds(model.body)
  const middle = modelBox.getCenter(new T.Vector3())
  const scanBox = new T.Box3().setFromObject(scan,true)
  const scale = (modelBox.max.y-modelBox.min.y)/(scanBox.max.y-scanBox.min.y)
  scan.scale.setScalar(scale)
  scan.position.copy(middle).addScaledVector(scanBox.getCenter(new T.Vector3()),-scale)
  scene.add(scan,model.body)
  stage.append(renderer.domElement)
  const camera = new T.PerspectiveCamera(24,1,2,10000)
  const poses = {studio:[-.68,.23],front:[0,0],side:[-Math.PI/2,0],back:[Math.PI,0],top:[Math.PI,Math.PI/2-.0001],base:[0,-Math.PI/2+.0001],scale:[Math.PI/2,0]}
  const clamp = T.MathUtils.clamp
  let yaw,pitch,mag=1,panX=0,panY=0,pending=false
  const crop = () => {
    const compact = matchMedia('(max-width:710px)').matches
    const low = matchMedia('(max-height:600px)').matches
    return compact ? [80,124] : low ? [44,62] : [77,90]
  }
  function invalidate() {
    if(!pending) requestAnimationFrame(render)
    pending=true
  }
  function resize() {
    const {clientWidth:w,clientHeight:h}=stage
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,2,Math.sqrt(4000000/(w*h))))
    renderer.setSize(w,h,false)
    invalidate()
  }
  function render() {
    pending=false
    const width = Math.floor(stage.clientWidth/2), height = stage.clientHeight
    if (!width || !height) return
    const [top,bottom] = crop()
    const span = Math.max(278*height/Math.max(100,height-top-bottom),215*height/width)
    // Zoom optically. Even at maximum magnification the camera stays outside the body.
    const distance = span/(2*Math.tan(camera.fov*Math.PI/360))
    camera.position.set(Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(distance).add(middle)
    camera.lookAt(middle)
    camera.zoom = mag
    camera.setViewOffset(width,height,-panX,(bottom-top)/2-panY,width,height)
    renderer.setScissorTest(true)
    for(const i of [0,1]){
      scan.visible=i===0
      model.body.visible=i===1
      renderer.setViewport(i*width,0,width,height)
      renderer.setScissor(i*width,0,width,height)
      renderer.render(scene,camera)
    }
    $('#status').hidden=true
  }
  function markPose(name) {
    all('[data-pose]').forEach(button=>button.setAttribute('aria-pressed',button.dataset.pose===name))
  }
  function pose(name) {
    yaw=poses[name][0]
    pitch=poses[name][1]
    panX=panY=0
    markPose(name)
    invalidate()
  }
  function zoom(v) {
    const next=clamp(v,.6,4)
    panX*=next/mag
    panY*=next/mag
    mag=next
    $('#ratio').value=Math.round(mag*100)+'%'
    invalidate()
  }
  function reset() {zoom(1);pose('studio')}
  function orbit(dx,dy) {
    yaw-=dx*.009
    pitch=clamp(pitch+dy*.008,-Math.PI/2+.0001,Math.PI/2-.0001)
    markPose(null)
    invalidate()
  }
  function pan(dx,dy) {
    const x=stage.clientWidth*.22*mag,y=stage.clientHeight*.42*mag
    panX=clamp(panX+dx,-x,x)
    panY=clamp(panY+dy,-y,y)
    invalidate()
  }
  const pointers = new Map()
  const gap = () => {
    const [a,b] = pointers.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  stage.onpointerdown=e=>{
    if(e.button!==0 || pointers.size>=2) return
    stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  }
  stage.onpointermove=e=>{
    const pos=pointers.get(e.pointerId)
    if(!pos) return
    const dx=e.clientX-pos.x,dy=e.clientY-pos.y
    const dist=pointers.size===2 ? gap() : 0
    pos.x=e.clientX
    pos.y=e.clientY
    if(dist>0) {zoom(mag*gap()/dist);pan(dx/2,dy/2)}
    else if (e.shiftKey) pan(dx,dy)
    else orbit(dx,dy)
  }
  stage.onpointercancel=stage.onlostpointercapture=stage.onpointerup=e=>pointers.delete(e.pointerId)
  stage.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(mag*Math.exp(-clamp(e.deltaY,-120,120)*.002))
  },{passive:false})
  stage.onkeydown=e=>{
    const moves={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}
    if(Object.hasOwnProperty.call(moves,e.key)) orbit(...moves[e.key])
    else if (e.key==='+'||e.key==='=') zoom(mag*1.2)
    else if (e.key==='-') zoom(mag/1.2)
    else if (e.key==='0') reset()
    else return
    e.preventDefault()
  }
  for(const button of all('[data-pose]')) button.onclick=()=>pose(button.dataset.pose)
  for(const button of all('.switch button')) button.onclick=()=>{
    const raw = button.id==='color'
    scan.material=raw?color:gray
    $('#color').setAttribute('aria-pressed',raw)
    $('#gray').setAttribute('aria-pressed',!raw)
    $('#detail').textContent=raw?'4K 贴图 · 重建版':'5 万三角面'
    invalidate()
  }
  $('#plus').onclick=()=>zoom(mag*1.2)
  $('#minus').onclick=()=>zoom(mag/1.2)
  $('#reset').onclick=reset
  new ResizeObserver(resize).observe(stage)
  reset()
  resize()
}

start().catch(error=>{
  console.error(error)
  $('#status').textContent='无法显示模型，请使用启用了 WebGL 2 的浏览器打开完整文件。'
})
