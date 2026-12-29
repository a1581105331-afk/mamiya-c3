// Display transforms are independent of the physical camera state. Hide the
// two accessory leads while the shared standard and back are separated.
export function assemblyView(model){
  const find=name=>model.body.getObjectByName(name)
  const hinge=find('Hinged 120 back').parent
  const layers=[
    [hinge,'z',83],
    [model.pair,'z',98],
    [find('Focus wheel right'),'z',29],
    [find('Focus wheel left'),'z',29]
  ]
  const hide=['Cold shoe flash','Sync cable','PC terminal plug','Remote cable','Tapered release coupling'].map(find).filter(Boolean)
  const restore=[]
  let amount=0
  return {
    get amount(){return amount},
    pose(target,dt){
      const prev=amount
      amount+=Math.sign(target-amount)*Math.min(Math.abs(target-amount),dt*1.14)
      const t=amount*amount*(3-2*amount)
      if(t>0){
        // Set the journals clear of both eyes before the exploded
        // diagram translates the closed back along its display axis.
        const ease=(a,b)=>{const q=Math.max(0,Math.min(1,(amount-a)/(b-a)));return q*q*(3-2*q)}
        model.backMount.pins(ease(0,.115),ease(.115,.227))
        restore.push(()=>model.backMount.pins())
        model.fixture.pose(amount)
        restore.push(()=>model.fixture.pose(0))
        for(const [node,key,d] of layers){
          const saved=node.position[key]
          restore.push(()=>node.position[key]=saved)
          node.position[key]=saved+d*(node===hinge?ease(.227,1):t)
        }
        for(const o of hide)if(o.visible){o.visible=false;restore.push(()=>o.visible=true)}
      }
      return prev!==amount
    },
    reset(){while(restore.length)restore.pop()()}
  }
}

export function photoStudio(stage,renderer,repaint,holdCamera){
  const $=s=>document.querySelector(s)
  const modes=['black','white','film']
  const menu=$('#lighting'),slider=$('#lamp'),position=$('#lampPosition')
  const buttons=menu.querySelectorAll('button[data-studio]')
  let mode=0,phase=-.33,pass=0,manual=false
  function readout(){
    const n=Math.round(100*Math.sin(phase))
    const label=n===0?'居中':(n<0?'左 ':'右 ')+Math.abs(n)+'%'
    if(slider.valueAsNumber!==n)slider.value=String(n)
    if(slider.getAttribute('aria-valuetext')!==label)slider.setAttribute('aria-valuetext',label)
    const caption=mode===2?label:'拖动调节'
    if(position.textContent!==caption)position.textContent=caption
  }
  function toggle(on){
    $('#light').setAttribute('aria-expanded',on)
    menu.hidden=!on
    if(on)readout()
  }
  function set(key,fixed=false){
    mode=Math.max(0,modes.indexOf(key))
    manual=fixed
    pass=mode===2&&!manual?8:0
    document.body.dataset.studio=modes[mode]
    for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.studio===modes[mode])
    if(!manual)toggle(false)
    readout()
    renderer.shadowMap.needsUpdate=true
    stage.userData.shadowKey=null
    repaint()
  }
  $('#light').onclick=()=>toggle(menu.hidden)
  for(const b of buttons)b.onclick=()=>set(b.dataset.studio)
  // Move the existing strip along its studio rail. This changes the
  // emitter and its blocker projection, keeping the camera in place.
  function aim(value){
    phase=Math.asin(Math.max(-1,Math.min(1,value/100)))
    if(!manual)set('film',true)
    else{readout();repaint()}
  }
  slider.oninput=()=>{holdCamera();aim(slider.valueAsNumber)}
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('#light'))toggle(false)})
  document.addEventListener('keydown',e=>{
    if(!menu.hidden&&e.key==='Escape'){toggle(false);$('#light').focus({preventScroll:true})}
  })
  const params=new URLSearchParams(location.search)
  if(params.get('light')==='film'&&/^-?\d{1,3}$/.test(params.get('lamp')))aim(Number(params.get('lamp')))
  else set(params.get('light'))
  return (dt,enabled,moving)=>{
    const dynamic=enabled&&!manual&&(moving||pass>0)
    pass=moving?0:Math.max(0,pass-dt)
    if(mode===2&&dynamic){
      phase=(phase+.61*dt)%(Math.PI*2)
      if(!menu.hidden)readout()
    }
    const f=mode===2?Math.sin(phase):0
    stage.userData.illuminate(mode,f)
    return mode===2&&dynamic
  }
}
