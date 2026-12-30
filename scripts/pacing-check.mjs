import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=name=>vite.ssrLoadModule('/src/sim/'+name+'.ts')
 const {Drill}=await load('drill'),{roster}=await load('profiles')
 const {Flight,step,solve}=await load('court'),{outgoing}=await load('shots')
 const rows=[]
 for(const camera of [false,true])for(const mode of ['ground','jump']){
  const offsets=[-1.32,-.85,-.45,0,.45,.85,1.32]
  const times=[.2,.3,.4,.5,.55,.6,.65,.7,.75,.80,.84]
  const data=[]
  for(const seconds of times){
   let count=0
   for(const hand of [-1,1])for(const x of offsets)for(const hz of [30,60,120]){
    const g=new Drill('practice',roster[0].levels,42,hand)
    g.cameraControl=camera
    const a={x,y:3.25,z:3.28-8*seconds}
    g.receive(new Flight(a,solve(a,{x,y:2.84,z:3.28},seconds)),{x,z:3.65})
    if(mode==='jump')g.jump()
    g.input({id:'hit',at:0,lane:0,shot:'smash'})
    for(let i=0;i<hz;i++)g.tick(1/hz)
    if(g.lastContact?.shot==='smash'&&g.lastContact.airborne===(mode==='jump'))count++
    assert.ok(g.response.length<=1)
   }
   data.push({seconds,count,outOf:offsets.length*6})
  }
  rows.push({mode,camera,data})
 }
 const shots=[]
 for(const z of [1.4,3.4,5.8])for(const y of [2.5,3.0,3.25])for(const shot of ['smash','drop'])for(const power of [.9,1,1.1]){
  const {flight,path}=outgoing({x:.8,y,z},{id:'trial',shot,lane:0,at:0,power},0,5.7,1.5)
  assert.equal(path.end,'in')
  const {points}=path
  const v=flight.v
  const angle=Math.atan2(-v.y,Math.hypot(v.x,v.z))*180/Math.PI
  shots.push({z,y,shot,power,seconds:+((points.length-1)*step).toFixed(3),angleBelowHorizontal:+angle.toFixed(1),depth:+(-points.at(-1).z).toFixed(2)})
 }
 console.table(rows.map(r=>({mode:r.mode,camera:r.camera,hits:r.data.map(a=>a.count).join(' ')})))
 console.table(shots.filter(r=>r.power===1&&r.y===3))
 await writeFile('docs/evidence/outdoors/pacing.json',JSON.stringify({rows,shots},null,2)+'\n')
}finally{await vite.close()}
