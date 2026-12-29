// Audible pawl contacts per revolution in the sound design. Count from the
// absolute stroke position so stopping or splitting a gesture adds no clicks.
export function pawlIndex(phase,radians){
  return Math.floor(phase*radians*27/(2*Math.PI)+.7)
}

// Map the post-action C3 state, not button labels, to the mechanical movement.
// A denied action must never get here. All start times are relative to motion.
export function cueFor(action,s){
  switch(action){
    case 'fire': case 'trip':
      if(s.speed==='B')return 'release'
      return [1,2,4,8,15].includes(s.speed)?'fire'+s.speed:'fire'
    case 'advance':
      return ['fold','handle',s.frame===1||s.frame===13?'tail':'wind','reverse'][s.crank]
    case 'frame':return s.frame===13?'tail':'frame'
    case 'hood':return s.hood?'hood':'fold-hood'
    case 'latch':case 'door':return s.doorOpen?'open':s.needsLock?'door':'latch'
    case 'unload':case 'insertRoll':return 'spool'
    case 'thread':return 'paper'
    case 'reload':case 'newRoll':return 'load'
    case 'lens':return 'detent'
    case 'swap':return 'seat'
    case 'cap':case 'toggleCable':case 'toggleFlash':case 'safety':case 'catch':return 'clip'
    case 'mx':case 'redWindow':case 'multi':case 'asa':return 'latch'
    case 'sports':return 'magnifier'
    case 'close':case 'focus':case 'speed':case 'aperture':case 'cock':
    case 'magnifier':case 'transfer':case 'align':case 'unlock':case 'lift':
    case 'detent':return action
  }
}
