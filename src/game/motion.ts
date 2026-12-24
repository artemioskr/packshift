import { HALF_D, HALF_W, PLAYER_SPEED, RADIUS, clamp, closestPoint, distance, rectDistance } from './levels'
import type { Level, Point, Rect } from './levels'

export interface Body extends Point {
  angle: number
  dashLeft: number
  dashCooldown: number
}
export function fits(level: Level, p: Point, pad = RADIUS) {
  return Math.abs(p.x) <= HALF_W-pad && Math.abs(p.z) <= HALF_D-pad &&
    !level.obstacles.some(r=>rectDistance(p,r)<pad-.00001)
}
export function beltSpeed(level: Level, p: Point) {
  return level.belts.find(r=>rectDistance(p,r)<.02)?.speed || 0
}
function constrain(p: Point, level: Level) {
  for (let i=0;i<2;i++) {
    p.x=clamp(p.x, -HALF_W+RADIUS, HALF_W-RADIUS)
    p.z=clamp(p.z, -HALF_D+RADIUS, HALF_D-RADIUS)
    for (const r of level.obstacles) {
      if (Math.abs(p.x-r.x)>r.w/2+RADIUS || Math.abs(p.z-r.z)>r.d/2+RADIUS) continue
      const c=closestPoint(p,r), d=distance(c,p)
      if (d>=RADIUS||d<1e-8) continue
      p.x=c.x+(p.x-c.x)*RADIUS/d
      p.z=c.z+(p.z-c.z)*RADIUS/d
    }
  }
}

export function stepMotion(p:Body,level:Level,dt:number,dx:number,dz:number,auto=false) {
  p.dashCooldown=Math.max(0,p.dashCooldown-dt)
  const len=Math.hypot(dx,dz)
  if (len>1) { dx/=len; dz/=len }
  if (p.dashLeft>0) {
    dx=Math.sin(p.angle)
    dz=Math.cos(p.angle)
  } else if (len>.01) p.angle=Math.atan2(dx,dz)
  while (dt>1e-7) {
    const step=Math.min(1/65,dt), speed=PLAYER_SPEED*(p.dashLeft>0?2.45:1)
    let vx=dx*speed, vz=dz*speed
    const belt=beltSpeed(level,p)
    if (auto && belt && p.dashLeft<=0) {
      // Steer into the belt to keep the pointer route on course.
      const along=belt*dx
      const gain=Math.sqrt(Math.max(0,speed*speed-belt*belt+along*along))+along
      vx=dx*gain
      vz=dz*gain
    } else vx+=belt
    p.x+=vx*step
    p.z+=vz*step
    constrain(p,level)
    p.dashLeft=Math.max(0,p.dashLeft-step)
    dt-=step
  }
}

// A fixed grid per floor, followed by line-of-sight smoothing for natural turns.
const SPACING=.265
const COLS=Math.ceil(2*HALF_W/SPACING), ROWS=Math.ceil(2*HALF_D/SPACING)
interface Grid { points:Point[]; links:number[][]; valid:number[] }
const grids=new WeakMap<Level,Grid>()
const clearPath=(p:Point,q:Point,level:Level,slack=.016)=>{
  const n=Math.ceil(distance(p,q)/.1)
  for(let i=1;i<n;i++) if(!fits(level,{x:p.x+(q.x-p.x)*i/n,z:p.z+(q.z-p.z)*i/n},RADIUS+slack)) return false
  return true
}
function getGrid(level:Level) {
  const cached=grids.get(level)
  if(cached) return cached
  const grid:Grid={points:[],links:[],valid:[]}
  for(let j=0;j<ROWS;j++) for(let i=0;i<COLS;i++){
    const p={x:(i-(COLS-1)/2)*SPACING,z:(j-(ROWS-1)/2)*SPACING}
    const k=grid.points.push(p)-1
    grid.links.push([])
    if(fits(level,p,RADIUS+.052)) grid.valid.push(k)
  }
  const pass=new Set(grid.valid)
  for(const k of grid.valid) for(const offset of [1,-1,COLS,-COLS,COLS+1,COLS-1,1-COLS,-1-COLS]){
    const next=k+offset
    if(pass.has(next)&&clearPath(grid.points[k],grid.points[next],level)) grid.links[k].push(next)
  }
  grids.set(level,grid)
  return grid
}
function nearest(grid:Grid,p:Point) {
  let min=Infinity,idx=-1
  for(const k of grid.valid){
    const c=grid.points[k], d=(c.x-p.x)**2+(c.z-p.z)**2
    if(d<min){ min=d;idx=k }
  }
  return idx
}
export function findPath(level:Level, start:Point, target:Point, station?:Rect): Point[] {
  const grid=getGrid(level), first=nearest(grid,start)
  const goal=station?target:grid.points[nearest(grid,target)]
  const heuristic=(p:Point)=> station?rectDistance(p,station):distance(p,goal)
  const arrived=(p:Point)=>heuristic(p)<(station?.w ? .86 : .05)
  if(station && arrived(start)) return []
  if(!station && fits(level,target,RADIUS+.015) && clearPath(start,target,level,0)) return [target]
  const g=new Float32Array(grid.points.length).fill(Infinity)
  const prev=new Int32Array(g.length).fill(-1)
  const open=new Set([first]), f=g.slice()
  g[first]=0; f[first]=heuristic(grid.points[first])
  let best=first
  while(open.size){
    let k=-1,min=Infinity
    for (const index of open) if(f[index]<min){min=f[index];k=index}
    const p=grid.points[k]
    if(heuristic(p)<heuristic(grid.points[best])) best=k
    if(arrived(p)){best=k;break}
    open.delete(k)
    for(const n of grid.links[k]){
      const cost=g[k]+distance(p,grid.points[n])
      if(cost>=g[n]-.00001) continue
      prev[n]=k
      g[n]=cost
      f[n]=cost+heuristic(grid.points[n])
      open.add(n)
    }
  }
  const points:Point[]=[]
  for(let k=best;k!==-1;k=prev[k]) points.push(grid.points[k])
  const route:Point[]=[]
  let pos=start
  while(points.length){
    let index=points.findIndex(next=>clearPath(pos,next,level,route.length?.028:0))
    if(index<0) index=points.length-1
    pos=points[index]
    route.push(pos)
    points.splice(index)
  }
  return route
}
