// Verify the same static source a link crawler gets. No scripts, network
// access, social account or external preview service are required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {brotliDecompressSync,gunzipSync} from 'node:zlib'
const dir=process.env.C3_SHARE_ROOT||'dist'
const read=file=>readFileSync(join(dir,file))
const html=read('index.html')
assert.deepEqual(brotliDecompressSync(read('index.html.br')),html)
assert.deepEqual(gunzipSync(read('index.html.gz')),html)
const source=html.toString()
assert.match(source,/^<!doctype html>\s*<html[^>]*>\s*<head>[\s\S]*?<\/head>\s*<body>/)
const header=source.slice(0,source.indexOf('</head>')).split('<style>')[0]
assert.ok(Buffer.byteLength(header)<4096,'Keep the entire card before the inline application styles')
assert.equal(read('robots.txt').toString(),'User-agent: *\nAllow: /\n')
const tags=new Map()
for(const [,key,value] of header.matchAll(/<meta (?:property|name)="((?:twitter|og):[^"]+)" content="([^"]+)">/g)){
  assert.ok(!tags.has(key),'Repeated '+key)
  tags.set(key,value)
}
const origin='https://c3.elio2026.me/'
assert.equal(tags.get('twitter:card'),'summary_large_image')
assert.equal(tags.get('og:type'),'website')
assert.equal(tags.get('og:locale'),'zh_CN')
assert.equal(tags.get('og:site_name'),'Mamiya C3 Professional')
assert.equal(tags.get('og:url'),origin)
for(const tag of ['title','description','image','image:alt']){
  assert.ok(tags.get('og:'+tag),tag)
  assert.equal(tags.get('twitter:'+tag),tags.get('og:'+tag))
}
const jpg=readFileSync('docs/images/C3-share.jpg')
const digest=createHash('sha256').update(jpg).digest('hex').slice(0,8).toUpperCase()
const photo='assets/share-'+digest+'.jpg'
assert.equal(tags.get('og:image'),origin+photo)
assert.deepEqual(jpg,read(photo))
assert.ok(jpg.length<500000)
assert.equal(tags.get('og:image:type'),'image/jpeg')
assert.equal(jpg.readUInt16BE(0),0xffd8)
let width,height
for(let p=2;p+9<jpg.length&&jpg[p]===0xff;p+=2+jpg.readUInt16BE(p+2)){
  if([0xc0,0xc1,0xc2].includes(jpg[p+1])){
    height=jpg.readUInt16BE(p+5)
    width=jpg.readUInt16BE(p+7)
    break
  }
}
assert.deepEqual([width,height],[1600,800])
assert.equal(tags.get('og:image:width'),String(width))
assert.equal(tags.get('og:image:height'),String(height))
assert.ok(!html.toString().slice(header.length).includes(photo),'Unexpected preview in the interactive app')
console.log('PASS',tags.size,'tags, HTML, gzip, Brotli,',photo,width,height,jpg.length)
