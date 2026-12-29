// A proof from the actual, unmodified ZIPs. Feed the same square raster
// to both tools and read the finished JPEG back out of each roll.
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {unzipSync} from 'three/addons/libs/fflate.module.js'
import assert from 'node:assert/strict'
import {projectField} from './render-sample.mjs'

const base=fileURLToPath(new URL('../',import.meta.url))
const dest=resolve(process.env.XR||join(base,'验收'))
mkdirSync(dest,{recursive:true})
const root=mkdtempSync(join(tmpdir(),'c3-slides-'))
const scenes=['pier-east','street','pond','wool','bay-gold']
const sources=scenes.map(name=>execFileSync('cwebp',['-quiet','-lossless','-m','1','-o','-','--','-'],
  {input:projectField(name,1080),maxBuffer:7<<20}))
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
async function plates(name,quick){
  const folder=join(root,quick?'new':'old')
  mkdirSync(folder)
  const zipped=unzipSync(readFileSync(join(base,name)))
  for(const key of ['index.html','app.js','camera.css','studio.js'])writeFileSync(join(folder,key),zipped[key])
  const page=await browser.newPage({viewport:{width:440,height:956},isMobile:true,hasTouch:true})
  const errors=[],list=[]
  page.on('pageerror',e=>errors.push(e.message))
  const tap=id=>page.locator('#'+id).evaluate(el=>el.click())
  await page.goto(pathToFileURL(join(folder,'index.html')).href)
  for(const [i,buffer] of sources.entries()){
    await page.locator('#photoFile').setInputFiles({name:scenes[i]+'.webp',mimeType:'image/webp',buffer})
    await page.waitForSelector('#shoot[data-mode=photo] #screen:visible')
    if(quick)assert.equal(await page.locator('#quick').getAttribute('aria-pressed'),'true')
    else{
      assert.equal(await page.locator('#speed').inputValue(),'125')
      assert.equal(await page.locator('#aperture').inputValue(),'5.6')
    }
    await tap('advance')
    await tap('fire')
    await page.waitForFunction(()=>!document.getElementById('advance').disabled&&document.getElementById('advance').innerText.includes('过片'))
    await tap('album')
    await page.locator('#strip button').nth(i).evaluate(el=>el.click())
    const jpeg=await page.locator('#positive').evaluate(async img=>{
      await img.decode()
      if(img.naturalWidth!==1080||img.naturalHeight!==1080)throw Error('Incorrect slide dimensions')
      return img.src
    })
    assert.ok(jpeg.startsWith('data:image/jpeg;base64,'))
    list.push(jpeg)
    await tap('close')
    await tap('advance')
    await tap('sources')
  }
  assert.deepEqual(errors,[])
  await page.close()
  return list
}
try{
  const old=await plates('归档/Mamiya-C3-E100-1.0.7.zip',false)
  const fresh=await plates('Mamiya-C3-E100.zip',true)
  const board=await browser.newPage({viewport:{width:1376,height:2400}})
  const data=sources.map((im,i)=>['data:image/webp;base64,'+im.toString('base64'),old[i],fresh[i]])
  await board.setContent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#101012;color:#efefee;font:20px -apple-system,"PingFang SC",sans-serif}
    main{padding:43px 38px 32px;display:grid;grid-template-columns:repeat(3,424px);gap:14px}
    header,footer{grid-column:1/-1;display:flex;align-items:baseline;justify-content:space-between}
    header{padding-bottom:24px;border-bottom:1px solid #ffffff30;margin-bottom:12px}
    strong{font-size:35px;letter-spacing:-1px;font-weight:610}small{font:18px "SF Mono",monospace;letter-spacing:1px}
    label{font-weight:510;display:flex;align-items:baseline;justify-content:space-between;padding:0 2px 3px}
    label:last-of-type{color:#ffc379}label small{color:#a7a7ab;font-size:16px}
    img{display:block;width:424px;height:424px}footer{padding-top:13px;font-size:16px;color:#b8b8be}
    </style><main><header><strong>Mamiya C3　 /　 EKTACHROME E100</strong><small>120　 ·　 6 × 6　 ·　 80 mm</small></header>
    <label>输入原图<small>INPUT</small></label><label>上版正片<small>1.0.7</small></label><label>随拍正片<small>1.0.8</small></label>
    <footer><span>每行使用同一张原图，两版均为零档曝光补偿。后两列取自小工具导出的 JPEG。</span><span>场景源自 Poly Haven</span></footer></main></html>`)
  const scores=await board.evaluate(async data=>{
    const result=[]
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=256
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    for(const row of data){
      const pixels=[]
      for(const src of row){
        const img=new Image();img.src=src;await img.decode()
        document.querySelector('footer').before(img)
        ctx.drawImage(img,0,0,256,256)
        pixels.push(ctx.getImageData(0,0,256,256).data)
      }
      function distance(p,q){
        let d=0
        for(let k=0;k<p.length;k+=4)for(let i=k;i<k+3;i++)d+=Math.abs(p[i]-q[i])
        return +(d/3/256/256).toFixed(2)
      }
      result.push([distance(pixels[0],pixels[1]),distance(pixels[0],pixels[2])])
    }
    return result
  },data)
  console.log('Mean absolute channel changes from input, older/current',Object.fromEntries(scenes.map((name,i)=>[name,scores[i]])))
  for(const [old,cur] of scores)assert.ok(cur>old,'check intensity against reference')
  await board.locator('main').screenshot({path:join(dest,'E100-1.0.8-显色对照.png')})
  writeFileSync(join(dest,'E100-1.0.8-码头.jpg'),Buffer.from(fresh[0].split(',')[1],'base64'))
}finally{
  await browser.close()
  rmSync(root,{recursive:true,force:true})
}
