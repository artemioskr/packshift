import {createCanvas} from './canvas.mjs'
import {createRequire} from 'node:module'
import {writeFile,mkdir} from 'node:fs/promises'
import * as T from 'three'
import {RasterRenderer} from '../src/graphics/raster.ts'
import {toy,parcel,filler} from '../src/graphics/items.ts'
import {Courier} from '../src/graphics/courier.ts'
import {makePlayer} from '../src/game/world.ts'
import {Stage} from '../src/graphics/view.ts'
import {createWorld,addPlayer} from '../src/game/world.ts'
const sharp=createRequire(import.meta.url)('sharp')
await mkdir('src/art',{recursive:true})
const canvas=createCanvas(384,384)
const renderer=new RasterRenderer(canvas)
renderer.setSize(384,384)
const scene=new T.Scene(),root=new T.Group(),actors=new T.Group()
scene.add(root,actors)
root.name='Warehouse';actors.name='Actors'
const camera=new T.PerspectiveCamera(20,1,.1,100)
for(const [i,name] of ['duck','rocket','pad','paper','bubble','foam','parcel','labelled','yellow','blue','pink','mint'].entries()){
  actors.clear()
  const g=i<3?toy(actors,i):i<6?filler(actors,i-3):i<8?parcel(actors,1,i===7):new Courier(actors,makePlayer(0,'me',i-8,'Вы')).body
  if(i>=8) {
    actors.clear()
    actors.add(g)
    g.position.set(0,.525,0)
    g.rotation.y=-.19
  }
  if(i===1)g.rotation.z=-.305
  if(i===6||i===7)g.rotation.y=-.476
  const bounds=new T.Box3().setFromObject(g),center=bounds.getCenter(new T.Vector3())
  const dy=i>=8?.497:i<3?.387:.76
  camera.position.set(0,dy,1).normalize().multiplyScalar(i<8?6.56:9.1).add(center)
  camera.lookAt(center)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  renderer.render(scene,camera)
  const data=await sharp(canvas.toBuffer('image/png')).trim({threshold:8}).resize(142,142,{fit:'inside',kernel:'lanczos3'}).webp({quality:90}).toBuffer()
  await writeFile('src/art/'+name+'.webp',data)
}
if(process.argv.includes('--levels')){
  const sheet=createCanvas(1440,810)
  const get=sheet.getContext.bind(sheet)
  sheet.addEventListener=()=>{}
  sheet.getContext=(kind,props)=>kind==='2d'?get(kind,props):null
  const stage=new Stage(sheet)
  stage.resize({width:1440,height:810,left:9,right:9,top:25,bottom:15,portrait:false})
  for (let l=0;l<3;l++){
    const w=createWorld(l)
    addPlayer(w,'a','Курьер')
    stage.update(w,'a',.017);stage.draw()
    await writeFile('src/art/level'+l+'.webp',await sharp(sheet.toBuffer('image/png')).trim({threshold:5}).resize(600).webp({quality:85}).toBuffer())
  }
}
