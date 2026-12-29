// Classic async script. Start the first subject in parallel with WebGL code.
// Do not request an exhibition image when opening the finder directly.
{
 const opening=document.getElementById('opening')
 if(opening){
   const img=opening.querySelector('img')
   let saved
   try{saved=localStorage.getItem('mamiya.c3.language')}catch{}
   const lang=[new URL(location.href).searchParams.get('lang'),saved,navigator.language]
     .map(key=>String(key||'').toLowerCase().split('-')[0])
     .find(key=>['zh','en','ja'].includes(key))||'en'
   const copy={
     zh:['正在加载 3D 相机','正在读取模型','正在准备取景器'],
     en:['Loading 3D camera','Reading the model','Preparing the finder'],
     ja:['3D カメラを読み込み中','モデルを読み込み中','ファインダーを準備中']
   }[lang]
   if(!opening.dataset.stage){
     opening.querySelector('b').textContent=copy[0]
     opening.querySelector('#stageText').textContent=copy[1]
   }
   const key=location.hash.slice(1)
   if(key==='e100'||key==='still'||key==='finder'){
     opening.classList.add('finderBoot')
     opening.querySelector('b').textContent=copy[2]
     const asset=document.currentScript.dataset[key]
     if(asset){
       const pre=document.createElement('link')
       pre.rel='preload'
       pre.as='image'
       pre.href=asset
       document.head.append(pre)
     }
   }else img.src=img.dataset.source
 }
}
