/*
 * A CPU path for browsers without WebGL2. It projects the same meshes as Three,
 * with a depth buffer, perspective-correct decals and cached sun shadows.
 * The whole static warehouse is baked just once per layout and floor.
 */
import * as T from 'three'
import type { CameraRenderer } from './view'

type Picture = { pixels:Uint8ClampedArray; w:number; h:number }
type BufferSet = { w:number; h:number; depth:Float32Array; pixels:Uint8ClampedArray }
const images=new WeakMap<object,Picture>()
const stride=12
const sunSize=1536
const temp=new T.Matrix4(), normal=new T.Matrix3(),sunMvp=new T.Matrix4()
const normalVec=new T.Vector3(), sunDir=new T.Vector3(-6.48,13.838,5.08).normalize()
const rimDir=new T.Vector3(1.7,4.378,-6.79).normalize(),sideDir=new T.Vector3(4.55,3.8,1.44).normalize()
const half=new T.Vector3(0,.762,.646).add(sunDir).normalize()
const gamma=new Uint8ClampedArray(4096)
for(let i=0;i<4096;i++) gamma[i]=255*T.MathUtils.clamp(1.055*(i/4095)**(1/2.4)-.055,0,1)
function image(map:T.Texture) {
  const img=map.image as HTMLCanvasElement
  const cached=images.get(img)
  if(cached) return cached
  const pixels=img.getContext('2d')!.getImageData(0,0,img.width,img.height).data
  const picture={pixels,w:img.width,h:img.height}
  images.set(img,picture)
  return picture
}

let vertices=new Float32Array(0)
function vertexBuffer(count:number){
  if(vertices.length<stride*count) vertices=new Float32Array(count*stride)
  return vertices
}
const sunlight=new T.OrthographicCamera(-13.5,13.5,12.5,-12.5,.1,45)
sunlight.position.set(-6.48,13.838,5.08)
sunlight.lookAt(0,0,0);sunlight.updateMatrixWorld()
const lightProj=new T.Matrix4().multiplyMatrices(sunlight.projectionMatrix,sunlight.matrixWorldInverse)
const solidColor=new T.Color()
const sampleOffsets=[-2,-1,0,1,2]
function shadowFactor(shadow:Float32Array,x:number,y:number,z:number) {
  const ix=Math.floor(x),iy=Math.floor(y)
  if(ix<3||iy<3||ix>=sunSize-3||iy>=sunSize-3) return 1
  let sum=0
  for(let i=0;i<5;i++){
    const p=(iy+sampleOffsets[i])*sunSize+ix
    sum+=Number(shadow[p-2]>z)+Number(shadow[p-1]>z)+Number(shadow[p]>z)+Number(shadow[p+1]>z)+Number(shadow[p+2]>z)
  }
  return 1-sum*.0182
}

// Sun projection is orthographic. Each scan line of a triangle covers a
// contiguous span, with a constant depth increment. Keep this inner loop
// separate from textured drawing, especially for long, thin guardrails.
function shadowDepth(target:Float32Array,m:T.Mesh) {
  const geo=m.geometry as T.BufferGeometry, pos=geo.attributes.position.array
  const p=temp.multiplyMatrices(lightProj,m.matrixWorld).elements
  const f=vertexBuffer(Math.ceil(pos.length/stride))
  for(let i=0;i<pos.length;i+=3) {
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    f[i]=(1+p[0]*x+p[4]*y+p[8]*z+p[12])*sunSize/2
    f[i+1]=(1-p[1]*x-p[5]*y-p[9]*z-p[13])*sunSize/2
    f[i+2]=1-p[2]*x-p[6]*y-p[10]*z-p[14]
  }
  const index=geo.index?.array, len=index?index.length:pos.length/3
  for(let i=0;i<len;i+=3) {
    let a=(index?index[i]:i)*3,b=(index?index[i+1]:i+1)*3,c=(index?index[i+2]:i+2)*3
    if(f[a+1]>f[b+1]){const k=a;a=b;b=k}
    if(f[b+1]>f[c+1]){const k=b;b=c;c=k}
    if(f[a+1]>f[b+1]){const k=a;a=b;b=k}
    const ay=f[a+1],by=f[b+1],cy=f[c+1]
    const y0=Math.max(0,Math.ceil(ay-.5)),y1=Math.min(sunSize-1,Math.floor(cy-.5))
    if(y0>y1)continue
    const ax=f[a],bx=f[b],cx=f[c],az=f[a+2],bz=f[b+2],cz=f[c+2]
    const area=(cx-ax)*(by-ay)-(bx-ax)*(cy-ay)
    if(Math.abs(area)<.014)continue
    const dx=((cy-by)*(az-cz)+(ay-cy)*(bz-cz))/area
    const dy=((bx-cx)*(az-cz)+(cx-ax)*(bz-cz))/area
    const ac=(cx-ax)/(cy-ay)
    const ab=by===ay?0:(bx-ax)/(by-ay),bc=by===cy?0:(cx-bx)/(cy-by)
    for(let y=y0;y<=y1;y++) {
      const cy0=y+.5
      const x= ax+(cy0-ay)*ac
      const end=cy0<by?ax+(cy0-ay)*ab:bx+(cy0-by)*bc
      const left=Math.max(0,Math.ceil(Math.min(x,end)-.5)),right=Math.min(sunSize-1,Math.floor(Math.max(x,end)-.5))
      let z=az+dx*(left+.5-ax)+dy*(cy0-ay)
      for(let j=y*sunSize+left,last=y*sunSize+right;j<=last;j++,z+=dx)
        if(z>target[j])target[j]=z
    }
  }
}

function drawMesh(buf:BufferSet,m:T.Mesh,projection:T.Matrix4,shade?:Float32Array) {
  const geo=m.geometry as T.BufferGeometry, mat=m.material as T.MeshPhongMaterial|T.MeshBasicMaterial
  const a=geo.attributes, count=a.position.count
  const pos=a.position.array, n=a.normal?.array, rgb=a.color?.array, uv=a.uv?.array
  const colors=!!mat.vertexColors&&!!rgb, shaded=mat instanceof T.MeshPhongMaterial
  const map=mat.map, tex=map?image(map):null
  const width=buf.w,height=buf.h
  const p=temp.multiplyMatrices(projection,m.matrixWorld).elements
  const l=sunMvp.multiplyMatrices(lightProj,m.matrixWorld).elements
  const f=vertexBuffer(count)
  const invNormal=normal.getNormalMatrix(m.matrixWorld)
  let r=mat.color.r,g=mat.color.g,b=mat.color.b
  if(!shaded&&!colors) {
    solidColor.copy(mat.color).convertLinearToSRGB()
    r=solidColor.r*255;g=solidColor.g*255;b=solidColor.b*255
  }
  for(let i=0;i<count;i++){
    const j=i*3,q=i*stride,x=pos[j],y=pos[j+1],z=pos[j+2]
    const inv=1/(p[3]*x+p[7]*y+p[11]*z+p[15])
    f[q]=(1+(p[0]*x+p[4]*y+p[8]*z+p[12])*inv)*width/2
    f[q+1]=(1-(p[1]*x+p[5]*y+p[9]*z+p[13])*inv)*height/2
    f[q+2]=inv
    if(shaded) {
      normalVec.set(n[j],n[j+1],n[j+2]).applyMatrix3(invNormal).normalize()
      const key=Math.max(0,normalVec.dot(sunDir)),rim=Math.max(0,normalVec.dot(rimDir)),side=Math.max(0,normalVec.dot(sideDir))
      const hemi=.418+.144*normalVec.y
      const spec=.064*Math.pow(Math.max(0,normalVec.dot(half)),32)
      if(colors){r=rgb[j];g=rgb[j+1];b=rgb[j+2]}
      const red=r*(hemi*.93+key*.69+rim*.155+side*.074)+spec
      const green=g*(hemi+key*.58+rim*.249+side*.111)+spec
      const blue=b*(.502+.06*normalVec.y+key*.44+rim*.305+side*.145)+spec*.85
      f[q+3]=gamma[Math.min(4095,(red*4095)|0)]
      f[q+4]=gamma[Math.min(4095,(green*4095)|0)]
      f[q+5]=gamma[Math.min(4095,(blue*4095)|0)]
      f[q+6]=key
    } else {
      f[q+3]=r;f[q+4]=g;f[q+5]=b;f[q+6]=0
    }
    if(tex&&uv){
      f[q+7]=uv[i*2]*inv
      f[q+8]=uv[i*2+1]*inv
    }
    if(shade) {
      f[q+9]=(1+l[0]*x+l[4]*y+l[8]*z+l[12])*sunSize/2*inv
      f[q+10]=(1-l[1]*x-l[5]*y-l[9]*z-l[13])*sunSize/2*inv
      f[q+11]=(1-l[2]*x-l[6]*y-l[10]*z-l[14])*inv
    }
  }
  const index=geo.index?.array, len=index?index.length:count, opacity=mat.opacity
  const target=buf.pixels, depth=buf.depth
  const repeatX=map?.repeat.x??1, repeatY=map?.repeat.y??1
  const offsetX=map?.offset.x??0,offsetY=map?.offset.y??0
  for(let i=0;i<len;i+=3) {
    const ia=(index?index[i]:i)*stride,ib=(index?index[i+1]:i+1)*stride,ic=(index?index[i+2]:i+2)*stride
    const ax=f[ia],ay=f[ia+1],bx=f[ib],by=f[ib+1],cx=f[ic],cy=f[ic+1]
    const area=(cx-ax)*(by-ay)-(bx-ax)*(cy-ay)
    if(area<.014) continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)), x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)), y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5))
    if(x1<x0||y1<y0) continue
    const adx=(cy-by)/area, ady=(bx-cx)/area, bdx=(ay-cy)/area, bdy=(cx-ax)/area
    const az=f[ia+2],bz=f[ib+2],cz=f[ic+2]
    for(let y=y0;y<=y1;y++) {
      let u=adx*(x0+.5-cx)+ady*(y+.5-cy),v=bdx*(x0+.5-cx)+bdy*(y+.5-cy)
      let off=y*width+x0
      for(let x=x0;x<=x1;x++,off++,u+=adx,v+=bdx){
        const w=1-u-v
        if(u<-.00001||v<-.00001||w<-.00001) continue
        const z=az*u+bz*v+cz*w
        if(z<=depth[off]) continue
        let red=f[ia+3]*u+f[ib+3]*v+f[ic+3]*w
        let green=f[ia+4]*u+f[ib+4]*v+f[ic+4]*w
        let blue=f[ia+5]*u+f[ib+5]*v+f[ic+5]*w
        let alpha=opacity
        if(tex) {
          const s=(f[ia+7]*u+f[ib+7]*v+f[ic+7]*w)/z*repeatX+offsetX
          const t=(f[ia+8]*u+f[ib+8]*v+f[ic+8]*w)/z*repeatY+offsetY
          const pix=(Math.min(tex.w-1,((s-Math.floor(s))*tex.w)|0)+tex.w*Math.min(tex.h-1,((1-t+Math.floor(t))*tex.h)|0))*4
          const tx=tex.pixels
          alpha*=tx[pix+3]/255
          if(alpha<.005) continue
          red*=tx[pix]/255;green*=tx[pix+1]/255;blue*=tx[pix+2]/255
        }
        if(shade) {
          const light=f[ia+6]*u+f[ib+6]*v+f[ic+6]*w
          if(light>.02) {
            const sx=(f[ia+9]*u+f[ib+9]*v+f[ic+9]*w)/z
            const sy=(f[ia+10]*u+f[ib+10]*v+f[ic+10]*w)/z
            const sz=(f[ia+11]*u+f[ib+11]*v+f[ic+11]*w)/z+.0014+.0038*(1-light)
            const fct=(1-shadowFactor(shade,sx,sy,sz))*light
            red*=1-fct*.812;green*=1-fct*.718;blue*=1-fct*.532
          }
        }
        if(mat.depthWrite) depth[off]=z
        const j=off*4
        if(alpha<.996) {
          target[j]=red*alpha+target[j]*(1-alpha)
          target[j+1]=green*alpha+target[j+1]*(1-alpha)
          target[j+2]=blue*alpha+target[j+2]*(1-alpha)
          target[j+3]=alpha*255+target[j+3]*(1-alpha)
        } else {
          target[j]=red;target[j+1]=green;target[j+2]=blue;target[j+3]=255
        }
      }
    }
  }
}

// Resolve the static pass once, with alpha-correct silhouette edges. The
// moving objects retain a full depth test against the resulting warehouse.
function resolve2x(src:BufferSet):BufferSet {
  const w=src.w/2,h=src.h/2,step=src.w
  const pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h)
  const p=src.pixels,d=src.depth
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x, i=(y*step+x)*2
    const a=4*i,b=a+4,c=a+step*4,e=c+4
    const alpha=p[a+3]+p[b+3]+p[c+3]+p[e+3]
    if(!alpha)continue
    pixels[4*j+3]=alpha/4
    if(alpha===1020) {
      for(let k=0;k<3;k++)pixels[j*4+k]=(p[a+k]+p[b+k]+p[c+k]+p[e+k])/4
    } else for(let k=0;k<3;k++){
      pixels[j*4+k]=(p[a+k]*p[a+3]+p[b+k]*p[b+3]+p[c+k]*p[c+3]+p[e+k]*p[e+3])/alpha
    }
    depth[j]=Math.max(d[i],d[i+1],d[i+step],d[i+step+1])
  }
  return {w,h,pixels,depth}
}

export class RasterRenderer implements CameraRenderer {
  private ctx:CanvasRenderingContext2D
  private raster!:BufferSet
  private image!:ImageData
  private ratio=1
  private cache?:{root:T.Object3D; zoom:number; width:number; height:number; layer:BufferSet; scroll:T.Mesh[]}
  constructor(public canvas:HTMLCanvasElement) {
    this.ctx=canvas.getContext('2d',{alpha:true})!
    if(!this.ctx) throw Error('Браузер не поддерживает рисование на холсте')
  }
  setPixelRatio(value:number){this.ratio=value}
  setSize(width:number,height:number) {
    const w=this.canvas.width=Math.floor(width*this.ratio),h=this.canvas.height=Math.floor(height*this.ratio)
    this.image=this.ctx.createImageData(w,h)
    this.raster={w,h,pixels:this.image.data,depth:new Float32Array(w*h)}
    this.cache=undefined
  }
  render(scene:T.Scene,cam:T.PerspectiveCamera) {
    scene.updateMatrixWorld()
    const root=scene.getObjectByName('Warehouse')!
    const back=scene.getObjectByName('Actors')!
    const proj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    const {w,h,pixels,depth}=this.raster
    if(!this.cache||this.cache.root!==root||this.cache.zoom!==cam.zoom) {
      const shifted=cam.projectionMatrix.clone()
      shifted.elements[8]=0
      const extent=new T.Vector3(11.824,0,6.434).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(shifted)
      const width=Math.max(w,Math.ceil(w*extent.x)+12)
      shifted.elements[0]*=w/width
      const pv=shifted.multiply(cam.matrixWorldInverse)
      const aa=this.ratio<1.38&&width*h<=1_300_000?2:1
      const samples=width*h*aa*aa
      const paint:BufferSet={w:width*aa,h:h*aa,depth:new Float32Array(samples),pixels:new Uint8ClampedArray(samples*4)}
      const scroll:T.Mesh[]=[], decals:T.Mesh[]=[], opaque:T.Mesh[]=[]
      const shadow=new Float32Array(sunSize*sunSize)
      root.traverseVisible(obj=>{
        if(!(obj instanceof T.Mesh)) return
        if(obj.material.map?.wrapS===T.RepeatWrapping) scroll.push(obj)
        else if(obj.material.transparent) decals.push(obj)
        else opaque.push(obj)
        if(obj.castShadow) shadowDepth(shadow,obj)
      })
      for(const m of opaque) drawMesh(paint,m,pv,m.receiveShadow?shadow:undefined)
      for(const m of decals) drawMesh(paint,m,pv)
      const layer=aa===2?resolve2x(paint):paint
      this.cache={root,zoom:cam.zoom,width,height:h,layer,scroll}
    }
    const {layer,scroll,width}=this.cache
    const start=Math.min(width-w,Math.max(0,Math.round((width-w+cam.projectionMatrix.elements[8]*w)/2)))
    if(w===width) {
      pixels.set(layer.pixels)
      depth.set(layer.depth)
    } else for(let j=0;j<h;j++) {
      const x=j*width+start
      pixels.set(layer.pixels.subarray(x*4,(x+w)*4),j*w*4)
      depth.set(layer.depth.subarray(x,x+w),j*w)
    }
    const trans:T.Mesh[]=[]
    for(const s of scroll) drawMesh(this.raster,s,proj)
    back.traverseVisible(o=>{
      if(!(o instanceof T.Mesh)) return
      if(o.material.transparent) trans.push(o)
      else drawMesh(this.raster,o,proj)
    })
    for(const o of trans) drawMesh(this.raster,o,proj)
    this.ctx.putImageData(this.image,0,0)
  }
  dispose(){this.cache=undefined}
}
