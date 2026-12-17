import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {gait} from '../motion/gait'
import {motion} from '../motion/library'
import {sample} from '../motion/fit'
import {clamp} from '../sim/court'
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
  return {side,thigh,shorts,trim,calf,sock,knee,shoe,arm,sleeve,forearm,band,elbow,palm}
 })
 private printKit!:(c:number)=>void
 feet(){return this.limbs.map(l=>l.shoe.getWorldPosition(new V()))}
 grip(hand:number){return this.limbs[hand>0?1:0].palm.position}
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
 pose(time:number,step:number,walk:number,hand:number,first:boolean,target:T.Vector3,shot?:Shot,phase=0,tuck=0,compress=0,direction=new T.Vector2(1,0),split=0){
  const pulse=Math.max(0,1-Math.abs(phase)*2)
  const high=shot==='smash'||shot==='clear'||shot==='drop'
  const load=shot?Math.sin(Math.PI*pulse*.5):0
  const lunge=shot==='lift'?load:0
  const legs=gait(step,walk,direction.y,lunge,tuck,split,phase)
  const coil=high?load*clamp(-phase*6,0,1):0
  const finish=high?load*clamp(phase*7,0,1):0
  const scissor=tuck*Math.tanh(phase*9)
  const drive=shot==='drive'?load:0
  const track=shot?motion(this.style,shot):undefined
  const data=track?sample(track,phase):undefined
  const weight=data?Math.min(.8,load*1.35):0
  const overhead=high?load:0
  const ready=.057
  const lean=.19+ready+.11*walk+.34*lunge-.31*overhead+.33*finish+.73*legs.tilt+weight*clamp(data?.[2]??0,-.12,.18)
  const bendKnees=weight*(1-overhead)*clamp(.74-(data?.[3]??.74),-.05,.13)
  const height=.927-.142*compress-ready-.04*walk-.129*lunge+.104*overhead+.009*Math.sin(time*3.6)-bendKnees*.65-legs.crouch-.058*split-.085*coil
  this.upper.visible=!first
  const turn=high?1.23:shot==='drive'?.69:.44
  const twist=hand*(.17*(1-load)+turn*Math.sin(phase*7.5)*load+weight*(data?.[0]??0)*.5)
   -.54*direction.x*walk+.51*direction.y*hand*walk
  const bank=hand*(weight*clamp(data?.[1]??0,-.4,.4)+overhead*.22-.055-.14*lunge-.28*coil)
  this.upper.rotation.set(-lean,twist,bank)
  const shift=hand*(lunge*.12+.038*Math.sin(step)*walk+.082*load*Math.sin(phase*9))
  this.upper.position.set(shift,height,-.07*lunge)
  // Shift the chest into the reach before solving the two arm segments.
  const shoulder=new V(.2*hand,.415,0).applyEuler(this.upper.rotation).add(this.upper.position)
  const extra=target.clone().sub(shoulder)
  const extension=clamp(extra.length()-.71,0,.24)*load*clamp(1.65-Math.abs(phase)*7,0,1)
  if(!first)this.upper.position.add(extra.setLength(extension))
  this.head.rotation.y=-twist*.72
  this.head.rotation.z=-bank*.77
  this.head.rotation.x=lean-.2*overhead
  this.pony.rotation.x=-.36-.22*walk*Math.sin(step)-.33*overhead+.12*compress
  this.upper.updateMatrixWorld()
  for(const l of this.limbs){
   const s=l.side
   const stride=legs.stride*s
   const rise=Math.max(0,Math.cos(step)*s)*walk
   const hip=new V(.095*s,0,0).applyAxisAngle(up,twist*.46).add(this.upper.position)
   const stance=.225+ready*.7+legs.width+.082*split-.066*lunge+.05*drive
   const exchange=hand*s*(.098-.565*lunge-.26*scissor+.145*coil-.21*finish)
   const ankle=new V(s*stance+stride*direction.x,.09+legs.lift*rise+tuck*(.18-.084*hand*s)+.054*split,exchange+stride*direction.y)
   ankle.z+=s*hand*weight*clamp(data?.[5]??0,-.11,.11)
   // Pull a trailing toe off court only when the leg is fully extended.
   const stretch=ankle.clone().sub(hip)
   if(stretch.length()>.916)ankle.copy(hip).add(stretch.setLength(.916))
   const knee=hip.clone().lerp(ankle,.5)
   const legAxis=ankle.clone().sub(hip).normalize()
   const kneePole=new V((.17+legs.knee)*s+direction.x*walk*.45+weight*hand*(data?.[s===hand?15:16]??0),0,-1)
   kneePole.addScaledVector(legAxis,-kneePole.dot(legAxis)).normalize()
   knee.addScaledVector(kneePole,Math.sqrt(Math.max(.002,.457**2-hip.distanceToSquared(ankle)/4)))
   between(l.thigh,hip,knee);between(l.shorts,hip,knee);between(l.trim,hip,knee)
   between(l.calf,knee,ankle);between(l.sock,knee,ankle)
   l.knee.position.copy(knee)
   l.shoe.position.copy(ankle);l.shoe.position.y-=.09;l.shoe.rotation.set(-.35*tuck-.19*rise-.23*lunge*(s===hand?0:1),-s*.24-.52*walk*direction.x+.37*twist,0)
   const shoulder=new V(.2*s,.415,0).applyMatrix4(this.upper.matrix)
   const balance=high?load*Math.max(0,.51-phase*2.65):0
   const wrist=s===hand?target.clone():new V((.48+.13*lunge)*s,1.17+balance*.81-.21*lunge,-.44+.7*lunge-.18*balance+.15*walk*s*Math.sin(step))
   if(data&&!first){
    const index=s===hand?12:6
    const reference=new V(hand*data[index],data[index+1],data[index+2]).add(shoulder)
    // Preserve exact head placement during the contact window.
    const blend=s===hand?weight*.7*clamp((Math.abs(phase)-.06)/.11,0,1):weight*(high?.5:.77)
    wrist.lerp(reference,blend)
   }
   if(first){
    shoulder.set(.24*s,1.04,-.39)
    if(s!==hand)wrist.set(.28*s,1.32,-1.1)
   }
   const extension=wrist.clone().sub(shoulder)
   if(extension.length()>.77)wrist.copy(shoulder).add(extension.setLength(.77))
   const elbow=shoulder.clone().lerp(wrist,.51)
   const bend=Math.sqrt(Math.max(0,.34**2-shoulder.distanceToSquared(wrist)/4))
   const pole=new V(.75*s,high&&phase<0?.64:-.79,.27)
   if(data&&s===hand)pole.lerp(new V(hand*data[9],data[10],data[11]).normalize(),weight*(high?.56:.85))
   const axis=wrist.clone().sub(shoulder).normalize()
   pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   elbow.addScaledVector(pole,bend)
   between(l.arm,shoulder,elbow);between(l.sleeve,shoulder,elbow)
   between(l.forearm,elbow,wrist);between(l.band,elbow,wrist)
   l.elbow.position.copy(elbow);l.palm.position.copy(wrist)
   l.palm.rotation.set(-.24+load*phase*3,.26*s,s*(.12+.21*load))
  }
 }
}
