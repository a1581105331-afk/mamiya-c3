// Only for the isolated WKWebView test target. No media or device access.
void (async()=>{
  const $=id=>document.getElementById(id)
  const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const legacy=!$('loadCount')
  const began=legacy?performance.now():0
  if(legacy)$('model').click()
  let longest=0,n=0,prev=performance.now(),painted=false
  while(performance.now()-began<55000){
    await next()
    const time=performance.now()
    n++
    longest=Math.max(longest,time-prev)
    prev=time
    if($('visualPort').dataset.state==='still')throw Error('3D unavailable')
    if(!$('visualPort').querySelector('img').hidden)continue
    if(legacy){
      const gl=$('visualPort').querySelector('canvas').getContext('webgl2')
      const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)await next()
      gl.deleteSync(sync)
    }
    painted=true
    break
  }
  const ready=performance.now()-began
  if(!painted)throw Error('No frame')
  testReply('done',{legacy,ready,longest,n,stage:testStages,screen:[innerWidth,innerHeight],stalls:window.stalls})
})().catch(e=>testReply('error',String(e)+' '+e.stack))
