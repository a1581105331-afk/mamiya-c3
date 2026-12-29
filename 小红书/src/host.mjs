// Only the documented miniTool bridge is used. No account data or web
// persistence. Unknown versions always keep the in-app proof available.
const bridge=()=>window.xhs?.miniTool
function version(options){
  const raw=String(options?.miniToolEnv?.buildVersion||'')
  return /^[1-9]\d{6,}$/.test(raw)&&Number.isSafeInteger(+raw)?Math.floor(+raw/1000):0
}
let client=0
async function identify(){
  const sdk=bridge()
  client=version(window.xhs?.launchOptions)
  if(!client&&typeof sdk?.getLaunchOptions==='function'){
    try{client=version(await sdk.getLaunchOptions())}catch{}
  }
  return client
}
export function insets(info,width,height){
  const w=Math.max(1,info?.windowWidth||width)
  const h=Math.max(1,info?.windowHeight||height)
  const box=info?.safeArea||{}
  const buttons=info?.menuButtons||{}
  const valid=r=>!!r&&r.width>0&&r.height>0&&r.bottom>0&&r.bottom<h*.5
  const list=valid(buttons.capsule)?[buttons.capsule]:
    [buttons.share,buttons.me,buttons.back].filter(valid)
  const px=(num,scale,limit)=>Math.ceil(Math.max(0,Math.min(limit,(Number(num)||0)*scale)))
  return {
    top:px(Math.max(box.top||0,...list.map(r=>r.bottom)),height/h,height*.46),
    right:px(w-(box.right||w),width/w,width*.25),
    bottom:px(h-(box.bottom||h),height/h,height*.24),
    left:px(Math.max(info?.gestureArea?.right||0,box.left||0),width/w,width*.25)
  }
}
export function observeWindow(refresh){
  const style=document.documentElement.style
  let old='',queued=0,stamp=0,info=window.xhs?.launchOptions?.miniToolEnv?.windowInfo
  function update(){
    const w=innerWidth,h=innerHeight
    const inApp=!!bridge()
    const safe=info?insets(info,w,h):{top:inApp?(h>w?76:43):0,bottom:0,left:0,right:0}
    const key=[w,h,safe.top,safe.bottom,safe.left,safe.right].join('/')
    if(key===old)return
    old=key
    for(const k of ['top','right','bottom','left'])style.setProperty('--'+k,safe[k]+'px')
    style.setProperty('--height',h+'px')
    style.setProperty('--room',Math.max(240,h-safe.top-safe.bottom)+'px')
    refresh()
  }
  async function infoForWindow(){
    const id=++stamp,sdk=bridge()
    if(!client)await identify()
    if(client>=9490&&typeof sdk?.getWindowInfo==='function'){
      try{
        const data=await sdk.getWindowInfo()
        if(id===stamp&&data?.windowWidth&&data.windowHeight){info=data;update()}
      }catch{}
    }
  }
  function queue(){
    if(!queued)queued=requestAnimationFrame(()=>{
      queued=0;update();infoForWindow()
    })
  }
  update()
  queue()
  for(const name of ['resize','orientationchange','pageshow'])window.addEventListener(name,queue)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue()})
}
export async function saveImage(src){
  if(typeof __MOBILE_WEB__!=='undefined'&&__MOBILE_WEB__){
    const link=document.createElement('a')
    if(!('download' in link))return 'pressSave'
    link.href=src
    link.download='Mamiya-C3-E100-'+Date.now()+'.jpg'
    document.body.append(link)
    try{link.click();return 'saved'}catch{return 'pressSave'}
    finally{link.remove()}
  }
  const sdk=bridge()
  if(!client)await identify()
  if(client<9420||typeof sdk?.saveImageToPhotosAlbum!=='function')return 'pressSave'
  try{
    const result=await sdk.saveImageToPhotosAlbum({filePath:src})
    if(result?.errMsg&&!/(:ok|success)$/i.test(result.errMsg))throw result
    return 'saved'
  }catch(error){
    if(+error?.errCode===20001||/deny|denied|auth|permission|拒绝/i.test(error?.errMsg||''))return 'albumDenied'
    return 'saveFailed'
  }
}
