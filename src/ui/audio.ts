import { localGet,localSet } from '../game/session'
import type { EventType } from '../game/world'

const note=(n:number)=>440*2**((n-69)/12)
export class AudioDesk {
  enabled=localGet('sound','1')==='1'
  music=localGet('music','1')==='1'
  private context?:AudioContext
  private master?:GainNode
  private backing?:GainNode
  private noise?:AudioBuffer
  private beat=0
  private nextBeat=0
  private foot=0
  private soundReady=false
  unlock() {
    if(!this.enabled) return
    try {
      if(!this.context){
        const AC=window.AudioContext||(window as unknown as {webkitAudioContext:typeof AudioContext}).webkitAudioContext
        const ctx=this.context=new AC()
        const compressor=ctx.createDynamicsCompressor()
        compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=5
        compressor.connect(ctx.destination)
        this.master=ctx.createGain();this.master.gain.value=.61;this.master.connect(compressor)
        this.backing=ctx.createGain();this.backing.gain.value=.37;this.backing.connect(this.master)
        this.noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.32),ctx.sampleRate)
        const channel=this.noise.getChannelData(0)
        for(let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1
      }
      if(this.context.state==='suspended') void this.context.resume().catch(()=>{})
      this.soundReady=true
    } catch {this.soundReady=false}
  }
  toggleSound() {
    this.enabled=!this.enabled
    localSet('sound',this.enabled?'1':'0')
    this.unlock()
    if(this.master&&this.context) this.master.gain.setTargetAtTime(this.enabled?.61:0,this.context.currentTime,.015)
    if(this.enabled) this.play('pick')
  }
  toggleMusic(){this.music=!this.music; localSet('music',this.music?'1':'0')}
  private tone(hz:number,to:number,length:number,gain:number,type:OscillatorType='sine',offset=0,music=false){
    const c=this.context
    if(!this.enabled||!c||!this.soundReady) return
    const t=c.currentTime+offset
    const wave=c.createOscillator(), vol=c.createGain()
    wave.type=type;wave.frequency.value=hz
    wave.frequency.setValueAtTime(hz,t)
    if(to!==hz) wave.frequency.exponentialRampToValueAtTime(to,t+length)
    vol.gain.setValueAtTime(.0001,t)
    vol.gain.exponentialRampToValueAtTime(gain,t+.007)
    vol.gain.exponentialRampToValueAtTime(.0001,t+length)
    wave.connect(vol);vol.connect(music?this.backing!:this.master!)
    wave.start(t);wave.stop(t+length+.011)
  }
  private hiss(frequency:number,length:number,gain:number,offset=0,music=false){
    const c=this.context
    if(!this.enabled||!c||!this.soundReady) return
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),vol=c.createGain(),t=c.currentTime+offset
    src.buffer=this.noise!;filter.type='bandpass';filter.frequency.value=frequency;filter.Q.value=.94
    vol.gain.setValueAtTime(gain,t);vol.gain.exponentialRampToValueAtTime(.0001,t+length)
    src.connect(filter);filter.connect(vol);vol.connect(music?this.backing!:this.master!)
    src.start(t);src.stop(t+length)
  }
  private jingle(notes:number[],gap=.081){
    notes.forEach((value,i)=>{
      const hz=note(value)
      this.tone(hz,hz*1.004,.37,.206,'sine',i*gap)
      this.tone(hz*2,hz*2,.124,.045,'triangle',i*gap)
    })
  }
  play(type:EventType|'click'|'bad'|'dash'|'tick'|'win'|'step'){
    if(!this.enabled) return
    switch(type){
      case 'click': this.tone(470,284,.085,.19,'triangle');this.tone(774,651,.072,.118,'sine',.029);break
      case 'pick':this.tone(347,936,.147,.233);this.hiss(1060,.071,.213);break
      case 'put':case 'drop':case 'return':this.tone(199,73,.146,.436);this.hiss(746,.137,.432);break
      case 'wrap': this.hiss(1883,.294,.563);this.hiss(1768,.275,.496,.254);this.tone(207,121,.132,.344,'sine',.529);break
      case 'sealed':this.tone(162,82,.178,.416);this.jingle([72,76]);break
      case 'label': this.hiss(2134,.196,.24);this.jingle([81,81]);break
      case 'send':this.jingle([72,76,79,84],.075);break
      case 'ping':case 'pass':this.tone(885,1237,.211,.152);break
      case 'dash':this.hiss(877,.197,.297);this.tone(237,73,.163,.118,'triangle');break
      case 'bad':case 'late':this.tone(240,118,.182,.205,'triangle');this.tone(182,108,.157,.171,'triangle',.099);break
      case 'start':this.beat=0;this.jingle([60,64,67,72],.096);break
      case 'end':case 'win':this.jingle([65,67,69,72,76,79,84],.127);break
      case 'join':this.jingle([67,72]);break
      case 'leave':this.jingle([67,60]);break
      case 'tick': this.tone(777,681,.086,.091,'triangle');break
      case 'step': this.tone(137+Math.random()*21,74,.089,.147);this.hiss(635,.064,.125);break
    }
  }
  frame(playing:boolean,walking:boolean,secondsLeft:number){
    const c=this.context
    if(!c||!this.soundReady||!this.enabled) return
    if(walking&&c.currentTime>this.foot){
      this.foot=c.currentTime+.214
      this.play('step')
    }
    const music=this.music&&playing&&!document.hidden
    this.backing!.gain.setTargetAtTime(music?.39:0,c.currentTime,.108)
    if(!music) {this.nextBeat=0;return}
    const interval=60/(secondsLeft<30?142:112)/2
    if(this.nextBeat<=0||this.nextBeat<c.currentTime-.254) this.nextBeat=c.currentTime+.048
    if(this.nextBeat>c.currentTime+.127) return
    const at=Math.max(0,this.nextBeat-c.currentTime)
    const b=this.beat++%128,n=b%8,chord=[[48,52,55,59],[45,48,52,55],[41,45,48,52],[43,47,50,53],[48,52,55,57],[45,48,52,55],[41,45,48,52],[43,47,50,55]][Math.floor(b/8)%8]
    if(n===0||n===4||n===7) {
      const bass=note(chord[n===4?2:0]-12)
      this.tone(bass,bass*.989,n===7?.227:.472,.327,'triangle',at,true)
      this.tone(119,42,.219,.31,'sine',at,true)
    }
    if(n===2||n===6) {
      this.hiss(1720,.143,.122,at,true)
      for(const value of chord.slice(1)) this.tone(note(value+12),note(value+12),.217,.073,'triangle',at,true)
    }
    if(b%2===1) this.hiss(7239,.092,.057,at+.013,true)
    const melody=[2,-1,3,2,-1,1,-1,0,2,-1,-1,3,2,-1,-1,-1,1,2,-1,-1,3,-1,2,1,-1,2,1,-1,0,-1,-1,-1]
    const m=melody[b%32]
    if(m>=0&&b%64<32){
      const f=note(chord[m]+24)
      this.tone(f,f,.342,.086,'sine',at,true)
      this.tone(f*2.002,f*2.002,.153,.022,'triangle',at,true)
    }
    this.nextBeat+=interval
  }
}
