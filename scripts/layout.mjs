import {readFileSync} from 'node:fs'

export function layout(study=false,web=false){
 const read=path=>readFileSync(new URL('../src/ui/'+path,import.meta.url),'utf8')
 const html=read('template.html').replace(/<!--(site|study)-->([\s\S]*?)<!--\/\1-->/g,
    (_,group,chunk)=>(group==='study')===study?chunk:'')
    .replace(/<!--web-->([\s\S]*?)<!--\/web-->/g,web?'$1':'')
 const css=['style.css','shooting.css',...(study?[]:['site.css'])].map(read).join('\n')
 return html.replace('/*STYLE*/',()=>css)
}
