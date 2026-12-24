import { LEVELS, MAX_PLAYERS, clamp } from '../game/levels'
import { addPlayer, advance, cleanName, createWorld, playerById, removePlayer } from '../game/world'
import type { World } from '../game/world'
import { runCommand } from '../game/commands'
import type { Command, Packet } from '../game/commands'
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
  packets?:Packet[]
}
type Input={
  type:'join'|'sync'|'leave'
  now:number
  token?:string
  member?:Member
  name?:string
  packets?:Packet[]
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
function makeMember(now:number):Member {
  return {id:randomId().slice(0,12),token:randomId(),last:now,seq:0,budget:.6,stamp:now,ping:0}
}
function enroll(r:Room,member:Member,name:unknown) {
  addPlayer(r.world,member.id,cleanName(name))
  r.members.push(member)
  return member
}
// Rebuild each command from its typed fields before adding it to the room.
// No client-supplied state, timestamps, or extra properties reach the log.
function cleanCommand(cmd:Command):Command|undefined {
  if(!cmd||typeof cmd!=='object') return
  switch(cmd.type) {
    case 'move':
      if(!Number.isFinite(cmd.x)||!Number.isFinite(cmd.z)||!Number.isFinite(cmd.dt)) return
      return {type:'move',x:clamp(cmd.x,-1,1),z:clamp(cmd.z,-1,1),dt:clamp(cmd.dt,0,.4),auto:!!cmd.auto}
    case 'ping':
      if(Number.isFinite(cmd.x)&&Number.isFinite(cmd.z)) return {type:'ping',x:cmd.x,z:cmd.z}
      return
    case 'act':
      if(cmd.target===undefined||typeof cmd.target==='string'&&cmd.target.length<28) return {type:'act',target:cmd.target}
      return
    case 'name': return {type:'name',name:cleanName(cmd.name)}
    case 'level': if(Number.isSafeInteger(cmd.level)) return {type:'level',level:cmd.level}
      return
    case 'reset':case 'start':case 'pause':case 'resume':case 'dash':case 'drop':
      return {type:cmd.type}
  }
}
function packets(body:Message):Packet[]|undefined {
  if(body.commands!==undefined&&!Array.isArray(body.commands)) return
  // Accept clients on the previous release as well as cumulative packets.
  const source=body.packets??(body.commands?.length?[{seq:body.seq!,round:body.round!,commands:body.commands}]:[])
  if(!Array.isArray(source)||source.length>4) return
  let count=0,last=0
  const out:Packet[]=[]
  for(const p of source){
    if(!p||!Array.isArray(p.commands)||!Number.isSafeInteger(p.seq)||!Number.isSafeInteger(p.round)||p.seq<=last) return
    count+=p.commands.length
    if(count>100)return
    last=p.seq
    out.push({seq:p.seq,round:p.round,commands:p.commands.map(cleanCommand).filter((c):c is Command=>!!c)})
  }
  return out
}
function execute(r:Room,member:Member,batch:Command[]) {
  let message:string|undefined
  member.budget=clamp(member.budget+(r.time-member.stamp)/1000,0,2.4)
  member.stamp=r.time
  for (const cmd of batch) {
    if(cmd.type==='move') {
      const dt=clamp(cmd.dt,0,Math.min(.4,member.budget))
      if(!dt) continue
      member.budget-=dt
      runCommand(r.world,member.id,{...cmd,dt})
      continue
    }
    if(cmd.type==='ping') {
      if(r.time-member.ping<500) continue
      member.ping=r.time
    }
    message=runCommand(r.world,member.id,cmd)||message
  }
  return message
}
interface Outcome {member?:Member;note?:string;full?:boolean}
// Replaying a row must never generate fresh timestamps, IDs or randomness.
function apply(room:Room,input:Input):Outcome {
  const w=room.world,time=Math.max(input.now,room.time)
  advance(w,(time-room.time)/1000)
  room.time=time
  let m=room.members.find(p=>p.token===input.token)
  for(const stale of room.members.filter(p=>p!==m&&time-p.last>IDLE)) {
    room.members=room.members.filter(p=>p!==stale)
    removePlayer(w,stale.id)
  }
  let note:string|undefined
  if(input.type==='join') {
    if(!m) {
      if(room.members.length>=MAX_PLAYERS) return {full:true}
      m=enroll(room,input.member!,input.name)
    }
  } else {
    if(!m||!playerById(w,m.id)) return {}
    if(input.type==='leave') {
      room.members=room.members.filter(n=>n!==m)
      removePlayer(w,m.id)
    } else for(const batch of input.packets||[]) {
      if(batch.seq<=m.seq)continue
      if(batch.round===w.round) note=execute(room,m,batch.commands)||note
      m.seq=batch.seq
    }
  }
  m.last=time
  return {member:m,note}
}
function fold(row:RoomRow) {
  const lines=row.state.split('\n'),room=JSON.parse(lines[0]) as Room
  let last:Outcome={}
  for(let i=1;i<lines.length;i++) last=apply(room,JSON.parse(lines[i]))
  return {room,last,entries:lines.length-1}
}
const missing=()=>error(404,'Комната не найдена. Проверьте код')
const invalid=()=>error(401,'Связь прервалась. Войдите в комнату снова')
export async function roomApi(req:Request,store:GameStore,now=Date.now()):Promise<Response> {
  if(req.method!=='POST') return error(405,'Нужен POST')
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return error(415,'Нужен JSON')
  const origin=req.headers.get('origin')
  if(origin&&origin!=='null'&&req.headers.get('sec-fetch-site')==='cross-site') return error(403,'Войдите на сайт игры')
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
    const m=enroll(room,makeMember(now),body.name)
    await store.sweep(now)
    for (let i=0;i<8;i++) {
      const code=createCode()
      if(await store.insert(code,{version:1,expires:now+TTL,state:JSON.stringify(room)})) return welcome(code,room,m)
    }
    return error(503,'Не удалось создать комнату. Попробуйте ещё раз')
  }

  const code=typeof body.code==='string'?body.code.toUpperCase():''
  if(!/^[A-Z2-9]{5}$/.test(code)) return error(400,'Введите 5 символов кода')
  const token=typeof body.token==='string'&&/^[a-f0-9]{32}$/.test(body.token)?body.token:undefined
  if(body.type!=='join'&&!token)return invalid()
  const input:Input={type:body.type,now,token}
  if(body.type==='join') {
    input.name=cleanName(body.name)
    input.member=makeMember(now)
  } else if(body.type==='sync') {
    input.packets=packets(body)
    if(!input.packets) return error(400,'Некорректные действия')
    if(!input.packets.length) {
      const row=await store.get(code)
      if(!row||row.expires<now) return missing()
      const {room}=fold(row),m=room.members.find(p=>p.token===token)
      if(!m)return invalid()
      if(now-m.last<3500&&!room.members.some(p=>now-p.last>IDLE)) {
        apply(room,input)
        return welcome(code,room,m)
      }
    }
  }

  const row=await store.append(code,JSON.stringify(input),now,TTL,body.type==='join'?undefined:token)
  if(!row) {
    const known=token&&await store.get(code)
    return known&&known.expires>=now?invalid():missing()
  }
  const {room,last,entries}=fold(row)
  if(entries>=10||row.state.length>=28_000||body.type==='leave'||!last.member) {
    if(!room.members.length) room.world=createWorld(room.world.level,room.world.seed)
    const expires=room.time+(room.members.length?TTL:60_000)
    await store.compact(code,row,JSON.stringify(room),expires)
  }
  if(last.full)return error(409,'В комнате уже четыре игрока')
  if(!last.member)return invalid()
  return welcome(code,room,last.member,last.note)
}
