import {build} from 'esbuild'
import {readFileSync as read,mkdirSync,writeFileSync} from 'node:fs'
import {cues} from '../src/audio/cues.mjs'
import {slideTable} from './tools/slide-table.mjs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {zipSync,unzipSync} from 'three/addons/libs/fflate.module.js'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const here=dirname(fileURLToPath(import.meta.url))
const root=resolve(here,'..')
const source=name=>resolve(here,'src',name)
const stage=resolve(here,'preview')
const bytes=str=>Buffer.from(str)
const notices='/*!\n'+['node_modules/three/LICENSE','docs/licenses/clipper-notice.txt'].map(p=>read(resolve(root,p),'utf8')).join('\n')+'*/'
// Both hosts use the same camera, E100 processing, audio and model. Building
// the website never writes to the approved mini tool or its preview directory.
export async function mobileFiles(web=false){
  const pkg={}
  function emit(file,data){
    assert.ok(!pkg[file]&&/^[a-z0-9./-]+\.(html|css|js|webp|mp3)$/.test(file))
    pkg[file]=bytes(data)
  }
  const code=async(name,opts={})=>(await build({entryPoints:[source(name+'.mjs')],target:['es2017','chrome61','ios15'],
     bundle:true,write:false,minify:true,treeShaking:true,format:'iife',charset:'utf8',legalComments:'none',
     define:{__STUDY__:'false'},...opts})).outputFiles[0].contents
  emit('camera.css',read(source('camera.css')))
  const viewer=slideTable()
  assert.equal(viewer.length,17**3*3)
  emit('app.js',await code('app',{define:{__STUDY__:'false',__MOBILE_WEB__:String(web),__C3_SLIDE__:JSON.stringify(bytes(viewer).toString('base64'))}}))
  emit('studio.js',await code('studio',{globalName:'C3Studio',banner:{js:notices+'\n'+read(source('baseline.js'),'utf8')+';'}}))
  // The poster uses the live opening angle and 166:199 framing. Regenerate
  // with tools/render-cover.mjs if either the rig or the lighting changes.
  const cover=read(source('camera.webp'))
  // Only files referenced by the mini tool. No web audio bank or external media.
  for(const name of Object.keys(cues)){
    if(['gear','release','close'].includes(name))continue
    const path='audio/'+name+'.mp3'
    emit(path,read(resolve(root,'assets',path)))
  }
  // An ungraded source. The live proof and the saved frame each go through
  // E-6 once. Embed this small WebP for the local WebKit canvas texture.
  const sample=read(source('street.webp'))
  assert(sample.length<100*1024)
  // The note needs a self-contained still. On the web cache both images
  // separately so the controls can load before the full resolution poster.
  function photo(name,data){
    if(!web)return 'data:image/webp;base64,'+data.toString('base64')
    const hash=createHash('sha256').update(data).digest('hex').slice(0,12)
    const file='assets/'+name+'-'+hash+'.webp'
    emit(file,data)
    return './'+file
  }
  emit('index.html',read(source('index.html'),'utf8')
    .replace('./assets/camera.webp',photo('camera',cover))
    .replace('./assets/street.webp',photo('street',sample)))
  const html=pkg['index.html'].toString()
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length,'DOM IDs must be unique, including SVG symbols')
  assert(!/<(?:base|iframe|object|script(?! src))\b|\son\w+=|\s(?:href|src)=["'](?:https?:|\/)/i.test(html))
  for(const [_,ref] of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))assert(pkg[ref],ref)
  for(const file of ['app.js','studio.js']){
    const js=pkg[file].toString()
    assert(!/\beval\(|new Function\(|window\.open\(|localStorage\.|\.getUserMedia\(\{audio:!0/.test(js),file)
  }
  return pkg
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const pkg=await mobileFiles()
  const raw=Object.values(pkg).reduce((n,b)=>n+b.length,0)
  const zip=zipSync(pkg,{level:7,mtime:new Date(2026,0,1,0,0,0)})
  assert(raw<=30*1024**2&&zip.length<=10*1024**2)
  const copy=unzipSync(zip)
  for(const key of Object.keys(pkg)){
    assert.deepEqual(bytes(copy[key]),pkg[key])
    mkdirSync(dirname(resolve(stage,key)),{recursive:true})
    writeFileSync(resolve(stage,key),pkg[key])
  }
  const filename=resolve(here,'Mamiya-C3-E100.zip')
  writeFileSync(filename,zip)
  console.log(Object.entries(pkg).map(([k,b])=>k+' '+b.length).join('\n'))
  console.log('ZIP bytes',zip.length,'unpacked',raw,'sha256',createHash('sha256').update(zip).digest('hex'))
}
