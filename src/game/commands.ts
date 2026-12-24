import { LEVELS, clamp } from './levels'
import { stepMotion } from './motion'
import { act, playerById } from './world'
import type { Action, World } from './world'

export type Move={ type:'move'; dt:number; x:number; z:number; auto:boolean }
export type Command=Move|Action
export interface Packet {seq:number;round:number;commands:Command[]}

// The client predicts these same inputs between authoritative snapshots.
export function runCommand(w:World,id:string,c:Command) {
  if(c.type==='move') {
    const p=playerById(w,id)
    if(p&&w.mode==='playing') stepMotion(p,LEVELS[w.level],clamp(c.dt,0,.4),clamp(c.x,-1,1),clamp(c.z,-1,1),!!c.auto)
    return
  }
  return act(w,id,c)
}

export function pushCommand(batch:Command[],c:Command) {
  const last=batch[batch.length-1]
  if(c.type==='move'&&last?.type==='move'&&last.auto===c.auto&&last.dt+c.dt<=.25&&
    Math.abs(last.x-c.x)<.001&&Math.abs(last.z-c.z)<.001) {
    last.dt+=c.dt
  } else batch.push({...c})
}
