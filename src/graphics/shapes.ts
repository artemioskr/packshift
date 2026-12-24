import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const C={
  ink:0x182338,shadow:0x25354b,dark:0x263954,steel:0x486080,blue:0x46709a,lightSteel:0x8ba9be,
  chrome:0xc2d5de,white:0xfff9df,chalk:0xfffbed,rubber:0x162332,black:0x101a2b,
  gold:0xffb414,yellow:0xffce2e,orange:0xf37825,red:0xff4d35,teal:0x1cbbb4,green:0x53e68d,
  mint:0x62ffc4,sky:0x37b9f4,wood:0xb76a34,kraft:0xe6974e,tape:0xffd18a
}
export type Color = number|T.Color|string
type Mat = Color|T.Material
export const PI=Math.PI, TAU=2*PI
export type Parent=T.Object3D

const materials=new Map<Color,T.Material>()
const shapes=new Map<string,T.BufferGeometry>()
const textures=new Map<string,T.CanvasTexture>()
function geom(key:string,build:()=>T.BufferGeometry){
  let g=shapes.get(key)
  if(!g) { g=build();g.userData.shared=true;shapes.set(key,g) }
  return g
}
export function paint(color:Mat) {
  if(color instanceof T.Material) return color
  let m=materials.get(color)
  if(!m){
    m=new T.MeshPhongMaterial({color,specular:0x252535,shininess:30})
    m.userData.opaquePaint=true
    m.userData.shared=true
    materials.set(color,m)
  }
  return m
}
const lightMats=new Map<Color,T.MeshBasicMaterial>()
export function lit(color:Color) {
  let m=lightMats.get(color)
  if(!m) {
    m=new T.MeshBasicMaterial({color})
    m.userData.shared=true
    lightMats.set(color,m)
  }
  return m
}
export function part<TObj extends T.Object3D>(parent:Parent,obj:TObj,x=0,y=0,z=0):TObj{
  obj.position.set(x,y,z)
  parent.add(obj)
  return obj
}
export const group=(parent:Parent,x=0,y=0,z=0)=>part(parent,new T.Group(),x,y,z)
export function mesh(parent:Parent,geo:T.BufferGeometry,mat:Mat,x=0,y=0,z=0) {
  const m=part(parent,new T.Mesh(geo,paint(mat)),x,y,z)
  m.castShadow=m.material instanceof T.MeshPhongMaterial
  m.receiveShadow=m.castShadow
  return m
}
export function box(parent:Parent,w:number,h:number,d:number,mat:Mat,x=0,y=0,z=0,r=.025,segments=1) {
  const key=r>0?[w,h,d,r,segments].map(s=>s.toFixed(4)).join('_'):'unit'
  const geo=geom('b'+key,()=>r>0?new RoundedBoxGeometry(w,h,d,segments,r):new T.BoxGeometry())
  const m=mesh(parent,geo,mat,x,y,z)
  if(r<=0) m.scale.set(w,h,d)
  return m
}
export function ball(parent:Parent,rx:number,ry:number,rz:number,mat:Mat,x=0,y=0,z=0,n=16) {
  const geo=geom('s'+n,()=>new T.SphereGeometry(1,n,Math.max(6,Math.round(n*.67))))
  const m=mesh(parent,geo,mat,x,y,z)
  m.scale.set(rx,ry,rz)
  return m
}
export function cyl(parent:Parent,r:number,h:number,mat:Mat,x=0,y=0,z=0,rt=r,n=16) {
  const ratio=rt/r
  const geo=geom('c'+n+'_'+ratio.toFixed(4),()=>new T.CylinderGeometry(ratio,1,1,n))
  const m=mesh(parent,geo,mat,x,y,z)
  m.scale.set(r,h,r)
  return m
}
export function torus(parent:Parent,r:number,t:number,mat:Mat,x=0,y=0,z=0,n=20,arc=TAU) {
  const geo=geom('t'+[r,t,n,arc].join('_'),()=>new T.TorusGeometry(r,t,8,n,arc))
  return mesh(parent,geo,mat,x,y,z)
}
export function rod(parent:Parent,from:number[],to:number[],r:number,mat:Mat,n=12) {
  const a=new T.Vector3(...from), b=new T.Vector3(...to), mid=a.clone().lerp(b,.5)
  const m=cyl(parent,r,a.distanceTo(b),mat,mid.x,mid.y,mid.z,r,n)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
  return m
}
export function tube(parent:Parent,coords:number[][],r:number,mat:Mat,n=16) {
  const path=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)))
  const geo=new T.TubeGeometry(path,n,r,8,false)
  return mesh(parent,geo,mat)
}
export function lathe(parent:Parent,profile:[number,number][],mat:Mat,x=0,y=0,z=0,n=20) {
  return mesh(parent,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n),mat,x,y,z)
}
export function wedge(parent:Parent,coords:[number,number][],depth:number,mat:Mat,r=.012) {
  const shape=new T.Shape(coords.map(p=>new T.Vector2(...p)))
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:r>0,bevelSize:r,bevelThickness:r,bevelSegments:2})
  geo.translate(0,0,-depth/2)
  return mesh(parent,geo,mat)
}

export function texture(key:string,w:number,h:number,draw:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void) {
  const saved=textures.get(key)
  if(saved) return saved
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d')!,w,h)
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  t.userData.shared=true
  textures.set(key,t)
  return t
}
export function surface(parent:Parent,w:number,h:number,map:T.Texture,x:number,y:number,z:number,flat=false,shaded=false,transparent=true) {
  const mat=shaded?new T.MeshPhongMaterial({map,specular:0x101014,shininess:8,transparent,depthWrite:!transparent}):
    new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent})
  const m=mesh(parent,geom('plane',()=>new T.PlaneGeometry()),mat,x,y,z)
  m.scale.set(w,h,1)
  if(flat)m.rotation.x=-PI/2
  m.castShadow=false
  m.receiveShadow=shaded
  return m
}
export function print(parent:Parent,text:string,w:number,h:number,x:number,y:number,z:number,color='#fff9e0',flat=false,font='Russo') {
  const tex=texture([text,color,font,w,h].join('|'),Math.ceil(170*w),Math.ceil(170*h),(ctx,cw,ch)=>{
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.font=(font==='Rubik'?'900 ':'')+Math.floor(ch*.94)+'px '+(/[А-Яа-яЁё]/.test(text)?'WarehouseText, ':'')+font+', sans-serif'
    ctx.fillText(text,cw/2,ch*.535,cw*.985)
  })
  return surface(parent,w,h,tex,x,y,z,flat)
}
export function shadow(parent:Parent,x:number,z:number,w:number,d:number,y=.015,alpha=.52,round=false) {
  const map=texture('shadow'+Number(round),96,96,(ctx)=>{
    const data=ctx.createImageData(96,96), n=round?2:4.7
    for(let j=0;j<96;j++) for(let i=0;i<96;i++){
      const dist=(Math.abs((i-48)/48)**n+Math.abs((j-48)/48)**n)**(1/n)
      const ix=(j*96+i)*4
      data.data.set([26,23,42,255*Math.max(0,1-dist**(round?1.6:2))**1.95],ix)
    }
    ctx.putImageData(data,0,0)
  })
  const m=surface(parent,w,d,map,x,y,z,true)
  m.material.opacity=alpha
  m.renderOrder=1
  return m
}
export function glow(parent:Parent,x:number,y:number,z:number,size:number,color:Color,alpha=.4) {
  const map=texture('glow',64,64,ctx=>{
    const g=ctx.createRadialGradient(32,32,1,32,32,32)
    g.addColorStop(0,'white');g.addColorStop(.28,'#ffffff70');g.addColorStop(1,'#ffffff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
  })
  const m=part(parent,new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,opacity:alpha,blending:T.AdditiveBlending,depthWrite:false})),x,y,z)
  m.scale.setScalar(size)
  return m
}

// Solid toy pieces share one indexed, vertex-coloured buffer per moving part.
// Decals stay separate so their alpha edges keep working on the software path.
const combinedMaterial=new T.MeshPhongMaterial({vertexColors:true,specular:0x20202a,shininess:32})
combinedMaterial.userData.shared=true
export function batch(parent:Parent) {
  parent.updateWorldMatrix(true,true)
  const inv=parent.matrixWorld.clone().invert()
  const pieces:T.Mesh[]=[]
  let count=0,numIndices=0
  parent.traverse(node=>{
    if(!(node instanceof T.Mesh)||!node.material.userData.opaquePaint) return
    pieces.push(node)
    count+=node.geometry.attributes.position.count
    numIndices+=node.geometry.index?.count||node.geometry.attributes.position.count
  })
  if(!pieces.length) return
  const geom=new T.BufferGeometry()
  const rawPositions=new Float32Array(count*3), rawNormals=new Float32Array(count*3),rawColors=new Float32Array(count*3)
  const indices=count>65535?new Uint32Array(numIndices):new Uint16Array(numIndices)
  const v=new T.Vector3(),mat=new T.Matrix4(),nmat=new T.Matrix3()
  let idx=0,vertex=0
  for(const node of pieces) {
    mat.multiplyMatrices(inv,node.matrixWorld)
    nmat.getNormalMatrix(mat)
    const col=(node.material as T.MeshPhongMaterial).color
    const {position,normal}=node.geometry.attributes
    for(let i=0;i<position.count;i++) {
      const ptr=(vertex+i)*3
      v.fromBufferAttribute(position as T.BufferAttribute,i).applyMatrix4(mat).toArray(rawPositions,ptr)
      v.fromBufferAttribute(normal as T.BufferAttribute,i).applyNormalMatrix(nmat).toArray(rawNormals,ptr)
      col.toArray(rawColors,ptr)
    }
    const index=node.geometry.index
    if(index) for(let j=0;j<index.count;j++) indices[idx++]=vertex+index.getX(j)
    else for(let j=0;j<position.count;j++) indices[idx++]=vertex+j
    vertex+=position.count
    node.removeFromParent()
    if(!node.geometry.userData.shared) node.geometry.dispose()
  }
  geom.setIndex(new T.BufferAttribute(indices,1))
  geom.setAttribute('position',new T.BufferAttribute(rawPositions,3))
  geom.setAttribute('normal',new T.BufferAttribute(rawNormals,3))
  geom.setAttribute('color',new T.BufferAttribute(rawColors,3))
  const m=part(parent,new T.Mesh(geom,combinedMaterial))
  m.receiveShadow=m.castShadow=true
  return m
}
export function recycle(root:Parent) {
  root.traverse(node=>{
    if(node instanceof T.Mesh||node instanceof T.Sprite) {
      if(!node.geometry.userData.shared&&node instanceof T.Mesh) node.geometry.dispose()
      if(!node.material.userData.shared) node.material.dispose()
    }
  })
  root.removeFromParent()
}
export function seeded(s:number) {
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
}
