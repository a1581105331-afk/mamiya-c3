import {readFileSync} from 'node:fs'

// Use the same embedded media for offline pages and their browser tests.
export function assetLoaders(web=false){
 const media=web?'file':'dataurl'
 return {'.md':'text','.webp':media,'.bin':'binary','.mp3':media}
}

export function layout(study=false,web=false){
 const read=path=>readFileSync(new URL('../src/ui/'+path,import.meta.url),'utf8')
 const html=read('template.html').replace(/<!--(site|study)-->([\s\S]*?)<!--\/\1-->/g,
    (_,group,chunk)=>(group==='study')===study?chunk:'')
    .replace(/<!--web-->([\s\S]*?)<!--\/web-->/g,web?'$1':'')
 const css=['style.css','shooting.css',...(study?[]:['site.css'])].map(read).join('\n')
 return html.replace('/*STYLE*/',()=>css)
}
