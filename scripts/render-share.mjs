// Render the public link preview locally. Only the JPEG is used by the
// static build. The original camera still remains in the mini-tool project.
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const camera=readFileSync('小红书/src/camera.webp').toString('base64')
const browser=await chromium.launch({
  executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
})
try{
  const page=await browser.newPage({viewport:{width:1600,height:800},deviceScaleFactor:1})
  await page.setContent(`<!doctype html>
    <meta charset="utf-8">
    <title>Mamiya C3</title>
    <style>
      body{margin:0;color:#f5f4f1;overflow:hidden;background:#0b0b0d}
      main{position:relative;width:1600px;height:800px;overflow:hidden;
        background:radial-gradient(ellipse 45% 76% at 72% 45%,#545357 0%,#303034 41%,#141416 73%,transparent)}
      header{position:absolute;left:137px;top:298px;z-index:1}
      h1{font:500 124px/1.08 "Helvetica Neue",Arial,sans-serif;margin:0 0 0 -6px;letter-spacing:-4px}
      p{font:500 30px/1.3 "Helvetica Neue",Arial,sans-serif;margin:30px 0 0 1px;
        color:#cbcbce;letter-spacing:4.8px;white-space:nowrap}
      b{color:#ffc26c;font-weight:600}
      img{position:absolute;left:875px;top:44px;width:600px;
        mask-image:linear-gradient(90deg,transparent,#000 6.5%,#000 90%,transparent)}
    </style>
    <main><header><h1>Mamiya C3</h1><p>KODAK EKTACHROME <b>E100</b></p></header>
    <img alt="" src="data:image/webp;base64,${camera}"></main>`)
  await page.locator('img').evaluate(im=>im.decode())
  await page.evaluate(()=>document.fonts.ready)
  const gap=await page.evaluate(()=>document.querySelector('img').getBoundingClientRect().left-
    document.querySelector('header').getBoundingClientRect().right)
  assert.ok(gap>20,'Text would overlap the camera')
  mkdirSync('docs/images',{recursive:true})
  const jpeg=await page.screenshot({path:'docs/images/C3-share.jpg',type:'jpeg',quality:94})
  assert.ok(jpeg.length<500000)
  console.log('Mamiya C3 link preview',jpeg.length,'bytes')
}finally{await browser.close()}
