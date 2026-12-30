export class Effects {
  private context?: AudioContext
  private master=.45
  private paused=false
  get volume(){return this.master}
  set volume(value:number){this.master=value;this.environment(this.sea,this.paused)}
  nature=.55
  sport=.8
  private bed?:GainNode
  private noise?:AudioBuffer
  private filter?:BiquadFilterNode
  private sea=false
  private location=0
  private layers=new Map<string,GainNode>()
  setWorld(index:number){
    this.location=index
    this.environment(index===4,this.paused)
  }
  private async fieldRecording(name:string){
    const c=this.context
    if(!c||this.layers.has(name))return
    const layer=c.createGain()
    layer.gain.value=0
    this.layers.set(name,layer)
    try{
      const response=await fetch(import.meta.env.BASE_URL+'views/'+name)
      if(!response.ok)throw new Error(name)
      const track=c.createBufferSource()
      track.buffer=await c.decodeAudioData(await response.arrayBuffer())
      track.loop=true
      track.connect(layer).connect(c.destination)
      track.start()
      this.environment(this.sea,this.paused)
    }catch{
      this.layers.delete(name)
      layer.disconnect()
    }
  }
  environment(sea:boolean,paused:boolean){
    this.sea=sea;this.paused=paused
    const c=this.context
    if(!c||!this.bed||!this.filter)return
    const recording=sea?'coast.ogg':'forest.mp3'
    if(this.location!==5&&!paused)void this.fieldRecording(recording)
    const levels=[1,.81,.53,.12,1,0]
    for(const [name,layer] of this.layers){
      const gain=name===recording&&!paused?levels[this.location]*this.master*this.nature:0
      layer.gain.setTargetAtTime(gain,c.currentTime,paused?.035:.45)
    }
    this.filter.frequency.setTargetAtTime(sea?830:410,c.currentTime,.35)
    this.bed.gain.setTargetAtTime(paused?0:this.volume*this.nature*(sea?.09:.055),c.currentTime,.16)
  }
  step(x:number,sea:boolean,strength:number){
    const c=this.context
    if(!c||!this.noise||this.paused)return
    const sample=c.createBufferSource(),gain=c.createGain(),filter=c.createBiquadFilter(),pan=c.createStereoPanner()
    sample.buffer=this.noise
    filter.type='bandpass'
    filter.frequency.value=(sea?2600:540)+Math.random()*250
    pan.pan.value=Math.max(-1,Math.min(1,x/3))
    const duration=sea?.28:.11
    gain.gain.value=this.volume*this.sport*strength*.6
    gain.gain.linearRampToValueAtTime(0,c.currentTime+duration)
    sample.connect(filter).connect(gain).connect(pan).connect(c.destination)
    sample.start(0,Math.random()*2,duration)
  }
  async enable() {
    this.context ??= new AudioContext()
    await this.context.resume()
    if(this.noise)return
    const c=this.context
    this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.7+.3*Math.sin(i/data.length*Math.PI*2))
    this.bed=c.createGain()
    this.bed.gain.value=0
    this.filter=c.createBiquadFilter()
    const source=c.createBufferSource()
    source.buffer=this.noise;source.loop=true
    source.connect(this.filter).connect(this.bed).connect(c.destination)
    source.start()
    this.environment(this.sea,false)
  }
  swish(x:number){
    const c=this.context
    if(!c||!this.noise||this.paused)return
    const sample=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner()
    sample.buffer=this.noise
    const now=c.currentTime
    pan.pan.value=Math.max(-1,Math.min(1,x/3))
    filter.type='bandpass'
    filter.frequency.setValueAtTime(450,now)
    filter.frequency.exponentialRampToValueAtTime(4600,now+.14)
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(.24*this.volume*this.sport,now+.07)
    gain.gain.linearRampToValueAtTime(0,now+.2)
    sample.connect(filter).connect(gain).connect(pan).connect(c.destination)
    sample.start(now,.3,.21)
  }
  play(hit:boolean,x=0,smash=0) {
    const c=this.context
    if(!c || c.state!=='running' || !this.volume || !this.sport)return
    const now=c.currentTime
    const voice=c.createOscillator(), level=c.createGain()
    voice.type='triangle'
    voice.frequency.setValueAtTime(hit?980:680,now)
    voice.frequency.exponentialRampToValueAtTime(hit?245:155,now+.055)
    level.gain.setValueAtTime((hit?.24:.085)*this.volume*this.sport,now)
    level.gain.exponentialRampToValueAtTime(.001,now+.078)
    const pan=c.createStereoPanner()
    pan.pan.value=Math.max(-1,Math.min(1,x/3))
    voice.connect(level).connect(pan).connect(c.destination)
    if(hit&&this.noise){
      const crack=c.createBufferSource()
      crack.buffer=this.noise
      crack.playbackRate.value=.9+Math.random()*.2
      crack.connect(level)
      crack.start(now,Math.random(),.042)
    }
    if(hit&&smash>0){
      // Brief string-bed resonance and one quiet early reflection, panned with the hit.
      const body=c.createOscillator(),envelope=c.createGain()
      body.frequency.setValueAtTime(345,now)
      body.frequency.exponentialRampToValueAtTime(105,now+.068)
      envelope.gain.setValueAtTime(.001,now)
      envelope.gain.linearRampToValueAtTime(.36*this.volume*this.sport*smash,now+.004)
      envelope.gain.exponentialRampToValueAtTime(.0001,now+.14)
      body.connect(envelope).connect(pan)
      body.start(now)
      body.stop(now+.15)
      const echo=c.createDelay(.1),distance=c.createGain()
      echo.delayTime.value=.043
      distance.gain.value=.16*smash
      level.connect(echo).connect(distance).connect(pan)
    }
    voice.start(now)
    voice.stop(now+.16)
  }
}
