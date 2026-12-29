import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'

// node scripts/build-compare.mjs /path/to/scan-input
// With no path, reuse the two embedded assets to rebuild after editing model.mjs.
mkdirSync('本地参考',{recursive:true})
const output = '本地参考/扫描对照.html'
const dir = process.argv[2]
if (!dir && !existsSync(output)) {
  throw new Error('Pass the folder containing scan.bin and tex.png to build the first scan comparison.')
}
const previous = dir ? '' : readFileSync(output, 'utf8')
function asset(id, name) {
  if (!previous) return readFileSync(join(dir, name))
  const match = previous.match(new RegExp('<script type="application/octet-stream" id="' + id + '">([A-Za-z0-9+/=]+)</script>'))
  if (!match) throw new Error('Missing embedded ' + name + '. Pass the scan input folder explicitly.')
  return Buffer.from(match[1], 'base64')
}
// Preserve the original image pixels and color data, omit camera metadata.
function textureData(png) {
  const chunks = [png.subarray(0,8)]
  for (let i = 8; i < png.length;) {
    const next = i + 12 + png.readUInt32BE(i)
    if (next > png.length) throw new Error('Incomplete scan texture')
    const name = png.toString('ascii', i+4, i+8)
    if (!['eXIf','iTXt','tEXt','zTXt','tIME'].includes(name)) chunks.push(png.subarray(i,next))
    i = next
  }
  return Buffer.concat(chunks)
}
const mesh = asset('scan-data','scan.bin')
const texture = textureData(asset('scan-color','tex.png'))
if (!mesh.length || mesh.length % 96 || texture.toString('ascii',1,4) !== 'PNG') throw new Error('Expect triangle XYZ/normal/UV float32 and PNG')
const {outputFiles} = await build({
  entryPoints:['src/study/compare.mjs'], loader:{'.webp':'dataurl','.bin':'binary'}, bundle:true, minify:true, write:false, target:'es2020', legalComments:'none'
})
const license = readFileSync('node_modules/three/LICENSE','utf8')+'\n'+readFileSync('docs/licenses/clipper-notice.txt','utf8')
const script = outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const html = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#f9f8f4">
<title>Mamiya C3 · 扫描对照</title>
<body style="margin:0;background:#f9f8f4">
<script type="application/octet-stream" id="scan-data">${mesh.toString('base64')}</script>
<script type="application/octet-stream" id="scan-color">${texture.toString('base64')}</script>
<script>/*!
${license}*/
${script}
</script>
</body>
</html>\n`
writeFileSync(output,html)
console.log(output, mesh.length / 96, 'triangles,', (Buffer.byteLength(html)/1048576).toFixed(2), 'MiB')
