import { C, PI, TAU, ball, box, cyl, glow, group, lit, print, rod, shadow, surface, texture, torus, tube } from './shapes'
import type { Parent } from './shapes'
import type { Level } from '../game/levels'
import { carton } from './items'

export function stripe(parent:Parent,w:number,h:number,x:number,y:number,z:number,flat=false,color='#ffb817',count=10) {
  const tex=texture('stripe'+color+count,96*count,96,(ctx,width,height)=>{
    ctx.fillStyle='#19263a';ctx.fillRect(0,0,width,height)
    ctx.fillStyle=color
    for(let i=-1;i<=count;i++) {
      const px=i*96
      ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px+48,0);ctx.lineTo(px,96);ctx.lineTo(px-48,96);ctx.fill()
    }
  })
  return surface(parent,w,h,tex,x,y,z,flat,true,false)
}
export function cone(parent:Parent,x:number,z:number,scale=1) {
  const g=group(parent,x,0,z)
  g.scale.setScalar(scale)
  shadow(g,0,0,1.3,1.12)
  box(g,.692,.119,.695,C.rubber,0,.071,0,.058)
  box(g,.615,.058,.61,0xf34a1c,0,.142,0,.021)
  cyl(g,.284,.78,0xff5414,0,.546,0,.082)
  cyl(g,.227,.116,0xfff8de,0,.46,0,.197)
  cyl(g,.156,.121,0xfff8de,0,.723,0,.123)
  cyl(g,.06,.021,C.ink,0,.936,0)
  g.rotation.y=1.09
  return g
}
export function fire(parent:Parent,x:number,z:number) {
  const g=group(parent,x,0,z)
  shadow(g,0,0,.96,.93)
  cyl(g,.243,.833,0xe12a20,0,.54,0)
  ball(g,.242,.19,.242,0xeb3226,0,.96,0)
  cyl(g,.257,.122,C.rubber,0,.1,0)
  cyl(g,.247,.292,C.chalk,0,.637,0)
  cyl(g,.08,.2,C.rubber,0,1.146,0)
  box(g,.384,.066,.096,0xec3933,.099,1.236,0)
  tube(g,[[-.046,1.148,0],[-.308,1.137,0],[-.381,.877,0],[-.342,.568,.021]],.036,C.rubber)
  cyl(g,.083,.194,C.ink,-.338,.428,.02,.052)
  return g
}
function pallet(parent:Parent,w:number,d:number,x:number,z:number) {
  const g=group(parent,x,0,z)
  shadow(g,0,0,w*1.48,d*1.5)
  for(const s of [-1,0,1]) box(g,.174,.159,d-.056,0x965428,s*(w/2-.155),.126,0,.019)
  for(let i=0;i<5;i++) {
    box(g,w,.112,d/5-.037,i%2?0xc8803c:0xe79852,0,.23,(i-2)*d/5,.014)
  }
  return g
}
function stack(parent:Parent,w:number,d:number,big=false) {
  const g=pallet(parent,w,d,0,0)
  const h=Math.min(.91,w*.418)
  carton(g,w*.88,h,d*.487,0,.291,-.23*d,3)
  carton(g,w*.456,h*.827,d*.427,-w*.22,.291,d*.242,2)
  carton(g,w*.374,h*.94,d*.416,w*.209,.291,d*.243,5)
  const top=carton(g,w*.525,h*.877,d*.47,-w*.108,.291+h,-.221*d,4)
  top.rotation.y=.095
  if(big) carton(g,w*.45,h*.71,d*.374,w*.119,.295+h*.94,d*.203,0).rotation.y=-.095
  return g
}
function wheels(parent:Parent,x:number,y:number,z:number,r=.306) {
  const g=group(parent,x,y,z)
  cyl(g,r,.224,C.rubber,0,0,0,r,18).rotation.z=PI/2
  for(const s of [-1,1]) {
    const rim=torus(g,r*.79,r*.214,C.rubber,s*.074,0,0)
    rim.rotation.y=PI/2
    cyl(g,r*.594,.056,C.steel,s*.116,0,0,r*.594,16).rotation.z=PI/2
    cyl(g,r*.335,.061,C.lightSteel,s*.146,0,0,r*.335,8).rotation.z=PI/2
  }
  return g
}
function forklift(parent:Parent) {
  const g=group(parent)
  shadow(g,0,.052,2.54,4.35,.025,.78)
  box(g,1.337,.478,2.162,C.shadow,0,.527,-.106,.108,2)
  box(g,1.417,.588,1.614,0xffa90b,0,.746,-.386,.125,2)
  box(g,1.455,.717,.623,0xffa306,0,.833,-.978,.164,2)
  box(g,1.214,.172,.631,C.ink,0,1.154,-.965,.083)
  for(let i=0;i<6;i++) box(g,.121,.052,.428,C.steel,(i-2.5)*.177,1.252,-.96,.008)
  // Seat, tread plate, dashboard and steering column.
  box(g,1.269,.107,1.381,C.dark,0,.911,.211,.039)
  box(g,.731,.209,.571,0x1d2c42,0,1.011,-.245,.085,2)
  box(g,.769,.684,.195,C.ink,0,1.289,-.544,.073,2).rotation.x=-.19
  box(g,.907,.311,.25,0x395374,0,1.033,.649,.072)
  rod(g,[-.134,1.043,.653],[-.134,1.491,.349],.058,C.rubber)
  const wheel=torus(g,.242,.044,C.rubber,-.134,1.486,.321)
  wheel.rotation.x=-1.148
  rod(g,[-.32,1.49,.322],[.074,1.49,.322],.037,C.black)
  for(const s of [-1,1]) {
    for(const z of [-.743,.59]) wheels(g,.674*s,.343,z,.336)
    box(g,.121,.089,.784,0xffc521,.697*s,.724,.434,.039)
    box(g,.099,.873,.104,C.ink,s*.584,1.641,-.704,.022)
    box(g,.102,1.113,.104,C.ink,s*.584,1.558,.617,.022).rotation.x=-.085
    box(g,.22,.123,1.587,C.shadow,s*.551,2.091,-.08,.04)
    box(g,.067,.216,.423,0xffea9e,s*.716,.871,-.654,.016)
    box(g,.212,.157,.068,0xe44532,s*.468,.818,-1.296,.033)
    box(g,.223,.171,.071,lit(0xffefaf),s*.481,1.992,.739,.03)
    box(g,.133,2.094,.157,0x293848,s*.471,1.13,.913,.027)
    box(g,.062,1.944,.038,C.lightSteel,s*.47,1.129,1.009,.008)
    box(g,.186,.078,1.102,0x3f5069,s*.385,.144,1.536,.027)
    box(g,.142,.609,.147,C.steel,s*.385,.391,1.046,.029)
  }
  box(g,1.4,.155,1.656,0xffb716,0,2.169,-.07,.062,2)
  for(let i=0;i<4;i++) box(g,.934,.027,.093,0xd78b10,0,2.251,(i-1.5)*.207,.011)
  cyl(g,.152,.073,C.ink,.417,2.275,-.548)
  cyl(g,.113,.155,0xff6025,.417,2.382,-.548,.092)
  ball(g,.095,.041,.093,lit(0xffac20),.417,2.466,-.548)
  for(const h of [.327,.799,1.732,2.133]) box(g,1.125,.114,.143,C.dark,0,h,.902,.012)
  cyl(g,.081,1.334,C.chrome,0,1.093,.912)
  cyl(g,.104,.863,C.steel,0,.647,.911)
  carton(g,1.067,.819,.916,0,.187,1.507,2)
  return g
}
export function trolley(parent:Parent) {
  const g=group(parent)
  shadow(g,0,0,2.89,2.93)
  for(const x of [-.838,.838]) for(const z of [-.673,.623]) wheels(g,x,.205,z,.196)
  box(g,2.163,.226,1.843,0x348eae,0,.393,0,.074)
  box(g,2.078,.07,1.774,0x61b9c9,0,.528,0,.027)
  for(const z of [-.741,.741]){
    cyl(g,.068,1.247,C.chrome,1.013,1.093,z)
    ball(g,.09,.09,.09,0xef5542,1.013,1.713,z)
    cyl(g,.093,.231,C.shadow,1.013,.594,z)
  }
  rod(g,[1.013,1.714,-.753],[1.013,1.714,.753],.084,0xed5237)
  carton(g,.947,.778,1.479,.395,.568,0,4)
  carton(g,.757,.626,.847,-.489,.569,-.325,2)
  carton(g,.856,.732,.549,-.46,.57,.456,1)
  carton(g,.876,.648,.834,.426,1.353,-.252,0).rotation.y=-.062
  return g
}

export function shelves(parent:Parent) {
  const g=group(parent)
  shadow(g,0,0,7.27,2.557)
  for(const x of [-2.749,0,2.749]) for(const z of [-.495,.624]){
    box(g,.116,2.2,.131,0x263e60,x,1.127,z)
    box(g,.19,.22,.194,0xe9972d,x,.132,z)
    box(g,.151,.093,.156,C.lightSteel,x,2.22,z)
  }
  for(const h of [.263,1.246]) {
    box(g,5.62,.139,1.34,C.steel,0,h,.059)
    box(g,5.614,.153,.106,0xf07f22,0,h,.731)
    for(const x of [-2.33,-.486,.486,2.33]) box(g,.386,.088,.027,0xffedc4,x,h,.795,.003)
  }
  for(let i=0;i<5;i++){
    const x=[-2.1,-.815,.58,1.431,2.268][i]
    const w=i<2?1.154:.761
    carton(g,w,i%2?.773:.682,.91,x,.346,.065,i)
    if(i===2||i===3) {
      const bx=group(g,x,1.612,.062)
      box(bx,w,.573,.968,i===2?0x3489ce:0x289e96,0,0,0,.033)
      box(bx,w+.042,.092,1.003,i===2?0x4ab7df:0x42c8b3,0,.244,0)
      box(bx,.337,.075,.014,C.ink,0,.049,.491,.007)
    } else carton(g,w*.93,i===4?.801:.707,.942,x,1.32,.05,i+2).rotation.y=i===0?.054:-.028
  }
}
function rack(parent:Parent) {
  const g=group(parent)
  shadow(g,0,0,1.764,3)
  for(const z of [-.551,.517]) {
    const barrel=group(g,0,.02,z)
    cyl(barrel,.482,1.347,0x228baf,0,.68,0,.48)
    for(const y of [.046,.51,.932,1.344]) cyl(barrel,.498,.063,0x32516c,0,y,0,.498)
    cyl(barrel,.455,.027,0x3dabc3,0,1.377,0,.455)
    cyl(barrel,.081,.078,C.ink,.228,1.41,.181)
    box(barrel,.384,.246,.035,C.white,0,.731,.481)
  }
}
function fence(parent:Parent) {
  const g=group(parent)
  shadow(g,0,0,1.906,5.94)
  for(const x of [-.335,.335]) {
    box(g,.111,.252,4.718,C.steel,x,.182,0)
    box(g,.093,.085,4.734,C.gold,x,.365,0)
  }
  for(let i=0;i<14;i++) cyl(g,.143,.546,0x8b9caf,0,.262,(i-6.5)*.329).rotation.z=PI/2
  for(const z of [-2.342,2.342]) box(g,.802,.412,.12,C.ink,0,.217,z)
}
export function propModels(parent:Parent,level:Level) {
  for(const p of level.props) {
    const g=group(parent,p.x,0,p.z)
    switch(p.kind) {
      case 'shelves': shelves(g);break
      case 'rack':rack(g);break
      case 'boxes': case 'pallet':
        stack(g,p.w-.055,p.d-.051,p.kind==='boxes').rotation.y=p.x>0?-.086:.067
        break
      case 'forklift':
        forklift(g).rotation.y=p.x>0?-1.27:1.319
        cone(g,p.x>0?-1.413:1.47,1.236,.865)
        cone(g,p.x>0?-.83:.84,1.209,.722)
        break
      case 'trolley':
        trolley(g).rotation.y=p.x>0?-.227:.272
        if(p.x>0) {
          const s=pallet(g,1.213,1.453,-1.336,.229)
          carton(s,1.063,.935,1.26,0,.292,0,1)
          carton(s,.817,.611,.853,0,1.231,-.083,2).rotation.y=.129
        }
        break
      case 'fence':fence(g);break
    }
  }
}

export function bollard(parent:Parent,x:number,z:number,height=1.177) {
  const g=group(parent,x,0,z)
  shadow(g,0,0,.928,.937)
  cyl(g,.233,.133,C.rubber,0,.086,0,.221)
  cyl(g,.154,height,C.gold,0,height*.5,0,.154)
  for(const i of [0,1]) cyl(g,.16,.152,C.ink,0,height-.32-i*.308,0)
  ball(g,.154,.086,.154,0xffc022,0,height,0)
}
export function lamp(parent:Parent,x:number,y:number,z:number,color=0x8efafd) {
  const g=group(parent,x,y,z)
  box(g,.399,.113,.37,C.ink,0,0,0,.043)
  cyl(g,.154,.221,color,0,.149,0,.13)
  ball(g,.129,.072,.126,lit(color),0,.249,0)
  glow(g,0,.334,.036,1.301,color,.45)
}
