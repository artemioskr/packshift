import * as T from 'three'
import { C,PI,TAU,ball,batch,box,cyl,glow,group,lit,print,rod,recycle,shadow,surface,texture,torus,tube } from './shapes'
import type { Parent } from './shapes'
import { DOCK_W,DOCK_Z,FILLS,FILL_COLORS,IN_X,OUT_X,PACK_TIME,clamp } from '../game/levels'
import type { Level,Station } from '../game/levels'
import { available,byOrder } from '../game/world'
import type { World } from '../game/world'
import { carton,filler,openCarton,parcel,sticker,toy } from './items'
import { lamp,stripe } from './props'

const deskTop=1.008
function conveyor(parent:Parent,w:number,d:number,height:number,color:number,movingFloor=false) {
  const edge=movingFloor?.097:.145
  const g=group(parent)
  box(g,w,height,d,C.ink,0,height*.5,0,movingFloor?.017:.075)
  const lanes=Math.floor(d/.239)
  for(let i=0;i<lanes;i++){
    box(g,w-2*edge,.061,d/lanes-.019,0x35485c,0,height-.007,(i-(lanes-1)/2)*d/lanes,.012)
  }
  for(const s of [-1,1]) {
    const x=(w/2-edge/2)*s
    box(g,edge,.164,d+.031,C.steel,x,height-.044,0,.026)
    box(g,edge*.76,.072,d-.097,color,x,height+.049,0,.014)
    for(let i=0;i<4;i++) box(g,edge+.028,.062,.157,C.ink,x,height+.071,(i-1.5)*(d-.166)/3,.022)
    if(!movingFloor) {
      cyl(g,.123,w-.164,C.chrome,0,height-.153,s*d*.478,.123,14).rotation.z=PI/2
      box(g,w-.074,.154,.087,C.dark,0,height-.294,s*d*.5,.014)
    }
  }
  return g
}
function arrows(parent:Parent,w:number,d:number,lanes:number,y:number,color:string,count:number,reverse=false) {
  const tex=texture('belt'+color,192,160,ctx=>{
    ctx.lineJoin='round'
    ctx.lineCap='round'
    ctx.lineWidth=28
    ctx.strokeStyle=color
    ctx.beginPath();ctx.moveTo(44,55);ctx.lineTo(96,102);ctx.lineTo(148,55);ctx.stroke()
  }).clone()
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(lanes,count)
  tex.needsUpdate=true
  const m=surface(parent,w,d,tex,0,y,0,true)
  if(reverse) m.rotation.z=PI
  m.material.opacity=.8
  m.renderOrder=1
  return tex
}

function dock(parent:Parent,out:boolean) {
  const g=group(parent,out?OUT_X:IN_X,0,DOCK_Z)
  const width=DOCK_W-.062
  const accent=out?0x43cca0:0x36b8f1
  shadow(g,0,.336,width+1.86,3.8,.032,.7)
  const h=.579
  conveyor(g,width,2.638,h,accent)
  for(const s of [-1,1]){
    const x=s*(width/2-.138)
    box(g,.347,.625,.368,C.steel,x,.372,1.21,.059)
    box(g,.257,.117,.287,C.yellow,x,.717,1.213,.031)
    box(g,.187,.134,.036,lit(accent),x,.408,1.404,.015)
    if(!out) box(g,.083,.087,2.346,0x8198a6,s*width/6,.638,.126)
  }
  box(g,width-.669,.159,.05,0x1b2b3c,0,.237,1.368,.018)
  stripe(g,width-.779,.126,0,.239,1.401,false,'#ffb728',16)
  const t=arrows(g,width-.441,2.447,3,.62,out?'#6affe0':'#6dcfff',3.24,out)
  return t
}

function worktop(parent:Parent,s:Station) {
  const g=group(parent,s.x,0,s.z)
  const w=s.w,d=s.d
  shadow(g,.065,.09,w+1.55,d+1.33,.028,.79)
  box(g,w-.156,.16,d-.166,C.ink,0,.122,0,.036)
  box(g,w-.201,.722,d-.231,0x21658b,0,.486,0,.113,2)
  box(g,w-.056,.175,d-.054,0x22334b,0,.786,0,.043,2)
  box(g,w,.203,d,0xf6a428,0,.892,0,.084,2)
  box(g,w-.167,.103,d-.159,0xffcf70,0,.961,0,.051)
  box(g,w-1.301,.044,d-.302,0x2a6471,-.465,1.028,.018,.039)
  for(const sign of [-1,1]) {
    for(const sy of [-1,1]){
      const x=sign*(w/2-.162),z=sy*(d/2-.151)
      box(g,.242,.848,.252,0x254058,x,.443,z,.048)
      box(g,.259,.296,.26,C.gold,x,.416,z,.026)
      box(g,.328,.277,.318,C.ink,x,.93,z,.061)
      cyl(g,.058,.032,0x9dabaf,x,1.08,z,.06,6)
    }
    const b=group(g,sign*.67,.497,d/2-.078)
    box(b,1.229,.412,.092,0x397d9c,0,0,0,.036)
    box(b,.492,.088,.074,C.ink,0,.045,.086,.016)
    box(b,.443,.037,.053,C.chrome,0,.075,.12,.011)
  }
  // Tape reel on a small dispenser, a pair of scissors and kraft tape.
  const control=group(g,1.01,deskTop,.043)
  box(control,.754,.071,1.265,0x334557,0,.052,0,.033)
  box(control,.578,.163,.633,0xd94722,0,.176,-.229,.051)
  for(const s of [-1,1]) box(control,.101,.276,.346,0xff6042,s*.223,.327,-.276,.043)
  const roll=group(control,0,.479,-.281)
  cyl(roll,.277,.372,0xefb06e,0,0,0,.277,24).rotation.z=PI/2
  for(const side of [-1,1]){
    cyl(roll,.153,.046,0xfff8d7,side*.192,0,0).rotation.z=PI/2
    cyl(roll,.083,.067,C.shadow,side*.204,0,0).rotation.z=PI/2
  }
  box(control,.349,.037,.396,0xfbd28c,0,.498,.01,.004).rotation.x=.776
  box(control,.493,.054,.072,C.chrome,0,.366,.172,.011)
  const scissors=group(control,0,.133,.361)
  scissors.rotation.y=.663
  for(const side of [-1,1]){
    torus(scissors,.099,.037,0xff4738,side*.108,.004,.157,12).rotation.x=PI/2
    box(scissors,.057,.031,.398,C.chrome,0,0,-.074,.013).rotation.y=-side*.31
  }
  cyl(scissors,.035,.048,C.ink)
  for(let i=0;i<3;i++) box(g,.662,.043,.384,i===2?0xefcc9a:0xc48642,.087,1.071+i*.047,-.56,.014).rotation.y=-.037-i*.036
  box(g,.563,.036,.105,C.red,.115,1.247,-.577,.013).rotation.y=-.16
  box(g,.631,.121,.113,C.dark,.089,1.093,.762,.025)
  for(let i=0;i<3;i++) box(g,.109,.063,.078,lit(i===0?C.mint:0x748588),-.089+i*.167,1.149,.789,.013)
  return g
}

function supply(parent:Parent,s:Station) {
  const g=group(parent,s.x,0,s.z)
  const color=FILL_COLORS[s.slot]
  const darker=new T.Color(color).multiplyScalar(.64)
  const w=s.w,d=s.d
  shadow(g,.059,0,w+1.061,d+1.182,.022,.7)
  box(g,w,.226,d,C.shadow,0,.163,0,.105,2)
  box(g,w-.108,.623,d-.095,darker,0,.516,0,.104,2)
  box(g,w-.143,.156,d-.132,color,0,.799,0,.049)
  box(g,w-.39,.083,d-.398,C.ink,0,.889,0,.039)
  box(g,w-.526,.086,d-.537,0x354761,0,.911,0,.029)
  for(const sign of [-1,1]) {
    for(const sy of [-1,1]){
      const xx=sign*(w/2-.146),zz=sy*(d/2-.161)
      box(g,.238,.726,.231,C.dark,xx,.589,zz,.059)
      box(g,.243,.177,.236,0x889daf,xx,.889,zz,.046)
      cyl(g,.049,.048,C.ink,xx,.972,zz,.049,6)
    }
    box(g,.166,.178,d-.481,color,sign*(w/2-.144),.918,0,.039)
    box(g,w-.47,.127,.144,color,0,.908,sign*(d/2-.146),.036)
  }
  const front=group(g,0,.542,d/2+.033)
  front.rotation.x=-.318
  box(front,w-.355,.476,.113,C.shadow,0,0,0,.071)
  print(front,FILLS[s.slot].toUpperCase(),w-.515,.359,0,0,.063)
  shadow(g,0,.009,1.746,1.117,.962,.582,true)
  return g
}
function bin(parent:Parent,s:Station) {
  const g=group(parent,s.x,0,s.z)
  shadow(g,0,0,2.411,2.201)
  box(g,1.067,1.076,1.19,0x486074,0,.576,0,.084,2)
  for(let i=-2;i<=2;i++) box(g,.068,.822,1.237,0x324760,i*.211,.536,0,.029)
  box(g,1.316,.188,1.382,C.dark,0,1.097,0,.083,2)
  box(g,1.174,.062,1.206,0x182338,0,1.192,0,.031)
  for(let i=0;i<4;i++) ball(g,.208,.19,.231,C.shadow,.276*Math.cos(i*1.626),1.136,.247*Math.sin(i*1.732),9)
  const lid=group(g,0,1.192,-.69)
  lid.rotation.x=-.512
  box(lid,1.297,.143,.938,0xe9543d,0,0,.397,.05)
  const label=group(lid,0,.084,.331)
  box(label,.297,.046,.319,0xfff3d9,0,0,.12,.037)
  box(label,.392,.046,.061,0xfff3d9,0,0,-.096,.011)
  box(label,.154,.046,.049,0xfff3d9,0,0,-.143,.011)
  for(let i=-1;i<=1;i++) box(label,.026,.031,.229,0xd24137,.074*i,.026,.113,.004)
}

function labeller(parent:Parent,s:Station) {
  const g=group(parent,s.x,0,s.z)
  shadow(g,0,0,4.52,3.18)
  box(g,2.829,.213,2.029,C.ink,0,.146,0,.081)
  box(g,2.697,.78,1.948,0x47638b,0,.571,0,.116,2)
  box(g,2.758,.143,1.997,C.gold,0,.933,0,.05)
  box(g,2.227,.828,1.535,0xe3e8ec,0,1.381,-.208,.214,3)
  box(g,1.51,.371,1.627,C.dark,0,1.384,-.101,.074)
  box(g,1.267,.079,.651,C.chalk,0,1.331,.729,.025)
  surface(g,1.213,.617,sticker(),0,1.375,.735,true)
  cyl(g,.363,1.229,C.chalk,0,1.809,-.4,.363,24).rotation.z=PI/2
  for(const x of [-.629,.629]) cyl(g,.152,.036,0x7d492c,x,1.813,-.398).rotation.z=PI/2
  lamp(g,1.009,1.813,-.618,0x71ffd1)
  print(g,'ШТРИХКОД',2.202,.398,0,.558,.984)
}

class Desk {
  root:T.Group
  open:T.Group
  packed:T.Group
  toys:T.Group[]
  constructor(parent:Parent,s:Station) {
    this.root=group(parent,s.x-.436,deskTop+.064,s.z+.043)
    this.open=openCarton(this.root,1.137,.57,.968,0,0,0,2.024)
    batch(this.open)
    this.packed=parcel(this.root,1.158,true)
    this.toys=[0,1,2].map(slot=>{
      const g=toy(this.root,slot,.633)
      g.position.y=.254
      return g
    })
  }
  update(w:World,i:number,t:number) {
    const b=w.benches[i],o=byOrder(w,b.order)
    const percent=b.done?clamp(1-(b.done-w.time)/PACK_TIME,0,1):0
    this.open.visible=percent<.52
    this.packed.visible=percent>=.52
    const scale=percent===1?1.158:1.158+Math.sin((percent-.522)*PI*2.08)*.114
    this.packed.scale.setScalar(scale)
    this.packed.position.y=.03+(percent===1?.035*Math.sin(t*4):0)
    this.open.scale.y=1-.296*Math.sin(percent*PI)
    this.root.rotation.y=percent>0&&percent<1?.062*Math.sin(t*32):0
    this.toys.forEach((g,slot)=> {
      g.visible=this.open.visible&&o?.toy===slot
      g.position.y=.233+.039*Math.sin(t*2.421)-percent*.311
    })
  }
}

export class Stations {
  root:T.Group
  desks:Desk[]=[]
  goods:T.Group[]=[]
  supplies:T.Group[]=[]
  belts:[T.Texture,number][]=[]
  deliveries:{g:T.Group;t:number}[]=[]
  constructor(staticGroup:Parent,movingGroup:Parent,level:Level) {
    const g=staticGroup
    this.root=group(movingGroup)
    this.belts.push([dock(g,false),.403],[dock(g,true),.68])
    for(const b of level.belts){
      const wrapper=group(g,b.x,0,b.z)
      wrapper.rotation.y=PI/2
      conveyor(wrapper,b.d,b.w,.047,0xe9a530,true)
      this.belts.push([arrows(wrapper,b.d*.79,b.w-.219,1,.088,'#ffdb68',Math.round(b.w/1.396),b.speed<0),Math.abs(b.speed)*.588])
    }
    for(const s of level.stations) switch(s.kind) {
      case 'pack':
        worktop(g,s)
        this.desks.push(new Desk(this.root,s))
        break
      case 'fill': {
        supply(g,s)
        const m=filler(staticGroup,s.slot,s.slot===0?1.25:1.423)
        m.position.set(s.x,1.001,s.z)
        this.supplies.push(m)
        break
      }
      case 'in': {
        const m=group(this.root,s.x,.666,s.z+.54)
        shadow(m,0,0,1.737,1.501,0,.761,true)
        toy(m,s.slot,.982)
        this.goods.push(m)
        break
      }
      case 'bin': bin(g,s);break
      case 'label': labeller(g,s);break
    }
  }
  send(t:number) {
    const g=group(this.root,OUT_X,.662,DOCK_Z+1.17)
    parcel(g,1.218,true)
    shadow(g,0,0,1.765,1.451,0,.735)
    this.deliveries.push({g,t})
  }
  update(w:World,t:number) {
    for(const [texture,speed] of this.belts) texture.offset.y=(t*speed)%1
    this.desks.forEach((desk,i)=>desk.update(w,i,t))
    this.goods.forEach((g,i)=>{
      const order=w.orders.find(o=>o.toy===i)!
      const target=available(w,order.id)
      g.visible=target
      g.rotation.y=Math.sin(t*1.441+i)*.148
      g.children[1].position.y=.061+.048*Math.sin(t*2.56+i)
    })
    for(let i=this.deliveries.length-1;i>=0;i--){
      const {g,t:start}=this.deliveries[i]
      const delta=t-start
      g.position.z=DOCK_Z+1.234-delta*2.198
      g.scale.setScalar(clamp(1.03-(delta-.753)*2.263,0,1))
      if(delta>1.3) {recycle(g);this.deliveries.splice(i,1)}
    }
  }
}
