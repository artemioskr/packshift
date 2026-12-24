import { LEVELS, MAX_PLAYERS, clamp } from '../game/levels'
import { addPlayer, advance, cleanName, createWorld, playerById, removePlayer } from '../game/world'
import type { World } from '../game/world'
import { runCommand } from '../game/commands'
import type { Command } from '../game/commands'
import type { GameStore,RoomRow } from './store'

const TTL=30*60*1000
const IDLE=32_000
const CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomId=()=>crypto.randomUUID().replace(/-/g,'')
function createCode() {
  const a=crypto.getRandomValues(new Uint8Array(5))
  return Array.from(a,n=>CHARS[n%CHARS.length]).join('')
}
interface Member {
  id:string
  token:string
  last:number
  seq:number
  budget:number
  stamp:number
  ping:number
}
interface Room {
  time:number
  world:World
  members:Member[]
}
type Message = {
  type:'create'|'join'|'sync'|'leave'
  code?:string
  name?:string
  token?:string
  level?:number
  seq?:number
  round?:number
  commands?:Command[]
}
export interface Snapshot {
  code:string
  id:string
  token:string
  state:World
  seq:number
  message?:string
  serverTime:number
}
function error(status:number,message:string) {return Response.json({message},{status,headers:{'Cache-Control':'no-store'}})}
function welcome(code:string,room:Room,m:Member,message?:string) {
  const snapshot:Snapshot={code,id:m.id,token:m.token,state:room.world,seq:m.seq,message,serverTime:room.time}
  return Response.json(snapshot,{headers:{'Cache-Control':'no-store'}})
}
function enroll(r:Room,name:unknown,now:number) {
  const member:Member={id:randomId().slice(0,12),token:randomId(),last:now,seq:0,budget:.6,stamp:now,ping:0}
  addPlayer(r.world,member.id,cleanName(name))
  r.members.push(member)
  return member
}
function encode(room:Room,v:number): RoomRow {
  return {version:v,expires:room.time+TTL,state:JSON.stringify(room)}
}
const legal=new Set(['move','name','start','reset','resume','level','pause','ping','act','dash','drop'])
function execute(r:Room,member:Member,batch:Command[]) {
  let message:string|undefined
  member.budget=clamp(member.budget+(r.time-member.stamp)/1000,0,1.8)
  member.stamp=r.time
  for (const cmd of batch) {
    if(!cmd||typeof cmd!=='object'||!legal.has(cmd.type)) continue
    if(cmd.type==='move') {
      if(!Number.isFinite(cmd.x)||!Number.isFinite(cmd.z)||!Number.isFinite(cmd.dt)) continue
      const dt=clamp(cmd.dt,0,Math.min(.4,member.budget))
      if(!dt) continue
      member.budget-=dt
      runCommand(r.world,member.id,{type:'move',x:cmd.x,z:cmd.z,auto:!!cmd.auto,dt})
      continue
    }
    if(cmd.type==='ping') {
      if(r.time-member.ping<500) continue
      member.ping=r.time
    }
    if(cmd.type==='act'&&cmd.target!==undefined&&typeof cmd.target!=='string') continue
    message=runCommand(r.world,member.id,cmd)||message
  }
  return message
}
export async function roomApi(req:Request,store:GameStore,now=Date.now()):Promise<Response> {
  if(req.method!=='POST') return error(405,'Нужен POST')
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return error(415,'Нужен JSON')
  const origin=req.headers.get('origin')
  if(origin&&origin!=='null'&&new URL(req.url).host!==new URL(origin).host && req.headers.get('sec-fetch-site')==='cross-site')
    return error(403,'Войдите на сайт игры')
  if(Number(req.headers.get('content-length'))>24576) return error(413,'Слишком большой запрос')
  let body:Message
  try {
    const text=await req.text()
    if(text.length>24576) return error(413,'Слишком большой запрос')
    body=JSON.parse(text)
  } catch {return error(400,'Некорректные данные')}
  if(!body||typeof body!=='object'||!['create','join','sync','leave'].includes(body.type)) return error(400,'Неизвестный запрос')
  if(body.type==='create') {
    const level=typeof body.level==='number'&&Number.isInteger(body.level)&&LEVELS[body.level]?body.level:0
    const room:Room={members:[],time:now,world:createWorld(level,crypto.getRandomValues(new Uint32Array(1))[0])}
    const m=enroll(room,body.name,now)
    await store.sweep(now)
    for (let i=0;i<8;i++) {
      const code=createCode()
      if(await store.insert(code,encode(room,1))) return welcome(code,room,m)
    }
    return error(503,'Не удалось создать комнату. Попробуйте ещё раз')
  }

  const code=typeof body.code==='string'?body.code.toUpperCase():''
  if(!/^[A-Z2-9]{5}$/.test(code)) return error(400,'Введите 5 символов кода')
  if(body.commands!==undefined&&(!Array.isArray(body.commands)||body.commands.length>100)) return error(400,'Некорректные действия')
  // Conditional writes serialize simultaneous actions from different Workers.
  // Empty polls can derive the clock from the last commit without writing.
  for(let tries=0;tries<9;tries++) {
    const row=await store.get(code)
    if(!row||row.expires<now) return error(404,'Комната не найдена. Проверьте код')
    const room=JSON.parse(row.state) as Room, w=room.world
    const time=Math.max(now,room.time)
    advance(w,(time-room.time)/1000)
    room.time=time
    let dirty=false
    let m=room.members.find(p=>p.token===body.token)
    for(const stale of room.members.filter(p=>p!==m&&time-p.last>IDLE)) {
      room.members=room.members.filter(p=>p!==stale)
      removePlayer(w,stale.id)
      dirty=true
    }
    let note:string|undefined
    if(body.type==='join') {
      if(!m) {
        if(room.members.length>=MAX_PLAYERS) return error(409,'В комнате уже четыре игрока')
        m=enroll(room,body.name,time)
      }
      dirty=true
    } else {
      if(!m||!playerById(w,m.id)) return error(401,'Связь прервалась. Войдите в комнату снова')
      if(body.type==='leave') {
        room.members=room.members.filter(n=>n!==m)
        removePlayer(w,m.id)
        dirty=true
      } else if(body.commands?.length&&typeof body.seq==='number'&&Number.isSafeInteger(body.seq)&&body.seq>m.seq) {
        if(body.round===w.round) note=execute(room,m,body.commands)
        m.seq=body.seq
        dirty=true
      }
    }
    if(time-m.last>=3500) dirty=true
    if(dirty) {
      m.last=time
      const updated=encode(room,row.version+1)
      if(!room.members.length) updated.expires=time+60_000
      if(!await store.update(code,row.version,updated)) continue
    }
    return welcome(code,room,m,note)
  }
  return error(503,'Синхронизация занята, повторите запрос')
}
