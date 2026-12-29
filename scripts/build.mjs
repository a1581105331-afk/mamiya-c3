import fs from 'node:fs'
import path from 'node:path'
import {brotliCompressSync,gzipSync,constants} from 'node:zlib'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {layout} from './layout.mjs'
const read=file=>fs.readFileSync(file,'utf8')
const notices='/*!\n'+['node_modules/three/LICENSE','docs/licenses/clipper-notice.txt','docs/licenses/fflate-notice.txt',
  'node_modules/three-mesh-bvh/LICENSE'].map(read).join('\n')+'*/'
const study=process.argv.includes('--study')
const web=process.argv.includes('--web')
if(study&&web)throw new Error('The engineering fixtures must stay offline')
const common={entryPoints:['src/main.mjs'],bundle:true,loader:{'.md':'text','.webp':web?'file':'dataurl','.bin':'binary','.mp3':web?'file':'dataurl'},
  define:{__STUDY__:String(study)},minify:true,target:'es2020',legalComments:'none',banner:{js:notices}}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,8).toUpperCase()
const entry=study?'':read('src/first-view.mjs')
const cover=study?null:fs.readFileSync('assets/field/first-frame.webp')
const first=study?'':web?'first-frame-'+digest(cover)+'.webp':'data:image/webp;base64,'+cover.toString('base64')
const doc=layout(study,web).replace('/*FIRST*/',()=>web?'./assets/'+first:first)
if(web){
 const outdir='dist'
 // Rebuild in a separate directory. Only files emitted during this build are deployed.
 const {outputFiles}=await build({...common,outdir,publicPath:'./',entryNames:'assets/c3-[hash]',assetNames:'assets/[name]-[hash]',write:false})
 fs.mkdirSync(path.join(outdir,'assets'),{recursive:true})
 function save(file,data){
   fs.writeFileSync(file,data)
   if(/\.(html|js|css)$/.test(file)){
     fs.writeFileSync(file+'.br',brotliCompressSync(data,{params:{[constants.BROTLI_PARAM_QUALITY]:9}}))
     fs.writeFileSync(file+'.gz',gzipSync(data,{level:9}))
   }
 }
 const early='start-'+digest(entry)+'.js'
 save(path.join(outdir,'assets',early),entry)
 // Link unfurlers read the initial HTML without running the WebGL app.
 // Use a versioned asset so a new render can be cached independently.
 const social=fs.readFileSync('docs/images/C3-share.jpg')
 const preview='share-'+digest(social)+'.jpg'
 const origin='https://c3.elio2026.me/'
 const image=origin+'assets/'+preview
 const title='Mamiya C3 · 试拍一卷柯达 E100'
 const description='打开腰平取景罩，调焦、测光、上弦。在浏览器里用一台双反拍下 12 张 6 × 6 反转片。'
 const alt='黑色 Mamiya C3 双反相机，银色机身边框，正面上下排列两枚镜头，右侧可见调焦轮。'
 const share=[
   ...Object.entries({type:'website',locale:'zh_CN',site_name:'Mamiya C3 Professional',url:origin,title,description,image,'image:type':'image/jpeg',
     'image:width':1600,'image:height':800,'image:alt':alt})
     .map(([key,value])=>`<meta property="og:${key}" content="${value}">`),
   ...Object.entries({card:'summary_large_image',title,description,image,'image:alt':alt})
     .map(([key,value])=>`<meta name="twitter:${key}" content="${value}">`)
 ].join('\n')
 const live=new Set([first,early,preview])
 save(path.join(outdir,'robots.txt'),'User-agent: *\nAllow: /\n')
 save(path.join(outdir,'assets',preview),social)
 save(path.join(outdir,'assets',first),cover)
 for(const output of outputFiles){
   save(output.path,output.contents)
   live.add(path.basename(output.path))
 }
 // Only clean former generated files matching our asset pattern.
 const dir=path.join(outdir,'assets')
 for(const name of fs.readdirSync(dir)){
   const file=name.replace(/\.(br|gz)$/,'')
   if((/^[a-z0-9-]+-[A-Z0-9]{8}\.(webp|js|mp3)$/.test(file)||/^share-[A-F0-9]{8}\.jpg$/.test(file))&&!live.has(file))fs.unlinkSync(path.join(dir,name))
 }
 const pathFor=name=>'./assets/'+[...live].find(file=>file.startsWith(name+'-'))
 const starter='<script async src="./assets/'+early+'" data-e100="'+pathFor('street')+'" data-still="'+pathFor('wool')+'"></script>'
 const html=doc.replace('<!--share-->',share).replace('<script>/*ENTRY*/</script>',starter)
   .replace('<script>/*CODE*/</script>','<script src="'+pathFor('c3')+'" defer></script>')
 save(outdir+'/index.html',html)
 const {mobileFiles}=await import('../小红书/build.mjs')
 const mobile=await mobileFiles(true)
 const mobileMeta=share.replace('content="'+origin+'"','content="'+origin+'mobile/"')
   .replaceAll(description,'用手机摄像头体验 Mamiya C3 的方形取景与 E100 反转片色彩，拍摄一卷 12 张照片。')
 const icon=doc.match(/<link rel="icon" [^>]+>/)?.[0]||''
 mobile['index.html']=mobile['index.html'].toString().replace('</head>',icon+'\n'+mobileMeta+'\n</head>')
 for(const [name,bytes] of Object.entries(mobile)){
   const file=path.join(outdir,'mobile',name)
   fs.mkdirSync(path.dirname(file),{recursive:true})
   save(file,bytes)
 }
 console.log('Compiled',live.size,'assets for static hosting')
}else{
 const {outputFiles}=await build({...common,write:false})
 const app=doc.replace('<!--share-->\n','').replace('/*ENTRY*/',()=>entry).replace('/*CODE*/',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 const out=study?'.lab/':''
 if(study)fs.mkdirSync(out,{recursive:true})
 fs.writeFileSync(out+'index.html',app)
 fs.writeFileSync(out+'展厅.html',study?app.replace('<body>','<body data-cinema>'):app)
}
