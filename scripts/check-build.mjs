import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { Script } from 'node:vm'
import { DatabaseSync } from 'node:sqlite'
import worker from '../dist/server/index.js'

const manifest=JSON.parse(await readFile('dist/.openai/hosting.json','utf8'))
assert.equal(manifest.d1,'DB')
assert.equal(typeof worker.fetch,'function')
const db=new DatabaseSync(':memory:')
db.exec(await readFile('dist/drizzle/0000_rooms.sql','utf8'))
const env={DB:{prepare(sql){
  const stmt=db.prepare(sql)
  return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:{changes:stmt.run(...args).changes}})}}}
}}}
const entry='https://game.test/'
const page=await worker.fetch(new Request(entry),env)
const html=await page.text()
assert.equal(html,await readFile('standalone/index.html','utf8'))
assert.equal(page.status,200)
const download=await worker.fetch(new Request(entry+'Posylochnaya.html'),env)
assert.equal(download.status,200)
assert.match(download.headers.get('content-disposition'),/attachment; filename="Posylochnaya.html"/)
assert.equal(await download.text(),html)
assert.match(html,/Посылочная!/)
assert.ok(!html.includes('/*JS*/'))
assert.ok(!html.includes('/*CSS*/'))
assert.ok(!html.includes('appgprj_'))
assert.ok(!/<(script|link|img)[^>]+(src|href)="https?:/.test(html))
new Script(html.split('<script>').at(-1).split('</script>')[0])
async function api(msg) {
  const res=await worker.fetch(new Request(entry+'api/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(msg)}),env)
  assert.equal(res.status,200)
  return res.json()
}
const created=await api({type:'create',level:2})
const guest=await api({type:'join',code:created.code,name:'Курьер'})
assert.equal(guest.state.players.length,2)
assert.equal(guest.state.level,2)
assert.ok(!JSON.stringify(guest).includes(created.token))
console.log('Verified packaged Worker, D1 schema, room creation, guest join and offline HTML')
