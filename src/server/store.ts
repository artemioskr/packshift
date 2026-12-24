export interface RoomRow { version:number; state:string; expires:number }
export interface GameStore {
  get(code:string):Promise<RoomRow|undefined>
  insert(code:string,row:RoomRow):Promise<boolean>
  append(code:string,line:string,now:number,ttl:number,token?:string):Promise<RoomRow|undefined>
  compact(code:string,prefix:RoomRow,state:string,expires:number):Promise<boolean>
  sweep(now:number):Promise<void>
}

interface D1Prepared {
  bind(...params:(string|number)[]):D1Prepared
  first<T>():Promise<T|null>
  run():Promise<{meta:{changes:number}}>
}
export interface D1 { prepare(sql:string):D1Prepared }

// State is a JSON snapshot followed by newline-delimited inputs. The first
// line is also a valid snapshot from the original single-JSON room format.
// One atomic UPDATE records the input and returns the precise history that
// client should see. Concurrent writers do not spin in a read/modify loop.
const marker=(token?:string)=>token?'"token":"'+token+'"':''
export class D1Store implements GameStore {
  constructor(private db:D1) {}
  async get(code:string){
    return await this.db.prepare('SELECT version,state,expires FROM rooms WHERE code=?').bind(code).first<RoomRow>()||undefined
  }
  async insert(code:string,row:RoomRow) {
    const r=await this.db.prepare('INSERT OR IGNORE INTO rooms (code,version,expires,state) VALUES (?,?,?,?)')
      .bind(code,row.version,row.expires,row.state).run()
    return r.meta.changes>0
  }
  async append(code:string,line:string,now:number,ttl:number,token?:string) {
    return await this.db.prepare(
      'UPDATE rooms SET version=version+1,state=state||char(10)||?,expires=max(expires,?) '+
      'WHERE code=? AND expires>=? AND instr(state,?)>0 RETURNING version,state,expires'
    ).bind(line,now+ttl,code,now,marker(token)).first<RoomRow>()||undefined
  }
  async compact(code:string,prefix:RoomRow,state:string,expires:number) {
    // Match the exact prefix. If new inputs arrived, keep the full suffix.
    // length() must run in SQLite rather than JS, including for non-BMP names.
    const r=await this.db.prepare(
      'UPDATE rooms SET state=?1||substr(state,length(?2)+1),expires=CASE WHEN version=?3 THEN ?4 ELSE expires END '+
      'WHERE code=?5 AND instr(state,?2)=1'
    ).bind(state,prefix.state,prefix.version,expires,code).run()
    return r.meta.changes>0
  }
  async sweep(now:number) {
    await this.db.prepare('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires < ? LIMIT 100)').bind(now).run()
  }
}

export class MemoryStore implements GameStore {
  data=new Map<string,RoomRow>()
  async get(code:string){ return this.data.get(code) }
  async insert(code:string,row:RoomRow) {
    if(this.data.has(code)) return false
    this.data.set(code,row)
    return true
  }
  async append(code:string,line:string,now:number,ttl:number,token?:string) {
    const row=this.data.get(code)
    if(!row||row.expires<now||!row.state.includes(marker(token))) return
    const next={state:row.state+'\n'+line,expires:Math.max(row.expires,now+ttl),version:row.version+1}
    this.data.set(code,next)
    return next
  }
  async compact(code:string,prefix:RoomRow,state:string,expires:number){
    const row=this.data.get(code)
    if(!row||!row.state.startsWith(prefix.state)) return false
    this.data.set(code,{...row,state:state+row.state.slice(prefix.state.length),expires:row.version===prefix.version?expires:row.expires})
    return true
  }
  async sweep(now:number) {
    for(const [code,row] of this.data) if(row.expires<now) this.data.delete(code)
  }
}
