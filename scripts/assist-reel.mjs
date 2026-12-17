// Record real incoming flights, player commands and scoring in the Three.js scene.
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='docs/evidence/outdoors/'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const base='http://127.0.0.1:5173/'
 await page.route(base,r=>r.fulfill({contentType:'text/html',body:'<body class="playing" style="margin:0"><main style="height:100vh"></main></body>'}))
 await page.goto(base)
 const {clips,images,movie}=await page.evaluate(async()=>{
  const {Drill}=await import('/src/sim/drill.ts')
  const {step}=await import('/src/sim/court.ts')
  const {roster}=await import('/src/sim/profiles.ts')
  const {Arena}=await import('/src/render/arena.ts')
  const arena=new Arena(document.querySelector('main'))
  arena.world.set(4)
  for(const r of roster)await arena.appearance(r.color,r.rig)
  const canvas=arena.renderer.domElement
  const stream=canvas.captureStream(30)
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:5500000})
  const chunks=[],clips=[],images={}
  recorder.ondataavailable=e=>chunks.push(e.data)
  await new Promise(r=>setTimeout(r,1600))
  for(const [role,feed,offset] of [[0,0,-1.25],[2,1,1.14],[1,4,.18]]){
   const r=roster[role],air=feed===4
   await arena.appearance(r.color,r.rig)
   const game=new Drill('practice',r.levels)
   game.feedNumber=feed
   game.settings.depth=false
   while(game.phase!=='ready')game.tick(.25)
   game.cue={x:offset,z:3.65}
   while(game.releaseIn>.23)game.tick(step)
   arena.render(game,true)
   if(!recorder.state.includes('recording'))recorder.start()
   let start=performance.now(),tick=0,launch=-1,contact=false,entry
   do{
    await new Promise(requestAnimationFrame)
    const goal=Math.round((performance.now()-start)*.08)
    while(tick<goal){
     game.tick(step)
     tick++
     if(game.phase==='feed'&&launch<0)launch=tick
     if(launch<0)continue
     const elapsed=tick-launch
     if(air&&elapsed===109)game.jump()
     if(elapsed===(air?132:98)){
      entry={role,offset,hint:game.canReceive,command:game.time}
      game.input({id:'intent',at:game.time,shot:air?'smash':'drive',lane:0})
     }
     if(!contact&&game.phase==='return'){
      contact=true
      Object.assign(entry,{shot:game.swing.shot,hit:game.time,position:game.player})
      arena.render(game,false)
      images[game.swing.shot]=canvas.toDataURL('image/jpeg',.92).split(',')[1]
     }
    }
    arena.render(game,false)
   }while(tick<408)
   clips.push({...entry,valid:game.returns})
  }
  return new Promise(resolve=>{
   recorder.onstop=()=>{
    const reader=new FileReader()
    reader.onload=()=>resolve({movie:reader.result.split(',')[1],images,clips})
    reader.readAsDataURL(new Blob(chunks))
    stream.getTracks().forEach(track=>track.stop())
   }
   recorder.stop()
  })
 })
 console.log(clips)
 await writeFile(out+'assisted.webm',Buffer.from(movie,'base64'))
 await writeFile(out+'assisted.json',JSON.stringify(clips,null,2))
 for(const [key,data] of Object.entries(images))await writeFile(out+'assisted-'+key+'.jpg',Buffer.from(data,'base64'))
 assert.ok(clips.every(c=>c.hint&&c.valid===1))
 assert.deepEqual(clips.map(c=>c.shot),['drive','lift','smash'])
}finally{await browser.close()}
