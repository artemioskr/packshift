import { addPlayer, advance, cleanName, createWorld, playerById } from './world'
import type { World, Effect } from './world'
import { pushCommand, runCommand } from './commands'
import type { Command } from './commands'
import type { Snapshot } from '../server/api'

interface Packet {seq:number;round:number;commands:Command[]}
export type LinkStatus='solo'|'connected'|'retrying'
class ConnectionError extends Error {
  constructor(public status:number,message:string) { super(message) }
}
export function localGet(key:string,def='') {
  try {return localStorage.getItem('parcel.'+key)??def} catch{return def}
}
export function localSet(key:string,value:string) {
  try {localStorage.setItem('parcel.'+key,value)}catch{}
}
function remember(code:string,token:string) {
  try{
    if(code) sessionStorage.setItem('pack.session',JSON.stringify({code,token}))
    else sessionStorage.removeItem('pack.session')
  }catch{}
}
export function savedSession():{code:string;token:string}|undefined {
  try{return JSON.parse(sessionStorage.getItem('pack.session')||'null')||undefined}catch{return}
}
export const isOfflineFile=()=>location.protocol==='file:'||location.protocol==='data:'||location.protocol==='blob:'
async function request(data:object):Promise<Snapshot>{
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),6000)
  try {
    const response=await fetch('/api/room',{
      method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
      signal:controller.signal,body:JSON.stringify(data)
    })
    let result:Snapshot
    try {result=await response.json()}
    catch {throw new ConnectionError(503,'Сервер комнаты недоступен')}
    if(!response.ok) throw new ConnectionError(response.status,result.message||'Не удалось подключиться')
    if(!result.state||!result.id) throw new ConnectionError(503,'Нет ответа от сервера комнаты')
    return result
  } catch(e) {
    if(e instanceof ConnectionError) throw e
    throw new ConnectionError(0,'Не удалось связаться с сервером. Проверьте сеть')
  } finally {clearTimeout(timer)}
}
export class Session {
  id='local'
  code=''
  name=localGet('name')
  world:World=createWorld()
  status:LinkStatus='solo'
  onEffect:(effect:Effect)=>void=()=>{}
  onNotice:(message:string)=>void=()=>{}
  onState:()=>void=()=>{}
  onDisconnect:(message:string)=>void=()=>{}
  private generation=0
  private token=''
  private serial=0
  private seq=0
  private pending:Command[]=[]
  private inflight?:Packet
  private acknowledgedRound=0
  private sentAt=0
  private failures=0
  private busy=false
  private timer=0
  get online(){ return !!this.code }
  get host(){return this.world.host===this.id}
  get player(){return playerById(this.world,this.id)!}
  constructor(){
    const saved=Number(localGet('level','0'))
    this.solo([0,1,2].includes(saved)?saved:0)
  }
  private solo(level:number) {
    this.status='solo'
    this.id='local';this.code='';this.token=''
    this.world=createWorld(level,Date.now()>>>0)
    addPlayer(this.world,this.id,this.name)
    this.serial=0
    this.pending=[]
    this.inflight=undefined
    this.busy=false
    this.failures=0
    clearTimeout(this.timer)
  }
  async connect(code:string,name:string,token?:string) {
    const gen=++this.generation
    const nick=cleanName(name)
    if(isOfflineFile()) throw Error('Для кооператива откройте сетевую версию')
    const data=await request({type:code?'join':'create',level:this.world.level,code,token,name:nick})
    if(gen!==this.generation) return
    this.name=nick
    if(nick) localSet('name',nick)
    this.code=data.code
    this.token=data.token
    this.id=data.id
    this.world=data.state
    this.seq=data.seq
    this.serial=data.state.serial
    this.acknowledgedRound=data.state.round
    this.status='connected'
    this.sentAt=performance.now()
    remember(data.code,data.token)
    this.onState()
    this.schedule(0)
  }
  rename(name:string) {
    const nick=cleanName(name)
    if(nick) {
      this.name=nick
      localSet('name',nick)
      this.input({type:'name',name:nick})
    }
  }
  leave(inform=true) {
    this.generation++
    if(this.code&&inform) void request({type:'leave',code:this.code,token:this.token}).catch(()=>{})
    this.solo(this.world.level)
    remember('','')
    this.onState()
  }
  advance(dt:number) {
    if(this.status==='retrying') return
    advance(this.world,dt)
    if(!this.online) this.effects()
  }
  input(command:Command) {
    if(this.status==='retrying') return
    if(this.online) {
      if(this.pending.length>=90) return
      pushCommand(this.pending,command)
    }
    const note=runCommand(this.world,this.id,command)
    if(this.online) {
      if(!this.busy&&command.type!=='move') this.schedule(0)
      else if(!this.busy&&this.pending.length===1) this.schedule(Math.max(0,82-(performance.now()-this.sentAt)))
    } else {
      this.effects()
      if(note) this.onNotice(note)
    }
    if(command.type!=='move') this.onState()
  }
  private effects() {
    for(const e of this.world.effects) if(e.id>this.serial) this.onEffect(e)
    this.serial=Math.max(this.serial,this.world.serial)
  }
  private schedule(ms:number) {
    clearTimeout(this.timer)
    if(this.online) this.timer=window.setTimeout(()=>void this.poll(),ms)
  }
  private async poll() {
    if(!this.online||this.busy) return
    const gen=this.generation
    this.busy=true
    const start=this.sentAt=performance.now()
    if(!this.inflight) {
      const commands=this.pending
      this.pending=[]
      this.inflight={commands,round:this.acknowledgedRound,seq:commands.length?++this.seq:this.seq}
    }
    let next=140
    try {
      const data=await request({type:'sync',code:this.code,token:this.token,...this.inflight})
      if(gen!==this.generation) return
      const elapsed=performance.now()-start
      this.inflight=undefined
      this.failures=0
      this.status='connected'
      // An older empty poll may finish after the local player pressed Start.
      // Keep that pending command until the server actually sees it.
      if(this.acknowledgedRound!==data.state.round&&this.world.round!==data.state.round) this.pending=[]
      this.acknowledgedRound=data.state.round
      this.world=data.state
      if(this.world.mode==='playing') advance(this.world,Math.min(elapsed*.0005,.12))
      this.effects()
      if(data.message) this.onNotice(data.message)
      // Preserve motion and actions submitted while this request was in flight.
      for(const command of this.pending) runCommand(this.world,this.id,command)
      this.onState()
      const active=this.world.mode==='playing'
      const action=this.pending.some(c=>c.type!=='move')
      const interval=this.pending.length?(action?12:85):active?144:676
      next=Math.max(8,interval-elapsed)
      if(document.hidden) next=1100
    } catch (e) {
      if(gen!==this.generation) return
      if(e instanceof ConnectionError&&[400,401,403,404].includes(e.status)) {
        this.leave(false)
        this.onDisconnect(e.message)
        return
      }
      this.failures++
      if(this.failures>=2) this.status='retrying'
      next=Math.min(4400,255*2**this.failures)
      this.onState()
    } finally {
      if(this.generation===gen) {
        this.busy=false
        this.schedule(next)
      }
    }
  }
}
