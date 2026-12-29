// node scripts/build-dimensions.mjs — the HTML includes Three.js, the geometry and shaders.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root=new URL('../',import.meta.url)
const {outputFiles}=await build({
  absWorkingDir:fileURLToPath(root),entryPoints:['src/study/dimension-view.mjs'],
  bundle:true,write:false,minify:true,target:'es2020',legalComments:'none'
})
const license=readFileSync(new URL('node_modules/three/LICENSE',root),'utf8')+'\n'+readFileSync(new URL('docs/licenses/clipper-notice.txt',root),'utf8')
const script=outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const html=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fafaf8">
<title>Mamiya C3 · 尺寸核对</title>
</head>
<body style="margin:0;background:#fafaf8">
<noscript>请在支持 JavaScript 和 WebGL 2 的浏览器中打开尺寸核对页。</noscript>
<script>/*!
${license}*/
${script}
</script>
</body>
</html>\n`
writeFileSync(new URL('尺寸核对.html',root),html)
console.log('尺寸核对.html', (Buffer.byteLength(html)/1048576).toFixed(2), 'MiB')
