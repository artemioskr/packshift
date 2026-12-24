import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, REACH, SHIFT, distance, rectDistance } from '../src/game/levels'
import { findPath, fits, stepMotion } from '../src/game/motion'
import { act, addPlayer, advance, createWorld, stationById } from '../src/game/world'
import { instruction } from '../src/game/guide'
import type { World } from '../src/game/world'

function setup(level=0) {
  const w=createWorld(level)
  addPlayer(w,'A','Игрок')
  act(w,'A',{type:'start'})
  return w
}
function walk(w:World,id:string,player=0) {
  const p=w.players[player]
  const station=stationById(w,id)!
  const level=LEVELS[w.level]
  const path=findPath(level,p,station,station)
  for(const point of path) {
    for(let i=0;i<500;i++) {
      const d=distance(point,p)
      if(d<.074||rectDistance(p,station)<.88) break
      const dt=1/60
      stepMotion(p,level,dt,(point.x-p.x)/d,(point.z-p.z)/d,true)
      advance(w,dt)
      if(i===499) assert.fail('stuck: '+JSON.stringify({p,point,id,path}))
    }
  }
  assert.ok(rectDistance(p,station)<=REACH,'Cannot reach '+id+' from '+JSON.stringify(p))
}
function use(w:World,id:string,player=0) {
  walk(w,id,player)
  return act(w,w.players[player].id,{type:'act',target:id})
}

for(const level of LEVELS) {
  test(level.title+' · all stations are accessible, including against a belt',()=>{
    for(const src of level.stations) for(const dest of level.stations) {
      const w=setup(level.id)
      walk(w,src.id)
      walk(w,dest.id)
      assert.ok(fits(level,w.players[0],.46))
    }
  })
  test(level.title+' · guidance leads to three different deliveries and results',()=>{
    const w=setup(level.id)
    const p=w.players[0]
    for(let i=0;i<35&&w.sent<3;i++) {
      const hint=instruction(w,p)
      if(hint.wait){advance(w,2);continue}
      assert.ok(hint.target,hint.text)
      assert.equal(use(w,hint.target),undefined)
    }
    assert.equal(w.sent,3)
    assert.ok(w.score>=330)
    assert.equal(w.best,3)
    advance(w,SHIFT)
    assert.equal(w.mode,'results')
    assert.equal(w.time,SHIFT)
    act(w,p.id,{type:'start'})
    assert.equal(w.score,0)
    assert.equal(w.time,0)
  })
}
test('A wrong filler can be exchanged, a ready carton needs picking up',()=>{
  const w=setup()
  use(w,'in0')
  use(w,'pack0')
  use(w,'fill1')
  assert.match(use(w,'pack0')||'',/Бумага/)
  use(w,'fill0')
  use(w,'pack0')
  assert.match(use(w,'pack0')||'',/упаковывается/)
  advance(w,2)
  assert.equal(use(w,'pack0'),undefined)
  assert.equal(w.players[0].hand?.kind,'parcel')
  assert.equal(use(w,'out0'),undefined)
  assert.equal(w.sent,1)
  assert.equal(w.orders.length,3)
})
test('Expired items are removed even from the floor. A pause freezes the clock.',()=>{
  const w=setup()
  use(w,'in0')
  act(w,'A',{type:'drop'})
  assert.equal(w.drops.length,1)
  act(w,'A',{type:'pause'})
  const t=w.time
  advance(w,130)
  assert.equal(w.time,t)
  act(w,'A',{type:'resume'})
  advance(w,95)
  assert.equal(w.drops.length,0)
  assert.equal(w.late,1)
  assert.equal(w.orders.length,3)
})
test('Pass to player, wrong pickup rejected, only host can change level',()=>{
  const w=setup()
  const b=addPlayer(w,'B','Друг')!
  use(w,'in0')
  walk(w,'in0',1)
  assert.match(act(w,'B',{type:'act',target:'in0'})||'',/уже/)
  act(w,'A',{type:'drop'})
  assert.equal(b.hand?.kind,'toy')
  assert.equal(w.players[0].hand,null)
  act(w,'B',{type:'level',level:2})
  assert.equal(w.level,0)
  act(w,'A',{type:'level',level:2})
  assert.equal(w.level,2)
  assert.equal(w.players[1].hand,null)
})
