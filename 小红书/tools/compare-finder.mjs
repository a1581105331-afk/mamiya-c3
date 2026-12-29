// Report from the two unchanged archives in the isolated WKWebView host.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

const root=process.env.XR
assert.ok(root,'Set XR to the folder containing the iOS runs')
const dest=resolve(process.env.RESULTS||'验收')
mkdirSync(dest,{recursive:true})
const read=(dir,name)=>JSON.parse(readFileSync(resolve(root,dir,name+'.json'),'utf8')).value
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const hash=(dir,name)=>sha(Buffer.from(read(dir,name),'base64'))
const fileHash=dir=>readFileSync(resolve(root,dir,'zip.sha256'),'utf8').split(/\s/)[0]
const median=values=>{
  const a=values.slice().sort((a,b)=>a-b),m=Math.floor(a.length/2)
  return a.length%2?a[m]:(a[m-1]+a[m])/2
}
const versions={old:'1.0.8',new:'1.0.9'}
const summary={
  input:'WKWebView · 1440 × 1080 canvas.captureStream(30) · 80 mm · 随拍',
  method:'每版 3 轮。预热 1.8 秒，统计 2.8 秒动态取景的更新帧数。用相同的静止街景比较快门原图和正片。另取 12 帧模拟暗灰噪点，统一绘制到 1080 方形画布，在 200 × 110 区域测量每帧空间标准差再求平均。',
  units:'sceneSide 为街景截图边长，chartSide 为静态测试图边长，side 为动态噪点测试结束时的边长，单位 px。flatLumaSD 为 (R + 2G + B)/4，flatChromaSD 为 R − B。patch 为静态测试图的两项读数。line2 和 line4 是两种条纹在固定采样位置的亮度标准差。RGB 的范围为 0 至 255。',
  timing:'fps 按 2.8 秒内提交绘制的次数计算。callbackMedianMs 和 callbackP95Ms 是提交预览帧时视频回调占用主线程的中位数和第 95 百分位，单位毫秒。pixelsRead 统计这段时间通过 getImageData 读回的像素总数。计时段内不截屏。耗电、GPU 完成时间和触屏到显示的总延迟均未测量。',
  shutter:'另测 3 轮，每轮完成 6 张静态、6 张动态。liveMs 保存每次动态拍摄的四项计时，依次是点击回调耗时、下一次动画回调、缩略图就绪和可过片。以各版各机 18 张动态照片的中位数对比，不含相册写入。',
  scope:'iOS 模拟器中的合成相机输入。真机摄像头与小红书客户端的实际表现可能不同。',
  devices:[]
}
let pair
for(const [id,name] of [['17','iPhone 17 Pro Max · iOS 26.2'],['13','iPhone 13 mini · iOS 18.4']]){
  const record={name}
  for(const [key,version] of Object.entries(versions)){
    const runs=[1,2,3].map(i=>{
      const dir=key+i+'-'+id
      const raw=hash(dir,'raw'),slide=hash(dir,'slide')
      record.rawSHA256??=raw
      record.slideSHA256??=slide
      assert.equal(raw,record.rawSHA256,dir+' camera input mismatch')
      assert.equal(slide,record.slideSHA256,dir+' saved JPEG mismatch')
      const d=read(dir,'done')
      assert.ok(d.fps>0&&d.line4>40&&d.flatLumaSD>0,dir+' incomplete chart')
      assert.equal(d.path,key==='new'?'liveView':'screen')
      assert.equal(d.pixelsRead===0,key==='new')
      return {dir,archiveSHA256:fileHash(dir),...d}
    })
    assert.ok(runs.every(run=>run.archiveSHA256===runs[0].archiveSHA256))
    const typical=Object.fromEntries(['sceneSide','chartSide','side','fps','flatLumaSD','flatChromaSD','callbackMedianMs','callbackP95Ms','pixelsRead'].map(k=>[k,median(runs.map(r=>r[k]))]))
    const liveMs=[1,2,3].flatMap(i=>{
      const dir='timed'+key+i+'-'+id
      assert.equal(fileHash(dir),runs[0].archiveSHA256)
      return read(dir,'done').data.live
    })
    assert.equal(liveMs.length,18)
    const captureMedianMs=Object.fromEntries(['click','nextRAF','thumbnail','ready'].map((k,j)=>[k,median(liveMs.map(row=>row[j]))]))
    record[key]={version,median:typical,captureMedianMs,runs,liveMs}
  }
  const plates=['quick-plate',...Array.from({length:12},(_,k)=>'plate-'+k)]
  const baseline='prior-'+id,latest='after-'+id
  assert.equal(fileHash(baseline),record.old.runs[0].archiveSHA256)
  assert.equal(fileHash(latest),record.new.runs[0].archiveSHA256)
  const matches=plates.filter(k=>hash(baseline,k)===hash(latest,k))
  assert.equal(matches.length,plates.length)
  const {slideSize,integratedPixels}=read(latest,'done')
  record.fullRoll={identicalJPEGs:matches.length,slideSize,integratedPixels}
  const change=k=>+(100*(1-record.new.median[k]/record.old.median[k])).toFixed(1)
  record.reductionPercent={luma:change('flatLumaSD'),chroma:change('flatChromaSD')}
  assert.ok(record.reductionPercent.luma>0&&record.reductionPercent.chroma>0)
  if(id==='17')pair=[record.old,record.new].map(({median:m,runs,version})=>{
    const r=runs.find(r=>r.sceneSide===m.sceneSide&&r.chartSide===m.chartSide)||runs.find(r=>r.sceneSide===m.sceneSide)
    assert.ok(r,'Missing example at typical resolution')
    return {version,...r,scene:read(r.dir,'scene'),noise:read(r.dir,'stripes')}
  })
  console.log(name,record.old.median,record.new.median,record.reductionPercent)
  summary.devices.push(record)
}
summary.examples=pair.map(r=>r.dir)
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
try{
  const page=await browser.newPage({viewport:{width:1320,height:1160},deviceScaleFactor:1})
  await page.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <style>
    *{box-sizing:border-box}body{background:#101113;color:#f4f4f1;margin:0;padding:50px;font:21px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
    header,footer,section,h2{display:flex;align-items:baseline;justify-content:space-between}
    main{display:flex;gap:20px}article{width:600px}
    header{border-bottom:1px solid #3c3d40;padding-bottom:21px}
    b{font:500 19px Menlo,monospace;color:#f4b653;letter-spacing:.6px}
    h1,h2{margin:0;font-weight:600}h1{font-size:35px;letter-spacing:-.6px}h2{font-size:25px;margin:25px 0 15px}
    span,footer{color:#b6bac1;font-size:18px;font-weight:400}
    section{margin:23px 0 12px;font-weight:500}canvas{display:block}
    footer{border-top:1px solid #3c3d40;margin-top:30px;padding-top:20px}
    </style><header><h1>Mamiya C3　实时取景对比</h1><b>KODAK E100　/　6 × 6</b></header>
    <main></main><footer><span>iPhone 17 Pro Max 模拟器　·　iOS 26.2　·　WKWebView</span><span>相同输入　/　统一显示为 1080 × 1080 后截取局部</span></footer></html>`)
  await page.evaluate(async runs=>{
    for(const r of runs){
      const a=document.createElement('article')
      a.innerHTML='<h2>'+r.version+'<span>'+r.sceneSide+' × '+r.sceneSide+'　街景局部 · 1×</span></h2>'
      document.querySelector('main').append(a)
      async function crop(src,x,y,w,h,z){
        const img=new Image()
        img.src='data:image/png;base64,'+src
        await img.decode()
        const c=document.createElement('canvas')
        c.width=w*z;c.height=h*z
        c.getContext('2d').drawImage(img,x,y,w,h,0,0,c.width,c.height)
        a.append(c)
      }
      await crop(r.scene,258,388,600,600,1)
      const title=document.createElement('section')
      title.innerHTML='模拟暗灰区<span>亮度标准差 '+r.patch[0].toFixed(2)+'　局部 · 3×</span>'
      a.append(title)
      await crop(r.noise,440,485,200,110,3)
    }
  },pair)
  const out=resolve(dest,'E100-1.0.9-取景')
  await page.screenshot({path:out+'对比.png',fullPage:true})
  writeFileSync(out+'测试.json',JSON.stringify(summary,null,2)+'\n')
}finally{await browser.close()}
