// Deterministic, canvas-only replay of the jump timing fixtures, in Chrome.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='docs/evidence/outdoors/'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const base='http://127.0.0.1:5173/'
 await page.route(base,route=>route.fulfill({contentType:'text/html',body:'<body class="playing" style="margin:0"><main style="height:100vh"></main></body>'}))
 await page.goto(base)
 await page.evaluate(async()=>{
   const {Arena}=await import('/src/render/arena.ts')
   const {Drill}=await import('/src/sim/drill.ts')
   const {roster}=await import('/src/sim/profiles.ts')
   const {Flight}=await import('/src/sim/court.ts')
   const arena=new Arena(document.querySelector('main'))
   window.fixture=async(key)=>{
     const low=key==='jump-miss',serve=key==='serve'
     const athlete=roster[serve?0:low?2:1]
     await arena.appearance(athlete.color,athlete.rig)
     arena.world.set(low?4:2)
     const game=new Drill(serve?'serve':'defense',athlete.levels)
     for(let i=0;i<14;i++)game.tick(.25)
     for(let i=0;i<22;i++)arena.render(game,true)
     if(!serve){
       game.jump()
       for(let i=0;i<36;i++){game.tick(1/120);if(i%5===0)arena.render(game,true)}
       game.phase='feed'
       game.flight=new Flight({x:.4,y:low?.7:3.16,z:3.12},{x:0,y:0,z:6})
       game.input({id:key,at:game.time,shot:'smash',lane:0})
       for(let i=0;i<4;i++)game.tick(1/120)
     }
     for(let i=0;i<5;i++)arena.render(game,false)
     window.draw=()=>arena.render(game,false)
     return {phase:game.phase,at:game.time,elevation:game.player.y,ball:game.flight?.p}
   }
 })
 const results={}
 for(const key of ['serve','smash-hit','jump-miss']){
   results[key]=await page.evaluate(key=>window.fixture(key),key)
   await page.waitForTimeout(900)
   await page.evaluate(()=>window.draw())
   await page.screenshot({path:out+key+'.jpg',quality:91})
 }
 console.log(results)
 assert.equal(results.serve.phase,'ready')
 assert.equal(results['smash-hit'].phase,'return')
 assert.equal(results['jump-miss'].phase,'feed')
 await writeFile(out+'contacts.json',JSON.stringify(results,null,2))
}finally{await browser.close()}

