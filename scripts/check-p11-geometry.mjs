// Measure actual world coordinates, including the posed vertices of the 3D rig.
import {createServer} from 'vite'
import {Box3,Vector3} from 'three'
import assert from 'node:assert/strict'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>vite.ssrLoadModule('/src/'+name+'.ts')
 const {PlayerModel}=await load('render/athlete')
 const {strokeRotation,gripLength,mountedFace}=await load('render/strokeGrip')
 const {racket}=await load('sim/drill')
 const {outgoing}=await load('sim/shots')
 const {court}=await load('sim/court')
 const paint=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>Reflect.get(o,k)??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>paint})}
 const round=x=>Math.round(1000*x)/1000
 for(const color of [0x42dfab,0xff835b,0x83aeff]){
  const rig=new PlayerModel(color)
  rig.group.updateMatrixWorld(true)
  const box=new Box3().setFromObject(rig.group,true)
  console.log(JSON.stringify({color:color.toString(16),ground:round(box.min.y),readyHeight:round(box.max.y),singles:2*court.halfWidth,length:2*court.halfLength}))
  assert(box.max.y>1.45&&box.max.y<1.98)
  for(const hand of [1,-1]){
   const samples=[]
   for(const t of [-.34,-.18,-.075,0,.08,.2,.39]){
    const p=racket({x:0,y:0,z:0},'lift',t,hand)
    const q=strokeRotation('lift',t,hand)
    const face=new Vector3(p.x,p.y,p.z)
    const grip=new Vector3(0,-gripLength,0).applyQuaternion(q).add(face)
    rig.pose(1+t,0,0,hand,false,grip,'lift',t)
    rig.group.updateMatrixWorld(true)
    const feet=rig.feet(),lead=feet[hand===1?1:0]
    const diff=mountedFace(q,face,rig.grip(hand),t).distanceTo(face)
    samples.push([t,round(lead.x),round(lead.y),round(lead.z),round(diff)])
   }
   if(color===0x42dfab)console.log('lift (t,x,y,z,face error)',hand,JSON.stringify(samples))
  }
 }
 for(const shot of ['lift','clear','drop']){
  const origin={x:.35,y:shot==='clear'?2.55:.68,z:shot==='clear'?5.4:2.6}
  const {path}=outgoing(origin,{shot,id:'baseline',at:0,lane:0},0,5.6,shot==='lift'?1.7:shot==='clear'?1.85:1.5)
  console.log(shot,JSON.stringify({peak:round(Math.max(...path.points.map(p=>p.y))),depth:round(-path.points.at(-1).z),duration:round((path.points.length-1)/120),end:path.end}))
 }
}finally{delete globalThis.document;await vite.close()}

// The alternate imported idle meshes also need a physical scale check.
// Only textures are stubbed in this CPU pass.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {AnimationMixer} from 'three'
import {readFileSync} from 'node:fs'
globalThis.self=globalThis
globalThis.createImageBitmap=async()=>({width:1,height:1})
for(let i=0;i<3;i++){
 const data=readFileSync('public/players/'+i+'.glb')
 const rig=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
 const mix=new AnimationMixer(rig.scene)
 const idle=mix.clipAction(rig.animations.find(a=>a.name==='idle'))
 idle.play();mix.update(.15)
 rig.scene.updateMatrixWorld(true)
 const b=new Box3().setFromObject(rig.scene,true)
 assert(Math.abs(b.min.y)<.01&&b.max.y>1.58&&b.max.y<1.9)
 console.log('GLB',i,'floor',b.min.y,'idle',b.max.y)
}
