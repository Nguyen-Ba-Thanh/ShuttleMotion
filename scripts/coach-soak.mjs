// No webcam, network services or saved user profiles. Run with node --expose-gc.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {setTimeout as wait} from 'node:timers/promises'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
const duration=Number(process.argv[2]??1)*60000
assert(Number.isFinite(duration)&&duration>=0)
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const files=['coach/session','coach/analysis','coach/profile','sim/drill','sim/shots']
 const snapshot=createHash('sha256')
 for(const f of files)snapshot.update(readFileSync('src/'+f+'.ts'))
 const load=f=>vite.ssrLoadModule('/src/'+f+'.ts')
 const {Session}=await load('coach/session')
 const {Drill}=await load('sim/drill')
 const {roster}=await load('sim/profiles')
 const {choices,variants}=await load('coach/profile')
 const saved=new Map()
 const store={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)}
 const s=new Session(store)
 s.enable(true)
 const states=Array.from({length:6},()=>({hits:0,graded:0,skipped:0}))
 let shots=0,cycles=0,events=0,peakHeap=0,peakStorage=0,peakWindow=0
 const since=Date.now()
 const digest=snapshot.digest('hex').slice(0,16)
 let reportAt=since
 function run(index){
  const slot=Math.floor(index/2),left=index%2===1,hand=left?'left':'right'
  s.select(slot,hand)
  const g=new Drill('defense',roster[slot].levels,42,left?-1:1)
  g.focus='clear';g.settings.depth=false;g.settings.pattern='center';g.settings.limit=15
  const fps=[30,60,120][(cycles+slot)%3]
  let ticks=0,verdicts=0
  g.outcome=(swing,hit)=>{verdicts++;s.finish(swing,hit);s.finish(swing,hit)}
  while(g.phase!=='results'&&ticks++<fps*180){
   g.tick(1/fps)
   if(g.phase!=='feed'||g.swing||!g.readyToHit(.05))continue
   const id=String(++shots),anchor=shots*2000,dropout=shots%7===0
   const rate=[15,24,30,60,120][shots%5]
   const half=Math.round(.4*rate)
   for(let i=-half;i<=half;i++){
    const ms=1000*i/rate
    const landmarks=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.95}))
    landmarks[11].x=.6;landmarks[12].x=.4
    const elbow=landmarks[left?13:14],wrist=landmarks[left?15:16]
    elbow.x=left?.68:.32;elbow.y=.44
    wrist.x=left?.66:.34;wrist.y=.24+Math.abs(ms)*.00065
    if(dropout&&Math.abs(ms)<105)wrist.visibility=.05
    s.push({captureMs:anchor+ms,seq:++events,width:600,height:600,handedness:hand,landmarks})
    if(i===0){
     g.input({id,at:g.time,lane:0,shot:g.focus,skill:s.modifier(g.focus)})
     s.bind(g.swing,g.focus,anchor)
    }
    peakWindow=Math.max(peakWindow,s.window.length)
   }
   const st=states[index]
   st.hits++;if(dropout)st.skipped++;else st.graded++
  }
  assert.equal(verdicts,15)
  assert.equal(s.history.length,12)
  for(const id of choices)if(variants[id].base==='clear')assert(s.equip(id))
  const reload=new Session(store);reload.select(slot,hand)
  assert.equal(reload.equipped,'punch')
  const {hits,graded,skipped,styles}=reload.profile.clear
  assert.deepEqual({hits,graded,skipped},states[index])
  assert.equal(styles.length,9)
  assert(!/captureMs|landmarks|wrist|trace/.test(JSON.stringify([...saved])))
 }
 do{
  for(let i=0;i<6;i++)run(i)
  cycles++
  peakStorage=Math.max(peakStorage,JSON.stringify([...saved]).length)
  assert(peakStorage<18000&&peakWindow<=180)
  if(Date.now()>=reportAt||Date.now()-since>=duration){
   global.gc?.()
   const heap=Math.round(process.memoryUsage().heapUsed/1024)
   peakHeap=Math.max(peakHeap,heap)
   console.log(JSON.stringify({digest,elapsed:Math.round((Date.now()-since)/1000),cycles,shots,events,heap,peakHeap,peakStorage,peakWindow,states:states[0]}))
   reportAt=Date.now()+300000
  }
  if(Date.now()-since>=duration)break
  await wait(Math.max(1,Math.min(15000,duration-Date.now()+since)))
 }while(true)
}finally{await vite.close()}
