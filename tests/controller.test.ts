import test from 'node:test'
import assert from 'node:assert/strict'
import { Controls } from '../src/game/controls'
import { Session } from '../src/game/session'
import { instruction } from '../src/game/guide'
import type { Stage } from '../src/graphics/view'
import { LEVELS,SHIFT } from '../src/game/levels'

const mock={addEventListener:()=>{},focus:()=>{}}
Object.assign(globalThis,{window:mock})
const stage={canvas:mock,clickMark:()=>{}} as unknown as Stage
for(const level of LEVELS) {
  for(const frame of [1/60,1/24,.096]) test(level.title+' at '+Math.round(1/frame)+' fps · play a full shift using only interact clicks',()=>{
    const s=new Session()
    const c=new Controls(s,stage)
    s.input({type:'level',level:level.id})
    s.input({type:'start'})
    let notice=''
    s.onNotice=message=>{ notice=message }
    const w=s.world
    let lastIssue=0
    for(let i=0;i<Math.ceil((SHIFT+1)/frame);i++) {
      if(w.mode==='results')break
      if(!c.dest&&!c.path.length&&w.time-lastIssue>.02) {
        const g=instruction(w,s.player)
        if(!g.wait&&g.target){c.go(g.target);lastIssue=w.time}
      }
      s.advance(frame)
      c.step(frame)
    }
    assert.equal(w.mode,'results')
    assert.equal(notice,'')
    assert.equal(w.late,0)
    assert.ok(w.sent>13,'sent '+w.sent)
    assert.ok(w.score>=level.stars[2],'score '+w.score)
  })
}
