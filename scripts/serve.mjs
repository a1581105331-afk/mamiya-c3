// Bind to loopback. Serve only known pages or the public web build.
import {createServer} from 'node:http'
import {readFile,readdir} from 'node:fs/promises'
import {extname} from 'node:path'
const web=process.argv.includes('--web')
const root=new URL(web?'../dist/':'../',import.meta.url)
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.mp3':'audio/mpeg','.txt':'text/plain'}
const pages=new Map([['/','展厅.html'],['/camera','index.html'],['/index.html','index.html'],['/'+encodeURIComponent('展厅.html'),'展厅.html']])
pages.set('/dimensions','尺寸核对.html')
pages.set('/'+encodeURIComponent('尺寸核对.html'),'尺寸核对.html')
if(web){
 pages.clear()
 for(const dir of ['','assets/','mobile/','mobile/assets/','mobile/audio/']){
  for(const file of await readdir(new URL(dir,root),{withFileTypes:true})){
   if(!file.isFile()||!/^[-a-zA-Z0-9_]+\.(html|js|css|webp|jpg|mp3|txt)$/.test(file.name))continue
   if(!dir&&!['index.html','robots.txt'].includes(file.name))continue
   pages.set('/'+dir+file.name,dir+file.name)
   if(file.name==='index.html')pages.set('/'+dir,dir+file.name)
  }
 }
}
const port=Number(process.env.PORT||(web?4174:4173))
const server=createServer(async (req,res)=>{
 const path=req.url.split('?')[0]
 const file=pages.get(path)
 if(path==='/favicon.ico'){res.writeHead(204);return res.end()}
 if(web&&path==='/mobile'){res.writeHead(308,{Location:'/mobile/'+req.url.slice(path.length)});return res.end()}
 if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404);return res.end()}
 try {
  const doc=await readFile(new URL(file,root))
  const camera=file==='mobile/index.html'?'self':''
  res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store','Content-Length':doc.length,
    'X-Content-Type-Options':'nosniff','Permissions-Policy':'camera=('+camera+'), microphone=(), geolocation=()'})
  res.end(req.method==='HEAD'?undefined:doc)
 } catch {res.writeHead(500);res.end()}
})
server.listen(port,'127.0.0.1',()=>console.log('Local Mamiya C3 at http://127.0.0.1:'+server.address().port+'/'))
