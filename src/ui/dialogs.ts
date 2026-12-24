import { LEVELS, PLAYER_COLORS } from '../game/levels'
import { cleanName, stars } from '../game/world'
import { isOfflineFile,localSet,savedSession } from '../game/session'
import type { Session } from '../game/session'
import type { Hud } from './hud'
import type { Controls } from '../game/controls'
import type { AudioDesk } from './audio'
import { $,best,bestStars } from './hud'
import { artFill,artPlayer,artToy,escapeHtml,icon,image,keys,star } from './art'

const button=(id:string,label:string,ico='',style='')=>`<button type="button" class="btn menu-btn ${style}" data-cmd="${id}">${ico?icon(ico):''}${label}</button>`
const toggle=(id:string,text:string,ico:string,value:boolean)=>`<button type="button" data-cmd="${id}" class="toggle" role="switch" aria-checked="${value}">${icon(ico)}<span>${text}</span><i></i></button>`
const codeInLink=()=>/^#room=([A-Z2-9]{5})$/i.exec(location.hash)?.[1]?.toUpperCase()||''
const clearCode=()=>{try{ if(location.hash.startsWith('#room=')) history.replaceState(null,'',location.pathname+location.search) }catch{}}
const how=[
  [artToy(0),'Приёмка','Заберите с синей ленты игрушку из карточки заказа.'],
  [image('parcel','Коробка'),'Упаковка','Положите игрушку в открытую коробку на любом свободном столе.'],
  [artFill(1),'Наполнитель','Возьмите материал из карточки. Вернитесь с ним к коробке и добавьте его.'],
  [image('labelled','Готовая посылка'),'Отгрузка','Заберите готовую посылку. На складах 2 и 3 наклейте штрихкод. Отправьте груз по зелёной ленте.']
]
const times=(k:number)=>[0,1,2].map(n=>star(k>n)).join('')
export class Dialogs {
  panel=''
  private before=''
  private busy=false
  private lastPlayers=''
  private lastMode=''
  private lastHost=false
  private round=-1
  private connected=''
  private priorFocus?:HTMLElement
  private record=false
  private invite=codeInLink()
  private freePause=false
  private opening=false
  private modal=$('dialog')
  constructor(public session:Session,public hud:Hud,public controls:Controls,public sound:AudioDesk) {
    this.modal.onclick=(e)=>{
      const el=(e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')
      if(this.busy) return
      if(el) {
        const cmd=el.dataset.cmd!
        if(cmd!=='sound')this.sound.play('click')
        void this.click(cmd)
      } else if(e.target===this.modal) this.dismiss()
    }
    this.modal.onkeydown=e=>{
      if(e.key==='Tab') {
        const focusable=Array.from(this.modal.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]')).filter(n=>n.getClientRects().length)
        if(focusable.length) {
          const index=focusable.indexOf(document.activeElement as HTMLElement)
          if(index<0||index===(e.shiftKey?0:focusable.length-1)){
            e.preventDefault()
            focusable[e.shiftKey?focusable.length-1:0].focus()
          }
        }
      }
      if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&this.panel==='connect') {
        e.preventDefault()
        if(!this.busy) void this.join($<HTMLInputElement>('code')?.value?.trim()?'join':'create')
      }
    }
    document.addEventListener('fullscreenchange',()=>{if(this.panel==='menu')this.render()})
  }
  async restore() {
    const saved=savedSession()
    if(isOfflineFile()) return
    if(saved&&(!this.invite||this.invite===saved.code)){
      this.open('restoring')
      try {
        await this.session.connect(saved.code,this.session.name,saved.token)
        this.close(false)
        clearCode()
        this.sync()
      } catch {
        this.session.leave(false)
        this.invite=saved.code
        this.open('connect')
        this.formNote('Не удалось восстановить комнату. Можно войти снова.')
      }
    } else if(this.invite) this.open('connect')
  }
  private formNote(note:string) {
    const msg=$('form-note')
    if(msg){msg.hidden=false;msg.textContent=note}
    else this.hud.notice(note)
  }
  private async join(mode:'create'|'join') {
    const s=this.session
    const code=mode==='join'?$<HTMLInputElement>('code').value.toUpperCase().trim():''
    if(mode==='join'&&!/^[A-Z2-9]{5}$/.test(code)){
      this.formNote('Код комнаты состоит из пяти латинских букв или цифр.')
      $('code').focus()
      return
    }
    const input=$<HTMLInputElement>('nickname')
    const nick=cleanName(input.value)
    if(input.value.trim()&&!nick){this.formNote('Используйте буквы или цифры для имени.');input.focus();return}
    const controls=this.modal.querySelectorAll<HTMLButtonElement|HTMLInputElement>('button,input')
    this.busy=true
    controls.forEach(n=>n.disabled=true)
    const b=this.modal.querySelector<HTMLButtonElement>('[data-cmd="'+mode+'"]')!
    const prev=b.innerHTML
    b.innerHTML='<i class="spinner"></i>'
    $('form-note').hidden=true
    try {
      await s.connect(code,nick)
      this.busy=false
      this.invite=''
      this.freePause=false
      this.close(false);clearCode()
      this.sound.play('join')
      if(s.world.mode==='ready') this.open('room')
      else this.sync()
    } catch (e) {
      this.busy=false
      this.formNote(e instanceof Error?e.message:'Не удалось войти в комнату')
      controls.forEach(n=>n.disabled=false)
      b.innerHTML=prev
    }
  }
  menu(){
    if(this.busy) return
    if(this.panel) this.dismiss()
    else this.open('menu')
  }
  open(panel:string,parent='') {
    if(this.busy) return
    if(!this.panel) this.priorFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined
    const s=this.session
    this.controls.stop()
    this.opening=true
    if(s.world.mode==='playing'&&(!s.online||(s.host&&panel==='menu'))) {
      this.freePause=true
      s.input({type:'pause'})
    }
    this.before=parent
    this.panel=panel
    this.render()
    this.opening=false
  }
  close(resume=true) {
    this.panel=this.before=''
    this.modal.className=''
    this.modal.innerHTML=''
    this.lastPlayers=''
    $('hud').inert=false
    $('markers').inert=false
    $('stage').inert=false
    if(this.priorFocus instanceof HTMLButtonElement&&this.priorFocus.matches(':focus-visible')) this.priorFocus.focus({preventScroll:true})
    else $('stage').focus({preventScroll:true})
    if(resume&&this.freePause&&this.session.host&&this.session.world.mode==='paused') this.session.input({type:'resume'})
    this.freePause=false
  }
  dismiss() {
    if(this.busy||this.panel==='restoring')return
    const s=this.session
    if(this.before) {this.open(this.before);return}
    if(this.panel==='results') {
      if(s.host) {s.input({type:'reset'});this.close(false)}
      return
    }
    if(this.panel==='connect'){this.invite='';clearCode()}
    if(s.world.mode==='paused'){
      if(s.host){
        if(this.panel!=='menu'&&!this.freePause){this.open('menu');return}
        this.close(false);s.input({type:'resume'})
      } else this.open('menu')
      return
    }
    this.close()
  }
  sync(){
    if(this.busy||this.opening||this.panel==='restoring')return
    const {world:w,host,code}=this.session
    const previous=this.lastMode
    if(this.lastMode!==w.mode||this.round!==w.round||this.connected!==code||this.lastHost!==host) {
      const roomChanged=this.connected!==code
      const hostChanged=this.lastHost!==host
      this.round=w.round
      this.connected=code
      this.lastMode=w.mode
      this.lastHost=host
      if(w.mode==='results'){
        this.record=w.score>best(w.level)
        if(this.record)localSet('best'+w.level,String(w.score))
        this.open('results')
      } else if(w.mode==='paused') {
        if(!this.panel||this.panel==='room'||this.panel==='results'||hostChanged) this.open('menu')
      } else if(w.mode==='playing'&&previous!==w.mode) {
        if(this.panel&&!(this.panel==='connect'&&roomChanged)) this.close(false)
      } else if(w.mode==='ready'&&previous!==w.mode&&this.panel&&!roomChanged) {
        this.close(false)
      }
      if(hostChanged&&host&&code&&!roomChanged)this.hud.notice('Теперь вы ведущий')
    }
    if(this.panel==='room') this.roster()
  }
  private roster() {
    const s=this.session, w=s.world
    const html=w.players.map(p=>`<div class="teammate" style="--cap:${PLAYER_COLORS[p.color]}">
      <span class="mini-avatar">${artPlayer(p.color)}</span>
      <b>${escapeHtml(p.name)}</b>${p.id===s.id?'<small>Вы</small>':''}
      ${p.id===w.host?'<em title="Ведущий">'+icon('crown')+'</em>':''}
      </div>`).join('')
    const data=html+'-'+s.host+':'+w.mode
    if(data===this.lastPlayers||!$('roster'))return
    this.lastPlayers=data
    $('roster').innerHTML=html
    $('count').textContent=w.players.length+' / 4'
    $('room-action').innerHTML=w.mode==='ready'&&s.host?button('start','Начать смену','play','btn-gold'):button('close',w.mode==='ready'?'На склад':'Вернуться в игру','play','btn-blue')
    $('room-tip').textContent=w.mode==='ready'?s.host?'Запускайте смену, когда команда будет в сборе.':'Смену начнёт ведущий комнаты.':'Друзья могут подключиться по ходу смены.'
  }
  private render() {
    const panel=this.panel,s=this.session,w=s.world,l=LEVELS[w.level]
    let title='',content='',canClose=true,headerIcon=''
    const muted=!this.sound.enabled
    switch(panel) {
      case 'menu': {
        const paused=w.mode==='paused',playing=w.mode==='playing'
        const whenReady=w.mode==='ready'
        headerIcon=paused?'pause':'settings'
        title=paused?'Пауза':whenReady?'Настройки':'Меню'
        canClose=!paused||s.host
        const options=toggle('sound','Звук','sound',!muted)+toggle('music','Музыка','music',this.sound.music)+toggle('hints','Подсказки','target',this.hud.hints)
        const offline=whenReady&&!isOfflineFile()?`<a class="btn menu-btn flat" href="/Posylochnaya.html" download="Posylochnaya.html">${icon('download')}Скачать для игры без сети</a>`:''
        const fullscreen=document.fullscreenEnabled?button('fullscreen',document.fullscreenElement?'Выйти из полного экрана':'На весь экран',document.fullscreenElement?'collapse':'full','flat'):''
        content=`${paused&&!s.host?'<p class="note">Ведущий поставил смену на паузу.</p>':''}
          ${playing?'<p class="note">Команда продолжает смену.</p>':''}
          <div class="options">${options}</div>
          <div class="flat-list">${fullscreen}${button('help','Как играть','help','flat')}${offline}
            ${s.online?button('room','Комната '+s.code,'people','flat'):''}
            ${paused&&s.host?button('restart','Начать заново','restart','flat')+button('end','Выйти в меню','home','flat'):''}
            ${s.online?button('leave','Покинуть комнату','exit','flat danger'):''}
          </div>${canClose?button('close',whenReady?'Готово':'Продолжить',whenReady?'check':'play','btn-gold'):''}`
        break
      }
      case 'levels': {
        title='Выбор склада';headerIcon='map'
        content='<div class="choices">'+LEVELS.map(level=>{
          const i=level.id
          return `<button type="button" class="choice ${i===w.level?'selected':''}" data-cmd="pick-${i}" ${s.host?'':'disabled'}>
            <div class="preview">${image('level'+i,level.name)}<span>0${i+1}</span></div>
            <div class="choice-info"><h3>${level.title}</h3>
            <div class="level-stars"><span>${times(bestStars(i))}</span><small>${icon('clock')} 5:00</small></div>
            <p>${level.summary}</p><div class="thresholds">${level.stars.map((n,j)=>'<span>'+star(bestStars(i)>j)+n+'</span>').join('')}</div>
            <div class="record">Рекорд <b>${best(i)}</b></div></div>
          </button>`
        }).join('')+'</div>'+(!s.host?'<p class="note">Склад выбирает ведущий.</p>':'')
        break
      }
      case 'help': {
        title='Как играть';headerIcon='book'
        content=`<p class="lede">Отправьте как можно больше заказов за <b>5 минут</b>. На карточке указаны игрушка и наполнитель. Полоска показывает оставшееся время.</p>
          <div class="steps">${how.map(([picture,heading,text],i)=>`<div><div class="step-icon"><b>${i+1}</b>${picture}</div><h3>${heading}</h3><p>${text}</p></div>`).join('')}</div>
          <div class="tip">${icon('mouse')}<span><b>Нажмите на станцию</b> или на подсказку. Курьер сам подойдёт и выполнит действие.</span></div>
          <div class="key-list">
            <span>${keys('W','A','S','D')} или стрелки</span><span>${keys('E')} Взять / использовать</span>
            <span>${keys('Q')} Передать / положить</span><span>${keys('Shift')} Рывок</span>
            <span>${keys('R')} Метка для команды</span><span>${keys('Esc')} Меню</span>
          </div>
          <p class="mini-note">Передайте груз напарнику рядом, если у него свободны руки. Удерживайте палец на складе или нажмите правую кнопку мыши, чтобы поставить метку для команды. Лишнее можно вернуть в корзину. Серия доставок без просрочек даёт до 50 дополнительных очков за заказ.</p>
          ${button('close','Понятно','check','btn-gold')}`
        break
      }
      case 'connect': {
        title='Играть вместе';headerIcon='people'
        if(isOfflineFile()){
          content=`<p class="note">Этот файл работает без интернета. Чтобы создать комнату или войти по коду, подключитесь к сети и откройте сайт.</p>
            <a class="btn menu-btn btn-blue online-link" href="https://packshift-express.artemio-skr.chatgpt.site/" target="_blank" rel="noopener noreferrer">${icon('people')}Открыть сетевую игру</a>`+button('close','На склад','play','btn-gold')
        } else {
          const joinForm=`<div class="code-field"><label for="code">Код комнаты</label><div class="join-row"><input id="code" maxlength="5" spellcheck="false" placeholder="XXXXX" autocomplete="off" autocapitalize="characters" value="${this.invite}">${button('join','Войти','','btn-blue')}</div></div>`
          const createBtn=button('create','Создать комнату','plus','btn-gold')
          content=`<p class="note">Смена на 1–4 игроков. Пригласите друзей по ссылке или введите код их комнаты.</p>
          <label for="nickname">Ваше имя</label><input id="nickname" autocomplete="off" maxlength="14" placeholder="Курьер" value="${escapeHtml(s.name)}">
          <div class="connect-actions">${this.invite?joinForm:createBtn}<div class="divider">или</div>${this.invite?createBtn:joinForm}</div>
          <p id="form-note" class="form-note" role="alert" hidden></p>`
        }
        break
      }
      case 'room': {
        title='Комната';headerIcon='people'
        this.lastPlayers=''
        content=`<div class="room-board">
          <button type="button" class="copy-code" data-cmd="copy" aria-label="Скопировать код комнаты"><span>Код комнаты</span><strong>${escapeHtml(s.code)}</strong>${icon('copy')}</button>
          ${button('link','Скопировать ссылку','link','btn-blue')}
          </div><div class="roster-head"><h3>Команда</h3><span id="count"></span></div>
          <div id="roster"></div><p class="note" id="room-tip"></p>
          <div id="room-action"></div>${button('leave','Покинуть комнату','exit','flat danger')}`
        break
      }
      case 'results': {
        title='Смена окончена';headerIcon='clock'
        const medals=stars(w)
        canClose=s.host
        content=`<div class="results">
          <div class="result-map">${l.name} · ${l.title}</div>
          <div class="medals">${times(medals)}</div>
          <h3 class="total">${w.score}</h3>
          <div class="best">${this.record?'Новый рекорд!':'Рекорд · '+best(w.level)}</div>
          <div class="stats"><div><b>${w.sent}</b>Отправлено</div><div><b>${w.best}</b>Лучшая серия</div><div><b>${w.late}</b>Просрочено</div></div>
          <p class="note">${medals===3?'Три звезды! Все цели выполнены.':'До следующей звезды — ещё '+(l.stars[medals]-w.score)+' '+pointsWord(l.stars[medals]-w.score)+'.'}</p></div>
          ${s.host?button('start','Ещё смена','restart','btn-gold')+button('choose','Выбрать склад','map','flat'):'<p class="note">Новый раунд начнёт ведущий.</p>'}
          ${s.online?button('leave','Покинуть комнату','exit','flat danger'):''}`
        break
      }
      case 'restoring': {
        title='Возвращаемся в комнату'
        canClose=false
        content='<div class="restore"><i class="spinner"></i></div>'
        break
      }
      case 'leave':case 'restart':case 'end': {
        const leave=panel==='leave',restart=panel==='restart'
        title=leave?'Покинуть комнату?':restart?'Начать заново?':'Завершить смену?'
        content='<p class="note">'+(leave?'Вы вернётесь на свой склад. Если в комнате останутся напарники, они продолжат игру.':'Текущий результат не сохранится.'+(s.online?' Это действие затронет всю команду.':''))+'</p>'+
          button('yes-'+panel,leave?'Выйти из комнаты':restart?'Начать заново':'Завершить смену',leave?'exit':restart?'restart':'home','btn-gold')+button('close','Отмена','','flat')
        break
      }
    }
    this.modal.className='open panel-'+panel
    this.modal.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-labelledby="modal-heading" tabindex="-1">
      <div class="sheet-top"><h2 id="modal-heading">${headerIcon?icon(headerIcon):''}${title}</h2>
      ${canClose?'<button type="button" class="close" data-cmd="close" aria-label="Закрыть">'+icon('close')+'</button>':''}</div>
      <div class="sheet-content">${content}</div>
    </section>`
    $('hud').inert=true
    $('markers').inert=true
    $('stage').inert=true
    this.modal.querySelector<HTMLElement>('.sheet')?.focus({preventScroll:true})
    if(panel==='room')this.roster()
    if(panel==='connect'&&$('code')) $('code').oninput=e=>{
      const el=e.currentTarget as HTMLInputElement
      el.value=el.value.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,5)
      $('form-note').hidden=true
    }
  }

  private async click(cmd:string) {
    const s=this.session
    switch(cmd) {
      case 'sound':this.hud.toggleSound();this.render();return
      case 'music':this.sound.toggleMusic();this.render();return
      case 'hints':this.hud.toggleHints();this.render();return
      case 'fullscreen':void this.fullscreen();return
      case 'close':this.dismiss();return
      case 'room':case 'help':case 'restart':case 'end':case 'leave':this.open(cmd,this.panel);return
      case 'yes-leave':this.close(false);s.leave();clearCode();this.hud.notice('Вы вышли из комнаты');return
      case 'yes-end':this.close(false);s.input({type:'reset'});return
      case 'start':case 'yes-restart':this.close(false);s.input({type:'start'});return
      case 'choose':this.open('levels','results');return
      case 'create':case 'join':await this.join(cmd);return
      case 'link':case 'copy':{
        const str=cmd==='link'?location.origin+location.pathname+'#room='+s.code:s.code
        try {
          if(!navigator.clipboard) throw new Error()
          await navigator.clipboard.writeText(str)
          this.hud.notice(cmd==='link'?'Ссылка скопирована':'Код скопирован')
        } catch {
          const input=document.createElement('input')
          input.type='text';input.readOnly=true;input.value=str
          this.modal.querySelector('.room-board')!.append(input)
          input.focus();input.select()
          if(document.execCommand('copy')){input.remove();this.hud.notice('Скопировано')}
          else this.hud.notice('Выделено для копирования')
        }
        return
      }
    }
    if(cmd.startsWith('pick-')&&s.host) {
      const id=Number(cmd.slice(5))
      this.close(false)
      s.input({type:'level',level:id})
      localSet('level',String(id))
    }
  }
  async fullscreen(){
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {this.hud.notice('Полный экран недоступен в этом браузере')}
  }
}
function pointsWord(n:number) {
  const v=n%100,k=n%10
  return v>=11&&v<=14?'очков':k===1?'очко':k>=2&&k<=4?'очка':'очков'
}
