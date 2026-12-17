// Frame-accurate rally sweep in the same browser modules as the game.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage()
 const base='http://127.0.0.1:5173/'
 await page.route(base,r=>r.fulfill({contentType:'text/html',body:'<main></main>'}))
 await page.goto(base)
 const report=await page.evaluate(async()=>{
  const {Drill,racket,angles}=await import('/src/sim/drill.ts')
  const {PlayerModel}=await import('/src/render/athlete.ts')
  const {roster}=await import('/src/sim/profiles.ts')
  const {step,distance}=await import('/src/sim/court.ts')
  const T=await import('/node_modules/three/build/three.module.js')
  const actor=new PlayerModel(roster[0].color)
  const rows=[]
  for(const assist of [true,false])for(const offset of [0,.5,1,1.25,2.05]){
   for(const ms of [-600,-400,-200,-100,0,50,100]){
    let hits=0,valid=0,gripError=0,faceError=0,worst
    for(const hand of [-1,1])for(const side of [-1,1])for(let feed=0;feed<6;feed++){
     const g=new Drill('practice',roster[0].levels,42,hand)
     g.assist=assist
     g.feedNumber=feed
     g.settings.depth=false
     while(g.phase!=='ready')g.tick(.25)
     g.cue={x:offset*side,z:3.65}
     while(g.phase!=='feed')g.tick(step)
     for(let n=0;n<162+Math.round(ms*.12);n++)g.tick(step)
     g.input({id:'f',at:g.time,shot:'drive',lane:0})
     while(g.phase==='feed')g.tick(step)
     if(g.phase!=='return')continue
     hits++
     const s=g.swing
     if(s.adjustment){
      const face=racket(g.player,s.shot,0,hand,s.adjustment,s.reach)
      faceError=Math.max(faceError,distance(face,g.flight.p))
      const a=angles(s.shot,0,hand)
      const grip=new T.Vector3(0,-.45,0).applyEuler(new T.Euler(a.x,a.y,a.z))
      const head=new T.Vector3(face.x-g.player.x,face.y-g.player.y,face.z-g.player.z)
      actor.pose(g.time,0,0,hand,false,grip.add(head),s.shot,0)
      const gap=Math.abs(head.distanceTo(actor.grip(hand))-.45)
      if(gap>gripError){gripError=gap;worst={feed,hand,side,shot:s.shot}}
     }
     while(g.phase==='return')g.tick(step)
     valid+=g.returns
    }
    rows.push({assist,offset,ms,hits,valid,gripError,faceError,worst})
   }
  }
  return rows
 })
 const group=report.filter(x=>x.assist)
 for(const offset of new Set(group.map(x=>x.offset)))console.log(offset,group.filter(x=>x.offset===offset).map(x=>x.valid).join(' '))
 for(const key of ['faceError','gripError'])console.log(key,group.reduce((a,b)=>a[key]>b[key]?a:b))
 assert.ok(group.filter(x=>x.offset<=1.25&&x.ms<=-200).every(x=>x.valid===24))
 assert.ok(group.every(row=>row.faceError<1e-6&&row.gripError<.01))
 assert.ok(group.filter(x=>x.offset===2.05).every(x=>x.hits===0))
 await writeFile('docs/evidence/outdoors/assist-sweep.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
