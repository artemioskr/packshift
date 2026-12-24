import { Stage } from './graphics/view'
import { Session } from './game/session'
import { Controls } from './game/controls'
import { SHIFT } from './game/levels'
import { brand } from './ui/art'
import { Hud, $ } from './ui/hud'
import { AudioDesk } from './ui/audio'
import { Dialogs } from './ui/dialogs'

async function init() {
  $('load').innerHTML='<div>'+brand+'<span class="loader"><i></i></span></div>'
  await Promise.allSettled([
    document.fonts.load('24px Russo','Склад 01'),
    document.fonts.load('750 20px Rubik','Посылки 01')
  ])
  const sound=new AudioDesk()
  window.addEventListener('pointerdown',()=>sound.unlock(),{capture:true,passive:true})
  window.addEventListener('keydown',()=>sound.unlock(),{capture:true,passive:true})
  const session=new Session()
  const stage=new Stage($<HTMLCanvasElement>('stage'))
  const controls=new Controls(session,stage)
  const hud=new Hud(session,stage,controls,sound)
  const dialogs=new Dialogs(session,hud,controls,sound)
  controls.blocked=()=>!!dialogs.panel
  controls.openMenu=()=>{sound.play('click');dialogs.menu()}
  controls.help=()=>dialogs.open('help')
  controls.fullscreen=()=>void dialogs.fullscreen()
  controls.mute=()=>hud.toggleSound()
  controls.dashSound=()=>sound.play('dash')
  hud.onOpen=panel=>{sound.play('click');dialogs.open(panel)}
  hud.onStart=()=>{session.input({type:'start'})}
  session.onNotice=message=>{hud.notice(message);sound.play('bad')}
  session.onDisconnect=msg=>{dialogs.close(false);hud.notice(msg)}
  session.onEffect=e=>{
    if(stage.stations)stage.event(e)
    hud.event(e)
    if(!['pick','put','drop','return'].includes(e.type)||e.actor===session.id) sound.play(e.type)
  }
  let layoutKey=''
  function resize() {
    const width=$('game').clientWidth, height=$('game').clientHeight
    const header=document.querySelector<HTMLElement>('.top')!.getBoundingClientRect()
    const footer=document.querySelector<HTMLElement>('.bottom')!.getBoundingClientRect()
    const portrait=window.matchMedia('(max-width:730px) and (orientation:portrait), (max-aspect-ratio:91/100)').matches
    const ready=session.world.mode==='ready'
    const playing=portrait&&!ready
    let top=header.bottom, bottom=height-footer.top
    if(!portrait) top+=Math.min(4,.005*height)
    if(portrait&&ready) {
      // The room invitation button sits between Start and Help on phones.
      top+=Math.max(0,(height-top-bottom)*.012)
    }
    const space=portrait?8:Math.max(12,width*.022)
    const key=[top,bottom,width,height,playing,devicePixelRatio].join('|')
    if(layoutKey===key)return
    layoutKey=key
    stage.resize({width,height,left:space,right:space,top,bottom,portrait:playing})
  }
  // Resizing clears the canvas. Apply it in the same frame as the next draw.
  let nextLayout=false
  function requestLayout() {nextLayout=true}
  hud.onLayout=requestLayout
  window.addEventListener('resize',requestLayout)
  window.visualViewport?.addEventListener('resize',requestLayout)
  window.addEventListener('orientationchange',requestLayout)
  let worldKey=''
  function checkState() {
    const w=session.world
    const key=[session.id,w.level,w.round,w.mode].join('-')
    if(key!==worldKey) {
      if(worldKey)controls.stop()
      stage.hover=''
      worldKey=key
    }
    dialogs.sync()
    hud.update()
  }
  session.onState=checkState
  checkState()
  resize()
  let previous=performance.now(),lastDraw=0
  document.addEventListener('visibilitychange',()=>{
    previous=performance.now()
    controls.stop()
    if(document.hidden&&session.world.mode==='playing'&&!session.online&&!dialogs.panel) dialogs.open('menu')
  })
  let started=false
  function frame(t:number){
    const elapsed=Math.max(0,(t-previous)*.001)
    previous=t
    const delta=Math.min(elapsed,.12)
    if(!document.hidden) {
      session.advance(Math.min(elapsed,2))
      controls.step(delta)
      checkState()
      const mode=session.world.mode
      const playing=mode==='playing'
      const minDraw=playing?0:mode==='ready'?1000/35:1000/12
      if(!started||t-lastDraw>=minDraw||nextLayout){
        if(nextLayout){nextLayout=false;resize()}
        const dt=Math.min(.133,Math.max(0,(t-lastDraw)*.001))
        lastDraw=t
        stage.update(session.world,session.id,dt,hud.guide()?.target)
        stage.draw()
        hud.position(dt)
        if(!started) {
          started=true
          $('load').remove()
          previous=performance.now()
          void dialogs.restore()
        }
      }
      sound.frame(playing,controls.walking,SHIFT-session.world.time)
    }
    requestAnimationFrame(frame)
  }
  frame(previous)
}

init().catch(error=>{
  const load=$('load')
  if(load) load.textContent='Не удалось открыть склад. Обновите страницу или откройте игру в современном браузере.'
  console.error(error)
})
