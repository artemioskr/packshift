import { addPlayer, advance, cleanName, createWorld, playerById } from './world'
import type { World, Effect } from './world'
import { pushCommand, runCommand } from './commands'
import type { Command, Packet } from './commands'
import type { Snapshot } from '../server/api'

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
  private pendingRound=0
  private queue:Packet[]=[]
  private inflight=new Set<number>()
  private ticket=0
  private lastApplied=0
  private confirmed=0
  private serverTime=0
  private sentAt=0
  private due=Infinity
  private failures=0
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
    this.inflight.clear()
    this.queue=[]
    this.due=Infinity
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
    this.seq=this.confirmed=data.seq
    this.serverTime=data.serverTime
    this.serial=data.state.serial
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
      if(this.pending.length>=96) return
      if(!this.pending.length)this.pendingRound=this.world.round
      pushCommand(this.pending,command)
    }
    const note=runCommand(this.world,this.id,command)
    if(this.online) {
      if(command.type!=='move') this.schedule(0)
      else if(this.pending.length===1) this.schedule(Math.max(0,94-(performance.now()-this.sentAt)))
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
    // At most two requests overlap. A player never has to wait for an
    // idle state read before they can send a new command.
    if(!this.online||this.inflight.size>=2||this.due<=performance.now()+ms)return
    clearTimeout(this.timer)
    this.due=performance.now()+ms
    this.timer=window.setTimeout(()=>{this.due=Infinity;void this.poll()},ms)
  }
  private async poll() {
    if(!this.online||this.inflight.size>=2)return
    const n=this.queue.reduce((sum,p)=>sum+p.commands.length,0)
    if(this.pending.length&&this.queue.length<4&&n+this.pending.length<=100) {
      // Include unacknowledged packets, in order, even if a previous request
      // is still in flight. Either arrival order is safe on the server.
      const commands=this.pending
      this.pending=[]
      this.queue.push({seq:++this.seq,round:this.pendingRound,commands})
    } else if(this.inflight.size) return
    const gen=this.generation,ticket=++this.ticket
    this.inflight.add(ticket)
    const start=this.sentAt=performance.now()
    const seq=this.seq
    let retry=0
    try {
      const data=await request({type:'sync',code:this.code,token:this.token,packets:this.queue})
      if(gen!==this.generation)return
      const elapsed=performance.now()-start
      if(data.seq<this.confirmed||data.seq===this.confirmed&&
        (data.serverTime<this.serverTime||data.serverTime===this.serverTime&&ticket<this.lastApplied))return
      this.lastApplied=Math.max(this.lastApplied,ticket)
      this.failures=0
      this.status='connected'
      this.confirmed=data.seq
      this.serverTime=data.serverTime
      this.queue=this.queue.filter(p=>p.seq>data.seq)
      this.world=data.state
      if(this.world.mode==='playing') advance(this.world,Math.min(elapsed*.0005,.24))
      this.effects()
      if(data.message)this.onNotice(data.message)
      // A newer prediction must survive a response for an earlier position.
      for(const packet of this.queue) if(packet.round===this.world.round)
        for(const command of packet.commands)runCommand(this.world,this.id,command)
      if(this.pendingRound===this.world.round) {
        for(const command of this.pending)runCommand(this.world,this.id,command)
      } else this.pending=[]
      this.onState()
    } catch (e) {
      if(gen!==this.generation||ticket<this.lastApplied||seq<this.confirmed)return
      if(e instanceof ConnectionError&&[400,401,403,404].includes(e.status)) {
        this.leave(false)
        this.onDisconnect(e.message)
        return
      }
      this.failures++
      if(this.failures>=2) this.status='retrying'
      retry=Math.min(4400,255*2**this.failures)
      this.onState()
    } finally {
      this.inflight.delete(ticket)
      if(this.generation===gen&&this.online) {
        const active=this.world.mode==='playing'
        const urgent=this.pending.some(c=>c.type!=='move')
        const interval=this.pending.length?(urgent?0:94):active?144:676
        // Do not poll twice when an existing request covers all new inputs.
        if(this.pending.length||!this.inflight.size) {
          const delay=document.hidden&&!this.pending.length?850:Math.max(8,interval-(performance.now()-this.sentAt))
          this.schedule(retry||delay)
        }
      }
    }
  }
}
