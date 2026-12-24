import { DASH_COOLDOWN, FILLS, LEVELS, MAX_PLAYERS, PACK_TIME, REACH, SHIFT, TOYS, clamp, closestPoint, distance, rectDistance } from './levels'
import type { Point, Station } from './levels'
import type { Body } from './motion'
import { fits } from './motion'

export type Item =
  | { kind: 'toy'; order: number; type: number }
  | { kind: 'fill'; type: number }
  | { kind: 'parcel'; order: number; type: number; labeled: boolean }
export type Player = Body & { id:string; color:number; name:string; hand:Item|null; sent:number }
export interface Drop extends Point { id:string; item:Item }
export type Order = { id:number; toy:number; fill:number; due:number; duration:number }
export type Bench = { order:number; done:number }
export type EventType = 'pick'|'return'|'put'|'wrap'|'sealed'|'label'|'send'|'late'|'pass'|'drop'|'ping'|'start'|'end'|'join'|'leave'
export interface Effect extends Point { id:number; time:number; actor:string; type:EventType; value?:number; text?:string }
export type Mode = 'ready'|'playing'|'paused'|'results'
export interface World {
  level: number
  mode: Mode
  time: number
  score: number
  sent: number
  late: number
  streak: number
  best: number
  players: Player[]
  orders: Order[]
  benches: Bench[]
  drops: Drop[]
  effects: Effect[]
  serial: number
  nextOrder: number
  seed: number
  host: string
  round: number
}
export type Action =
  | {type:'start'|'reset'|'pause'|'resume'|'dash'|'drop'}
  | {type:'act';target?:string}
  | {type:'level';level:number}
  | {type:'name';name:string}
  | {type:'ping';x:number;z:number}

export const playerById=(w:World,id:string)=>w.players.find(p=>p.id===id)
export const byOrder=(w:World,id:number)=>w.orders.find(o=>o.id===id)
export const stationById=(w:World,id:string)=>LEVELS[w.level].stations.find(s=>s.id===id)
export const stars=(w:World)=>LEVELS[w.level].stars.filter(s=>w.score>=s).length
export const itemName=(i:Item) => i.kind==='parcel'?'Посылка':i.kind==='toy'?TOYS[i.type]:FILLS[i.type]
export const ticket=(id:number)=>'№'+String(id).padStart(2,'0')
export const cleanName=(s:unknown)=>typeof s==='string'?s.normalize('NFKC').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().replace(/\s+/g,' ').slice(0,14):''
export function makePlayer(level:number,id:string,color:number,name:string): Player {
  return {...LEVELS[level].spawn[color],angle:0,dashLeft:0,dashCooldown:0,color,id,name:cleanName(name)||'Курьер '+(color+1),hand:null,sent:0}
}
export function createWorld(level=0,seed=431): World {
  const w: World={level,mode:'ready',time:0,score:0,sent:0,late:0,streak:0,best:0,players:[],orders:[],
    benches:[{order:0,done:0},{order:0,done:0}],drops:[],effects:[],serial:0,nextOrder:1,seed,host:'',round:0}
  for(let i=0;i<3;i++) addOrder(w,i,i)
  return w
}
export function addPlayer(w:World,id:string,name='') {
  if(w.players.length>=MAX_PLAYERS||playerById(w,id)) return
  const color=[0,1,2,3].find(c=>!w.players.some(p=>p.color===c))!
  const p=makePlayer(w.level,id,color,name)
  if(!w.players.length) w.host=id
  else effect(w,p,'join',p,undefined,p.name)
  w.players.push(p)
  return p
}
export function removePlayer(w:World,id:string) {
  const p=playerById(w,id)
  if(!p) return
  if(p.hand&&w.drops.length<12) drop(w,p,false)
  w.players=w.players.filter(player=>player!==p)
  if(w.host===id) w.host=w.players[0]?.id||''
  effect(w,p,'leave',p,undefined,p.name)
}
function changeRound(w:World,level:number,mode:Mode) {
  const base=createWorld(level,w.seed)
  base.players=w.players.map(p=>makePlayer(level,p.id,p.color,p.name))
  base.host=w.host
  base.serial=w.serial
  base.round=w.round+1
  base.mode=mode
  Object.assign(w,base)
  if(mode==='playing') effect(w,null,'start',{x:0,z:0})
}
function random(w:World) {
  w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0
  return w.seed/4294967296
}
function addOrder(w:World,toy:number,first?:number) {
  const duration=LEVELS[w.level].orderTime+(first??0)*12-Math.min(18,Math.floor(w.sent/3)*3)
  const fill=first===undefined?Math.floor(random(w)*3):(first+w.level)%3
  w.orders.push({id:w.nextOrder++,toy,fill,due:w.time+duration,duration})
}
export function effect(w:World,p:Player|null,type:EventType,point:Point,value?:number,text?:string) {
  w.effects.push({id:++w.serial,time:w.time,actor:p?.id||'',type,x:point.x,z:point.z,value,text})
  if(w.effects.length>20) w.effects.shift()
}
export function available(w:World,order:number) {
  return !w.players.some(p=>p.hand&&p.hand.kind!=='fill'&&p.hand.order===order)
    && !w.benches.some(b=>b.order===order)
    && !w.drops.some(d=>d.item.kind!=='fill'&&d.item.order===order)
}
function replaceOrder(w:World,o:Order) {
  for(const p of w.players) if(p.hand&&p.hand.kind!=='fill'&&p.hand.order===o.id) p.hand=null
  for(const b of w.benches) if(b.order===o.id) b.order=b.done=0
  w.drops=w.drops.filter(d=>d.item.kind==='fill'||d.item.order!==o.id)
  w.orders=w.orders.filter(other=>other.id!==o.id)
  addOrder(w,o.toy)
}
export function advance(w:World,seconds:number) {
  if(w.mode!=='playing'||seconds<=0) return
  const prev=w.time
  w.time=Math.min(SHIFT,w.time+seconds)
  if(w.time>=SHIFT) {
    w.mode='results'
    effect(w,null,'end',{x:0,z:0},stars(w))
    return
  }
  for(const [index,b] of w.benches.entries()) if(b.done>prev && b.done<=w.time)
    effect(w,null,'sealed',stationById(w,'pack'+index)!,b.order)
  for(const order of w.orders.slice()) if(order.due<=w.time) {
    w.streak=0
    w.late++
    effect(w,null,'late',stationById(w,'in'+order.toy)!,order.id)
    replaceOrder(w,order)
  }
  w.effects=w.effects.filter(e=>w.time-e.time<4.5)
}

export function canAct(w:World,p:Player,s:Station): boolean {
  const h=p.hand
  switch(s.kind) {
    case 'in': return !h?available(w,w.orders.find(o=>o.toy===s.slot)!.id):h.kind==='toy'&&h.type===s.slot
    case 'out': return h?.kind==='parcel' && (h.labeled || !LEVELS[w.level].needsLabel)
    case 'fill': return !h||h.kind==='fill'
    case 'bin': return !!h
    case 'label': return h?.kind==='parcel'&&!h.labeled
    case 'pack': {
      const b=w.benches[s.slot]
      if(!b.order) return h?.kind==='toy'
      if(b.done) return !h&&b.done<=w.time
      return h?.kind==='fill'&&byOrder(w,b.order)?.fill===h.type
    }
  }
}

export function describeAction(w:World,p:Player,s:Station): string {
  const item=p.hand
  switch(s.kind) {
    case 'in': return item?.kind==='toy'?'Вернуть игрушку':'Взять · '+TOYS[s.slot]
    case 'out': return 'Отправить посылку'
    case 'fill': return item?.kind==='fill'&&item.type===s.slot?'Вернуть наполнитель':'Взять · '+FILLS[s.slot]
    case 'bin': return 'Вернуть на склад'
    case 'label': return 'Наклеить штрихкод'
    case 'pack': return !w.benches[s.slot].order?'Положить в коробку':w.benches[s.slot].done?'Забрать посылку':'Упаковать'
  }
}

export interface Target {id:string; text:string; at:Point; valid:boolean}
export function nearby(w:World,p:Player):Target|undefined {
  const choices:(Target&{rank:number})[]=[]
  if(!p.hand) for(const d of w.drops) if(distance(d,p)<REACH+.15)
    choices.push({id:d.id,text:'Поднять · '+itemName(d.item),at:d,valid:true,rank:distance(d,p)-1.5})
  for(const s of LEVELS[w.level].stations) {
    const d=rectDistance(p,s)
    if(d>REACH) continue
    const at=closestPoint(p,s), valid=canAct(w,p,s)
    const bias=(at.x-p.x)*Math.sin(p.angle)+(at.z-p.z)*Math.cos(p.angle)
    let rank=d-.19*bias+.035*distance(at,s)+(valid?0:4)
    if(s.kind==='bin'||(s.kind==='in'&&p.hand)) rank+=.5
    choices.push({id:s.id,text:describeAction(w,p,s),at:s,valid,rank})
  }
  return choices.sort((a,b)=>a.rank-b.rank)[0]
}
function transfer(w:World,p:Player,s:Station): string|undefined {
  const hand=p.hand
  const take=(item:Item|null,type:EventType='pick')=>{ p.hand=item; effect(w,p,type,s) }
  switch(s.kind) {
    case 'in': {
      if(hand?.kind==='toy'&&hand.type===s.slot) {take(null,'return');break}
      if(hand) return 'Сначала освободите руки'
      const order=w.orders.find(o=>o.toy===s.slot)!
      if(!available(w,order.id)) return 'Этот заказ уже в работе'
      take({kind:'toy',order:order.id,type:s.slot})
      break
    }
    case 'pack': {
      const b=w.benches[s.slot]
      if(!b.order) {
        if(hand?.kind!=='toy') return 'Сначала положите игрушку с приёмки'
        b.order=hand.order
        take(null,'put')
      } else {
        const order=byOrder(w,b.order)!
        if(b.done) {
          if(b.done>w.time) return 'Коробка ещё упаковывается'
          if(hand) return 'Освободите руки, чтобы забрать посылку'
          b.order=b.done=0
          take({kind:'parcel',order:order.id,type:order.toy,labeled:false})
        } else {
          if(hand?.kind==='toy') return 'Этот стол занят'
          if(hand?.kind!=='fill'||hand.type!==order.fill) return 'Нужен наполнитель «'+FILLS[order.fill]+'»'
          b.done=w.time+PACK_TIME
          take(null,'wrap')
        }
      }
      break
    }
    case 'fill':
      if(hand&&hand.kind!=='fill') return 'Сначала положите груз на стол'
      if(hand?.type===s.slot) take(null,'return')
      else take({kind:'fill',type:s.slot})
      break
    case 'bin':
      if(!hand) return 'Здесь можно вернуть лишний груз'
      take(null,'return')
      break
    case 'label':
      if(hand?.kind!=='parcel') return 'Сюда нужна упакованная посылка'
      if(hand.labeled) return 'Штрихкод уже на месте'
      hand.labeled=true
      effect(w,p,'label',s)
      break
    case 'out': {
      if(hand?.kind!=='parcel') return 'Принесите готовую посылку'
      if(LEVELS[w.level].needsLabel&&!hand.labeled) return 'Сначала наклейте штрихкод'
      const order=byOrder(w,hand.order)
      if(!order) return 'Заказ уже закрыт'
      const points=100+Math.ceil((order.due-w.time)/order.duration*4)*5+Math.min(w.streak,5)*10+(LEVELS[w.level].needsLabel?20:0)
      w.score+=points; w.sent++; w.streak++; p.sent++
      w.best=Math.max(w.best,w.streak)
      effect(w,p,'send',s,points,ticket(order.id))
      replaceOrder(w,order)
      break
    }
  }
}
function interact(w:World,p:Player,target?:string) {
  const id=target||nearby(w,p)?.id
  if(!id) return 'Подойдите ближе к станции'
  const dropIndex=w.drops.findIndex(d=>d.id===id)
  if(dropIndex!==-1) {
    if(p.hand) return 'Сначала освободите руки'
    const d=w.drops[dropIndex]
    if(distance(p,d)>REACH+.15) return 'Подойдите ближе к грузу'
    p.hand=d.item
    w.drops.splice(dropIndex,1)
    effect(w,p,'pick',d)
    return
  }
  const station=stationById(w,id)
  if(!station) return 'Груз уже забрали'
  if(rectDistance(p,station)>REACH+.001) return 'Подойдите ближе к станции'
  p.angle=Math.atan2(station.x-p.x,station.z-p.z)
  return transfer(w,p,station)
}
export function recipient(w:World,p:Player) {
  return w.players.filter(other=>other!==p&&!other.hand&&distance(other,p)<2.78)
    .sort((a,b)=>distance(a,p)-distance(b,p))[0]
}
function drop(w:World,p:Player,allowPass=true): string|undefined {
  if(!p.hand) return 'В руках ничего нет'
  const other=allowPass&&recipient(w,p)
  if(other) {
    other.hand=p.hand
    p.hand=null
    effect(w,p,'pass',other,other.color,other.name)
    return
  }
  if(w.drops.length>=12) return 'На полу много вещей. Лишнее — в корзину'
  let pt={x:p.x,z:p.z}
  for(const a of [0,.75,-.75,1.57,-1.57,Math.PI]) {
    const c={x:p.x+Math.sin(p.angle+a)*.84,z:p.z+Math.cos(p.angle+a)*.84}
    if(fits(LEVELS[w.level],c,.35)&&w.drops.every(d=>distance(c,d)>.79)) {pt=c;break}
  }
  w.drops.push({...pt,id:'drop'+(w.serial+1),item:p.hand})
  p.hand=null
  effect(w,p,'drop',pt)
}

export function act(w:World,id:string,a:Action):string|undefined {
  const p=playerById(w,id)
  if(!p) return 'Игрок не найден'
  if(a.type==='name') {
    const name=cleanName(a.name)
    if(!name) return 'Введите имя'
    p.name=name
    return
  }
  if(['start','pause','resume','level','reset'].includes(a.type) && w.host!==id) return 'Доступно ведущему комнаты'
  switch(a.type) {
    case 'level':
      if(!Number.isInteger(a.level)||!LEVELS[a.level]) return 'Неизвестный склад'
      changeRound(w,a.level,'ready');return
    case 'start':
      if(w.mode!=='playing') changeRound(w,w.level,'playing')
      return
    case 'reset': changeRound(w,w.level,'ready');return
    case 'pause': if(w.mode==='playing') w.mode='paused';return
    case 'resume': if(w.mode==='paused') w.mode='playing';return
  }
  if(w.mode!=='playing') return
  switch(a.type) {
    case 'act': return interact(w,p,a.target)
    case 'drop': return drop(w,p)
    case 'dash': {
      if(p.dashCooldown>0) return
      p.dashCooldown=DASH_COOLDOWN
      p.dashLeft=.152
      return
    }
    case 'ping':
      if(Number.isFinite(a.x)&&Number.isFinite(a.z))
        effect(w,p,'ping',{x:clamp(a.x,-11,11),z:clamp(a.z,-5.7,5.7)},p.color,p.name)
      return
  }
}
