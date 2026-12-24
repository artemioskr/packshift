export interface RoomRow { version:number; state:string; expires:number }
export interface GameStore {
  get(code:string):Promise<RoomRow|undefined>
  insert(code:string,row:RoomRow):Promise<boolean>
  update(code:string,version:number,row:RoomRow):Promise<boolean>
  sweep(now:number):Promise<void>
}

interface D1Prepared {
  bind(...params:(string|number)[]):D1Prepared
  first<T>():Promise<T|null>
  run():Promise<{meta:{changes:number}}>
}
export interface D1 { prepare(sql:string):D1Prepared }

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
  async update(code:string,version:number,row:RoomRow) {
    const r=await this.db.prepare('UPDATE rooms SET version=?,state=?,expires=? WHERE code=? AND version=?')
      .bind(row.version,row.state,row.expires,code,version).run()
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
  async update(code:string,version:number,row:RoomRow) {
    if(this.data.get(code)?.version!==version) return false
    this.data.set(code,row)
    return true
  }
  async sweep(now:number) {
    for(const [code,row] of this.data) if(row.expires<now) this.data.delete(code)
  }
}
