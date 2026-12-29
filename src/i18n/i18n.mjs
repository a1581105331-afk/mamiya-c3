import {messages} from './ui-languages.mjs'
import {registerLessons} from './lesson-languages.mjs'
import {registerParts} from './part-languages.mjs'
import {tips} from './tip-languages.mjs'

const dictionary=new Map()
function add(zh,en,ja){
 if(!zh||!en||!ja)throw new Error('Incomplete translation for '+zh)
 dictionary.set(zh.trim().replace(/\s+/g,' '),{en,ja})
}
registerLessons(add)
registerParts(add)
for(const row of messages)add(...row)
let lang='zh'
const han=/[\u3400-\u9fff]/
const choose=(en,ja)=>lang==='ja'?ja:en
function line(text){
 const key=text.trim().replace(/\s+/g,' ')
 if(!han.test(key))return key
 if(dictionary.has(key))return dictionary.get(key)[lang]
 let m
 if(m=key.match(/^(?:C3 )?原版手册 · 第 (.+) 页 ↗$/)){
   const pages=m[1].replaceAll('、',', ')
   return choose('Manual · p'+(pages.length>2?'p':'')+'. '+pages+' ↗','取扱説明書 · '+m[1]+'頁 ↗')
 }
 if(m=key.match(/^((?:No\. )?\d+) (.+)$/))return m[1]+'  '+line(m[2])
 if(m=key.match(/^E100 \/ (.+)$/))return 'E100  /  '+line(m[1])
 if(m=key.match(/^换到(.+)$/))return choose('Switch to '+line(m[1]).toLowerCase(),line(m[1])+'に変更')
 if(m=key.match(/^本格已曝光 (\d+) 次$/))return choose('Exposed ×'+m[1],m[1]+'回露光済み')
 if(m=key.match(/^第 (\d+) 格已曝光(?: (\d+) 次)?$/))return choose('Frame '+m[1]+' exposed',m[1]+' 枚目を露光')+(m[2]?' ×'+m[2]:'')
 if(m=key.match(/^第 (\d+) 卷$/))return choose('Roll '+m[1],m[1]+' 本目')
 if(m=key.match(/^(放大|保存)?第 (\d+) 格(已拍摄|已就位)?$/)){
   return choose(({放大:'View ',保存:'Save '}[m[1]]||'')+'Frame '+m[2]+({已拍摄:' exposed',已就位:' ready'}[m[3]]||''),
    m[2]+'枚目'+({放大:'を拡大',保存:'を保存'}[m[1]]||'')+({已拍摄:'を撮影',已就位:'にセット'}[m[3]]||''))
 }
 if(m=key.match(/^(.+) 第 (\d+) 格$/))return line(m[1])+' · '+line('第 '+m[2]+' 格')
 if(m=key.match(/^(点测光|平均测光|环境光) EV (\S+)$/))return line(m[1])+' EV '+m[2]
 if(m=key.match(/^(点测光|平均测光|环境光) EV (\S+) (.*)$/))return line(m[1])+' EV '+m[2]+' '+line(m[3])
 if(m=key.match(/^建议按住 (.+) 秒$/))return choose('Hold for '+m[1]+' s',m[1]+' 秒が目安')
 if(m=key.match(/^建议 (.+)$/))return choose('Try  ','目安  ')+m[1]
 if(m=key.match(/^(接近标准|按 1 秒预览|欠曝|过曝) (.+)$/))return line(m[1])+'  '+m[2]
 if(m=key.match(/^(估算补偿|皮腔补偿|已含皮腔) (.*)$/))return choose('Bellows ','蛇腹 ')+m[2]
 if(m=key.match(/^(.+) mm 镜组已锁紧$/))return m[1]+choose(' mm pair locked',' mm 固定済み')
 if(m=key.match(/^B 门曝光 (.+)$/))return 'B · '+m[1]
 if(m=key.match(/^已装上 (\d+) mm 整组镜头，请扣紧固定卡$/))return m[1]+choose(' mm fitted. Secure the catch.',' mm を装着。金具を留めます')
 if(m=key.match(/^(.+?) (皮腔补偿 .+|X 同步|长曝按线性估算)$/))return line(m[1])+'  '+line(m[2])
 return key
}
export function tr(raw){
 if(lang==='zh'||!raw||!han.test(raw))return raw
 const clean=raw.trim(),key=clean.replace(/\s+/g,' ')
 if(dictionary.has(key))return raw.replace(clean,()=>dictionary.get(key)[lang])
 const parts=clean.split(/\s*·\s*/)
 const result=parts.length>1&&!key.startsWith('C3 原版手册')&&!key.startsWith('原版手册')?
   parts.map(line).join(' · '):line(clean)
 return raw.replace(clean,()=>result)
}

// Content in the model layer, stored rolls and shutter messages stays in its
// source language. Localize only text and accessible names at the boundary.
// Never replace controls or canvases. The focused field, scroll and exposure
// state all survive a language change, including when a lesson is running.
export function languages(){
 const picker=document.querySelector('#languageSelect')
 const labels={zh:'简中',en:'EN',ja:'日本語'}
 const url=new URL(location.href)
 const pref='mamiya.c3.language'
 let saved
 try{saved=localStorage.getItem(pref)}catch{}
 const resolve=value=>String(value||'').split('-')[0].toLowerCase()
 const valid=key=>Object.hasOwn(labels,key)
 const choices=[url.searchParams.get('lang'),saved,navigator.language].map(resolve)
 const help=document.querySelector('#guide')
 const walker=document.createTreeWalker(help,NodeFilter.SHOW_TEXT)
 let i=0,node
 while(node=walker.nextNode()){
   if(node.parentElement.closest('h2')||!han.test(node.data))continue
   if(tips[i])add(node.data,...tips[i++])
 }
 const registry=new WeakMap()
 const attrs=['aria-label','title','alt','label','content']
 function localize(el,key){
   const text=key==='#text'
   const value=text?el.data:el.getAttribute(key)
   if(!value)return
   let record=registry.get(el)
   const last=record?.[key]
   const source=last?.output===value?last.source:value
   if(!han.test(source)){
     if(last)delete record[key]
     return
   }
   const output=tr(source)
   if(!record){record={};registry.set(el,record)}
   record[key]={source,output}
   if(value===output)return
   if(text)el.data=output
   else el.setAttribute(key,output)
 }
 function subtree(el){
   if(el.nodeType===3){localize(el,'#text');return}
   if(el.nodeType!==1||/^(SCRIPT|STYLE|SVG)$/i.test(el.tagName)||el.id==='language')return
   for(const key of attrs)if(el.hasAttribute(key))localize(el,key)
   for(const child of el.childNodes)subtree(child)
 }
 const cfg={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs}
 const observe=()=>observer.observe(document.documentElement,cfg)
 const observer=new MutationObserver(records=>{
   if(lang==='zh')return
   observer.disconnect()
   for(const item of records){
     if(item.type==='attributes')localize(item.target,item.attributeName)
     else if(item.type==='characterData')localize(item.target,'#text')
     else for(const child of item.addedNodes)subtree(child)
   }
   observe()
 })
 function set(key,remember=false){
   observer.disconnect()
   lang=valid(key)?key:'en'
   document.documentElement.lang=lang==='zh'?'zh-CN':lang
   const cameraLink=document.getElementById('mobileEntry')
   if(cameraLink)cameraLink.href='./mobile/?lang='+lang
   picker.value=lang
   document.querySelector('#language span').textContent=labels[lang]
   if(remember){
     try{localStorage.setItem(pref,lang)}catch{}
     const link=new URL(location.href)
     link.searchParams.set('lang',lang)
     try{history.replaceState(history.state,'',link)}catch{}
   }
   subtree(document.documentElement)
   if(lang!=='zh')observe()
 }
 picker.onchange=()=>set(picker.value,true)
 set(choices.find(valid))
 window.addEventListener('popstate',()=>{
   const key=resolve(new URL(location.href).searchParams.get('lang'))
   if(valid(key))set(key)
 })
}
