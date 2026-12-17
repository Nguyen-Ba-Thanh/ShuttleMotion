import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
const out='docs/evidence/outdoors/'
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const base='http://127.0.0.1:5173/'
 await page.route(base,route=>route.fulfill({contentType:'text/html',body:'<body class="playing" style="margin:0"><main style="height:100vh"></main></body>'}))
 await page.goto(base)
 page.on('pageerror',e=>console.log(e.message))
 for(const steps of [true,false]){
 const result=await page.evaluate(async steps=>{
  const {Arena}=await import('/src/render/arena.ts')
  const {roster}=await import('/src/sim/profiles.ts')
  const arena=new Arena(document.querySelector('main'))
  const canvas=arena.renderer.domElement
  const poses=steps?[[0,'split'],[0,'shuffle'],[2,'retreat'],[2,'lunge'],[1,'recover'],[1,'scissor']]:[[1,'smash'],[1,'drive'],[2,'lift'],[2,'drive'],[0,'clear'],[0,'drop']]
  for(const role of roster)await arena.appearance(role.color,role.rig)
  arena.world.set(2)
  await new Promise(r=>setTimeout(r,2200))
  arena.render(undefined,true)
  arena.render()
  const stream=canvas.captureStream(30)
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4000000})
  const chunks=[],frames={}
  recorder.ondataavailable=e=>chunks.push(e.data)
  recorder.start()
  for(const [id,shot] of poses){
   await arena.appearance(roster[id].color,roster[id].rig)
   arena.previewAngle=[-.93,.84,-.82][id]
   if(steps)arena.previewMovement(shot)
   else arena.previewShot(shot)
   const start=performance.now()
   do{
    await new Promise(requestAnimationFrame)
    arena.render()
    const t=(performance.now()-start)/1000
    for(const [name,at] of [['load',.56],['contact',.982],['release',1.32]]){
     const key=id+'-'+shot+'-'+name
     if(t>=at&&!frames[key])frames[key]=canvas.toDataURL('image/jpeg',.88).split(',')[1]
    }
   }while(performance.now()-start<2140)
  }
  return new Promise(resolve=>{
   recorder.onstop=()=>{
    const reader=new FileReader()
    reader.onload=()=>resolve({video:reader.result.split(',')[1],frames})
    reader.readAsDataURL(new Blob(chunks))
    stream.getTracks().forEach(t=>t.stop())
   }
   recorder.stop()
  })
 },steps)
 await writeFile(out+(steps?'footwork':'athletes')+'.webm',Buffer.from(result.video,'base64'))
 for(const [key,data] of Object.entries(result.frames))await writeFile(out+key+'.jpg',Buffer.from(data,'base64'))
 console.log(Object.keys(result.frames).length,'motion stills')
 }
}finally{await browser.close()}
