import { LEVELS, REACH, clamp, distance, rectDistance } from './levels'
import type { Point } from './levels'
import { findPath, beltSpeed } from './motion'
import { nearby, stationById } from './world'
import type { Session } from './session'
import type { Stage } from '../graphics/view'

const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'])
export class Controls {
  keys=new Set<string>()
  path:Point[]=[]
  dest=''
  private pointer=-1
  private stick={x:0,z:0}
  private reroute=0
  private jam=0
  private pingAt=-1000
  private press?:{pointer:number;timer:number;act:()=>void}
  private cancelPress() {
    if(this.press)clearTimeout(this.press.timer)
    this.press=undefined
  }
  walking=false
  blocked=()=>false
  openMenu=()=>{}
  help=()=>{}
  mute=()=>{}
  fullscreen=()=>{}
  dashSound=()=>{}
  constructor(public session:Session,public stage:Stage) {
    const canvas=stage.canvas
    window.addEventListener('keydown',e=>this.keyDown(e))
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.stop())
    canvas.addEventListener('pointermove',e=>{
      if(this.blocked()||e.pointerType==='touch') return
      stage.hover=stage.pick(e.clientX,e.clientY,session.world)||''
      canvas.style.cursor=stage.hover?'pointer':'default'
    })
    canvas.addEventListener('pointerleave',()=>{stage.hover=''})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('pointerdown',e=>{
      if(this.blocked()) return
      const x=e.clientX,y=e.clientY
      if(e.button===2){e.preventDefault();this.ping(stage.unproject(x,y));return}
      if(e.button!==0) return
      const pt=stage.unproject(x,y)
      const id=stage.pick(x,y,session.world)
      if(!id&&(Math.abs(pt.x)>11.25||Math.abs(pt.z)>5.89)) return
      canvas.focus({preventScroll:true})
      const act=()=>{if(id)this.go(id);else this.goTo(pt)}
      if(e.pointerType==='touch'&&session.online&&session.world.mode==='playing') {
        this.cancelPress()
        canvas.setPointerCapture(e.pointerId)
        const timer=window.setTimeout(()=>{
          this.press=undefined
          this.ping(stationById(session.world,id||'')||pt)
        },455)
        this.press={pointer:e.pointerId,timer,act}
      } else act()
      stage.hover=''
    })
    canvas.addEventListener('pointerup',e=>{
      if(this.press?.pointer!==e.pointerId)return
      const {act}=this.press
      this.cancelPress()
      if(!this.blocked())act()
    })
    canvas.addEventListener('pointercancel',e=>{if(this.press?.pointer===e.pointerId)this.cancelPress()})
  }
  bindStick(base:HTMLElement) {
    const nub=base.firstElementChild as HTMLElement
    const update=(e:PointerEvent)=>{
      if(e.pointerId!==this.pointer) return
      const r=base.getBoundingClientRect()
      const x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
      const radius=r.width*.329,d=Math.max(distance({x,z},{x:0,z:0}),radius)
      this.stick={x:x/d,z:z/d}
      nub.style.transform='translate('+x/d*radius+'px,'+z/d*radius+'px)'
      if(Math.hypot(x,z)>6) this.cancelRoute()
    }
    base.addEventListener('pointerdown',e=>{
      if(this.pointer!==-1) return
      e.preventDefault()
      this.pointer=e.pointerId
      base.setPointerCapture(e.pointerId)
      update(e)
    })
    base.addEventListener('pointermove',update)
    const release=(e:PointerEvent)=>{
      if(this.pointer!==e.pointerId) return
      this.pointer=-1
      this.stick={x:0,z:0}
      nub.style.transform=''
    }
    for(const ev of ['pointerup','pointercancel','lostpointercapture']) base.addEventListener(ev,release as EventListener)
  }
  keyDown(e:KeyboardEvent) {
    const k=e.code
    if(e.ctrlKey||e.altKey||e.metaKey) return
    if(k==='Escape'&&!e.repeat){ e.preventDefault();this.openMenu();return }
    if(this.blocked()||e.target instanceof HTMLInputElement) return
    if((e.target instanceof HTMLButtonElement)&&(k==='Space'||k==='Enter')) return
    if(movement.has(k)){
      e.preventDefault()
      if(!this.ensurePlaying()) return
      this.keys.add(k);this.cancelRoute();return
    }
    if(e.repeat) return
    if(k==='KeyH'||k==='F1'){e.preventDefault();this.help();return}
    if(k==='KeyM'){this.mute();return}
    if(k==='KeyF'){this.fullscreen();return}
    if(k==='Escape'||k==='KeyP'){this.openMenu();return}
    if(this.session.world.mode==='ready'&&(k==='Enter'||k==='Space'||k==='KeyE')){
      e.preventDefault();this.ensurePlaying();return
    }
    if(this.session.world.mode!=='playing')return
    if(k==='KeyE'||k==='Space'||k==='Enter'){e.preventDefault();this.action()}
    if(k==='KeyQ'||k==='KeyX') this.drop()
    if(k==='ShiftLeft'||k==='ShiftRight') this.dash()
    if(k==='KeyR') this.ping(this.session.player)
  }
  ensurePlaying() {
    const s=this.session
    if(s.world.mode==='ready'){
      if(!s.host) {s.onNotice('Ждём начала смены от ведущего');return false}
      s.input({type:'start'})
    }
    return s.world.mode==='playing'
  }
  cancelRoute(){
    this.dest=''
    this.path=[]
    this.jam=0
    this.reroute=0
  }
  stop() {
    this.cancelPress()
    this.keys.clear()
    this.stick.x=this.stick.z=0
    this.walking=false
    this.cancelRoute()
  }
  action() {
    if(this.blocked()||!this.ensurePlaying()) return
    const target=nearby(this.session.world,this.session.player)
    this.cancelRoute()
    this.session.input({type:'act',target:target?.id})
  }
  drop(){
    if(this.blocked()||!this.ensurePlaying())return
    this.cancelRoute()
    this.session.input({type:'drop'})
  }
  dash(){
    if(this.blocked()||!this.ensurePlaying()||this.session.player.dashCooldown>0) return
    const {x,z}=this.axis()
    if(x||z) this.session.input({type:'move',x,z,dt:.0001,auto:false})
    this.session.input({type:'dash'})
    this.dashSound()
  }
  ping(pt:Point) {
    if(this.blocked()||this.session.world.mode!=='playing') return
    if(performance.now()-this.pingAt<520)return
    this.pingAt=performance.now()
    this.session.input({type:'ping',x:pt.x,z:pt.z})
  }
  go(target:string) {
    if(this.blocked()||!this.ensurePlaying()) return
    const {world:w,player:p}=this.session
    const s=stationById(w,target)
    const d=w.drops.find(d=>d.id===target)
    if(!s&&!d) return
    this.cancelRoute()
    this.dest=target
    this.path=findPath(LEVELS[w.level],p,(s||d)!,s)
    this.stage.clickMark(this.path.at(-1)||s||d!)
    this.atTarget()
  }
  goTo(pt:Point) {
    if(!this.ensurePlaying()) return
    this.cancelRoute()
    const {world:w,player:p}=this.session
    this.path=findPath(LEVELS[w.level],p,pt)
    this.stage.clickMark(this.path.at(-1)||pt)
  }
  private atTarget() {
    const {world:w,player:p}=this.session
    if(!this.dest) return false
    const s=stationById(w,this.dest)
    const drop=w.drops.find(d=>d.id===this.dest)
    if(!s&&!drop){this.cancelRoute();return false}
    const d=s?rectDistance(p,s):distance(p,drop!)
    if(d>.966&&(d>REACH||this.path.length)) return false
    if(s?.kind==='pack'&&w.benches[s.slot].done>w.time&&!p.hand) {this.path=[];return true}
    const id=this.dest
    this.cancelRoute()
    this.session.input({type:'act',target:id})
    return true
  }
  private axis() {
    const down=(a:string,b:string)=>Number(this.keys.has(a)||this.keys.has(b))
    const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),z=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
    return x||z?{x,z}:this.stick
  }
  step(dt:number) {
    const s=this.session,p=s.player,w=s.world
    this.walking=false
    if(this.blocked()||w.mode!=='playing'||s.status==='retrying') return
    if(this.atTarget()) return
    const level=LEVELS[w.level]
    let {x,z}=this.axis()
    const auto=this.path.length>0&&Math.hypot(x,z)<.06
    if(auto) {
      while(this.path.length&&distance(p,this.path[0])<.098) this.path.shift()
      const next=this.path[0]
      if(!next){this.atTarget();return}
      const d=distance(p,next)
      x=(next.x-p.x)/d;z=(next.z-p.z)/d
      if(d<dt*8.2) dt=Math.min(dt,d/(5.2+Math.abs(beltSpeed(level,p))))
    }
    if(Math.hypot(x,z)<.06) {x=0;z=0}
    const old={x:p.x,z:p.z}
    if(x||z||p.dashCooldown>0||beltSpeed(level,p)) s.input({type:'move',x,z,dt,auto})
    this.walking=distance(old,p)>.002&&(auto||!!x||!!z)
    if(auto&&!this.walking) this.jam+=dt
    else this.jam=0
    if(this.jam>.25&&this.dest&&this.reroute<2) {
      const n=this.reroute
      this.go(this.dest)
      this.reroute=n+1
    } else if(this.jam>.5) this.cancelRoute()
    this.atTarget()
  }
}
