// Drive all six keys for each of six independent hand/slot combinations.
// --realtime paces the same 216 attempts at the simulation clock rate.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {setTimeout as wait} from 'node:timers/promises'
const realtime=process.argv.includes('--realtime')
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const load=f=>vite.ssrLoadModule('/src/'+f+'.ts')
 const {Drill}=await load('sim/drill')
 const {roster}=await load('sim/profiles')
 const {Session}=await load('coach/session')
 const {analyse}=await load('coach/analysis')
 const {keys,kinds,presets,baseOf,sampleMotion}=await load('coach/technique')
 const {forecast}=await load('sim/forecast')
 const data=new Map(),store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
 const session=new Session(store)
 session.enable(true)
 let total=0,ticks=0,worst=0,peak=0,simulated=0
 const since=performance.now()
 for(let slot=0;slot<3;slot++)for(const hand of ['right','left']){
  session.select(slot,hand)
  assert.equal(session.skills.length,0)
  for(const [i,kind] of kinds.entries()){
   const shot=baseOf(kind)
   const samples=Array.from({length:19},(_,n)=>{
    const ms=40*(n-9),p=Math.cos(ms/223)
    return {ms,scale:.2,confidence:.97,pose:{arm:{x:.5,y:p*.09},other:{x:-.5,y:-p*.09},
     elbow:{x:.9,y:.52*p},wrist:{x:1-.39*Math.sin(ms/176),y:p*(1.4-.15*i)},balance:{x:-.92,y:.73*p}}}
   })
   const motion=sampleMotion(analyse(shot,0,samples,kind==='block'),(i-3)*20)
   assert(motion)
   const name=hand+'-'+slot+'-'+kind
   const item={...presets[kind],x:(hand==='left'?-1:1)*(2.3-.45*slot),speed:80+slot*20,key:keys[i],name,motion,kind}
   assert(session.saveSkill(item))
   const reload=new Session(store)
   reload.select(slot,hand)
   const custom=reload.byKey(keys[i])
   assert.deepEqual(custom,item)
   const g=new Drill('defense',roster[slot].levels,42,hand==='left'?-1:1)
   g.focus=shot;g.lesson=custom
   Object.assign(g.settings,{depth:false,pattern:'center',pace:.9,limit:6,rest:1.1})
   const fps=[30,60,120][(i+slot)%3]
   let ready,previousFlight,sent=0,verdicts=0
   g.outcome=(s,ok)=>{
    assert.equal(s.custom.name,name)
    assert.equal(s.shot,shot)
    assert(ok,JSON.stringify({name,verdicts,reason:g.misses}))
    verdicts++;total++
   }
   while(g.time<72&&g.phase!=='results'){
    if(realtime&&ticks%4===0)await wait(Math.max(0,(g.time+simulated)*1000+since-performance.now()))
    g.tick(1/fps);ticks++
    if(g.phase!=='feed')ready=undefined
    if(g.phase==='feed'&&!g.swing&&g.readyToHit(.02)){
     ready??=g.time
     if(g.time-ready>=[0,.09,.16,.26,.36,.49][sent]){
      const swing={id:name+'-'+ ++sent,shot,lane:0,at:g.time,custom}
      g.input(swing);g.input(swing)
     }
    }
    if(g.phase==='return'&&g.flight&&previousFlight!==g.flight){
     previousFlight=g.flight
     const path=forecast(g.flight)
     const p=path.points.at(-1)
     assert.equal(path.end,'in')
     const error=Math.hypot(custom.x-p.x,custom.depth+p.z)
     worst=Math.max(worst,error)
     assert(error<.05,JSON.stringify({name,error,p}))
    }
   }
   assert.equal(sent,6,name)
   assert.equal(verdicts,6,name)
   assert.equal(g.returns,6,name)
   simulated+=g.time
   global.gc?.()
   peak=Math.max(peak,Math.round(process.memoryUsage().heapUsed/1024))
   console.log(JSON.stringify({slot,hand,kind,fps,total,ticks,seconds:Math.round(simulated),elapsed:Math.round((performance.now()-since)/1000),worst,peak}))
  }
 }
 assert(!/landmark|captureMs|video|wrist|sessionId/.test(JSON.stringify([...data])))
 assert.equal(total,216)
 session.eraseAll()
 assert.equal(data.size,0)
}finally{await vite.close()}
