import * as T from 'three'
import { C,PI,TAU,batch,box,group,lit,mesh,part,recycle,shadow } from './shapes'
import type { Parent } from './shapes'
import { RasterRenderer } from './raster'
import { Courier } from './courier'
import { warehouse } from './warehouse'
import { makeItem } from './items'
import { Stations } from './stations'
import { LEVELS, PLAYER_COLORS, clamp, distance } from '../game/levels'
import type { Level,Point,Station } from '../game/levels'
import type { Effect,World } from '../game/world'
import { playerById,stationById } from '../game/world'

export interface Layout {
  width:number; height:number
  top:number; bottom:number
  left:number; right:number
  portrait:boolean
}
export interface Projection { x:number; y:number; scale:number }
export interface CameraRenderer {
  setSize(width:number,height:number,updateStyle?:boolean):void
  setPixelRatio(value:number):void
  render(scene:T.Scene,camera:T.PerspectiveCamera):void
  dispose():void
}

interface Confetti { mesh:T.Mesh; born:number; vx:number;vy:number;vz:number }
interface PointerMark extends Point { born:number }
const vec=new T.Vector3()
const up=new T.Vector3(0,1,0)
const plane=new T.Plane(up,0)
function createRenderer(canvas:HTMLCanvasElement) {
  let context:WebGL2RenderingContext|null=null
  try {context=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})} catch {}
  if(!context) return new RasterRenderer(canvas)
  const renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true,powerPreference:'high-performance'})
  renderer.setClearColor(0,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  return renderer
}
export class Stage {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(20,1,1,100)
  renderer:CameraRenderer
  ray=new T.Raycaster()
  level!:Level
  layout!:Layout
  staticGroup!:T.Group
  dynamicGroup!:T.Group
  stations!:Stations
  couriers=new Map<string,Courier>()
  items=new Map<string,T.Group>()
  hover=''
  t=0
  followX=0
  followZ=0
  private offsetY=0
  private offsetX=0
  private highlight?:T.Group
  private hint?:T.Group
  private mark?:PointerMark
  private clickRipple?:T.Mesh
  private confetti:Confetti[]=[]
  private sunlight:T.DirectionalLight
  private lights:T.Light[]=[]
  private quality=1
  private performanceTimer=0
  private performanceFrames=0
  private countBad=0
  private lastRatio=0
  private staticDirty=true
  private originalTarget=new T.Vector3(0,.676,0)
  constructor(public canvas:HTMLCanvasElement) {
    this.renderer=createRenderer(canvas)
    this.scene.add(new T.HemisphereLight(0xfffaff,0x939bcc,1.763))
    const sunlight=this.sunlight=new T.DirectionalLight(0xffebce,2.13)
    sunlight.position.set(-6.48,13.838,5.08)
    sunlight.castShadow=true
    const lightCam=sunlight.shadow.camera
    lightCam.left=-13.36;lightCam.right=13.36
    lightCam.top=12.4;lightCam.bottom=-12.4
    lightCam.near=.1;lightCam.far=39
    sunlight.shadow.mapSize.set(2048,2048)
    sunlight.shadow.bias=-.00019
    sunlight.shadow.normalBias=.027
    sunlight.shadow.radius=3.2
    this.scene.add(sunlight)
    const rim=new T.DirectionalLight(0xbde9ff,.946)
    rim.position.set(1.7,4.378,-6.79)
    this.scene.add(rim)
    const fill=new T.DirectionalLight(0xc3deff,.453)
    fill.position.set(4.55,3.8,1.44)
    this.scene.add(fill)
    this.canvas.addEventListener('webglcontextrestored',()=>{
      this.staticDirty=true
      this.lastRatio=0
      this.resize(this.layout)
    })
  }
  setup(level:Level) {
    if(this.staticGroup) {
      this.couriers.clear();this.items.clear();this.confetti.length=0
      recycle(this.staticGroup)
      recycle(this.dynamicGroup)
    }
    this.staticGroup=group(this.scene)
    this.staticGroup.name='Warehouse'
    this.dynamicGroup=group(this.scene)
    this.dynamicGroup.name='Actors'
    this.level=level
    warehouse(this.staticGroup,level)
    this.stations=new Stations(this.staticGroup,this.dynamicGroup,level)
    batch(this.staticGroup)
    this.staticGroup.updateMatrixWorld(true)
    this.staticGroup.traverse(o=>{o.matrixAutoUpdate=false})
    this.highlight=group(this.dynamicGroup)
    this.hint=group(this.dynamicGroup)
    this.clickRipple=mesh(this.dynamicGroup,new T.RingGeometry(.337,.396,32),new T.MeshBasicMaterial({color:C.chalk,transparent:true,opacity:.8,depthWrite:false}))
    this.clickRipple.rotation.x=-PI/2
    this.clickRipple.visible=false
    this.staticDirty=true
  }
  resize(layout:Layout) {
    const {width:w,height:h,left,right,top,bottom}=this.layout=layout
    const cam=this.camera
    cam.aspect=w/h
    cam.zoom=1
    const pitch=(layout.portrait?54:49.6)*PI/180
    cam.position.set(0,Math.sin(pitch)*45,Math.cos(pitch)*45).add(this.originalTarget)
    cam.lookAt(this.originalTarget)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    const tl=new T.Vector3(-11.56,3.445,-6.327).project(cam)
    const br=new T.Vector3(11.582,-1.024,6.382).project(cam)
    const maxW=w-left-right, maxH=h-top-bottom
    const zoomX=(maxW/w)/br.x, zoomY=(maxH/h)*2/(tl.y-br.y)
    cam.zoom=Math.min(zoomY,zoomX)
    if(layout.portrait) cam.zoom=Math.min(zoomY,zoomX*Math.min(2.15,1.33*h/w))
    this.offsetY=(top-bottom)/h+(tl.y+br.y)*cam.zoom/2
    this.offsetX=(right-left)/w
    this.adjustCamera()
    this.setRatio()
  }
  private setRatio() {
    const {width,height}=this.layout
    const scale=clamp(Math.min(window.devicePixelRatio||1,Math.sqrt(4_000_000/width/height)),1,2.15)*this.quality
    if(this.lastRatio!==scale) {
      this.renderer.setPixelRatio(scale)
      this.lastRatio=scale
    }
    this.renderer.setSize(width,height,false)
  }
  private adjustCamera() {
    const cam=this.camera
    cam.updateProjectionMatrix()
    cam.projectionMatrix.elements[8]+=this.offsetX+this.followX
    cam.projectionMatrix.elements[9]+=this.offsetY+this.followZ
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
  }
  project(pt:Point,y=0):Projection {
    const v=vec.set(pt.x,y,pt.z).project(this.camera)
    const {width,height}=this.layout
    const x=(v.x+1)*width/2, sy=(1-v.y)*height/2
    const scale=(vec.set(pt.x+1,y,pt.z).project(this.camera).x+1)*width/2-x
    return {x,y:sy,scale}
  }
  unproject(x:number,y:number,h=0):Point {
    const {width,height}=this.layout
    this.ray.setFromCamera(new T.Vector2(x/width*2-1,1-y/height*2),this.camera)
    plane.constant=-h
    this.ray.ray.intersectPlane(plane,vec)
    return {x:vec.x,z:vec.z}
  }
  pick(x:number,y:number,w:World):string|undefined {
    let choice:string|undefined
    let best=Infinity
    for (const s of this.level.stations) {
      const high=s.kind==='in'?1.894:s.kind==='out'?1.414:s.kind==='pack'?1.84:2.016
      const top=this.project({x:s.x,z:s.z-s.d/2},high)
      const bottom=this.project({x:s.x,z:s.z+s.d/2},.032)
      const c=this.project(s,high*.52)
      const dx=Math.abs(c.x-x)/c.scale
      if(dx<s.w/2+.18&&y>=top.y-c.scale*.142&&y<=bottom.y+c.scale*.192){
        const dist=Math.hypot(c.x-x,c.y-y)/c.scale
        if(dist<best) {best=dist;choice=s.id}
      }
    }
    for(const d of w.drops){
      const c=this.project(d,.44)
      if(Math.hypot(c.x-x,c.y-y)<Math.max(c.scale*.733,19)) choice=d.id
    }
    return choice
  }
  clickMark(pt:Point){this.mark={...pt,born:this.t}}
  event(e:Effect) {
    if(e.type==='send') this.stations.send(this.t)
    const colors=[C.gold,C.mint,C.red,C.sky,C.chalk,0x9d69f6]
    const count=e.type==='send'?28:e.type==='sealed'?9:e.type==='label'?6:e.type==='wrap'?6:0
    for(let i=0;i<count;i++){
      const side=Math.random()*TAU
      const m=box(this.dynamicGroup,.103,.057,.168,lit(colors[i%colors.length]),e.x+(Math.random()-.5)*1.046,1.58,e.z,0)
      const speed=.7+Math.random()*1.877
      this.confetti.push({mesh:m,born:this.t,vx:speed*Math.cos(side),vy:2.113+Math.random()*4.1,vz:speed*Math.sin(side)})
    }
  }
  private updateMarks(root:T.Group,target?:Station,hover=false){
    root.visible=!!target
    if(!target) return
    if(root.userData.id!==target.id){
      for(const child of root.children.slice()) recycle(child)
      root.userData.id=target.id
      root.position.set(target.x,.053,target.z)
      const material=lit(hover?0xffffff:0xffe737)
      for(const a of [-1,1]) for(const b of [-1,1]){
        const x=(target.w/2+.124)*a,z=(target.d/2+.161)*b
        box(root,.458,.052,.086,material,x-.19*a,0,z,0)
        box(root,.084,.052,.461,material,x,0,z-.19*b,0)
      }
    }
    root.scale.setScalar(hover?1:1+Math.sin(this.t*5)*.021)
  }
  update(w:World,id:string,dt:number,target?:string) {
    if(w.level!==this.level?.id) this.setup(LEVELS[w.level])
    const step=w.mode==='paused'?0:dt
    this.t+=step
    const me=playerById(w,id)||w.players[0]
    if(this.layout.portrait&&me) {
      const x=vec.set(me.x,0,me.z).project(this.camera).x+this.followX
      const edge=Math.max(vec.set(11.667,0,6.382).project(this.camera).x+this.followX-1,0)
      const next=w.mode==='ready'?0:clamp(x,-edge,edge)
      this.followX+=(next-this.followX)*(1-Math.exp(-9*dt))
      this.adjustCamera()
    } else if(this.followX!==0) {this.followX=0;this.adjustCamera()}
    for(const p of w.players) {
      let courier=this.couriers.get(p.id)
      if(!courier) {
        courier=new Courier(this.dynamicGroup,p)
        this.couriers.set(p.id,courier)
      }
      courier.update(p,this.t,step,w.mode==='ready',p.id===id)
    }
    for(const [key,courier] of this.couriers) if(!playerById(w,key)) {
      courier.dispose()
      this.couriers.delete(key)
    }
    for(const d of w.drops) if(!this.items.has(d.id)){
      const g=group(this.dynamicGroup,d.x,.054,d.z)
      shadow(g,0,0,1.532,1.263,.012,.629)
      makeItem(g,d.item,.779)
      this.items.set(d.id,g)
    }
    for(const [key,g] of this.items) if(!w.drops.some(d=>d.id===key)){recycle(g);this.items.delete(key)}
    this.stations.update(w,this.t)
    this.updateMarks(this.highlight!,stationById(w,this.hover),true)
    this.updateMarks(this.hint!,target&&target!==this.hover?stationById(w,target):undefined)
    if(this.mark&&this.clickRipple){
      const elapsed=this.t-this.mark.born
      this.clickRipple.position.set(this.mark.x,.099,this.mark.z)
      this.clickRipple.visible=elapsed<.657
      this.clickRipple.scale.setScalar(.629+elapsed*2.52)
      ;(this.clickRipple.material as T.Material).opacity=clamp(1.4-elapsed*2.31,0,1)
    }
    for(let i=this.confetti.length-1;i>=0;i--){
      const c=this.confetti[i],a=this.t-c.born
      c.mesh.position.x+=c.vx*step;c.mesh.position.z+=c.vz*step
      c.vy-=11.46*step;c.mesh.position.y+=c.vy*step
      c.mesh.rotation.set(a*6.266,a*3.47,a*8.34)
      c.mesh.scale.multiplyScalar(1-.036*step)
      if(c.mesh.position.y<.03||a>2){c.mesh.removeFromParent();this.confetti.splice(i,1)}
    }
  }
  draw() {
    if(this.staticDirty&&this.renderer instanceof T.WebGLRenderer) {
      this.renderer.shadowMap.needsUpdate=true
      this.dynamicGroup.traverse(node=>{node.castShadow=false})
      this.staticDirty=false
    }
    this.renderer.render(this.scene,this.camera)
  }
}
