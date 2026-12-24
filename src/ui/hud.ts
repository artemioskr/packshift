import { DASH_COOLDOWN, FILLS, LEVELS, PACK_TIME, PLAYER_COLORS, SHIFT, TOYS, clamp } from '../game/levels'
import { byOrder, describeAction, itemName, nearby, recipient, stationById, ticket } from '../game/world'
import { instruction, progress } from '../game/guide'
import type { Effect,World } from '../game/world'
import type { Point } from '../game/levels'
import type { Session } from '../game/session'
import { localGet,localSet } from '../game/session'
import type { Controls } from '../game/controls'
import type { Stage } from '../graphics/view'
import type { AudioDesk } from './audio'
import { artFill,artItem,artPlayer,artToy,brand,escapeHtml,icon,image,keys,mapArt,star } from './art'

export const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
function html(el:HTMLElement,value:string) {
  if(el.dataset.value!==value) { el.innerHTML=value;el.dataset.value=value }
}
const setText=(el:HTMLElement,value:string)=>{if(el.textContent!==value) el.textContent=value}
const remaining=(seconds:number)=>{
  const s=Math.max(0,Math.ceil(seconds))
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export function best(level:number) {
  const x=Number(localGet('best'+level))
  return Number.isFinite(x)?x:0
}
export function bestStars(level:number) {
  const score=best(level)
  return LEVELS[level].stars.filter(s=>score>=s).length
}
const starRow=(n:number)=>'<span class="star-row">'+[0,1,2].map(i=>star(i<n)).join('')+'</span>'
const getKeys=()=>`<div class="key-guide">
  <span>${keys('W','A','S','D')} Ходить</span>
  <span>${keys('E')} Действие</span>
  <span>${keys('Q')} <i id="drop-tip">Положить</i></span>
  <span>${keys('Shift')} Рывок</span>
  <span>${keys('Esc')} Меню</span>
</div>`
const button=(id:string,label:string,content:string,cls='icon-btn')=>'<button type="button" class="btn '+cls+'" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+content+'</button>'
function skeleton() {
  return `<header class="top">
    ${brand}
    <div id="tickets" class="tickets"></div>
    <div class="scoreboard" aria-label="Счёт и время">
      <div id="points">${star()}<b id="score">0</b></div>
      <span></span>
      <div id="timer">${icon('clock')}<b id="clock">5:00</b></div>
      <div id="combo"></div>
    </div>
    <nav>
      ${button('coop','Играть вместе',icon('people')+'<span>Играть вместе</span>','btn-blue coop')}
      ${button('sound','Выключить звук',icon('sound'))}
      ${button('menu','Настройки',icon('settings'))}
    </nav>
  </header>
  <footer class="bottom">
    <div class="ready-bar">
      ${button('level','Выбор склада',mapArt+'<div><b id="level-name">Склад №1</b><div id="map-stars"></div></div>'+icon('down','chev'),'level-btn')}
      <div class="main-action">
        ${button('start','Начать смену',icon('play')+'<span>Начать смену</span>','btn-gold start-btn')}
        <div class="wait-host" id="wait-host">${icon('clock')} Ждём ведущего</div>
      </div>
      ${button('help','Как играть',icon('help')+'<span>Как играть</span>','help-btn')}
    </div>
    <div class="play-bar">
      <div class="hand" id="hand"></div>
      <div class="instructions">
        <button id="objective" type="button"></button>
        ${getKeys()}
      </div>
      <div class="play-meta">
        ${button('quick-help','Как играть',icon('help'))}
        <div class="power" id="power" title="Рывок">${icon('dash')}</div>
      </div>
      <div class="touch-controls">
        <div id="joystick" class="joystick"><div></div></div>
        <div class="touch-buttons">
          ${button('touch-dash','Рывок',icon('dash'),'touch-key')}
          ${button('touch-drop','Передать или положить',icon('drop'),'touch-key')}
          ${button('touch-act','Действие',icon('hand'),'touch-key btn-gold')}
        </div>
      </div>
    </div>
  </footer>
  <div id="connection" hidden>Восстанавливаем связь…</div>`
}
interface Pop { node:HTMLElement; born:number; at:Point; y:number; fixed:boolean }
export class Hud {
  private avatars=new Map<string,HTMLElement>()
  private benchLabels:HTMLElement[]=[]
  private aim:HTMLButtonElement
  private bursts:Pop[]=[]
  private time=0
  private ticketSignature=''
  private hintSignature=''
  private handSignature=''
  private lastMode=''
  private lastScore=-1
  private lastTime=-1
  private lastRound=-1
  private noticeTimer=0
  private lastLevel=-1
  private modeKey=''
  private aimTarget=''
  private selected=0
  private aimName=''
  private plateSize=1
  private currentObjective=''
  hints=localGet('hints','1')==='1'
  onOpen:(panel:string)=>void=()=>{}
  onStart:()=>void=()=>{}
  onLayout:()=>void=()=>{}
  constructor(public session:Session,public stage:Stage,public controls:Controls,public sound:AudioDesk) {
    $('hud').innerHTML=skeleton()
    const wire=(id:string,fn:()=>void)=>{
      $(id).onclick=()=>{$(id).blur();fn()}
    }
    wire('coop',()=>this.onOpen(session.online?'room':'connect'))
    wire('sound',()=>this.toggleSound())
    wire('menu',()=>controls.openMenu())
    wire('level',()=>this.onOpen('levels'))
    wire('help',()=>this.onOpen('help'))
    wire('quick-help',()=>this.onOpen('help'))
    wire('start',()=>this.onStart())
    wire('objective',()=>{ if(this.currentObjective) this.controls.go(this.currentObjective) })
    wire('touch-act',()=>controls.action())
    wire('touch-drop',()=>controls.drop())
    wire('touch-dash',()=>controls.dash())
    controls.bindStick($('joystick'))
    const marks=$('markers')
    this.aim=document.createElement('button')
    this.aim.type='button'
    this.aim.id='aim'
    this.aim.className='aim hidden'
    this.aim.innerHTML='<span class="beacon"><svg viewBox="0 0 42 38" aria-hidden="true"><path d="M13 3h16v13h9L21 34 4 16h9Z" stroke="#1b283f" stroke-linejoin="round" stroke-width="5" fill="#ffb712"/><path d="M15 5h12v13h6L21 29 9 18h6Z" fill="#ffdb37"/><path d="M17 8h7" stroke="white" opacity=".8" stroke-linecap="round" stroke-width="2.2"/></svg></span>'
    this.aim.onclick=()=>{this.aim.blur();if(this.aimTarget)this.controls.go(this.aimTarget)}
    marks.appendChild(this.aim)
    for(let i=0;i<2;i++) {
      const node=document.createElement('button')
      node.className='bench-label'
      node.type='button'
      node.onclick=()=>{node.blur();this.controls.go('pack'+i)}
      marks.appendChild(node); this.benchLabels.push(node)
    }
    this.refreshSound()
    this.update()
  }
  toggleSound(){this.sound.toggleSound();this.refreshSound()}
  refreshSound(){
    html($('sound'),icon(this.sound.enabled?'sound':'mute'))
    $('sound').title=this.sound.enabled?'Выключить звук (M)':'Включить звук (M)'
    $('sound').setAttribute('aria-label',$('sound').title)
  }
  guide() {
    const {world:w,player:p}=this.session
    if(!this.hints||!p||w.mode!=='playing')return
    if(this.selected&&!byOrder(w,this.selected)) this.selected=0
    return instruction(w,p,this.selected)
  }
  toggleHints(){
    this.hints=!this.hints
    localSet('hints',this.hints?'1':'0')
    this.selected=0
    this.hintSignature=''
  }
  update(){
    const {world:w,online,host,player:p,code}=this.session
    const ready=w.mode==='ready'
    const state=[w.mode,w.level,code,host,w.players.length,this.session.status].join('-')
    if(state!==this.modeKey) {
      this.modeKey=state
      $('game').classList.toggle('is-ready',ready)
      $('game').classList.toggle('is-online',online)
      $('game').classList.toggle('is-host',host)
      $('level-name').textContent=LEVELS[w.level].name
      html($('map-stars'),starRow(bestStars(w.level)))
      $('menu').title=ready?'Настройки (Esc)':'Меню (Esc)'
      $('menu').setAttribute('aria-label',$('menu').title)
      html($('menu'),icon(ready?'settings':'pause'))
      html($('coop'),icon('people')+(online?'<span class="room-code">'+escapeHtml(code)+'</span><b>'+w.players.length+'/4</b>':'<span>Играть вместе</span>'))
      $('coop').title=online?'Комната '+code:'Играть вместе'
      $('coop').setAttribute('aria-label',$('coop').title)
      $('connection').hidden=this.session.status!=='retrying'
      if(this.lastMode!==w.mode||this.lastLevel!==w.level) this.onLayout()
      this.lastMode=w.mode
      this.lastLevel=w.level
    }
    if(this.lastRound!==w.round) {
      this.selected=0
      this.lastRound=w.round
      this.ticketSignature=''
    }
    if(w.score!==this.lastScore) {
      setText($('score'),String(w.score))
      if(w.score&&this.lastScore>=0)$('points').animate([{transform:'scale(1.22)'},{transform:'scale(1)'}],{duration:280,easing:'ease-out'})
      this.lastScore=w.score
    }
    const combo=$('combo')
    combo.hidden=w.streak<2
    if(!combo.hidden)setText(combo,'Серия ×'+w.streak)
    const secs=Math.max(0,Math.ceil(SHIFT-w.time))
    if(this.lastTime!==secs){
      setText($('clock'),remaining(secs))
      $('timer').classList.toggle('urgent',secs<=30)
      if(secs<11&&secs>0&&w.mode==='playing'&&this.lastTime>secs) this.sound.play('tick')
      this.lastTime=secs
    }
    if(ready||!p)return
    const power=clamp(1-p.dashCooldown/DASH_COOLDOWN,0,1)
    $('power').style.setProperty('--ready',Math.round(power*360)+'deg')
    $('power').classList.toggle('cooling',power<1)
    $('touch-dash').classList.toggle('cooling',power<1)
    const guide=this.guide()
    const signature=w.orders.map(o=>o.id+':'+progress(w,o)+':'+o.fill+':'+o.toy).join('|')+'-'+guide?.order+'-'+this.selected
    if(this.ticketSignature!==signature){
      this.ticketSignature=signature
      $('tickets').innerHTML=w.orders.map(o=>{
        const state=progress(w,o)
        const caption=ticket(o.id)+' · '+TOYS[o.toy]+' + '+FILLS[o.fill]+(state?' · '+state:'')
        return `<button class="receipt ${guide?.order===o.id?'chosen':''}" aria-label="${caption}" title="${caption}" data-ticket="${o.id}">
          <span class="receipt-title"><b>${ticket(o.id)}</b><small>${state}</small></span>
          <span class="goods">${artToy(o.toy)}${icon('plus')}${artFill(o.fill)}</span>
          <span class="life"><span></span></span>
        </button>`
      }).join('')
      for(const node of $('tickets').querySelectorAll<HTMLButtonElement>('.receipt')){
        node.onclick=()=>{
          node.blur()
          const selected=Number(node.dataset.ticket)
          this.selected=this.selected===selected?0:selected
          this.hints=true
          this.sound.play('click')
          this.update()
        }
      }
    }
    const rows=$('tickets').children
    for(let i=0;i<rows.length;i++){
      const bar=rows[i].lastElementChild!.firstElementChild as HTMLElement
      const o=w.orders[i],percent=clamp((o.due-w.time)/o.duration,0,1)
      bar.style.transform='scaleX('+percent.toFixed(3)+')'
      bar.style.background=percent>.55?'#2ecf8c':percent>.22?'#ffb517':'#ff5749'
    }
    const pass=!!p.hand&&recipient(w,p)
    const hand=p.hand, handKey=JSON.stringify(hand)+':'+(pass?pass.id:'')
    if(handKey!==this.handSignature){
      this.handSignature=handKey
      const desc=hand?itemName(hand):'Пусто'
      $('hand').innerHTML=`<span class="hand-slot ${hand?'filled':''}">${hand?artItem(hand):icon('hand')}</span><div><small>В руках</small><strong>${desc}</strong></div>`
      setText($('drop-tip'),pass?'Передать':'Положить')
      html($('touch-drop'),icon(pass?'people':'drop'))
    }
    const near=nearby(w,p)
    const valid=near?.valid
    // The clickable objective follows the selected order, even while the
    // courier walks past a different (also usable) rack or dispatch desk.
    const recommended=valid&&(!guide?.target||guide?.target===near.id)
    const target=recommended?near.id:guide?.target
    this.currentObjective=target||''
    const same=target&&this.controls.dest===target
    const text=recommended?near.text:guide?.text||(valid?near.text:'Подойдите к станции')
    const label=guide?.order?ticket(guide.order):''
    const key=[text,target,label,same,recommended].join('|')
    if(key!==this.hintSignature){
      this.hintSignature=key
      const obj=$<HTMLButtonElement>('objective')
      obj.disabled=!target
      obj.className=recommended?'immediate':''
      obj.innerHTML=(recommended?keys('E'):label?'<b>'+label+'</b>':icon('target'))+'<span>'+text+'</span>'
      obj.title=target?'Нажмите, чтобы подойти и выполнить действие':''
    }
  }

  position(dt:number) {
    this.time+=dt
    const {world:w,id}=this.session
    const stage=this.stage
    const {width,height,top,bottom}=stage.layout
    const scale=clamp(stage.project({x:0,z:0}).scale/52,.74,1.18)
    if(scale!==this.plateSize){ $('markers').style.setProperty('--plate',String(scale));this.plateSize=scale }
    const ready=w.mode==='ready'
    const tags=$('markers')
    for(const [key,el] of this.avatars) if(!w.players.some(p=>p.id===key)){ el.remove();this.avatars.delete(key)}
    for(const p of w.players) {
      let node=this.avatars.get(p.id)
      if(!node) {
        node=document.createElement('div')
        node.className='player-tag'
        this.avatars.set(p.id,node)
        tags.appendChild(node)
      }
      const c=stage.couriers.get(p.id)
      const point=stage.project(c?c.root.position:p,2.54)
      const text=p.id===id?'Вы':p.name
      const tagKey=text+':'+p.color+':'+JSON.stringify(p.hand)
      if(node.dataset.tag!==tagKey) {
        node.dataset.tag=tagKey
        node.style.setProperty('--color',PLAYER_COLORS[p.color])
        node.innerHTML='<b>'+escapeHtml(text)+'</b>'+(p.hand?'<span>'+artItem(p.hand)+'</span>':'')+'<i></i>'
      }
      node.style.left=clamp(point.x,37,width-37)+'px'
      node.style.top=Math.max(top+9,point.y-point.scale*.313)+'px'
      node.hidden=point.x<0||point.x>width
    }
    for(let i=0;i<2;i++){
      const s=stationById(w,'pack'+i)!
      const b=w.benches[i],o=byOrder(w,b.order)
      const n=this.benchLabels[i],pt=stage.project({x:s.x,z:s.z+s.d/2},.273)
      const progress=b.done?clamp(1-(b.done-w.time)/PACK_TIME,0,1):0
      const state=progress>=1?'ready':progress>0?'loading':b.order?'fill':'empty'
      const key=b.order+':'+state+':'+o?.fill
      if(n.dataset.key!==key) {
        n.dataset.key=key
        n.className='bench-label '+state
        n.innerHTML=state==='ready'?icon('check')+'Готово':state==='loading'?'<i></i><span>Упаковка</span>':o?ticket(o.id)+' '+artFill(o.fill):'Упаковка'
      }
      n.style.left=pt.x+'px';n.style.top=pt.y+'px'
      if(state==='loading')n.style.setProperty('--pack',String(progress))
      n.hidden=pt.x<0||pt.x>width
    }
    const g=this.guide()
    const target=this.controls.dest||g?.target
    const s=target?stationById(w,target):undefined
    const drop=w.drops.find(d=>d.id===target)
    const aim=this.aim
    this.aimTarget=target||''
    if(!ready&&(s||drop)&&!g?.wait) {
      const pt=stage.project((s||drop)!,s?(s.kind==='out'?1.058:s.kind==='in'?1.931:s.kind==='label'?2.201:2.012):.945)
      const x=clamp(pt.x,25,width-25)
      const y=clamp(pt.y,top+36,height-bottom+18)
      const offScreen=pt.x<19||pt.x>width-19
      aim.style.left=x+'px'
      aim.style.top=y+'px'
      aim.style.setProperty('--rot',offScreen?(pt.x>width-19?'-90deg':'90deg'):'0deg')
      aim.classList.toggle('edge',offScreen)
      aim.classList.remove('hidden')
      const title=g?.text||'Подойти'
      if(title!==this.aimName){aim.title=title;aim.setAttribute('aria-label',title);this.aimName=title}
    } else aim.classList.add('hidden')
    for(let i=this.bursts.length-1;i>=0;i--){
      const b=this.bursts[i],dt=this.time-b.born
      if(dt>(b.fixed?2.45:1.425)) {b.node.remove();this.bursts.splice(i,1);continue}
      const p=stage.project(b.at,b.y)
      b.node.style.left=p.x+'px';b.node.style.top=(p.y-(b.fixed?0:dt*37))+'px'
    }
  }

  event(e:Effect) {
    if(e.type==='send'||e.type==='ping') {
      const node=document.createElement('div')
      node.className=e.type==='send'?'popup-score':'popup-ping'
      node.innerHTML=e.type==='send'?star()+'+'+e.value:icon('ping')+' '+escapeHtml(e.text||'Сюда')
      if(e.type==='ping') node.style.color=PLAYER_COLORS[e.value||0]
      $('markers').appendChild(node)
      this.bursts.push({node,born:this.time,at:e,y:e.type==='send'?1.113:1.31,fixed:e.type==='ping'})
    }
    if(e.type==='late') this.notice('Время заказа '+ticket(e.value!)+' истекло')
    if(e.type==='pass') this.notice(e.actor===this.session.id?'Груз передан · '+e.text:'Груз получает '+e.text)
    if(e.type==='join'||e.type==='leave') this.notice((e.text||'Курьер')+(e.type==='join'?' в команде':' покидает комнату'))
    if(e.type==='send'&&(!byOrder(this.session.world,this.selected))) this.selected=0
  }
  notice(text:string) {
    const el=$('notices')
    el.textContent=text
    el.classList.add('visible')
    clearTimeout(this.noticeTimer)
    this.noticeTimer=window.setTimeout(()=>el.classList.remove('visible'),2300)
  }
}
