import test from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../src/game/session'
import { roomApi } from '../src/server/api'
import { MemoryStore } from '../src/server/store'

test('browser session: overlapping reads, out-of-order writes, and actions during an older response',async()=>{
  const original={fetch:globalThis.fetch,window:globalThis.window,document:globalThis.document,location:globalThis.location}
  const store=new MemoryStore()
  let now=10000,tick:(()=>void)|undefined
  const flights:Array<()=>Promise<void>>=[]
  const advance=()=>new Promise<void>(resolve=>setImmediate(resolve))
  const runTimer=()=>{
    assert.ok(tick,'the session should have another poll scheduled')
    const fn=tick; tick=undefined;fn()
  }
  Object.assign(globalThis,{
    window:{setTimeout:(fn:()=>void)=>{tick=fn;return 0}},
    document:{hidden:false},location:{protocol:'https:'},
    fetch:(_url:string,options:RequestInit)=>{
      const req=new Request('https://game.test/api/room',options)
      if(JSON.parse(String(options.body)).type!=='sync')return roomApi(req,store,now)
      return new Promise<Response>(resolve=>{
        flights.push(async()=>{now+=105;resolve(await roomApi(req,store,now));await advance()})
      })
    }
  })
  const s=new Session()
  try {
    await s.connect('','Саша')
    const events:string[]=[]
    s.onEffect=e=>events.push(e.type)
    runTimer() // idle, still pending
    s.input({type:'start'})
    runTimer()
    assert.equal(flights.length,2)
    s.input({type:'move',x:1,z:0,dt:.1,auto:false})
    await flights[1]()
    assert.equal(s.world.mode,'playing')
    assert.ok(Math.abs(s.player.x-.52)<.001)
    runTimer() // movement
    await flights[0]() // older read
    s.input({type:'ping',x:5,z:2})
    runTimer() // cumulative movement + ping
    assert.equal(flights.length,4)
    await flights[3]() // arrives early
    await flights[2]() // late and no longer relevant
    assert.ok(Math.abs(s.player.x-.52)<.001)
    assert.deepEqual(events,['start','ping'])
    assert.equal(s.status,'connected')
    s.input({type:'pause'})
    runTimer()
    s.input({type:'resume'})
    await flights[4]()
    assert.equal(s.world.mode,'playing')
    runTimer()
    await flights[5]()
    assert.equal(s.world.mode,'playing')
    runTimer()
    s.leave(false)
    await flights[6]()
    assert.equal(s.online,false)
    assert.equal(s.world.mode,'ready')
  }finally {
    Object.assign(globalThis,original)
  }
})
