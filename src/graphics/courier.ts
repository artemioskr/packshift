import * as T from 'three'
import { C, PI, TAU, ball, batch, box, cyl, group, lathe, lit, mesh, part, recycle, shadow, surface, texture, torus, tube, wedge } from './shapes'
import type { Parent } from './shapes'
import { PLAYER_COLORS, clamp, distance } from '../game/levels'
import type { Player } from '../game/world'
import { makeItem } from './items'

const skin=[0xffb680,0xbc714f,0xf5ab77,0x985e45]
const hair=[0x532e29,0x241d2c,0x843832,0x312332]
const cloth=[0x2362ba,0x174388,0x563998,0x20746b]
const helmet=[0xffb007,0x2d99fa,0xf63761,0x25cf7a]

function helmetModel(parent:Parent,slot:number) {
  const g=group(parent,0,.033,0)
  const gold=helmet[slot], edge=PLAYER_COLORS[slot]
  // Smooth dome and separate curved brim, with a raised ridge.
  const dome=lathe(g,[[.02,.08],[.642,.08],[.696,.125],[.695,.212],[.672,.327],[.612,.466],[.52,.572],[.408,.641],[.291,.68],[.164,.71],[0,.724]],gold,0,0,-.038,32)
  dome.scale.z=1.023
  const rim=lathe(g,[[0,.087],[.694,.087],[.754,.109],[.754,.172],[.722,.191],[0,.193]],edge,0,0,0,36)
  rim.scale.z=1.047
  const brim=ball(g,.681,.075,.492,edge,0,.108,.342,28)
  brim.rotation.x=.056
  const ridge=tube(g,[[0,.205,-.738],[0,.512,-.596],[0,.708,-.309],[0,.737,.014],[0,.663,.31],[0,.49,.547],[0,.192,.655]],.072,edge,22)
  ridge.scale.x=1.54
  for(const s of [-1,1]) {
    const support=group(g,s*.388,0,-.064)
    support.rotation.z=-s*.12
    tube(support,[[0,.252,-.531],[0,.481,-.396],[0,.622,-.129],[0,.605,.083],[0,.481,.344],[0,.24,.509]],.039,edge,14)
    box(g,.142,.137,.187,gold,s*.673,.226,.069,.042)
    for(let i=0;i<3;i++) box(g,.033,.059,.089,0x9d5424,s*(.659-i*.015),.227,-.174-i*.118,.012)
  }
  const sticker=group(g,0,.338,.64)
  sticker.rotation.x=-.48
  box(sticker,.467,.274,.072,C.ink,0,0,0,.068,2)
  for(const x of [-.105,.036]) {
    const tip=wedge(sticker,[[-.062,-.074],[.01,-.074],[.094,.0],[.01,.074],[-.062,.074],[.023,.0]],.016,0xfffcf1,.001)
    tip.position.set(x,0,.042)
  }
}
function headModel(parent:Parent,slot:number) {
  const g=group(parent)
  ball(g,.596,.571,.559,hair[slot],0,-.06,-.071,26)
  ball(g,.564,.513,.52,skin[slot],0,-.116,.086,26)
  for(const s of [-1,1]){
    ball(g,.12,.157,.111,skin[slot],.546*s,-.183,.044)
    ball(g,.096,.073,.041,slot===1||slot===3?0xab4935:0xf78065,.32*s,-.287,.477)
    const lock=ball(g,.087,.215,.149,hair[slot],.497*s,-.009,.225)
    lock.rotation.z=s*.19
    const eyebrow=ball(g,.091,.029,.035,hair[slot],s*.225,.015,.554)
    eyebrow.rotation.z=s*-.085
    for(let i=0;i<3;i++) ball(g,.112,.129,.114,hair[slot],s*(.406-i*.143),-.318,-.358-i*.073,12)
  }
  ball(g,.079,.068,.071,slot%2?0xb96544:0xfe9961,0,-.242,.587)
  tube(g,[[-.119,-.332,.541],[-.063,-.375,.535],[0,-.381,.536],[.071,-.369,.533],[.115,-.327,.541]],.021,0x602932,9)
  helmetModel(g,slot)
  batch(g)
  const eyes=group(parent,0,-.137,0)
  for(const s of [-1,1]){
    ball(eyes,.082,.114,.064,0x211c29,s*.219,0,.555,18)
    ball(eyes,.024,.032,.018,lit(0xffffff),s*.219-.023,.044,.611,9)
  }
  batch(eyes)
  return eyes
}
function bodyModel(parent:Parent,slot:number) {
  const g=group(parent)
  const suit=cloth[slot]
  box(g,.794,.798,.586,suit,0,.222,0,.235,3)
  box(g,.808,.165,.594,C.ink,0,-.025,0,.065)
  box(g,.204,.128,.045,C.gold,0,-.026,.304,.019)
  for(const s of [-1,1]) {
    const stripe=box(g,.149,.529,.651,helmet[slot],.241*s,.347,0,.06,2)
    stripe.rotation.z=-s*.18
    box(g,.154,.073,.662,C.chalk,.228*s,.288,0,.015)
    ball(g,.042,.042,.022,0xd78e33,.262*s,.455,.338,10)
  }
  box(g,.267,.218,.048,0x214578,0,.235,.293,.037)
  box(g,.256,.04,.055,0x5386d3,0,.327,.296,.009)
  box(g,.482,.389,.205,0x243b62,0,.285,-.354,.081)
  box(g,.364,.051,.23,PLAYER_COLORS[slot],0,.328,-.359,.013)
  batch(g)
}
function armModel(parent:Parent,side:number,slot:number) {
  const g=group(parent,.408*side,.486,.015)
  cyl(g,.162,.384,cloth[slot],0,-.138,0,.165)
  ball(g,.167,.164,.161,cloth[slot],0,.046,0)
  cyl(g,.182,.113,helmet[slot],0,-.289,0,.176)
  cyl(g,.174,.075,0x243249,0,-.373,0,.174)
  ball(g,.18,.208,.184,0xfff3d9,0,-.52,0)
  ball(g,.086,.092,.098,C.chalk,-side*.104,-.46,.113)
  batch(g)
  return g
}
function bootModel(parent:Parent,side:number,slot:number) {
  const g=group(parent,.216*side,0,0)
  cyl(g,.171,.312,cloth[slot],0,-.121,0,.177)
  box(g,.367,.284,.522,0x402c30,0,-.35,.063,.104,2)
  box(g,.391,.122,.56,0x1c2639,0,-.466,.064,.05,2)
  box(g,.323,.064,.104,0xa85321,0,-.248,.215,.021)
  batch(g)
  return g
}
export class Courier {
  root:T.Group
  body:T.Group
  torso:T.Group
  head:T.Group
  eyes:T.Group
  legs:T.Group[]
  arms:T.Group[]
  ring:T.Mesh
  shade:T.Mesh
  load:T.Group
  item?:T.Group
  key=''
  walk=0
  stride=0
  last:{x:number;z:number}
  direction=0
  private lastChange=-1
  private duration=.105
  private from=new T.Vector3()
  color:number
  blinkTime=0
  constructor(parent:Parent,p:Player) {
    this.color=p.color
    const slot=p.color
    this.root=group(parent,p.x,0,p.z)
    this.last={x:p.x,z:p.z}
    this.shade=shadow(this.root,0,.016,2.14,1.53,.042,.68,true)
    const ring=group(this.root,0,.058,0)
    this.ring=mesh(ring,new T.RingGeometry(.844,.932,48),lit(PLAYER_COLORS[slot]))
    this.ring.rotation.x=-PI/2
    const inner=mesh(ring,new T.RingGeometry(.786,.818,48),lit(0xfffbea))
    inner.rotation.x=-PI/2
    const body=this.body=group(this.root)
    const torso=this.torso=group(body,0,.518,0)
    bodyModel(torso,slot)
    this.arms=[armModel(torso,-1,slot),armModel(torso,1,slot)]
    this.legs=[bootModel(body,-1,slot),bootModel(body,1,slot)]
    this.head=group(torso,0,1.046,.048)
    this.head.rotation.x=-.47
    this.eyes=headModel(this.head,slot)
    this.load=group(torso,0,.461,.776)
  }

  update(p:Player,t:number,dt:number,ready:boolean,me:boolean) {
    const dist=distance(p,this.last), moving=dist>.004&&!ready
    this.last.x=p.x;this.last.z=p.z
    const pos=this.root.position
    if(me||ready||!dt||dist>4.25) {
      pos.set(p.x,0,p.z)
      this.lastChange=-1
    } else {
      if(moving) {
        // Blend remote poses over the measured time between snapshots. A
        // new snapshot always starts at the currently visible position.
        const spacing=t-this.lastChange
        this.duration=this.lastChange<0||spacing>.42?.108:clamp(spacing*.9,.066,.235)
        this.from.copy(pos)
        this.lastChange=t
      }
      if(this.lastChange>=0) {
        const k=clamp((t-this.lastChange+dt)/this.duration,0,1)
        const alpha=k*(1.16-.16*k)
        pos.set(this.from.x+(p.x-this.from.x)*alpha,0,this.from.z+(p.z-this.from.z)*alpha)
      } else pos.set(p.x,0,p.z)
    }
    const speed=moving||(!me&&distance({x:this.root.position.x,z:this.root.position.z},p)>.063)?1:0
    this.stride+=(speed-this.stride)*(1-Math.exp(-16*dt))
    const run=this.stride
    this.walk+=dt*(p.dashLeft>0?25:15)*run
    const swing=Math.sin(this.walk)*run, bounce=Math.abs(Math.cos(this.walk))*run
    const idle=Math.sin(t*3.09+this.color*1.14)
    const target=ready?.114*Math.sin(t*.8+this.color):p.angle
    const diff=Math.atan2(Math.sin(target-this.direction),Math.cos(target-this.direction))
    this.direction+=diff*(1-Math.exp(-dt*20))
    this.body.rotation.y=this.direction
    this.body.position.y=.515+bounce*.126+(p.dashLeft>0?.096:0)
    this.torso.position.y=.013*idle
    this.torso.rotation.z=-swing*.089
    this.torso.rotation.x=run*.136+(p.dashLeft>0?.29:0)
    this.head.rotation.x=-.483+.03*idle-.027*bounce
    this.head.rotation.y=ready?.157*Math.sin(t*.94):-.085*swing
    this.head.rotation.z=.031*idle+swing*.096
    this.eyes.scale.y=1-.96*Math.max(0,1-Math.abs(((t+this.color*.74)%3.78)-3.4)/.09)
    this.ring.parent!.scale.setScalar(1+idle*.018)
    this.shade.scale.y=1.5-.11*bounce
    const key=p.hand?JSON.stringify(p.hand):''
    if(key!==this.key) {
      this.key=key
      if(this.item) recycle(this.item)
      this.item=p.hand?makeItem(this.load,p.hand,.852):undefined
    }
    this.load.position.y=.292+.039*idle+.054*bounce
    for(let i=0;i<2;i++) {
      const s=i===0?-1:1
      this.legs[i].rotation.x=-s*swing*.74
      this.arms[i].rotation.x=p.hand?-1.38:s*swing*.768-.101+.064*idle
      this.arms[i].rotation.z=p.hand?s*.042:s*(.217+.065*idle)
    }
  }
  dispose(){recycle(this.root)}
}
