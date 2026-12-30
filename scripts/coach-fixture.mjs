// Create a local, silent testing clip of the original game character.
// No camera permission, uploaded footage or external resources.
import {preview} from 'vite'
import {chromium} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
const server=await preview({preview:{port:4194,strictPort:true,host:'127.0.0.1'}})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:4194/')
 await page.click('#openLab')
 await page.click('[data-lab="labModel"]')
 await page.waitForFunction(()=>document.getElementById('modelStatus').textContent.includes('Kéo thanh'))
 const data=await page.evaluate(async()=>{
  const original=document.querySelector('#modelCanvas')
  const output=document.createElement('canvas')
  output.width=output.height=540
  const context=output.getContext('2d')
  const angle=document.querySelector('#spinModel')
  angle.value='-15'
  const slider=document.querySelector('#modelPhase')
  const chunks=[],stream=output.captureStream(24)
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'})
  recorder.ondataavailable=e=>chunks.push(e.data)
  const finish=new Promise(r=>recorder.onstop=r)
  recorder.start()
  for(let i=0;i<39;i++){
   slider.value=String(-360+20*i)
   slider.dispatchEvent(new Event('input'))
   context.fillStyle='#99afbd'
   context.fillRect(0,0,540,540)
   context.drawImage(original,0,0,original.width/2,original.height,0,0,540,540)
   await new Promise(r=>setTimeout(r,48))
  }
  recorder.stop();await finish
  stream.getTracks().forEach(t=>t.stop())
  return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()))
 })
 await mkdir('artifacts',{recursive:true})
 await writeFile('artifacts/coach-fixture.webm',Buffer.from(data))
 console.log(data.length,'bytes')
}finally{await browser.close();await server.close()}
