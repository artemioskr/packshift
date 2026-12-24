import assert from 'node:assert/strict'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { roomApi } from '../src/server/api'
import { MemoryStore, D1Store } from '../src/server/store'
import type { Snapshot } from '../src/server/api'
import type { D1,GameStore } from '../src/server/store'
import type { Command } from '../src/game/commands'
import { stationById } from '../src/game/world'
import { findPath } from '../src/game/motion'
import { PLAYER_SPEED, distance } from '../src/game/levels'

function localSqlite(){
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
  const fake={
    prepare(sql:string) {
      const stmt=db.prepare(sql)
      return {bind(...args:(string|number)[]) {
        return {
          first: async()=>stmt.get(...args),
          run: async()=>({meta:{changes:stmt.run(...args).changes}})
        }
      }}
    }
  }
  return new D1Store(fake as unknown as D1)
}
function setup(store:GameStore) {
  let now=50000
  async function send(msg:unknown,status=200) {
    const req=new Request('https://game.test/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(msg)})
    const resp=await roomApi(req,store,now)
    const data=await resp.json()
    assert.equal(resp.status,status,JSON.stringify(data).slice(0,200))
    return data as Snapshot
  }
  function sync(s:Snapshot,commands:Command[]=[],round=s.state.round,seq=s.seq+1) {
    return send({code:s.code,token:s.token,type:'sync',commands,round,seq})
  }
  return {send,sync,tick:(ms:number)=>now+=ms}
}
for(const [kind,factory] of Object.entries({memory:()=>new MemoryStore(),d1:localSqlite})){
  test(kind+': two clients race for one toy, retry, pass and hand over hosting',async()=>{
    const {send,sync,tick}=setup(factory())
    let a=await send({type:'create',name:'Аня'})
    assert.equal(a.code.length,5)
    let b=await send({type:'join',code:a.code,name:'Борис'})
    assert.equal(JSON.stringify(b).includes(a.token),false)
    a=await sync(a,[{type:'start'}])
    b=await sync(b)
    assert.equal(a.state.mode,'playing')
    assert.equal(b.state.mode,'playing')
    const station=stationById(a.state,'in0')!
    function getPath(s:Snapshot){
      const p=s.state.players.find(pl=>pl.id===s.id)!
      return findPath((levels[s.state.level]),p,station,station)
    }
    const {LEVELS:levels}=await import('../src/game/levels')
    async function move(s:Snapshot,route:ReturnType<typeof getPath>){
      const p=s.state.players.find(pl=>pl.id===s.id)!
      if(!route.length) return s
      const dest=route[0]
      const d=distance(dest,p)
      const dt=Math.min(.18,d/PLAYER_SPEED)
      if(dt===d/PLAYER_SPEED) route.shift()
      if(d<1e-6) return s
      return sync(s,[{type:'move',x:(dest.x-p.x)/d,z:(dest.z-p.z)/d,dt,auto:true}])
    }
    const ra=getPath(a),rb=getPath(b)
    for(let i=0;i<60&&(ra.length||rb.length);i++){
      tick(190)
      ;[a,b]=await Promise.all([move(a,ra),move(b,rb)])
    }
    const request: Command[]=[{type:'act',target:'in0'}]
    ;[a,b]=await Promise.all([sync(a,request),sync(b,request)])
    const poll=await sync(a)
    const hands=poll.state.players.filter(p=>p.hand)
    assert.equal(hands.length,1)
    assert.equal(hands[0].hand?.kind,'toy')
    const first=a.id===hands[0].id?a:b
    const dupe=await sync(first,request,first.state.round,first.seq)
    assert.deepEqual(dupe.state.players,poll.state.players)
    const transfer=await sync(dupe,[{type:'drop'}])
    assert.equal(transfer.state.players.find(p=>p.id!==first.id)?.hand?.kind,'toy')
    await send({type:'leave',code:a.code,token:a.token})
    const after=await sync(b)
    assert.equal(after.state.host,b.id)
    assert.equal(after.state.players.length,1)
    await send({type:'sync',code:a.code,token:a.token},401)
  })
  test(kind+': capacity, refresh, automatic removal, invalid code and TTL',async()=>{
    const {send,sync,tick}=setup(factory())
    const host=await send({type:'create'})
    const {code}=host
    const others=await Promise.all([0,1,2].map(n=>send({type:'join',code,name:'Гость'+n})))
    await send({type:'join',code},409)
    const reloaded=await send({type:'join',code,token:others[0].token})
    assert.equal(reloaded.id,others[0].id)
    assert.equal(reloaded.state.players.length,4)
    tick(33000)
    const last=await sync(reloaded)
    assert.equal(last.state.players.length,1)
    assert.equal(last.state.host,last.id)
    await send({type:'join',code:'00000'},400)
    tick(1900000)
    await send({type:'join',code},404)
  })
}
