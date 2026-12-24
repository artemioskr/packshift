import { LEVELS, FILLS, TOYS, distance } from './levels'
import { available, byOrder, recipient, stationById, ticket } from './world'
import type { Order, Player, World } from './world'

export interface Guide {
  target?:string
  text:string
  order?:number
  wait?:boolean
}
export function instruction(w:World,p:Player,selected=0):Guide {
  const h=p.hand
  const benches=w.benches
  const pack=(index:number,text:string):Guide=>({target:'pack'+index,text,order:benches[index].order})
  if(h?.kind==='parcel') {
    if(!h.labeled&&LEVELS[w.level].needsLabel)
      return {text:'Наклейте штрихкод',target:'label0',order:h.order}
    return {text:'Отнесите посылку на отгрузку',target:'out0',order:h.order}
  }
  if(h?.kind==='toy') {
    const free=benches.map((b,i)=>({b,i})).filter(({b})=>!b.order)
      .sort((a,b)=>distance(stationById(w,'pack'+a.i)!,p)-distance(stationById(w,'pack'+b.i)!,p))[0]
    if(free) return {target:'pack'+free.i,text:'Положите игрушку в коробку',order:h.order}
    return {text:recipient(w,p)?'Столы заняты. Передайте груз (Q)':'Столы заняты. Положите груз (Q)',order:h.order}
  }
  if(h?.kind==='fill') {
    const i=benches.findIndex(b=>b.order&&!b.done&&byOrder(w,b.order)?.fill===h.type)
    if(i!==-1) return pack(i,'Добавьте наполнитель в коробку')
    const waiting=benches.find(b=>b.order&&!b.done)
    if(waiting) {
      const o=byOrder(w,waiting.order)!
      return {target:'fill'+o.fill,text:'Смените наполнитель на «'+FILLS[o.fill]+'»',order:o.id}
    }
    return {target:'fill'+h.type,text:'Верните наполнитель или передайте его'}
  }
  const task=(o:Order):Guide|undefined=>{
    const d=w.drops.find(d=>d.item.kind!=='fill'&&d.item.order===o.id)
    if(d) return {text:'Поднимите груз '+ticket(o.id),target:d.id,order:o.id}
    const index=benches.findIndex(b=>b.order===o.id)
    if(index!==-1) {
      const b=benches[index]
      if(b.done) return b.done<=w.time ? pack(index,'Заберите готовую посылку') : {...pack(index,'Идёт упаковка…'),wait:true}
      if(w.players.some(other=>other!==p&&other.hand?.kind==='fill'&&other.hand.type===o.fill) && !selected) return undefined
      return {target:'fill'+o.fill,text:'Возьмите наполнитель «'+FILLS[o.fill]+'»',order:o.id}
    }
    if(available(w,o.id)&&benches.some(b=>!b.order)) {
      return {target:'in'+o.toy,text:'Заберите на приёмке · '+TOYS[o.toy],order:o.id}
    }
  }
  const selectedOrder=byOrder(w,selected)
  if(selectedOrder) {
    const g=task(selectedOrder)
    if(g) return g
  }
  const queue=w.orders.slice().sort((a,b)=>{
    const rank=(o:Order)=>benches.some(b=>b.order===o.id)?0:1
    return rank(a)-rank(b)||a.due-b.due
  })
  for(const order of queue) {
    const hint=task(order)
    if(hint) return hint
  }
  return {text:'Помогите напарнику с упаковкой'}
}

export function progress(w:World,o:Order) {
  const b=w.benches.find(b=>b.order===o.id)
  if(b) return b.done?(b.done<=w.time?'Готово':'Упаковка'):'В коробке'
  const item=[...w.players.map(p=>p.hand),...w.drops.map(d=>d.item)].find(h=>h&&h.kind!=='fill'&&h.order===o.id)
  if(item?.kind==='parcel') return LEVELS[w.level].needsLabel&&!item.labeled?'Штрихкод':'К отправке'
  if(item) return 'В работе'
  return ''
}
