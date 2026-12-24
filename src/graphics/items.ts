import * as T from 'three'
import { C, PI, TAU, ball, batch, box, cyl, group, lathe, lit, shadow, surface, texture, torus, tube, wedge } from './shapes'
import type { Parent } from './shapes'
import type { Item } from '../game/world'

function eyes(parent:Parent,side:number,y:number,z:number,r=.06) {
  for(const s of [-1,1]) {
    ball(parent,r,r*1.17,r*.75,C.black,s*side,y,z)
    ball(parent,r*.32,r*.35,r*.22,lit(0xffffff),s*side-r*.18,y+r*.35,z+r*.63,8)
  }
}
function duck(g:Parent) {
  // A rubber duck, turned just enough to see the bill and the tail.
  ball(g,.49,.37,.59,0xffb610,0,.4,-.062,22)
  ball(g,.38,.26,.4,0xffce14,0,.45,.06)
  ball(g,.404,.403,.42,0xffdb21,0,.86,.265,22)
  const tail=ball(g,.23,.17,.34,0xffcc11,0,.54,-.54)
  tail.rotation.x=.58
  for(const s of [-1,1]) {
    const wing=ball(g,.159,.219,.376,0xffce14,s*.407,.459,-.06)
    wing.rotation.x=.29
    wing.rotation.y=.17*s
  }
  ball(g,.22,.068,.186,0xe54412,0,.796,.675)
  ball(g,.257,.081,.202,0xff721b,0,.852,.7)
  ball(g,.135,.027,.039,0xffae38,-.034,.898,.825)
  eyes(g,.196,.968,.618,.061)
  const tuft=ball(g,.093,.149,.112,0xffce15,0,1.219,.174)
  tuft.rotation.x=-.56
  g.rotation.y=.38
  g.rotation.x=-.1
}
function rocket(g:Parent) {
  const b=group(g,0,.09,0)
  cyl(b,.242,.206,0x263855,0,.098,0,.154)
  cyl(b,.245,.09,C.steel,0,.044,0,.24)
  lathe(b,[[.15,.135],[.227,.222],[.323,.502],[.33,.75],[.274,1.035],[.209,1.178],[0,1.178]],0xeef7ff,0,0,0,24)
  lathe(b,[[.285,1.006],[.255,1.144],[.167,1.308],[.063,1.414],[0,1.45]],0xf62e35,0,0,0,24)
  cyl(b,.301,.104,0xe93831,0,.454,0,.326,24)
  for(let i=0;i<3;i++){
    const f=group(b)
    f.rotation.y=(i+.25)*TAU/3
    wedge(f,[[.14,.176],[.435,.03],[.517,.052],[.505,.37],[.227,.666]],.126,0xff3d35,.035)
  }
  for(const [r,z,c] of [[.214,.302,C.ink],[.189,.331,C.gold],[.148,.345,0x087bb5]]) {
    cyl(b,r,.049,c,0,.801,z,r,22).rotation.x=PI/2
  }
  ball(b,.115,.132,.065,0x2ad5fc,0,.801,.345)
  ball(b,.046,.026,.023,lit(0xfaffff),-.04,.864,.394,10).rotation.z=.62
  b.rotation.z=-.177
  b.rotation.x=-.29
  b.position.x=-.097
}
function pad(g:Parent) {
  const b=group(g,0,.546,0)
  for(const s of [-1,1]){
    const handle=group(b,.418*s,-.071,0)
    handle.rotation.z=.296*s
    box(handle,.435,.832,.415,0x413493,0,-.074,-.028,.197,3)
    box(handle,.416,.788,.399,0x8658f5,0,-.06,.051,.186,2)
  }
  box(b,1.238,.641,.447,0x49318a,0,.072,0,.175,3)
  box(b,1.19,.585,.287,0x9062ff,0,.095,.135,.13,3)
  for(const s of [-1,1]){
    cyl(b,.109,.066,C.ink,.157*s,-.078,.283,.125,12).rotation.x=PI/2
    cyl(b,.083,.061,0x48427c,.157*s,-.078,.326,.09,12).rotation.x=PI/2
  }
  box(b,.303,.1,.078,C.ink,-.372,.15,.278,.027)
  box(b,.104,.299,.08,C.ink,-.372,.15,.28,.028)
  for(let i=0;i<4;i++){
    const a=PI*i/2
    cyl(b,.064,.08,[0xff536c,0x51f9da,0x42c8fa,0xffdd31][i],.386+.119*Math.cos(a),.141+.119*Math.sin(a),.293,.062,12).rotation.x=PI/2
  }
  box(b,.188,.057,.048,lit(C.mint),0,.242,.286,.018)
  b.rotation.x=-.651
  b.rotation.z=-.19
}
export function toy(parent:Parent,slot:number,scale=1) {
  const g=group(parent), shape=group(g)
  ;[duck,rocket,pad][slot](shape)
  g.scale.setScalar(scale)
  batch(g)
  return g
}

export function sticker(big=false) {
  return texture(big?'fragile':'parcel',144,94,(ctx,w,h)=>{
    ctx.fillStyle=big?'#fff5db':'#fffbea'
    ctx.fillRect(0,0,w,h)
    if(big) {
      ctx.fillStyle='#ca412c'
      ctx.fillRect(4,4,136,86)
      ctx.fillStyle='#fffbea'
      for(const x of [44,100]) {
        ctx.fillRect(x-7,35,14,37)
        ctx.beginPath();ctx.moveTo(x-25,40);ctx.lineTo(x,12);ctx.lineTo(x+25,40);ctx.fill()
      }
      ctx.fillRect(14,72,116,7)
    } else {
      ctx.fillStyle='#234'
      ctx.fillRect(10,9,65,10)
      ctx.fillRect(10,25,78,6)
      ctx.fillRect(10,37,48,5)
      ctx.fillStyle='#e24726'
      ctx.fillRect(102,10,31,31)
      ctx.fillStyle='#222231'
      for(let x=10;x<w-11;x+=4+(x*7%5)) ctx.fillRect(x,54,1+(x*7%5),29)
    }
  })
}
export function carton(parent:Parent,w:number,h:number,d:number,x:number,y:number,z:number,opt=0,labels=true) {
  const g=group(parent,x,y,z)
  const shade=[0xd78a44,0xe9a159,0xc9793d,0xc07636,0xedb068,0xf5a445][opt%6]
  box(g,w,h,d,shade,0,h/2,0,Math.min(w,h,d)*.05)
  const breadth=w*(opt%3===0?.19:.227)
  const tape=opt%2===1?0xffdda3:0xffc073
  box(g,breadth,.019,d+.006,tape,0,h+.003,0,.004)
  for(const sign of [-1,1])
    box(g,breadth,h*.34,.02,tape,0,h*.84,d*.5*sign,.005)
  if(w>.75){
    box(g,.012,.007,d*.93,0xaa6032,0,h+.016,0,0)
    box(g,.011,h*.26,.006,0xba7135,0,h*.86,d*.5+.013,0)
  }
  if(labels) {
    surface(g,w*.356,h*.295,sticker(opt%4===2),-.216*w,h*.41,d*.5+.014)
    if(opt%3!==1) {
      const t=surface(g,w*.366,d*.32,sticker(),w*.194,h+.026,d*.022,true)
      t.rotation.z=opt%3===0?.097:-.07
    }
    for(let i=0;i<2;i++) box(g,.09*w,.033*h,.016,0x89502d,.332*w,(.206+i*.079)*h,.5*d+.008,0)
  }
  return g
}
export function openCarton(parent:Parent,w:number,h:number,d:number,x:number,y:number,z:number,angle=1.95) {
  const g=group(parent,x,y,z)
  box(g,w,.06,d,0x75452a,0,.038,0)
  for(const s of [-1,1]) {
    box(g,w,h,.066,0xe2944d,0,h*.5,s*(d/2-.022))
    box(g,.066,h,d,0xdc8a43,s*(w/2-.022),h*.5,0)
    box(g,w-.123,h*.85,.016,0x9d542d,0,h*.46,s*(d/2-.066),0)
    box(g,.016,h*.85,d-.123,0xb46233,s*(w/2-.066),h*.46,0,0)
    const a=group(g,0,h,d*.5*s)
    a.rotation.x=angle*s
    box(a,w,.34*d,.052,0xf3b371,0,.17*d,0,.012)
    const b=group(g,w*.5*s,h,0)
    b.rotation.z=-angle*s
    box(b,.049,.29*w,d*.972,0xffbe71,0,.145*w,0,.012)
  }
  surface(g,w*.345,h*.42,sticker(),-.188*w,h*.44,d*.5+.022)
  return g
}

function paper(parent:Parent,x:number,y:number,z:number,rot=0) {
  const r=group(parent,x,y,z)
  cyl(r,.244,.78,0xffe6bc,0,0,0,.244,20)
  for(const s of [-1,1]) {
    cyl(r,.242,.012,0xfcd7a1,0,.391*s,0,.242,20)
    cyl(r,.124,.016,0xb67447,0,.398*s,0,.124,20)
    cyl(r,.085,.018,0x603824,0,.4*s,0,.085,18)
  }
  r.rotation.x=rot
  return r
}
export function filler(parent:Parent,slot:number,scale=1) {
  const g=group(parent)
  if(slot===0) {
    paper(g,-.233,.4,-.069,-.188)
    paper(g,.24,.481,-.142,.042)
    const front=paper(g,.064,.274,.251,-.358)
    front.rotation.z=1.284
    g.rotation.y=-.31
  } else if(slot===1) {
    for(let i=0;i<3;i++){
      const mat=[0x2397db,0x5ac5f7,0x94ecff][i]
      const b=box(g,1,.153,.682,mat,0,.091+.162*i,0,.074,2)
      b.rotation.y=(i-2)*.09
    }
    for(let i=0;i<4;i++) for(let j=0;j<3;j++) {
      const x=(i-1.5)*.24,z=(j-1)*.216
      ball(g,.114,.116,.107,0xbeefff,x,.482,z,10)
      ball(g,.044,.024,.044,0xffffff,x-.031,.574,z+.021,8)
    }
    g.rotation.y=.24
  } else {
    for(let i=0;i<3;i++){
      const b=box(g,.89,.181,.651,[0xbfc4e8,0xe9f0ff,0xfffefa][i],0,.095+.2*i,0,.045)
      b.rotation.y=[-.047,.146,-.226][i]
    }
    box(g,.231,.638,.717,0xc196f7,0,.311,0,.036).rotation.y=-.151
    g.rotation.y=-.21
  }
  g.scale.setScalar(scale)
  batch(g)
  return g
}
export function parcel(parent:Parent,scale=1,labeled=false){
  const g=carton(parent,1.124,.848,.918,0,0,0,5)
  if(labeled) {
    box(g,1.144,.098,.942,0x32d4a9,0,.518,0,.02)
    surface(g,.508,.312,sticker(),.117,.881,0,true)
  }
  g.scale.setScalar(scale)
  batch(g)
  return g
}
export function makeItem(parent:Parent,item:Item,scale=1) {
  return item.kind==='toy'?toy(parent,item.type,.77*scale):item.kind==='fill'?filler(parent,item.type,scale):parcel(parent,scale,item.labeled)
}
