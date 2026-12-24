// Exercise a private, disposable room through the same HTTP API as the game.
// No request bodies, room codes, or session tokens are logged.
import assert from 'node:assert/strict'
const endpoint=new URL('/api/room',process.argv[2]||'http://127.0.0.1:3000')
const clients=[],times=new Map()
async function post(message,status=200){
  const before=performance.now()
  const res=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(message),signal:AbortSignal.timeout(10000)})
  const text=await res.text()
  assert.equal(res.status,status,'Room API response '+res.status+' during '+message.type)
  const key=message.type==='sync'?message.commands?.length||message.packets?.length?'write':'read':message.type
  const samples=times.get(key)||[]
  samples.push(Math.round(performance.now()-before))
  times.set(key,samples)
  return JSON.parse(text)
}
async function enroll(n){
  const s=await post(n?{type:'join',code:clients[0].code,name:'Курьер '+n}:{type:'create',level:1,name:'Ведущий'})
  clients[n]=s
  return s
}
async function sync(n,...commands){
  const {code,token,seq,state}=clients[n]
  const s=await post({type:'sync',code,token,seq:seq+1,round:state.round,commands})
  assert.equal(s.id,clients[n].id)
  assert.equal(s.seq,commands.length?seq+1:seq)
  clients[n]=s
  return s
}
async function leave(n){
  const {code,token}=clients[n]
  await post({code,token,type:'leave'})
  clients[n]=undefined
}
try {
  const host=await enroll(0)
  await Promise.all([1,2,3].map(enroll))
  await post({type:'join',code:host.code},409)
  const start=await sync(0,{type:'start'})
  assert.equal(start.state.players.length,4)
  assert.equal(start.state.level,1)
  await Promise.all([1,2,3].map(n=>sync(n)))
  for(const s of clients){
    assert.equal(s.state.mode,'playing')
    for(const other of clients) if(other!==s) assert.equal(JSON.stringify(s).includes(other.token),false)
  }
  const motion={type:'move',x:1,z:0,dt:.12,auto:false}
  await Promise.all([0,1,2,3].map(n=>sync(n,motion)))
  const all=await Promise.all([0,1,2,3].map(n=>sync(n)))
  for(const s of all) {
    for(const p of s.state.players) {
      const initial=start.state.players.find(v=>v.id===p.id)
      assert.ok(p.x>initial.x)
    }
    assert.deepEqual(s.state.players,all[0].state.players)
  }
  // Each pair simulates a late packet trailing one already acknowledged.
  // Cross two compaction boundaries in the room journal.
  for(let turn=0;turn<3;turn++){
    await Promise.all(clients.map(async(s,n)=>{
      const {seq,token,code,state}=s
      const first={seq:seq+1,round:state.round,commands:[{...motion,x:-1,dt:.04}]}
      const second={seq:seq+2,round:state.round,commands:[{...motion,dt:.04}]}
      const msg={type:'sync',code,token}
      const ack=await post({...msg,packets:[first,second]})
      assert.equal(ack.seq,seq+2)
      const late=await post({...msg,packets:[first]})
      assert.equal(late.seq,ack.seq)
      clients[n]=late
    }))
  }
  for(const s of clients) for(const p of s.state.players) {
    const expected=all[0].state.players.find(v=>v.id===p.id)
    assert.ok(Math.abs(p.x-expected.x)<.001)
  }
  const paused=await sync(0,{type:'pause'})
  assert.equal((await sync(2)).state.time,paused.state.time)
  await leave(0)
  const rest=await sync(1)
  assert.equal(rest.state.players.length,3)
  const index=clients.findIndex(c=>c?.id===rest.state.host)
  assert.ok(index>0)
  assert.equal((await sync(index,{type:'resume'})).state.mode,'playing')
  console.log('Private room OK: 4 clients, capacity, concurrent moves, late packets, sync, pause and host handoff.')
} finally {
  for(const [n,s] of clients.entries()) if(s) await leave(n).catch(()=>console.log('Cleanup will use room expiry'))
  for(const [key,durations] of times) console.log(key+' (ms)',durations.join(', '))
}
