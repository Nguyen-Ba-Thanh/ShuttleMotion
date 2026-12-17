import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
const out='docs/evidence/outdoors/'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>console.log(e.message))
 await page.goto('http://127.0.0.1:5173')
 await page.waitForSelector('#stage > canvas')
 const low=process.argv.includes('--low')
 const clipOnly=process.argv.includes('--clip-only')
 const suffix=low?'-low':''
 const snap=name=>page.screenshot({path:out+name+suffix+'.jpg',quality:88})
 for(const index of process.argv.includes('--sea')?[4]:low?[0]:[0,4]){
  if(index===4)await page.reload()
  await page.selectOption('#world',String(index))
  if(low){
    await page.getByText('Thiết lập bài tập',{exact:true}).click()
    await page.selectOption('#quality','1')
  }
  await page.waitForTimeout(5000)
  await snap('day-'+index)
  await page.check('#evening')
  await page.waitForTimeout(450)
  await snap('sunset-'+index)
  await page.uncheck('#evening')
  if(index===4){
   await page.click('#sail')
   await page.click('#fish')
   await page.waitForTimeout(620)
   await snap('marine')
  }
  await page.evaluate(()=>document.querySelector('#pattern').value='center')
  await page.click('[data-mode="defense"]')
  await page.evaluate(()=>{
   const c=document.querySelector('#stage > canvas')
   const stream=c.captureStream(24)
   const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3000000})
   const chunks=[]
   recorder.ondataavailable=e=>chunks.push(e.data)
   window.finish=()=>new Promise(resolve=>{
    recorder.onstop=()=>{
     const reader=new FileReader()
     reader.onload=()=>resolve(reader.result.split(',')[1])
     reader.readAsDataURL(new Blob(chunks))
     stream.getTracks().forEach(t=>t.stop())
    }
    recorder.stop()
   })
   recorder.start()
   const gl=c.getContext('webgl2')
   const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
   window.stats=new Promise(resolve=>{
    const samples=[]
    let previous=performance.now()
    const start=previous
    function frame(){
     const now=performance.now()
     samples.push(now-previous);previous=now
     if(now-start<60000)requestAnimationFrame(frame)
     else resolve({gpu,frames:samples.length,seconds:(now-start)/1000,fps:samples.length*1000/(now-start),p95:samples.sort((a,b)=>a-b)[Math.floor(samples.length*.95)]})
    }
    requestAnimationFrame(frame)
   })
  })
  // Mirror the simulation's per-frame delta cap while recording. A wall-clock
  // timeout can run ahead of the simulation during GPU or encoder stalls.
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    let previous=0,elapsed=0
    const start=performance.now()
    const frame=now=>{
      const status=document.querySelector('#feedback').textContent
      if(now-start>10500)return reject(Error('No timed feed: '+status))
      if(status==='Đón cầu'){
        if(previous)elapsed+=Math.min(250,now-previous)
        previous=now
        if(elapsed>=1170){
          for(const event of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(event,{code:'KeyF',key:'f'}))
          return resolve()
        }
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }))
  await page.waitForFunction(()=>document.querySelector('#feedback')?.textContent==='Chạm cầu',undefined,{timeout:3000})
  await snap('return-'+index)
  await page.waitForTimeout(1200)
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(530)
  await page.keyboard.up('ArrowRight')
  await snap('step-'+index)
  await page.keyboard.press('Space')
  await page.waitForTimeout(260)
  await page.keyboard.press('1')
  await snap('jump-'+index)
  await page.waitForTimeout(4800)
  await writeFile(out+'rally-'+index+suffix+'.webm',Buffer.from(await page.evaluate(()=>window.finish()),'base64'))
  if(clipOnly)continue
  const stats=await page.evaluate(()=>window.stats)
  console.log(index,stats)
  await writeFile(out+'profile-'+index+suffix+'.json',JSON.stringify(stats))
  await page.keyboard.press('Escape')
 }
}finally{await browser.close()}
