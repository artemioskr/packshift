import * as T from 'three'
import { C,PI,TAU,ball,box,cyl,glow,group,lit,print,rod,seeded,shadow,surface,texture,torus,tube } from './shapes'
import type { Parent } from './shapes'
import { HALF_D as D, HALF_W as W, WIDTH, DEPTH, IN_X, OUT_X, DOCK_W, DOCK_Z } from '../game/levels'
import type { Level } from '../game/levels'
import { bollard,fire,lamp,propModels,stripe } from './props'

const floorMap=(level:Level)=>texture('floor'+level.id,2200,1160,(ctx,w,h)=>{
  const random=seeded(88)
  ctx.fillStyle='#b8c2c7'
  ctx.fillRect(0,0,w,h)
  ctx.save()
  ctx.translate(w/2,h/2)
  // Large precast slabs with chamfered joins, faint wheel marks and worn paint.
  for(let i=-6;i<6;i++) for(let j=-3;j<3;j++){
    const x=i*200,y=j*194
    const light=109+random()*9
    ctx.fillStyle='hsl(203 14% '+light*.644+'%)'
    ctx.fillRect(x,y,200,194)
    ctx.fillStyle='rgba(42,65,84,.34)'
    ctx.fillRect(x,y,1.9,194);ctx.fillRect(x,y,200,1.9)
    ctx.fillStyle='rgba(255,255,255,.52)'
    ctx.fillRect(x+2,y,1.3,194);ctx.fillRect(x,y+2,200,1.3)
    if(random()>.55) for(const ox of [10,190]) for(const oy of [10,184]){
      ctx.fillStyle='#758b9950'
      ctx.beginPath();ctx.arc(x+ox,y+oy,2,0,TAU);ctx.fill()
    }
    for(let n=0;n<5;n++){
      ctx.fillStyle='rgba(60,79,99,'+(random()*.103)+')'
      ctx.beginPath()
      ctx.ellipse(x+random()*200,y+random()*194,random()*2+1,random()*10+1,random()*PI,0,TAU)
      ctx.fill()
    }
  }
  for(const [x,y,a,r] of [[-716,146,.953,414],[672,268,2.025,263],[316,-332,.353,224]]) {
    ctx.save();ctx.translate(x,y);ctx.rotate(a)
    for(const side of [0,93]){
      ctx.lineWidth=12
      ctx.strokeStyle='#46576613'
      ctx.setLineDash([9,4])
      ctx.beginPath();ctx.arc(0,0,r+side,-.963,.222);ctx.stroke()
    }
    ctx.restore()
  }
  function line(points:number[][],color:string,lw:number,dash:number[]=[]){
    ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.setLineDash(dash);ctx.lineJoin='round'
    ctx.beginPath()
    for(const [x,y] of points) ctx.lineTo(x,y)
    ctx.stroke()
  }
  const yellow='#ffbd24', pale='#fcfaeccc'
  for(const s of [-1,1]){
    const x=s*673
    const flow=s===-1?1:-1
    for(const side of [-1,1]) {
      const px=x+side*305
      line([[px,-580],[px,-293],[px-20*side,-273],[px-84*side,-273]],yellow,9)
      line([[px-104*side,-273],[px-149*side,-273]],yellow,9)
    }
    for(const xOff of [-159,0,159]) {
      const px=x+xOff,y=-233
      line([[px-26,y-11*flow],[px,y+8*flow],[px+26,y-11*flow]],pale,11)
      line([[px-26,y+16*flow],[px,y+35*flow],[px+26,y+16*flow]],pale,11)
    }
    const a=1071*s
    line([[a,-279],[a,536],[461*s,536]],yellow,8)
    line([[a-22*s,-249],[a-22*s,512],[457*s,512]],pale,5,[36,27])
  }
  for(const s of level.stations) if(s.kind==='pack'||s.kind==='fill'||s.kind==='label') {
    const x=s.x*100,z=s.z*100
    const pad=s.kind==='pack'?35:17
    const halfW=s.w*50+pad,halfD=s.d*50+pad
    ctx.fillStyle=s.kind==='pack'?'#ffbf2718':'#64889a18'
    ctx.fillRect(x-halfW,z-halfD,halfW*2,halfD*2)
    if(s.kind==='pack') {
      ctx.setLineDash([19,17])
      ctx.strokeStyle='#f8f6dfd0'
      ctx.lineWidth=4
      ctx.strokeRect(x-halfW,z-halfD,halfW*2,halfD*2)
    }
    for(const sx of [-1,1]) for(const sz of [-1,1]){
      const px=x+halfW*sx,py=z+halfD*sz
      const len=s.kind==='pack'?49:28
      line([[px-len*sx,py],[px,py],[px,py-len*sz]],s.kind==='pack'?yellow:pale,8)
    }
  }
  ctx.globalAlpha=.7
  if(!level.id){
    for(const x of [-1,1]){
      line([[x*995,244],[x*745,244],[x*701,288],[x*701,528]],yellow,8)
      for(let i=0;i<4;i++) line([[x*(784+i*64),255],[x*(723+i*64),315]],yellow,20)
      line([[x*184,-294],[x*184,-159]],pale,6,[25,19])
      line([[x*183,206],[x*183,307]],pale,6,[25,19])
    }
    // A faded warehouse stencil.
    ctx.save();ctx.translate(0,-242)
    ctx.fillStyle='#6b81985e';ctx.font='120px Russo';ctx.textAlign='center'
    ctx.fillText('0'+(level.id+1),0,49)
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        const d=95+19*i
        line([[s*(d-6),38],[s*(d+8),-25]],'#70879b8c',9)
      }
    }
    ctx.restore()
  }
  ctx.globalAlpha=1
  // Ambient darkening at walls and the base of each large prop.
  for (const o of level.obstacles) {
    ctx.save()
    ctx.shadowColor='#182840a8'
    ctx.shadowBlur=46
    ctx.shadowOffsetY=12
    ctx.fillStyle='#26395446'
    ctx.fillRect((o.x-o.w/2)*100+10,(o.z-o.d/2)*100+10,o.w*100-20,o.d*100-20)
    ctx.restore()
  }
  for(const side of [-1,1]) {
    const edge=ctx.createLinearGradient(w/2*side,0,(w/2-102)*side,0)
    edge.addColorStop(0,'#1c344b73');edge.addColorStop(1,'#24304700')
    ctx.fillStyle=edge;ctx.fillRect(-w/2,-h/2,w,h)
  }
  const shade=ctx.createLinearGradient(0,-h/2,0,h/2)
  shade.addColorStop(0,'#132b478a');shade.addColorStop(.14,'#5b87ac0d');shade.addColorStop(.78,'#fff5db19');shade.addColorStop(1,'#18324c37')
  ctx.fillStyle=shade;ctx.fillRect(-w/2,-h/2,w,h)
  ctx.restore()
  const image=ctx.getImageData(0,0,w,h), data=image.data
  for(let i=0;i<data.length;i+=4) {
    const offset=random()*9-4.5
    for(let j=0;j<3;j++) data[i+j]+=offset
  }
  ctx.putImageData(image,0,0)
})

function foundation(parent:Parent,level:Level) {
  const g=group(parent)
  box(g,WIDTH+.53,.469,DEPTH+.617,C.ink,0,-.719,0,.187,2)
  box(g,WIDTH+.628,.597,DEPTH+.642,0x354968,0,-.423,0,.131,2)
  box(g,WIDTH+.656,.188,DEPTH+.74,0x657894,0,-.108,0,.084,2)
  box(g,WIDTH,.186,DEPTH,0x9cadbe,0,-.099,0,.024)
  surface(g,WIDTH,DEPTH,floorMap(level),0,0,0,true,true,false)
  for(const s of [-1,1]){
    for(const x of [1.525,5.673,9.186]) {
      const p=group(g,s*x,0,D+.31)
      box(p,2.482,.366,.112,C.dark,0,-.426,0,.048)
      box(p,2.207,.229,.147,C.ink,0,-.437,0,.027)
      if(x===5.673) stripe(p,1.932,.178,0,-.434,.078,false,'#f9b632',7)
      else for(let j=0;j<8;j++) box(p,.121,.149,.061,C.steel,(j-3.5)*.242,-.438,.067,.012)
    }
    for(const x of [.28,3.719,7.664,10.777]){
      box(g,.414,.652,.174,C.ink,x*s,-.491,D+.32,.048)
      box(g,.206,.091,.032,0x7d93ad,x*s,-.316,D+.418,.016)
    }
  }
}
function guardrail(parent:Parent,x:number,z:number,width:number,angle=0) {
  const g=group(parent,x,0,z)
  g.rotation.y=angle
  for(const s of [-1,0,1]){
    box(g,.207,.135,.273,C.ink,s*(width/2-.133),.099,0,.018)
    cyl(g,.072,.623,0xee870b,s*(width/2-.133),.406,0)
  }
  box(g,width-.097,.103,.119,0xf5a019,0,.416,0,.047)
  box(g,width,.156,.165,0xffc124,0,.766,0,.068,2)
}
function rails(parent:Parent) {
  for(const s of [-1,1]){
    const x=(W+.089)*s
    box(parent,.502,.859,DEPTH+.141,C.dark,x,.417,0,.065)
    box(parent,.542,.166,DEPTH+.236,0x7489a3,x,.912,0,.043)
    box(parent,.123,.114,DEPTH-.199,0x323d56,x-s*.171,1.029,0,.042)
    for(let i=0;i<7;i++){
      const z=5.478-i*1.799
      box(parent,.57,1.132,.222,0x385174,x,.568,z,.033)
      box(parent,.607,.11,.279,C.lightSteel,x,1.159,z,.014)
      cyl(parent,.061,.038,C.ink,x,1.221,z,.061,6)
    }
    for(const z of [-2.526,1.134,4.619]) {
      const p=group(parent,x,0,z)
      stripe(p,1.238,.305,0,1.008,0,true,'#ffb900',3).rotation.z=PI/2
    }
    guardrail(parent,x-.08*s,-.237,4.642,PI/2)
    guardrail(parent,9.476*s,D+.079,2.894)
    box(parent,3.046,.243,.291,C.dark,9.466*s,.126,D+.103,.058)
    for(const i of [1,2,3]){
      const x=(3.882+.971*i)*s
      box(parent,.809,.074,.244,C.steel,x,.047,D+.126,.013)
      box(parent,.615,.031,.102,0xffbc2c,x,.093,D+.132,.013)
    }
  }
}
function wall(parent:Parent,level:Level) {
  const g=group(parent,0,0,-D)
  box(g,WIDTH+.617,3.113,.454,level.theme,0,1.493,-.202,.097)
  box(g,WIDTH+.766,.216,.661,0x7593af,0,3.093,-.159,.061)
  box(g,WIDTH+.821,.152,.298,C.ink,0,3.257,-.335)
  for(let i=-17;i<=17;i++) {
    box(g,.239,2.766,.052,0x486684,i*.636,1.524,.044,.023)
  }
  // Lit clerestory panes and conduits above the supply rack.
  for(const side of [-1,1]){
    const x=1.862*side
    box(g,2.74,1.187,.154,0x1e3755,x,2.32,.128)
    for(let i=-1;i<=1;i++) {
      const px=x+i*.837
      box(g,.748,.901,.113,lit(i===0?0x9fe5ee:0x84ccd9),px,2.346,.213,.033)
      const pane=surface(g,.74,.886,texture('window',96,96,(ctx,w,h)=>{
        const grad=ctx.createLinearGradient(0,0,0,h)
        grad.addColorStop(0,'#307babb9');grad.addColorStop(1,'#f2feff60')
        ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
        ctx.fillStyle='#ffffff33'
        ctx.beginPath();ctx.moveTo(44,0);ctx.lineTo(66,0);ctx.lineTo(0,96);ctx.lineTo(-22,96);ctx.fill()
      }),px,2.346,.276)
      pane.renderOrder=1
    }
    box(g,2.694,.066,.132,C.steel,x,2.338,.29,.012)
    const p=group(g,side*10.437,0,0)
    cyl(p,.111,2.843,0xdb7e25,-.158*side,1.521,.287)
    cyl(p,.063,2.873,0x8db5cb,.272*side,1.521,.187)
    for(const y of [.437,1.319,2.381]) box(p,.683,.123,.276,C.dark,.051*side,y,.162)
    for(const x of [3.77,9.709,11.042]){
      box(g,.299,3.357,.611,0x243b59,x*side,1.637,.084,.045)
      box(g,.21,2.993,.063,0x456183,x*side,1.632,.411,.025)
      box(g,.396,.147,.687,C.lightSteel,x*side,3.314,.066,.036)
    }
    box(g,.232,.183,2.764,C.dark,11.069*side,1.36,1.527,.043)
    lamp(g,side*10.998,1.416,2.874,0xff653b)
  }
  rod(g,[-10.724,3.273,-.039],[10.724,3.273,-.039],.064,0xf09726)
  for(let x=-10;x<=10;x+=2) box(g,.101,.148,.301,C.dark,x,3.286,-.095,.01)
  const clock=group(g,0,2.579,.373)
  clock.rotation.x=-.224
  cyl(clock,.594,.201,C.ink,0,0,0,.594,32).rotation.x=PI/2
  cyl(clock,.48,.039,C.chalk,0,0,.12,.48,32).rotation.x=PI/2
  for(let i=0;i<12;i++){
    const a=i/12*TAU
    box(clock,.035,.086,.016,C.ink,.391*Math.sin(a),.391*Math.cos(a),.152,.008).rotation.z=-a
  }
  rod(clock,[0,0,.187],[-.194,.153,.187],.031,C.ink)
  rod(clock,[0,0,.19],[.156,.298,.19],.023,0xeb4c42)
  ball(clock,.056,.056,.043,0xc5332a,0,0,.199,10)
  fire(g,3.261,.592)
  for(const s of [-1,1]){
    const banner=group(g,0,0,0)
    box(banner,1.282,.831,.224,C.ink,s*10.426,2.541,.376,.094)
    print(banner,'0'+(level.id+1),.991,.741,s*10.426,2.551,.506,'#c7e9ef')
  }
}

function door(parent:Parent,out:boolean) {
  const x=out?OUT_X:IN_X
  const g=group(parent,x,0,-D+.138)
  const color=out?0x5fffb0:0x5ad9ff
  const accent=out?0x10ad81:0x208ede
  box(g,5.692,2.968,.161,C.black,0,1.436,.112,.053)
  box(g,5.352,2.153,.119,0x121e32,0,1.267,.236)
  for(let i=0;i<4;i++){
    box(g,5.182,.23,.15,0x657d94,0,1.791+i*.262,.364,.017)
    box(g,5.104,.038,.061,0x96aabc,0,1.843+i*.262,.447,.009)
  }
  box(g,5.342,.121,.214,accent,0,1.643,.367)
  for(const side of [-1,1]) {
    const xx=side*2.561
    box(g,.413,2.988,.665,0x263957,xx,1.49,.332,.048)
    box(g,.254,2.941,.328,accent,xx,1.472,.547,.072)
    box(g,.123,1.203,.082,lit(color),xx,1.592,.725,.033)
    box(g,.438,.647,.76,C.gold,xx,.37,.391,.052)
    box(g,.446,.173,.789,C.dark,xx,.37,.384,.033)
    box(g,.482,.48,.687,C.ink,xx,2.652,.427,.066)
    box(g,.322,.283,.078,lit(color),xx,2.663,.793,.045)
    glow(g,xx,2.61,.885,1.38,color,.53)
    bollard(g,side*(DOCK_W/2+.24),2.394,1.094)
  }
  box(g,5.783,.391,1.033,C.shadow,0,2.994,.409,.084,2)
  box(g,5.434,.051,.741,0x43637c,0,3.205,.431,.022)
  for(let i=-10;i<=10;i++) box(g,.095,.037,.472,C.steel,i*.234,3.249,.39,.01)
  const sign=group(g,0,2.633,.939)
  sign.rotation.x=-.44
  box(sign,4.559,1.047,.287,0x122139,0,0,0,.126,2)
  box(sign,4.339,.886,.126,accent,0,0,.126,.088,2)
  box(sign,4.237,.806,.112,0x183048,0,0,.178,.068,2)
  print(sign,out?'ОТГРУЗКА':'ПРИЁМКА',3.229,.619,.208,.011,.251,'#ffffff')
  const icon=group(sign,-1.732,0,.259)
  icon.rotation.z=out?PI:0
  box(icon,.104,.429,.027,lit(color),0,.05,0,.011)
  for(const side of [-1,1])
    box(icon,.101,.291,.033,lit(color),side*.089,-.098,.004,.012).rotation.z=-side*.786
  box(g,4.718,.068,.126,lit(color),0,2.021,.852,.026)
}

export function warehouse(parent:Parent,level:Level) {
  foundation(parent,level)
  rails(parent)
  wall(parent,level)
  door(parent,false)
  door(parent,true)
  propModels(parent,level)
}
