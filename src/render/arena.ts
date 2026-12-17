import {demonstration,type Movement} from '../motion/gait'
import {override} from '../motion/library'
import {FlightGuide} from './flightGuide'
import {Outdoors} from './outdoors'
import * as T from 'three'
import { court, mix } from '../sim/court'
import { angles, racket, type Drill, type Shot } from '../sim/drill'
import type { RigSpec } from './rig'

function box(w:number,h:number,d:number,color:number,x:number,y:number,z:number) {
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.83}))
  m.position.set(x,y,z)
  return m
}
import {PlayerModel} from './athlete'
export class Arena {
  world:Outdoors
  private last=performance.now()
  readonly renderer = new T.WebGLRenderer({antialias:true})
  readonly scene = new T.Scene()
  readonly camera = new T.PerspectiveCamera(52,1,.05,95)
  private player=new PlayerModel(0x42dfab)
  private attacker=new PlayerModel(0xff835b)
  private rig?:Awaited<ReturnType<typeof import('./rig')['AthleteRig']['load']>>
  private rigCache=new Map<string,Promise<import('./rig').AthleteRig>>()
  private rigRequest=0
  private rigTime=0
  private airborne=false
  private landed=-10
  private takeoff=0
  private shuttle=new T.Group()
  private racket=new T.Group()
  private opposingRacket=new T.Group()
  private stride=0
  private direction=new T.Vector2(1,0)
  private opponentTravel=0
  private lastShadow=0
  private style=0
  private preview?:{shot?:Shot;movement?:Movement;start:number}
  private footSpeed=0
  private lastPoseTime=0
  previewMovement(movement:Movement){this.preview={movement,start:performance.now()/1000}}
  previewShot(shot:Shot){this.preview={shot,start:performance.now()/1000}}
  previewAngle=0
  low=false
  private lastX=0
  private lastZ=3.65
  private feedStart=-10
  private lastPhase=''
  private forecast=new FlightGuide()
  private flightGuideEnabled=true
  showForecast(enabled:boolean){this.flightGuideEnabled=enabled}
  private cue=new T.Mesh(new T.RingGeometry(.24,.27,36), new T.MeshBasicMaterial({color:0x6ceaff,side:T.DoubleSide}))
  private target=new T.Mesh(new T.RingGeometry(.13,.15,32),new T.MeshBasicMaterial({color:0x60e5af,side:T.DoubleSide}))
  private readonly trailPoints = new Float32Array(36)
  private readonly trail = new T.Line(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(this.trailPoints,3)),
    new T.LineBasicMaterial({color:0xe3eac0,transparent:true,opacity:.63}),
  )
  private trailLength=0
  private lastFlight?:Drill['flight']
  private readonly shadow = new T.Mesh(new T.CircleGeometry(.38,30),new T.MeshBasicMaterial({color:0x092c22,transparent:true,opacity:.46,depthWrite:false}))
  private readonly impact = new T.Mesh(new T.RingGeometry(.13,.16,30),new T.MeshBasicMaterial({color:0xffffac,transparent:true,side:T.DoubleSide,depthWrite:false}))
  private impactAt=-10
  private impactFlight?:Drill['flight']
  private rear=new T.Vector3(0,3.25,9.3)
  private look=new T.Vector3(0,1,-1.75)
  constructor(host:HTMLElement) {
    host.append(this.renderer.domElement)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
    this.renderer.toneMapping=T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.28
    this.scene.background=new T.Color(0x101b27)
    this.scene.fog=new T.Fog(0x101b27,19,58)
    const hall=new T.Group()
    this.scene.add(hall)
    hall.add(new T.HemisphereLight(0xe0f4ff,0x405042,2.25),box(30,.18,36,0x182e38,0,-.15,0))
    const mat=box(7.6,.11,15.4,0x08574e,0,-.055,0)
    this.scene.add(mat)
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFShadowMap
    this.world=new Outdoors(this.scene,hall,mat)
    const line=(w:number,d:number,x:number,z:number)=>this.scene.add(box(w,.005,d,0xf3f8e5,x,.004,z))
    for(const x of [-court.doublesWidth,-court.halfWidth,court.halfWidth,court.doublesWidth]) line(.04,13.4,x,0)
    for(const z of [-6.7,-5.94,-court.service,court.service,5.94,6.7]) line(6.1,.04,0,z)
    const seats=new T.InstancedMesh(new T.BoxGeometry(.49,.29,.4),new T.MeshStandardMaterial(),240)
    const seatMatrix=new T.Matrix4()
    let seatIndex=0
    for(const side of [-1,1]) {
      line(.04,4.72,0,side*4.34)
      this.scene.add(box(.054,1.58,.055,0xa7b3bf,side*3.05,.79,0),box(.27,.11,.32,0x151e29,side*3.05,.055,0))
      for(let row=0;row<5;row++){
        hall.add(box(1.2,.36+row*.32,15,0x20394c,side*(5.25+row*1.05),.12+row*.19,-.75))
        for(let seat=0;seat<24;seat++) {
          seats.setMatrixAt(seatIndex,seatMatrix.makeTranslation(side*(5.27+row*1.05),.44+row*.35,seat*.62-7.7))
          seats.setColorAt(seatIndex++,new T.Color(seat%5===0?0x355f74:0x29475b))
        }
      }
      hall.add(box(.16,11,31,0x172938,side*11,5.5,0))
    }
    hall.add(seats)
    for(let i=0;i<8;i++){
      const z=-15+i*4.3
      hall.add(box(22,.26,.22,0x293e50,0,7,z))
      for(const x of [-4,4]) hall.add(box(2.2,.09,.22,0xd5e9ee,x,6.8,z))
    }
    hall.add(box(22,10,.24,0x182c3e,0,5,-13),box(17,.7,.22,0x36546a,0,3,-12.8))
    const mesh:number[]=[]
    for(let i=0;i<=100;i++){
      const x=-3.05+i*.061
      mesh.push(x,.77,0,x,court.net,0)
    }
    for(let i=0;i<=12;i++) mesh.push(-3.05,.77+i*.0628,0,3.05,.77+i*.0628,0)
    const net=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(mesh,3))
    this.scene.add(new T.LineSegments(net,new T.LineBasicMaterial({color:0x89a3a1,transparent:true,opacity:.55})),box(6.1,.047,.025,0xf9f7e9,0,court.net,0))
    hall.add(box(.48,1.55,.43,0x30424a,-3.85,.78,0),box(.56,.09,.52,0x53737a,-3.85,1.59,0))
    const feathers=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshStandardMaterial({color:0xfffdf0}),16)
    const feather=new T.Object3D()
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8
      feather.position.set(Math.sin(angle)*.049,-.016,Math.cos(angle)*.049)
      feather.rotation.set(-.34,angle,.08,'YXZ')
      feather.scale.set(.015,.079,.004)
      feather.updateMatrix()
      feathers.setMatrixAt(i,feather.matrix)
    }
    this.shuttle.add(feathers,new T.Mesh(new T.CylinderGeometry(.031,.034,.015,16),new T.MeshBasicMaterial({color:0x113428})))
    this.shuttle.children[1].position.y=.057
    const tip=new T.Mesh(new T.SphereGeometry(.036,12,8),new T.MeshStandardMaterial({color:0xffefd6}))
    tip.position.y=.087
    this.shuttle.add(tip)
    const rim=new T.Mesh(new T.TorusGeometry(.125,.008,9,40),new T.MeshStandardMaterial({color:0xe4fff3}))
    rim.scale.y=1.26
    const shaft=new T.Mesh(new T.CylinderGeometry(.005,.007,.246,10),new T.MeshStandardMaterial({color:0x17232e,metalness:.6}))
    shaft.position.y=-.274
    const handle=new T.Mesh(new T.CylinderGeometry(.014,.019,.165,10),new T.MeshStandardMaterial({color:0x152427}))
    handle.position.y=-.451
    const collar=new T.Mesh(new T.CylinderGeometry(.007,.017,.034,10),new T.MeshStandardMaterial({color:0xe9ac32}))
    collar.position.y=-.36
    this.racket.add(rim,shaft,handle,collar)
    const strings:number[]=[]
    for(let i=-6;i<=6;i++){
      const x=i*.018,y=Math.sqrt(.125**2-x*x)
      strings.push(x,-y*1.26,0,x,y*1.26,0,-y,x*1.26,0,y,x*1.26,0)
    }
    const stringGeometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(strings,3))
    this.racket.add(new T.LineSegments(stringGeometry,new T.LineBasicMaterial({color:0xe1f5e2,transparent:true,opacity:.63})))
    this.opposingRacket=this.racket.clone()
    this.attacker.group.add(this.opposingRacket)
    this.target.rotation.x=this.cue.rotation.x=-Math.PI/2
    this.attacker.group.rotation.y=Math.PI
    this.attacker.group.position.set(0,0,-4.6)
    const soft=document.createElement('canvas')
    soft.width=soft.height=128
    const ctx=soft.getContext('2d')!
    const shade=ctx.createRadialGradient(64,64,0,64,64,64)
    shade.addColorStop(0,'#fff')
    shade.addColorStop(.62,'#ffffff90')
    shade.addColorStop(1,'#ffffff00')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,128,128)
    this.shadow.material.map=new T.CanvasTexture(soft)
    this.shadow.rotation.x=-Math.PI/2
    this.trail.frustumCulled=false
    this.scene.add(this.forecast,this.player.group,this.attacker.group,this.shuttle,this.racket,this.cue,this.target,this.shadow,this.trail,this.impact)
    this.camera.position.copy(this.rear)
    new ResizeObserver(()=>{
      const {clientWidth:w,clientHeight:h}=host
      if(!w||!h) return
      this.renderer.setSize(w,h)
      this.camera.aspect=w/h
      this.camera.updateProjectionMatrix()
    }).observe(host)
  }
  async appearance(color:number,spec?:RigSpec) {
    const request=++this.rigRequest
    this.style=color===0xff835b?1:color===0x83aeff?2:0
    this.player.color(color)
    this.rig?.root.removeFromParent()
    this.rig=undefined
    this.player.group.visible=true
    if(!spec)return
    try {
      const { AthleteRig }=await import('./rig')
      if(!this.rigCache.has(spec.path))this.rigCache.set(spec.path,AthleteRig.load({...spec,path:new URL(spec.path,location.href).href}))
      const rig=await this.rigCache.get(spec.path)!
      if(request!==this.rigRequest)return
      this.rig=rig
      this.scene.add(rig.root)
      this.player.group.visible=false
    }catch(error){this.rigCache.delete(spec.path);console.warn('Athlete asset:',error)}
  }
  render(game?:Drill,reduced=false) {
    const phase=game?.phase
    const p=game ? mix(game.previousPlayer,game.player,game.interpolation) : {x:0,y:0,z:3.65}
    const nowSeconds=performance.now()/1000
    if(game||(this.preview&&nowSeconds-this.preview.start>2))this.preview=undefined
    const fraction=this.preview?(nowSeconds-this.preview.start)/2:0
    const demo=this.preview?.movement?demonstration(this.preview.movement,fraction):undefined
    const technique=demo?.shot??this.preview?.shot
    const swing=game?.swing??game?.preparation??(technique?{shot:technique,at:0,adjustment:undefined,reach:undefined}:undefined)
    const rotation=this.preview?fraction-.5:swing&&game?Math.max(-.5,Math.min(.55,game.time-swing.at)):.5
    if(demo)p.y=demo.altitude
    const active=swing && Math.abs(rotation)<.5
    const hand=game?.hand ?? 1
    const first=game?.firstPerson
    const socket=active ? racket(p,swing.shot,rotation,hand,swing.adjustment,swing.reach) : first
      ? {x:p.x+hand*.4,y:p.y+1.52,z:p.z-1.27}
      : {x:p.x+hand*.55,y:p.y+1.58,z:p.z-.78}
    this.player.group.position.set(p.x,p.y,p.z)
    this.player.group.rotation.y=game?0:this.previewAngle
    const time=game?.time??performance.now()/1000
    this.racket.position.set(socket.x,socket.y,socket.z)
    const angle=active?angles(swing.shot,rotation,hand):{x:-.68,y:hand*.18,z:-hand*.26}
    this.racket.rotation.set(angle.x,angle.y,angle.z)
    const grip=new T.Vector3(0,-.45,0).applyQuaternion(this.racket.quaternion)
    grip.add(this.racket.position).sub(this.player.group.position)
    const travel=Math.hypot(p.x-this.lastX,p.z-this.lastZ)
    const dt=T.MathUtils.clamp(time-this.lastPoseTime,0,.1)
    this.lastPoseTime=time
    if(dt>0){
      this.footSpeed+=((game?Math.min(1,travel/dt/1.65):0)-this.footSpeed)*(1-Math.exp(-24*dt))
      if(travel>.0001)this.direction.lerp(new T.Vector2(p.x-this.lastX,p.z-this.lastZ).normalize(),1-Math.exp(-26*dt))
    }
    const walking=demo?.walk??(game?this.footSpeed:0)
    const split=demo?.split??game?.split??0
    this.stride+=travel*Math.PI/.43
    this.lastX=p.x;this.lastZ=p.z
    if(p.y>.005&&!this.airborne)this.takeoff=time
    if(p.y<=.005&&this.airborne)this.landed=time
    if(!game||this.landed>time)this.landed=-10
    this.airborne=p.y>.005
    const landing=(time-this.landed)/.27
    this.player.pose(time,demo?.step??this.stride,walking,hand,!!first,grip,active?swing.shot:undefined,rotation,
      demo?.tuck??Math.min(1,p.y/.49),landing<1?Math.sin(landing*Math.PI):0,
      demo?new T.Vector2(demo.x,demo.z):this.direction,split)
    // Rotate the shaft around its face at impact. Outside the hit phase the palm
    // drives the entire racket, including the wind-up and cross-body release.
    const palmLocal=this.player.grip(hand)
    const shaftLocal=new T.Vector3(0,.45,0).applyQuaternion(this.racket.quaternion)
    if(active&&Math.abs(rotation)<.105){
      const toward=this.racket.position.clone().sub(this.player.group.position).sub(palmLocal)
      const turn=new T.Quaternion().setFromUnitVectors(shaftLocal.clone().normalize(),toward.normalize())
      const blend=T.MathUtils.clamp((.105-Math.abs(rotation))/.055,0,1)
      this.racket.quaternion.premultiply(new T.Quaternion().slerp(turn,blend))
      shaftLocal.set(0,.45,0).applyQuaternion(this.racket.quaternion)
      const gap=this.racket.position.clone().sub(this.player.group.position).distanceTo(palmLocal)
      shaftLocal.setLength(.45+blend*(gap-.45))
    }
    this.racket.position.copy(palmLocal).add(shaftLocal).add(this.player.group.position)
    if(!game){
      this.racket.position.sub(this.player.group.position).applyQuaternion(this.player.group.quaternion).add(this.player.group.position)
      this.racket.quaternion.premultiply(this.player.group.quaternion)
    }
    if(this.rig){
      const time=game?.time??performance.now()/1000
      const dt=Math.max(0,Math.min(.12,time-this.rigTime))
      this.rigTime=time
      this.rig.root.position.set(p.x,p.y,p.z)
      this.rig.root.rotation.y=game?0:this.previewAngle
      const key=active?swing.shot:this.airborne?'jump':landing<1?'land':walking>.2?'shuffle':'idle'
      const sample=active?rotation:key==='jump'?Math.min(.5,(time-this.takeoff)/(game?.airTime??.69)-.5):
        key==='land'?landing-.5:key==='shuffle'?(this.stride/(Math.PI*2))%1-.5:undefined
      this.rig.update(key,dt,!!first,sample)
      const palm=this.rig.socket.getWorldPosition(new T.Vector3())
      const offset=new T.Vector3(0,.45,0).applyQuaternion(this.racket.quaternion)
      const face=palm.add(offset)
      const canUseClip=!demo&&!split&&!first&&walking<.04&&hand===1&&!(this.airborne&&active)&&(!active||(!override(this.style,swing.shot)&&face.distanceTo(this.racket.position)<.035))
      this.rig.root.visible=canUseClip
      this.player.group.visible=!canUseClip
      if(canUseClip&&!active)this.racket.position.copy(face)
    }
    if(phase==='feed'&&this.lastPhase!=='feed')this.feedStart=time
    this.lastPhase=phase??''
    const strike=game?.mode!=='serve'&&(phase==='ready'||phase==='feed')
    const elapsed=phase==='ready'?-(game?.releaseIn??0):time-this.feedStart
    const swingTime=strike?Math.max(-.5,Math.min(.5,elapsed)):.5
    const inMotion=Math.abs(swingTime)<.5
    const away=this.attacker.group.position
    const desiredX=phase==='return'?(game?.flight?.p.x??0)*.55:0
    const delta=T.MathUtils.clamp(desiredX-away.x,-.055,.055)
    if(!game?.paused)away.x+=delta
    const shuffle=Math.min(1,Math.abs(desiredX-away.x)*4)
    if(!game?.paused)this.opponentTravel+=Math.abs(delta)
    away.y=inMotion?.43*Math.max(0,1-(elapsed/.3)**2):0
    const swingHead=racket({x:0,y:0,z:0},'smash',swingTime)
    const tilt=angles('smash',swingTime)
    this.opposingRacket.rotation.set(tilt.x,tilt.y,tilt.z)
    const shaft=new T.Vector3(0,.45,0).applyQuaternion(this.opposingRacket.quaternion)
    const awayGrip=new T.Vector3(swingHead.x,swingHead.y,swingHead.z).sub(shaft)
    this.attacker.pose(time,this.opponentTravel*7,shuffle,1,false,awayGrip,inMotion?'smash':undefined,swingTime,away.y*2)
    this.opposingRacket.position.copy(this.attacker.grip(1)).add(shaft)
    this.cue.visible=(phase==='ready'||phase==='feed')&&!first
    this.cue.position.set(game?.cue.x??0,.012,game?.cue.z??0)
    this.target.visible=!!game&&!first
    this.target.position.set(game?.target.x??0,.014,game?.target.z??0)
    const ball=game?.flight?.p
    this.forecast.update(this.flightGuideEnabled?game?.flight:undefined,game?.time??0)
    this.shadow.position.set(p.x,.013,p.z)
    this.shadow.scale.set(1.7+p.y*.65,1.3+p.y*.75,1)
    this.shadow.material.opacity=.46/(1+p.y*5)
    this.shadow.visible=!first
    this.shuttle.visible=!!ball||!!first
    if(this.lastFlight!==game?.flight) {
      this.lastFlight=game?.flight
      this.trailLength=0
      if(game?.phase==='return' && ball && this.impactFlight!==game.flight){
        this.impactAt=game.time
        this.impactFlight=game.flight
        this.impact.position.set(ball.x,ball.y,ball.z)
      }
    }
    const impactAge=(game?.time??0)-this.impactAt
    this.impact.visible=phase==='return'&&this.impactFlight===game?.flight&&impactAge>=0 && impactAge<.24 && !reduced
    if(this.impact.visible){
      this.impact.scale.setScalar(1+impactAge*6)
      this.impact.material.opacity=1-impactAge/.24
      this.impact.quaternion.copy(this.camera.quaternion)
    }
    this.trail.visible=!!ball&&!reduced
    if(ball) {
      const b=game.previousBall ? mix(game.previousBall,ball,game.interpolation):ball
      this.shuttle.position.set(b.x,b.y,b.z)
      if(!game.paused){
        this.trailPoints.copyWithin(0,3)
        this.trailPoints.set([b.x,b.y,b.z],33)
        this.trailLength=Math.min(this.trailLength+1,12)
        this.trail.geometry.setDrawRange(12-this.trailLength,this.trailLength)
        this.trail.geometry.attributes.position.needsUpdate=true
      }
      const v=game.flight!.v
      const axis=new T.Vector3(v.x,v.y,v.z)
      if(axis.lengthSq()>.0001)this.shuttle.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
    } else if(first) {
      this.shuttle.position.set(p.x-hand*.266,p.y+1.27,p.z-1.155)
      this.shuttle.rotation.set(Math.PI+.26,0,-hand*.36)
    }
    const desired=first?new T.Vector3(p.x,p.y+1.68,p.z-.19):new T.Vector3(p.x*.33,game?2.92:2.12,game?10.45:8.42)
    const gaze=first?new T.Vector3(p.x,p.y+1.4,p.z-3.35):new T.Vector3(p.x*.28,game?1.18:1.53,-1.75)
    if(this.preview){
      desired.set(0,1.69,7.65)
      gaze.set(0,1.26+(demo?.altitude??0)*.75,3.65)
    }
    if(!first&&game){
      const lift=Math.max(0,this.forecast.highPoint-3.9)
      desired.z+=Math.min(2.2,.56*lift)+Math.max(0,p.z-4.1)*.62
      desired.y+=.29*lift
      gaze.y+=.25*lift
    }
    this.camera.position.lerp(desired,reduced?1:first?.35:.09)
    this.look.lerp(gaze,reduced?1:.13)
    this.camera.lookAt(this.look)
    const canvas=this.renderer.domElement
    const inset=canvas.clientWidth>=960&&!document.body.classList.contains('playing')?164:0
    if(inset)this.camera.setViewOffset(canvas.clientWidth,canvas.clientHeight,inset,0,canvas.clientWidth,canvas.clientHeight)
    else if(this.camera.view?.enabled)this.camera.clearViewOffset()
    const now=performance.now()
    this.renderer.shadowMap.autoUpdate=false
    if(now-this.lastShadow>(this.low?80:33)){
      this.renderer.shadowMap.needsUpdate=true
      this.lastShadow=now
    }
    const feet=this.rig?.root.visible?this.rig.feet():this.player.feet()
    this.world.update(game?.paused?0:Math.min(.1,(now-this.last)/1000),p,reduced,phase==='feed',feet,!!active&&swing.shot==='lift'&&Math.abs(rotation)<.1)
    this.last=now
    this.renderer.render(this.scene,this.camera)
  }
}
