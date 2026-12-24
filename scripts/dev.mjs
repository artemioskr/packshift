import { watch } from 'node:fs'
import { buildGame } from './build.mjs'

await buildGame(true)
process.env.PACK_DEV='1'
await import('../standalone/server.mjs')
let timer
watch(new URL('../src',import.meta.url),{recursive:true},()=>{
  clearTimeout(timer)
  timer=setTimeout(()=>buildGame(true).catch(console.error),130)
})
