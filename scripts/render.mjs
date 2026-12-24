import {createCanvas} from './canvas.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {Stage} from '../src/graphics/view.ts'
import {addPlayer,createWorld} from '../src/game/world.ts'
const size=Number(process.argv[2]||1600)
const canvas=createCanvas(size,Math.round(size*.5625))
const get=canvas.getContext.bind(canvas)
canvas.addEventListener=()=>{}
canvas.getContext=(kind,props)=>kind==='2d'?get(kind,props):null
const stage=new Stage(canvas)
await mkdir('outputs',{recursive:true})
for (let l=0;l<Number(process.argv[3]||1);l++){
  const w=createWorld(l)
  addPlayer(w,'a','Курьер')
  if(l>0)addPlayer(w,'b','Друг')
  stage.resize({width:canvas.width,height:canvas.height,left:32,right:32,top:size*.0533,bottom:size*.076,portrait:false})
  console.time('setup')
  stage.update(w,'a',.016)
  console.timeEnd('setup')
  console.time('raster')
  stage.draw()
  console.timeEnd('raster')
  console.time('20 frames')
  for(let i=0;i<20;i++) {stage.update(w,'a',.033);stage.draw()}
  console.timeEnd('20 frames')
  const image=createCanvas(canvas.width,canvas.height)
  const ctx=image.getContext('2d')
  ctx.fillStyle='#192d48'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(canvas,0,0)
  await writeFile('outputs/warehouse-'+l+'.png',image.toBuffer('image/png'))
}
