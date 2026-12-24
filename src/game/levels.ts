export type Point = { x: number; z: number }
export type Rect = Point & { w: number; d: number }
export type Obstacle = Rect & { id: string }
export type Station = Obstacle & { kind: 'in' | 'out' | 'fill' | 'pack' | 'label' | 'bin'; slot: number }
export type Belt = Rect & { speed: number }
export type Level = {
  id: number
  name: string
  title: string
  summary: string
  stars: [number, number, number]
  spawn: Point[]
  stations: Station[]
  obstacles: Obstacle[]
  belts: Belt[]
  props: (Obstacle & { kind: 'forklift' | 'shelves' | 'rack' | 'boxes' | 'pallet' | 'trolley' | 'fence' })[]
  needsLabel: boolean
  orderTime: number
  theme: number
}
export const SHIFT = 300
export const WIDTH = 22, DEPTH = 11.6
export const HALF_W = WIDTH / 2, HALF_D = DEPTH / 2
export const RADIUS = .47
export const REACH = 1.24
export const PLAYER_SPEED = 5.2
export const PACK_TIME = 1.55
export const DASH_COOLDOWN = 2.15

export const TOYS = ['Утёнок', 'Ракета', 'Геймпад'] as const
export const FILLS = ['Бумага', 'Пупырка', 'Пенопласт'] as const
export const TOY_KEYS = ['duck','rocket','pad'] as const
export const FILL_KEYS = ['paper','bubble','foam'] as const
export const FILL_COLORS = ['#ffb545','#53bddf','#ae87ed']
export const PLAYER_COLORS = ['#ffbd19','#4bb4ff','#ff647a','#5fdda1']
export const PLAYER_TITLES = ['Янтарь','Лазурь','Коралл','Мята']
export const MAX_PLAYERS = 4
export const IN_X = -6.73, OUT_X = 6.73
export const DOCK_W = 5.46, DOCK_Z = -4.46

const rect = (id: string, x: number, z: number, w: number, d: number): Obstacle => ({id,x,z,w,d})
function makeLevel(id: number, name: string, title: string, summary: string, stars: [number,number,number]): Level {
  const stations: Station[] = []
  const props: Level['props'] = []
  const belts: Belt[] = []
  const add = (kind: Station['kind'], slot: number, x: number, z: number, w: number, d: number) =>
    stations.push({ ...rect(kind + slot,x,z,w,d),kind,slot })
  const prop = (kind: Level['props'][number]['kind'], x: number,z: number,w: number,d: number) =>
    props.push({...rect('decor'+props.length,x,z,w,d),kind})
  const pack = (slot: number, x: number, z: number) => add('pack',slot,x,z,3.2,1.86)
  const fill = (slot: number, x: number, z: number) => add('fill',slot,x,z,2.22,1.76)
  for (let i=0;i<3;i++) add('in',i,IN_X+(i-1)*DOCK_W/3,DOCK_Z,DOCK_W/3,2.64)
  add('out',0,OUT_X,DOCK_Z,DOCK_W,2.64)
  const spawn = [{x:0,z:.35},{x:1.75,z:1.14},{x:-1.75,z:1.14},{x:0,z:2.08}]

  if (id===0) {
    pack(0,-4.23,.54)
    pack(1,4.23,.54)
    fill(0,-2.62,4.62)
    fill(1,0,4.62)
    fill(2,2.62,4.62)
    prop('shelves',0,-5,5.75,1.6)
    prop('forklift',-9.17,4.1,3.55,3.4)
    prop('trolley',9.3,4.3,3.25,2.92)
    prop('rack',-10.3,-4.5,1.32,2.5)
    prop('boxes',10.27,-4.48,1.38,2.45)
    prop('pallet',9.95,-.55,2,2.35)
    add('bin',0,-10.16,-.52,1.26,1.38)
  } else if (id===1) {
    pack(0,-5.62,1.3)
    pack(1,5.62,1.3)
    fill(0,-4.8,4.7)
    fill(1,0,4.7)
    fill(2,4.8,4.7)
    add('label',0,0,-4.65,2.85,2.04)
    add('bin',0,10.15,-.55,1.26,1.38)
    belts.push({x:0,z:-1.54,w:16.5,d:1.46,speed:2.82},{x:0,z:2.93,w:8.6,d:1.05,speed:-2.7})
    prop('boxes',-10,-4.55,1.32,2.39)
    prop('rack',10.25,-4.5,1.32,2.5)
    prop('trolley',-9.4,.8,2.85,2.75)
    prop('pallet',-9.8,4.57,2.32,2.4)
    prop('forklift',9.2,4.1,3.55,3.4)
    prop('pallet',-2.61,-4.9,1.83,1.74)
    prop('pallet',2.61,-4.9,1.83,1.74)
  } else {
    pack(0,-7.72,.38)
    pack(1,7.72,.38)
    fill(0,-2.43,-4.68)
    fill(1,0,-4.68)
    fill(2,2.43,-4.68)
    add('label',0,0,4.55,2.85,2.04)
    add('bin',0,10.11,-.86,1.26,1.38)
    prop('fence',-3.54,.12,.8,4.7)
    prop('fence',3.54,.12,.8,4.7)
    prop('pallet',-10.25,-4.48,1.35,2.4)
    prop('rack',10.25,-4.52,1.33,2.4)
    prop('forklift',-9.18,4.25,3.55,3)
    prop('trolley',9.1,4.27,3.25,2.97)
    belts.push({x:-4.8,z:4.65,w:4.84,d:1.45,speed:-2.8},{x:4.8,z:4.65,w:4.84,d:1.45,speed:2.8})
  }
  return {id,name,title,summary,stars,spawn,stations,props,obstacles:[...stations,...props],belts,
    needsLabel:id!==0,orderTime:[95,85,78][id],theme:[0x356288,0x426064,0x624f8c][id]}
}
export const LEVELS = [
  makeLevel(0,'Склад №1','Первая смена','Примите игрушку, добавьте наполнитель и отправьте посылку.',[600,1350,2200]),
  makeLevel(1,'Склад №2','Конвейеры','Быстрые ленты и новый этап. Наклейте штрихкод перед отправкой.',[500,1200,1950]),
  makeLevel(2,'Склад №3','Эстафета','В центре тесно. Передавайте грузы через перегородки и ставьте штрихкоды.',[450,1050,1800])
]
export const clamp = (v:number,lo:number,hi:number) => Math.min(hi,Math.max(lo,v))
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z)
export function rectDistance(p:Point,r:Rect) {
  return Math.hypot(Math.max(0, Math.abs(p.x-r.x)-r.w/2), Math.max(0, Math.abs(p.z-r.z)-r.d/2))
}
export function closestPoint(p:Point,r:Rect): Point {
  return {x:clamp(p.x,r.x-r.w/2,r.x+r.w/2),z:clamp(p.z,r.z-r.d/2,r.z+r.d/2)}
}
