import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {FootPlant,contactBlend,type LivePose} from '../motion/live'
import {gait} from '../motion/gait'
import {motion} from '../motion/library'
import {sample} from '../motion/fit'
import {clamp} from '../sim/court'
import type {Retarget} from '../coach/retarget'
import type {Shot} from '../sim/drill'
const V=T.Vector3
const up=new V(0,1,0)
const fabric=0x122238,white=0xecefe8,hair=0x20171b
const sphere=new T.SphereGeometry(1,20,14)
function shape(parent:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number){
 const m=new T.Mesh(sphere,new T.MeshStandardMaterial({color}))
 m.position.set(x,y,z)
 m.scale.set(w,h,d)
 parent.add(m)
 return m
}
function profile(parent:T.Object3D,color:number,rings:number[][],depth=1){
 const geometry=new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),28)
 geometry.scale(1,1,depth)
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color}))
 parent.add(mesh)
 return mesh
}
function between(object:T.Object3D,a:T.Vector3,b:T.Vector3){
 object.position.copy(a)
 object.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())
 object.scale.y=a.distanceTo(b)
}
export class PlayerModel{
 group=new T.Group()
 private dress=new T.Group()
 private upper=new T.Group()
 private head=new T.Group()
 private skin=0xb97550
 private style=0
 private hairline=new T.Group()
 private shirt=profile(this.upper,0x218977,[[0,0],[0,.184],[.025,.187],[.04,.17],[.061,.184],[.12,.164],[.23,.172],[.34,.206],[.42,.222],[.465,.19],[.51,.085],[.51,0]],.69)
 private pony=shape(this.head,hair,0,.02,.142,.055,.154,.058)
 private limbs=[-1,1].map(side=>{
  const thigh=profile(this.group,this.skin,[[0,.083],[.45,.088],[.9,.06],[1,.054]])
  const shorts=profile(this.group,fabric,[[0,.093],[.4,.109],[.68,.101],[.7,.099],[.7,0]])
  const trim=profile(this.group,white,[[.62,.104],[.65,.104]])
  const calf=profile(this.group,this.skin,[[0,.052],[.22,.065],[.39,.062],[.82,.035],[1,.034]])
  const sock=profile(this.group,white,[[.6,.048],[.63,.049],[.89,.039],[1,.04]])
  const knee=shape(this.group,this.skin,0,0,0,.058,.063,.061)
  const shoe=new T.Group()
  this.group.add(shoe)
  shape(shoe,white,0,.065,-.049,.067,.057,.145)
  shape(shoe,fabric,0,.029,-.052,.069,.026,.149)
  shape(shoe,0xa4e05c,side*.047,.069,-.05,.023,.019,.082)
  shape(shoe,fabric,0,.088,.037,.061,.049,.057)
  for(let i=0;i<4;i++){
    shape(shoe,0xb6cdda,0,.118-i*.004,-.038-i*.019,.048,.004,.006)
  }
  const arm=profile(this.group,this.skin,[[0,.057],[.38,.058],[.85,.042],[1,.035]])
  const sleeve=profile(this.group,fabric,[[0,.066],[.18,.079],[.48,.071],[.52,.071],[.52,0]])
  const forearm=profile(this.group,this.skin,[[0,.036],[.25,.047],[.84,.027],[1,.027]])
  const band=profile(this.group,white,[[.71,.036],[.86,.031]])
  const elbow=shape(this.group,this.skin,0,0,0,.04,.04,.04)
  const palm=new T.Group()
  this.group.add(palm)
  shape(palm,this.skin,0,0,0,.043,.059,.034)
  for(let i=0;i<4;i++)shape(palm,this.skin,side*.017,.031-i*.019,-.024,.031,.011,.018)
  shape(palm,this.skin,-side*.026,.016,-.023,.015,.034,.016)
  return {plant:new FootPlant(),side,thigh,shorts,trim,calf,sock,knee,shoe,arm,sleeve,forearm,band,elbow,palm}
 })
 seated(t:number,clap:number,look:number){
  this.upper.position.set(0,.56,-.02)
  this.upper.rotation.set(-.16+.025*Math.sin(t*2),look*.18,0)
  this.upper.updateMatrix()
  this.head.rotation.set(.07+.045*Math.sin(t*2.4),look,.015)
  for(const l of this.limbs){
   const s=l.side
   const hip=new V(s*.104,.56,-.02),knee=new V(s*.155,.54,-.464)
   const ankle=new V(s*.167,.095,-.45+s*.055)
   between(l.thigh,hip,knee);between(l.shorts,hip,knee);between(l.trim,hip,knee)
   between(l.calf,knee,ankle);between(l.sock,knee,ankle)
   l.knee.position.copy(knee);l.shoe.position.copy(ankle);l.shoe.position.y-=.09;l.shoe.rotation.set(0,-s*.18,0)
   const shoulder=new V(.2*s,.415,0).applyMatrix4(this.upper.matrix)
   const elbow=new V(s*.24,.68,-.22+.13*clap)
   const wrist=new V(s*.127,.655,-.518).lerp(new V(s*(.085+.058*Math.cos(24*t)),1.04,-.4),clap)
   between(l.arm,shoulder,elbow);between(l.sleeve,shoulder,elbow)
   between(l.forearm,elbow,wrist);between(l.band,elbow,wrist)
   l.elbow.position.copy(elbow);l.palm.position.copy(wrist)
   l.palm.rotation.set(-1.32*(1-clap),.52*s,0)
  }
 }
 private printKit!:(c:number)=>void
 feet(){return this.limbs.map(l=>l.shoe.getWorldPosition(new V()))}
 grip(hand:number){return this.limbs[hand>0?1:0].palm.position}
 freeHand=new V()
 constructor(color:number){
  this.group.add(this.upper)
  this.upper.add(this.head)
  this.head.position.set(0,.681,-.022)
  this.head.add(this.hairline)
  // Tapered layers follow the crown, with a longer side-swept fringe.
  const locks:T.BufferGeometry[]=[]
  for(let i=0;i<86;i++){
    const angle=i*2.39996
    const level=(i+.5)/86
    const offset=Math.sqrt(1-level*level)
    const strand=new T.SphereGeometry(1,7,6)
    strand.scale(.018,.019,.036+.012*Math.sin(angle*4))
    strand.rotateX(.22+offset*.6)
    strand.rotateY(angle+.46)
    strand.translate(.096*offset*Math.sin(angle),.043+level*.097,.104*offset*Math.cos(angle))
    locks.push(strand)
  }
  this.hairline.add(new T.Mesh(mergeGeometries(locks),new T.MeshStandardMaterial({color:0x17171c,roughness:.72})))
  shape(this.upper,fabric,0,.008,0,.19,.108,.126)
  shape(this.upper,this.skin,0,.53,0,.066,.102,.066)
  shape(this.upper,fabric,0,.498,0,.101,.025,.079)
  shape(this.head,this.skin,0,0,0,.102,.135,.115)
  shape(this.head,this.skin,0,-.048,-.041,.083,.084,.081)
  shape(this.head,this.skin,0,-.026,-.116,.018,.032,.021)
  shape(this.head,hair,0,.06,.01,.107,.086,.12)
  shape(this.head,hair,0,.018,.066,.098,.097,.063)
  shape(this.head,0x11151b,0,-.036,.085,.075,.047,.025)
  shape(this.head,0x754338,0,-.073,-.116,.029,.005,.004)
  for(const side of [-1,1]){
   shape(this.head,this.skin,side*.1,-.016,.01,.018,.034,.018)
   shape(this.head,0xf4e0c7,side*.038,0,-.108,.018,.005,.006)
   shape(this.head,hair,side*.038,.001,-.113,.006,.006,.004)
   shape(this.head,0xffffff,side*.04,.003,-.116,.0018,.0018,.0018)
   shape(this.head,hair,side*.094,.014,-.019,.012,.049,.037)
   shape(this.head,hair,side*.039,.017,-.106,.024,.004,.007)
   shape(this.upper,fabric,side*.17,.41,0,.083,.084,.091)
  }
  const texture=document.createElement('canvas')
  texture.width=1024;texture.height=1024
  const ctx=texture.getContext('2d')!
  const weave=ctx.createLinearGradient(0,0,0,1024)
  weave.addColorStop(0,'#f8fcff')
  weave.addColorStop(.6,'#eeeef3')
  weave.addColorStop(1,'#647181')
  ctx.fillStyle=weave;ctx.fillRect(0,0,1024,1024)
  for(let i=0;i<1024;i+=6){
   ctx.fillStyle='#17263726';ctx.fillRect(0,i,1024,1)
   ctx.fillStyle='#ffffff26';ctx.fillRect(i,0,1,1024)
  }
  for(const side of [-1,1]){
   ctx.save();ctx.translate(512,0);ctx.scale(side,1)
   ctx.fillStyle='#142235'
   ctx.beginPath();ctx.moveTo(260,0);ctx.lineTo(330,0);ctx.lineTo(305,1024);ctx.lineTo(174,1024);ctx.fill()
   for(let i=0;i<7;i++){
     ctx.beginPath();ctx.moveTo(220,430+i*60);ctx.lineTo(36,820+i*38);ctx.lineTo(230,560+i*55)
     ctx.fillStyle='#10172340';ctx.fill()
   }
   ctx.restore()
  }
  const base=ctx.getImageData(0,0,1024,1024)
  const map=new T.CanvasTexture(texture)
  this.printKit=(color:number)=>{
   ctx.putImageData(base,0,0)
   ctx.fillStyle='#152036';ctx.textAlign='center'
   ctx.font='bold 52px Arial'
   ctx.fillText(color===0x42dfab?'MINH AN':color===0xff835b?'GIA HUY':'LINH VY',512,301,267)
   ctx.font='900 192px Arial'
   ctx.fillText(color===0x42dfab?'07':color===0xff835b?'18':'12',512,504,240)
   map.needsUpdate=true
  }
  map.wrapS=T.RepeatWrapping;map.offset.x=.5
  this.shirt.material.map=map
  this.shirt.material.roughness=.78
  const positions=this.shirt.geometry.attributes.position
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getZ(i),h=positions.getY(i)
    const crease=.007*Math.sin(x*67+h*32)*Math.sin(16*h+.6)
    positions.setZ(i,z+Math.sign(z)*crease)
  }
  this.shirt.geometry.computeVertexNormals()
  this.group.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
  this.color(color)
  this.pose(0,0,0,1,false,new V(.32,1.12,-.36))
  this.bindLimbs()
 }
 // Convert the articulated limb surfaces into a single GPU-skinned draw.
 // Each bone follows its IK frame, including the grip and shoe transforms.
 private bindLimbs(){
  const bones:T.Bone[]=[],parts:T.BufferGeometry[]=[]
  this.group.updateMatrixWorld(true)
  for(const part of [...this.group.children]){
   if(part===this.upper)continue
   const bone=new T.Bone()
   bone.name='Joint_'+bones.length
   part.add(bone)
   const index=bones.push(bone)-1
   part.traverse(child=>{
    if(!(child instanceof T.Mesh))return
    const geo=child.geometry.clone().applyMatrix4(child.matrixWorld)
    const count=geo.attributes.position.count
    const color=new Float32Array(count*3),weights=new Float32Array(count*4),indices=new Uint16Array(count*4)
    for(let i=0;i<count;i++){
     child.material.color.toArray(color,3*i)
     weights[4*i]=1;indices[4*i]=index
    }
    geo.setAttribute('color',new T.BufferAttribute(color,3))
    geo.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
    geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
    parts.push(geo)
    child.material.visible=false
    child.castShadow=false
   })
  }
  this.group.updateMatrixWorld(true)
  const skin=new T.SkinnedMesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true}))
  skin.bind(new T.Skeleton(bones))
  skin.frustumCulled=false;skin.castShadow=true
  this.dress.add(skin);this.group.add(this.dress)
 }
 color(c:number){
  this.printKit(c)
  this.shirt.material.color.setHex(c)
  this.style=c===0x83aeff?2:c===0xff835b?1:0
  this.hairline.visible=this.style===0
  this.head.scale.set(this.style===1?1.01:.93,.96,.98)
  this.pony.visible=c===0x83aeff
  this.pony.position.set(0,.057,.157)
  this.pony.rotation.x=-.36
  this.shirt.scale.x=c===0xff835b?1.08:this.pony.visible?.91:1
 }
 pose(time:number,step:number,walk:number,hand:number,first:boolean,target:T.Vector3,shot?:Shot,phase=0,tuck=0,compress=0,direction=new T.Vector2(1,0),split=0,live?:LivePose,reachX=0,reachZ=0,personal?:Retarget,touch?:number){
  const guide=shot?contactBlend(phase):0
  const follow=first?0:live?.weight??0
  const body=follow*(1-guide)
  const across=clamp((-reachX*hand-.42)/.5,0,1)*guide
  const tilt=guide*clamp(reachX*(shot==='lift'?.26:.86),-.61,.61)
  const pitch=guide*clamp(reachZ*.81,-.36,.24)
  const pulse=Math.max(0,1-Math.abs(phase)*2)
  const soft=shot==='drop'&&touch!==undefined
  const high=shot==='smash'||shot==='clear'||shot==='drop'&&!soft
  const load=shot?Math.sin(Math.PI*pulse*.5):0
  // Racket-side heel leads. Land just before contact, hold the plant through
  // acceleration, then push away and recover. Mirror the approach on the backhand.
  const front=shot==='lift'||soft
  const stepIn=front?T.MathUtils.smoothstep(phase,-.37,-.055):0
  const stepOut=front?T.MathUtils.smoothstep(phase,.10,.46):0
  const plantWeight=stepIn*(1-stepOut)*(1-tuck)
  const lunge=plantWeight*(soft?clamp(1.28-touch*.56,.24,1):1)
  const heading=clamp((.27*hand+reachX)*.94,-.87,.87)
  const toeLift=(.085*Math.sin(Math.PI*stepIn)+.061*Math.sin(Math.PI*stepOut))*(1-tuck)
  const legs=gait(step,walk,direction.y,lunge,tuck,split,phase)
  const coil=high?load*clamp(-phase*6,0,1):0
  const finish=high?load*clamp(phase*7,0,1):0
  const smash=shot==='smash'?load:0
  // The hip starts unwinding before the shoulders. The non-racket leg leads on take-off.
  const unwind=smash*Math.tanh((phase+.037)*13)
  const scissor=tuck*Math.tanh((phase+.018)*12)
  const drive=shot==='drive'?load:0
  const track=shot&&!soft?motion(this.style,shot):undefined
  const data=track?sample(track,phase):undefined
  const weight=data?Math.min(.8,load*1.35):0
  const overhead=high?load:0
  const ready=.057
  const lean=.19+ready+.11*walk+.34*lunge-.31*overhead+.33*finish+.24*smash*finish-.12*coil*smash+.73*legs.tilt+weight*clamp(data?.[2]??0,-.12,.18)
  const bendKnees=weight*(1-overhead)*clamp(.74-(data?.[3]??.74),-.05,.13)
  const height=.927-.142*compress-ready-.04*walk-.129*lunge+.104*overhead+.009*Math.sin(time*3.6)-bendKnees*.65-legs.crouch-.058*split-.085*coil-.035*finish*smash
  this.upper.visible=!first
  const turn=high?1.23:shot==='drive'?.69:.44
  const twist=hand*(.24*unwind+.17*(1-load)+turn*Math.sin(phase*7.5)*load+weight*(data?.[0]??0)*.5)
   -.54*direction.x*walk+.51*direction.y*hand*walk
  const bank=hand*(weight*clamp(data?.[1]??0,-.4,.4)+overhead*.22-.055-.14*lunge-.28*coil+.12*smash*(1-finish)-.14*smash*finish)
  const scoop=shot==='lift'?guide:soft?guide*lunge:0
  this.upper.rotation.set(T.MathUtils.lerp(-lean+pitch,-.38+pitch*.48,scoop),
    T.MathUtils.lerp(twist,.16*hand,scoop)-tilt*.32,T.MathUtils.lerp(bank,-.035*hand,scoop)-tilt)
  const shift=hand*(lunge*.065+.038*Math.sin(step)*walk+.082*load*Math.sin(phase*9)-across*.12)
  this.upper.position.set(shift+tilt*.21,height-.085*Math.abs(tilt),-.07*lunge+pitch*.16)
  if(scoop)this.upper.position.lerp(new V(-.025*hand+tilt*.18,.713,-.088),scoop)
  if(live&&body){
   this.upper.quaternion.slerp(live.torso,body)
   this.upper.position.lerp(new V(0,live.height,0),body*(1-.68*tuck))
  }
  const adapted=personal&&!first?1-.68*body:0
  if(personal&&adapted)this.upper.rotation.z+=personal.bank*hand*adapted
  // Shift the chest into the reach before solving the two arm segments.
  const shoulder=new V(.2*hand,.415,0).applyEuler(this.upper.rotation).add(this.upper.position)
  const extra=target.clone().sub(shoulder)
  const extension=clamp(extra.length()-.71,0,.24)*load*clamp(1.65-Math.abs(phase)*7,0,1)
  if(!first)this.upper.position.add(extra.setLength(extension))
  this.head.rotation.y=-twist*.72
  this.head.rotation.z=-(bank-tilt)*.77
  this.head.rotation.x=lean-.2*overhead
  if(live&&body)this.head.quaternion.slerp(this.upper.quaternion.clone().invert().multiply(live.head),body)
  this.pony.rotation.x=-.36-.22*walk*Math.sin(step)-.33*overhead+.12*compress
  this.upper.updateMatrixWorld()
  for(const l of this.limbs){
   const s=l.side
   const source=s===1?live?.right:live?.left
   const arm=follow*(source?.arm??0)*(s===hand?1-guide:1-.3*guide)
   const leg=follow*(source?.leg??0)*(1-.78*tuck)*(1-.48*guide)
   const stride=legs.stride*s
   const rise=Math.max(0,Math.cos(step)*s)*walk
   const hip=new V(.095*s,0,0).applyAxisAngle(up,twist*.46+hand*unwind*.28).add(this.upper.position)
   const stance=.225+ready*.7+legs.width+.082*split-.066*lunge+.05*drive
   const exchange=hand*s*(.098-.565*lunge-.36*scissor+.145*coil-.21*finish)
   const plant=s===hand?lunge*.15:-.16*across
   const ankle=new V(s*stance+stride*direction.x+hand*plant,.09+legs.lift*rise+tuck*(.19+.119*hand*s*scissor-.058*hand*s)+.054*split,exchange+stride*direction.y)
   ankle.z+=s*hand*weight*clamp(data?.[5]??0,-.11,.11)
   if(front){
    const lead=s===hand
    const dx=Math.sin(heading),dz=-Math.cos(heading)
    const place=lead?
      new V(.115*hand+.60*dx,.09,.59*dz):
      new V(-.255*hand-.13*dx,.09,.38+.045*dz)
    ankle.lerp(place,lunge)
    if(lead)ankle.y+=toeLift*(soft?.63:1)
   }
   if(source&&leg){
    hip.lerp(source.hip.clone().add(this.upper.position),leg)
    const foot=source.ankle.clone().add(new V(0,live!.height,0))
    foot.y=Math.max(.09,foot.y)
    l.plant.solve(foot,this.group.position,tuck<.02&&guide<.15&&leg>.65)
    ankle.lerp(foot,leg)
   }else l.plant.reset()
   // Pull a trailing toe off court only when the leg is fully extended.
   const stretch=ankle.clone().sub(hip)
   if(stretch.length()>.916){
    if(front&&lunge>.01){
     // Constrain the stride on the ground plane, without floating the foot.
     const span=Math.sqrt(Math.max(.0001,.916**2-stretch.y**2))
     const f=Math.min(1,span/Math.max(.001,Math.hypot(stretch.x,stretch.z)))
     ankle.x=hip.x+stretch.x*f;ankle.z=hip.z+stretch.z*f
    }else ankle.copy(hip).add(stretch.setLength(.916))
   }
   const knee=hip.clone().lerp(ankle,.5)
   const legAxis=ankle.clone().sub(hip).normalize()
   const kneePole=new V((.17+legs.knee)*s+direction.x*walk*.45+weight*hand*(data?.[s===hand?15:16]??0),0,-1)
   if(front&&s===hand)kneePole.lerp(new V(Math.sin(heading),0,-Math.cos(heading)),lunge)
   if(source&&leg){
    const bend=source.knee.clone().sub(source.hip.clone().lerp(source.ankle,.5))
    if(bend.length()>.034)kneePole.lerp(bend.normalize(),leg)
   }
   kneePole.addScaledVector(legAxis,-kneePole.dot(legAxis)).normalize()
   knee.addScaledVector(kneePole,Math.sqrt(Math.max(.002,.457**2-hip.distanceToSquared(ankle)/4)))
   between(l.thigh,hip,knee);between(l.shorts,hip,knee);between(l.trim,hip,knee)
   between(l.calf,knee,ankle);between(l.sock,knee,ankle)
   l.knee.position.copy(knee)
   l.shoe.position.copy(ankle);l.shoe.position.y-=.09;l.shoe.rotation.set(-.35*tuck-.19*rise-.23*lunge*(s===hand?0:1),-s*.24-.52*walk*direction.x+.37*twist,0)
   if(front&&s===hand){
    l.shoe.rotation.y=T.MathUtils.lerp(l.shoe.rotation.y,-heading,lunge)
    l.shoe.rotation.x+=toeLift*1.45
   }
   if(source&&leg&&source.toe.lengthSq()>.5){
    const toeAngle=Math.atan2(-source.toe.x,-source.toe.z)
    l.shoe.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(clamp(source.toe.y,-.5,.24)*rise,toeAngle,0)),leg)
   }
   const shoulder=new V(.2*s,.415,0).applyMatrix4(this.upper.matrix)
   const balance=high?load*Math.max(0,.51-phase*2.65):0
   const wrist=s===hand?target.clone():new V((.48+.13*lunge)*s,1.17+balance*.81-.21*lunge,-.44+.7*lunge-.18*balance+.15*walk*s*Math.sin(step))
   if(s!==hand&&smash){
    const tuckArm=clamp(.58+phase*5,0,1)
    wrist.lerp(new V(.38*s,1.99,-.49).lerp(new V(.09*s,1.13,-.26),tuckArm),smash)
   }
   if(data&&!first){
    const index=s===hand?12:6
    const reference=new V(hand*data[index],data[index+1],data[index+2]).add(shoulder)
    // Preserve exact head placement during the contact window.
    const blend=s===hand?(shot==='lift'?0:weight*(1-.62*smash)*.7*clamp((Math.abs(phase)-.06)/.11,0,1)):weight*(high?.5:.77)
    wrist.lerp(reference,blend)
   }
   if(personal&&adapted){
    if(s!==hand)wrist.y+=personal.balance*adapted
    else{
     // Continue the observed elbow and shoulder direction through the hand.
     // The phase envelope is already zero throughout physical contact.
     wrist.x+=hand*adapted*clamp(.68*personal.bank+.10*personal.elbow+(personal.sweep??0),-.18,.18)
     wrist.y+=adapted*(.21*personal.elbow+(personal.rise??0))
     wrist.z-=adapted*.065*Math.abs(personal.elbow)
    }
   }
   if(high&&s===hand&&phase>.065){
    // Keep the shaft forward as the wrist comes down past the face.
    const ahead=Math.sin(Math.PI*clamp((phase-.065)/.36,0,1))**2
    wrist.z+=Math.min(0,-.34-wrist.z)*ahead
   }
   if(source&&arm)wrist.lerp(source.wrist.clone().add(shoulder),arm)
   if(first){
    shoulder.set(.215*s,1.36,-.06)
    if(s!==hand)wrist.copy(this.freeHand)
   }
   const extension=wrist.clone().sub(shoulder)
   if(extension.length()>.77)wrist.copy(shoulder).add(extension.setLength(.77))
   const elbow=shoulder.clone().lerp(wrist,.51)
   const bend=Math.sqrt(Math.max(0,.34**2-shoulder.distanceToSquared(wrist)/4))
   const pole=new V(.75*s,high&&phase<0?.64:-.79,first?-.06:.27)
   if(data&&s===hand)pole.lerp(new V(hand*data[9],data[10],data[11]).normalize(),weight*(high?.56:.85))
   if(s===hand&&high)pole.lerp(new V(.92*hand,.53,.15),across)
   if(s===hand&&(shot==='lift'||soft))pole.lerp(new V(.22*hand,-.92,.62),load)
   if(source&&arm){
    const bend=source.elbow.clone().addScaledVector(source.wrist,-.5)
    if(bend.length()>.012)pole.lerp(bend.normalize(),arm)
   }
   if(personal&&adapted&&s===hand){pole.y+=personal.elbow*adapted;pole.x+=(personal.pole??0)*hand*adapted}
   const axis=wrist.clone().sub(shoulder).normalize()
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   elbow.addScaledVector(pole,bend)
   between(l.arm,shoulder,elbow);between(l.sleeve,shoulder,elbow)
   between(l.forearm,elbow,wrist);between(l.band,elbow,wrist)
   l.elbow.position.copy(elbow);l.palm.position.copy(wrist)
   l.palm.rotation.set(-.24+load*phase*3,.26*s,s*(.12+.21*load))
   if(source&&arm)l.palm.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,source.shaft),arm)
  }
 }
}
