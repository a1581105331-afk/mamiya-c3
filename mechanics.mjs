// C3 Professional User's Manual, printed pp. 5–10, 13 and 17.
// https://www.cameramanuals.org/mamiya_pdf/mamiya_c3.pdf
export const asaValues=Object.freeze([25,50,100,200,400,800])
export const speeds = Object.freeze(['B', 1, 2, 4, 8, 15, 30, 60, 125, 250, 500])

export function stops(lens) {
  return [lens === 105 ? 3.5 : 2.8, 4, 5.6, 8, 11, 16, 22, 32]
}

const ok = message => ({ ok: true, message })
const blocked = message => ({ ok: false, message })

export class CameraC3 {
  // Frame 0 is aligned backing paper, 13 is a fully wound roll.
  frame = 0
  mode = 'roll'
  locked = false  // Body release pressed on this frame, even if no exposure.
  exposures = 0
  hood = false
  magnified = false
  focus = 0
  unlocked = false  // Lens change enabled, light baffle closed.

  safety = false    // Button 23 has been pushed towards the lens.
  catchOpen = false // Spring catch 24 is swung clear.
  detached = false  // Both cells and their common shutter board are out.
  cap = false
  asa = 100
  lens = 80
  aperture = 5.6
  speed = 125
  cocked = false
  #spare = { lens: 105, aperture: 5.6, speed: 125, cocked: false, cap: false, mx: 'X' }

  crank = 0 // folded, unfolded, at forward stop, returned
  sport = false
  cable = false
  flash = false
  mx = 'X'
  redWindow = false
  latchUnlocked = false
  doorOpen = false
  loaded = true
  // -1 = exposed roll still on the upper shaft. Removing it reveals
  // the same empty supply spool used at the beginning of the tutorial.
  filmStep = 4
  needsLock = false

  get handleLabel() {
    if(this.crank)return ['','顺转过片','逆转复位','折回摇柄'][this.crank]
    return this.frame===13?'换新卷':this.frame===12&&this.locked?'展开收卷':'展开摇柄'
  }
  get backAction(){
    if(!this.doorOpen)return 'latch'
    if(this.filmStep===-1)return 'unload'
    if(this.loaded)return 'door'
    return this.mode==='roll'?['transfer','insertRoll','thread','align'][this.filmStep]:'multi'
  }
  get backLabel(){
    if(this.needsLock)return '锁紧后盖'
    if(!this.doorOpen)return this.latchUnlocked?'右推开盖':'转正红点'
    if(this.filmStep===-1)return '取出上仓成卷'
    if(this.loaded)return '合上后盖'
    return this.mode==='roll'?['空轴移上仓','下仓装新卷','穿入背纸','摇至红点'][this.filmStep]:'切至 ROLL FILM'
  }

  act(action, value) {
    const closing=this.crank===1&&this.loaded&&this.latchUnlocked&&this.frame===0&&
      (action==='door'||action==='latch')
    if(this.crank && !closing && ['fire','trip','latch','door','reload','unlock'].includes(action))return blocked('请先完成摇柄的回转与折叠')
    if((this.doorOpen||this.latchUnlocked)&&['fire','trip','wind','advance'].includes(action))return blocked('请先合上后盖并锁紧')
    if(this.unlocked&&['advance','wind'].includes(action))return blocked('完成换镜并转回 LOCK 后再过片')
    switch (action) {
      case 'asa': {
        this.asa=asaValues[(asaValues.indexOf(this.asa)+1)%asaValues.length]
        return ok('胶片提醒盘 · ASA '+this.asa)
      }
      case 'cap':
        if(this.lens!==80)return blocked('此镜头盖适配 80 mm 镜组')
        this.cap=!this.cap
        return ok(this.cap?'连体镜头盖已盖好，取景和拍摄光路均被遮挡':'已取下连体镜头盖')

      case 'advance':
        if(this.crank===0){
          if(this.frame===13)return blocked('请先取出已收好的胶卷')
          if(this.frame&&!this.locked)return blocked(this.exposures?'先用机身按钮解除过片锁':'本格尚未按机身快门')
          this.crank=1
          return ok('摇柄已翻出，顺时针转到止点')
        }
        if(this.crank===1){
          const r=this.act('wind')
          if(r.ok)this.crank=2
          return r
        }
        if(this.crank===2){this.crank=3;return ok('已逆转到底，将摇柄折回收纳孔')}
        this.crank=0
        return ok(this.frame===13?'已收卷，可打开机背':this.cocked?'摇柄已收好，快门已上弦':'摇柄已收好，向下拨动镜头上弦杆')
      case 'sports':
        this.hood=true
        this.sport=!this.sport
        if(this.sport)this.magnified=true
        return ok(this.sport?'前窗已打开，透过后方小孔取景':'运动取景框已复位')
      case 'toggleCable':
        this.cable=!this.cable
        return ok(this.cable?'机械快门线已旋入上方插座':'快门线已取下')
      case 'toggleFlash':
        if(this.unlocked)return blocked('转回 LOCK 再安装闪光灯')
        this.flash=!this.flash
        return ok(this.flash?'闪光灯已装入冷靴，已接同步线':'闪光灯与同步线已拆下')
      case 'mx':
        this.mx=this.mx==='X'?'M':'X'
        return ok(this.mx==='X'?'X 同步 · 电子闪光灯':'M 同步 · 闪光泡')
      case 'redWindow':
        this.redWindow=!this.redWindow
        return ok(!this.redWindow?'红窗已遮盖':this.frame===13||this.filmStep===-1?'已收卷，背纸已离开片窗':this.loaded?'红窗打开，可检查背纸':'当前片仓为空')
      case 'latch':
        if(this.doorOpen||this.needsLock)return this.act('door')
        if(!this.latchUnlocked){
          this.latchUnlocked=true
          return ok('红点已转正，向右推可开盖并重置计数')
        }
        this.doorOpen=true
        this.filmStep=this.frame===13?-1:0
        this.frame=0;this.locked=false;this.exposures=0;this.loaded=false
        if(this.filmStep===-1)return ok('计数归零，拉出左上锁销，取出上仓成卷')
        return ok('后盖打开，计数归零。模拟卸下原卷，已拍照片保留')
      case 'unload':
        if(!this.doorOpen||this.filmStep!==-1)return blocked('收卷完成后打开后盖，才能取出成卷')
        this.filmStep=0
        return ok('取出上仓成卷，收紧背纸并封好。下仓空轴可移至上仓')
      case 'transfer':
      case 'insertRoll':
      case 'thread':
      case 'align':
        if(!this.doorOpen||this.loaded)return blocked('请先打开后盖')
        if(this.mode!=='roll')return blocked('装片前请切至 ROLL FILM')
        if(action==='align'&&this.unlocked)return blocked('请先将换镜旋钮转回 LOCK')
        if(action!==this.backAction)return blocked('下一步 · '+this.backLabel)
        this.filmStep++
        this.loaded=this.filmStep===4
        // Keep the crank out at the start mark. Its first return stroke
        // follows the stop at frame 1, after closing and locking the back.
        if(this.loaded)this.crank=1
        return ok(['拉出左下锁销，斜提空轴，右端先入上仓','新卷右端先入下仓，复位左下锁销',
          '背纸印字朝外，纸头穿入上仓长槽','顺摇收紧背纸，双头箭头对准红点'][this.filmStep-1])
      case 'door':
        if(!this.doorOpen){
          if(this.latchUnlocked){this.latchUnlocked=false;this.needsLock=false;return ok('已逆时针转动 90° 锁紧')}
          return blocked('先转动上方红点锁钮')
        }
        if(this.filmStep===-1)return blocked('请先取出上仓成卷')
        if(!this.loaded)return blocked('请先装卷并对齐起始标记')
        this.doorOpen=false;this.needsLock=true
        return ok('后盖已合上，请逆时针转动锁钮')

      case 'hood':
        this.hood = !this.hood
        if(!this.hood) this.sport=this.magnified=false
        return ok(this.hood ? '取景罩已展开' : '取景罩已合上')

      case 'magnifier':
        if(!this.hood)return blocked('请先展开取景罩')
        this.magnified = !this.magnified
        return ok(this.magnified ? '已翻起放大镜' : '已收回放大镜')

      case 'reload':
        if(this.doorOpen||this.latchUnlocked)return blocked('请先完成装片并锁紧后盖')
        this.mode = 'roll'
        this.frame = 0
        this.locked = false
        this.exposures = 0
        return ok('新卷已对标，摇柄过片至第 1 格')

      case 'wind': {
        if (this.frame === 13) return blocked('已收卷，请换新卷')
        if (this.frame && !this.locked) {
          return blocked(this.exposures ? '请先按机身按钮解除过片锁' : '请先按机身快门')
        }
        const skipped = this.locked && !this.exposures
        this.frame++
        this.locked = false
        this.exposures = 0
        // The C3 crank drives film transport only.
        const status = this.frame === 13 ? '已收卷' : `第 ${this.frame} 格已就位`
        return ok(skipped ? `上一格未曝光，${status}` : status)
      }

      case 'multi':
        if(this.mode==='roll'&&this.latchUnlocked&&this.crank)return blocked('请先完成装片')
        this.mode = this.mode === 'roll' ? 'multi' : 'roll'
        return ok(this.mode === 'multi' ? '多曝已开启，每次拍摄前需上弦' : '已切回卷片模式')

      case 'cock':
        if (this.cocked) return blocked('镜头快门已上弦')
        this.cocked = true
        return ok(this.locked && !this.exposures && this.mode === 'roll'
          ? '已上弦，可用镜侧释放杆补拍' : '镜头快门已上弦')

      case 'fire':
      case 'trip': {
        if (this.unlocked) return blocked('遮光板已关闭，请转回 LOCK')
        const onFilm = this.frame >= 1 && this.frame <= 12
        const body = action === 'fire'
        if (body && this.mode === 'roll') {
          if (!onFilm) return blocked(this.frame === 0 ? '请先过片至第 1 格' : '已收卷，请换新卷')
          if (this.locked) return blocked(this.exposures ? '该格已曝光，请先过片' : '机身已锁，可上弦后从镜侧补拍')
        }
        // A body press releases the crank independently of the lens shutter.
        // The lens trip bypasses this linkage. Multi bypasses the button lock.
        if (body && onFilm) this.locked = true
        if (!this.cocked) {
          if (body && this.mode === 'roll') {
            return blocked(this.exposures ? '未上弦，原曝光保留，可过片' : '机身已锁，上弦后可从镜侧补拍')
          }
          return blocked('请先给镜头快门上弦')
        }
        this.cocked = false
        if (!onFilm) return ok('快门空放，未记录照片')
        this.exposures++
        const message = this.exposures > 1
          ? `第 ${this.frame} 格已曝光 ${this.exposures} 次`
          : `第 ${this.frame} 格已曝光`
        return { ok: true, message: this.cap?'镜头盖未取，快门已释放，本次没有进光':message, taken: true }
      }

      case 'focus':
        if (!Number.isFinite(value) || value < 0 || value > 1) return blocked('超出调焦范围')
        if (this.unlocked && value !== 0) return blocked('请转回 LOCK 后再调焦')
        this.focus = value
        return ok(value === 0 ? '镜板已收回至无限远' : '已调整焦点')

      case 'aperture':
        if (!stops(this.lens).includes(value)) return blocked('该镜头没有此光圈档位')
        this.aperture = value
        return ok(`光圈 f/${value}`)

      case 'speed':
        if (!speeds.includes(value)) return blocked('没有此快门速度')
        this.speed = value
        if(value==='B')return ok('B 门，按住快门开始曝光，松开结束')
        return ok(value === 1 ? '快门 1 秒' : `快门 1/${value} 秒`)

      case 'unlock':
        if (this.focus !== 0) return blocked('请先调至无限远，收回镜板')
        if(this.flash&&!this.unlocked)return blocked('请先拆下闪光同步线')
        if(this.detached)return blocked('请先装回整组镜头')
        if(this.catchOpen)return blocked('请先扣回固定卡')
        this.unlocked = !this.unlocked
        this.safety=false
        return ok(this.unlocked ? '遮光板已关闭，向前推镜组保险钮' : '镜组已锁紧，保险钮自动复位')

      case 'safety':
        if(!this.unlocked)return blocked('先收回镜板，转至 UNLOCK')
        if(this.safety)return blocked('保险已推开，转回 LOCK 时自动复位')
        this.safety=true
        return ok('保险已推开，下压滚花头并向前摆开固定卡')

      case 'catch':
        if(!this.unlocked)return blocked('请先转至 UNLOCK')
        if(!this.safety)return blocked('请先向前推保险钮')
        if(this.detached)return blocked('请先装回整组镜头')
        this.catchOpen=!this.catchOpen
        return ok(this.catchOpen?'固定卡已摆开，可以取下整组镜头':'固定卡已入槽，请转回 LOCK')

      case 'lift':
        if(!this.catchOpen)return blocked('请先解除保险并摆开固定卡')
        this.detached=!this.detached
        return ok(this.detached?'镜头、快门与镜板已整组取下':'原镜组已放回，扣紧固定卡')

      case 'swap': {
        if(!this.detached)return blocked('请先取下整组镜头')
        const { lens, aperture, speed, cocked, cap, mx } = this
        Object.assign(this, this.#spare)
        this.#spare = { lens, aperture, speed, cocked, cap, mx }
        this.detached=false
        if(this.lens===105&&this.sport)this.sport=this.magnified=false
        return ok(`已装上 ${this.lens} mm 整组镜头，请扣紧固定卡`)
      }

      default:
        return blocked('未知操作')
    }
  }
}
