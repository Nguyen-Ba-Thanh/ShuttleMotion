// Bake the same local articulation used by the procedural player into portable GLBs.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
await mkdir('public/players',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 await page.route('http://127.0.0.1:5173/',route=>route.fulfill({contentType:'text/html',body:'<html></html>'}))
 await page.goto('http://127.0.0.1:5173/')
 for(let index=0;index<3;index++){
 const encoded=await page.evaluate(async index=>{
  const {PlayerModel}=await import('/src/render/athlete.ts')
  const {roster}=await import('/src/sim/profiles.ts')
  const {drills,demonstration}=await import('/src/motion/gait.ts')
  const {angles,racket}=await import('/src/sim/drill.ts')
  const T=await import('/node_modules/three/build/three.module.js')
  const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
  const player=new PlayerModel(roster[index].color)
  const root=player.group
  const pieces=[]
  root.traverse(part=>{
   part.name='Frame'+pieces.length
   pieces.push(part)
  })
  player.head.name='Head'
  player.limbs[0].shoe.name='FootL'
  player.limbs[1].shoe.name='FootR'
  const socket=new T.Group()
  socket.name='Grip'
  player.limbs[1].palm.add(socket)
  const clips=[]
  for(const key of ['idle',...drills,'jump','land','serve','smash','drop','clear','drive','block','lift']){
   const samples=pieces.map(()=>({position:[],quaternion:[],scale:[]}))
   const ticks=[]
   for(let i=0;i<=24;i++){
    const time=i/24
    ticks.push(time)
    const demo=drills.includes(key)?demonstration(key,time):undefined
    const swing=demo?.shot??(key==='block'?'drive':key)
    const action=['smash','drive','drop','clear','serve','lift'].includes(swing)
    const hand=new T.Vector3(.43,1.27,-.49)
    const phase=time-.5
    if(action){
     const pos=racket({x:0,y:0,z:0},swing,phase)
     const angle=angles(swing,phase)
     const grip=new T.Vector3(0,-.45,0).applyEuler(new T.Euler(angle.x,angle.y,angle.z))
     const blend=key==='block'?Math.sin(Math.PI*time)**5:1
     hand.lerp(grip.add(new T.Vector3(pos.x,pos.y,pos.z)),blend)
    }
    const walk=demo?.walk??0
    const tuck=demo?.tuck??(key==='jump'?Math.sin(Math.PI*time):0)
    const land=key==='land'?Math.sin(Math.PI*time)**.72:0
    player.pose(time*2.094,demo?.step??time*Math.PI*2,walk,1,false,hand,action?swing:undefined,phase,tuck,land,demo?new T.Vector2(demo.x,demo.z):undefined,demo?.split)
    pieces.forEach((p,j)=>{
     for(const property of ['position','quaternion','scale'])samples[j][property].push(...p[property].toArray())
    })
   }
   const tracks=[]
   samples.forEach((sample,j)=>{
    for(const [prop,values] of Object.entries(sample)){
     const size=prop==='quaternion'?4:3
     if(!values.some((v,i)=>Math.abs(v-values[i%size])>.00001))continue
     const Track=size===4?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
     tracks.push(new Track(pieces[j].name+'.'+prop,ticks,values))
    }
   })
   clips.push(new T.AnimationClip(key,1,tracks))
  }
  player.pose(0,0,0,1,false,new T.Vector3(.43,1.27,-.49))
  root.updateMatrixWorld(true)
  // Drop the hidden authoring surfaces, retaining their IK transform nodes.
  for(const part of pieces)if(part.isMesh&&!part.material.visible)part.isMesh=false
  const binary=await new GLTFExporter().parseAsync(root,{binary:true,animations:clips,trs:true})
  return await new Promise(resolve=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result.split(',')[1])
   reader.readAsDataURL(new Blob([binary]))
  })
 },index)
 await writeFile('public/players/'+index+'.glb',Buffer.from(encoded,'base64'))
 }
}finally{await browser.close()}
