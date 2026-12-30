// Render real local court views at selected instants. No webcam or user profile.
import {createServer} from 'vite'
import {chromium} from '@playwright/test'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('artifacts',{recursive:true})
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4198,strictPort:true,hmr:false,watch:null},
 plugins:[{name:'p11-fixture',configureServer(server){
  server.middlewares.use('/fixture',(_,res)=>{
   res.setHeader('Content-Type','text/html')
   res.end('<!DOCTYPE html><body class="playing" style="margin:0;width:100vw;height:100vh;overflow:hidden"></body>')
  })
 }}]})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:4198/fixture')
 await page.evaluate(async()=>{
  const {Arena}=await import('/src/render/arena.ts')
  const {Drill}=await import('/src/sim/drill.ts')
  const {roster}=await import('/src/sim/profiles.ts')
  const {outgoing}=await import('/src/sim/shots.ts')
  const arena=new Arena(document.body)
  arena.low=true
  const game=new Drill('practice',roster[0].levels)
  await arena.appearance(roster[0].color,roster[0].rig)
  window.sceneAt=({shot,t,hand,reach=0,touch,z=3.65,guide=true,apex=false,near=false,world=0})=>{
   if(arena.world.venue!==world)arena.world.set(world)
   game.player=game.previousPlayer={x:0,y:0,z}
   game.target=game.cue={x:0,z}
   game.phase='return';game.time=1+t
   game.hand=hand
   game.swing={at:1,id:'test',shot,lane:0,touch,reach:{x:reach,y:0,z:0}}
   if(!apex)game.flight=undefined
   else{
    const {flight,path}=outgoing({x:.4,y:shot==='clear'?2.55:.68,z:near?6:2.4},game.swing,1.6,5.6,1.7)
    if(near){flight.p.z*=-1;flight.v.z*=-1;game.phase='feed'}
    game.flight=flight
    const peak=path.points.reduce((a,b)=>a.y>b.y?a:b)
    arena.showForecast(guide);arena.render(game,true)
    const highest=arena.camera.position.clone().set(peak.x,peak.y,near?-peak.z:peak.z).project(arena.camera)
    const foot=arena.camera.position.clone().set(0,0,z).project(arena.camera)
    return {peak:highest.y,foot:foot.y}
   }
   arena.render(game,true)
   return {feet:arena.player.feet().map(p=>p.toArray().map(v=>Math.round(v*100)/100))}
  }
 })
 const result=[]
 for(const [key,shot,t,hand,touch,reach] of [
  ['raise','lift',-.19,1],['heel','lift',0,1],['follow','lift',.22,1],
  ['across','lift',0,-1,undefined,.74],['low','drop',0,1,.48],['middle','drop',0,-1,1.54],
  ['overhead','drop',0,1]]){
  const data=await page.evaluate(v=>window.sceneAt(v),{shot,t,hand,touch,reach})
  console.log(key,JSON.stringify(data))
  await page.screenshot({path:'artifacts/p11-'+key+'.jpg',quality:88})
 }
 for(const guide of [false,true])for(const near of [true,false]){
  for(const z of [1.3,3.65,6.1]){
   const metrics=await page.evaluate(v=>window.sceneAt(v),{shot:'lift',t:.78,hand:1,guide,near,z,apex:true})
   result.push({guide,near,z,...metrics})
  }
 }
 console.log(JSON.stringify(result))
 assert.deepEqual(errors,[])
 assert(result.every(r=>r.peak<.965&&r.foot>-.98),'High arc or near player outside camera framing')
}finally{await browser.close();await server.close()}
