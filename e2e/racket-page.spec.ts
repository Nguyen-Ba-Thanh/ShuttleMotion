import {test,expect} from '@playwright/test'
import {existsSync,readFileSync} from 'node:fs'

if(process.env.SHUTTLE_PAGES||process.env.SHUTTLE_PUBLIC)test('Pages loads the five-point worker automatically and keeps local tools optional',async({page,baseURL})=>{
 test.setTimeout(68000)
 const errors:string[]=[],loaded:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{
  if(!r.url().startsWith('blob:')&&!r.url().startsWith('data:')&&(!r.url().startsWith(baseURL!)||r.method()!=='GET'))errors.push(r.url())
 })
 page.on('response',r=>{if(r.ok())loaded.push(new URL(r.url()).pathname)})
 const local=baseURL?.startsWith('http://127.0.0.1:4173/')
 const open=!process.env.SHUTTLE_INDEPENDENT
 const fixture='.racket-work/'+(open?'duel-export':'wrist-head-export')+'/smoke.jpg'
 const jpg=local&&existsSync(fixture)?readFileSync(fixture).toString('base64'):''
 await page.addInitScript(source=>{
  const Original=window.Worker
  window.Worker=class extends Original{
   override postMessage(data:Record<string,unknown>,transfer:Transferable[]=[]){
    if('base' in data&&!('bytes' in data)){
     queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ready:true}})))
     return
    }
    if('bitmap' in data){
     ;(data.bitmap as ImageBitmap).close()
     const landmarks=Array.from({length:33},()=>({x:.5,y:.5,z:0,visibility:.99}))
     for(const side of [0,1]){
      landmarks[11+side].x=landmarks[23+side].x=side?.39:.61
      landmarks[11+side].y=.29
      landmarks[23+side].y=.29+1/3.8
     }
     const result={seq:data.seq,captureMs:data.captureMs,width:480,height:480,landmarks}
     queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:result})))
     return
    }
    super.postMessage(data,transfer)
   }
  }
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=480
   const ctx=canvas.getContext('2d')!
   const image=new Image()
   if(source){image.src='data:image/jpeg;base64,'+source;await image.decode()}
   const stream=canvas.captureStream(25)
   const timer=setInterval(()=>{
    if(stream.getTracks()[0].readyState==='ended')clearInterval(timer)
    else if(source)ctx.drawImage(image,0,0,480,480)
    else ctx.fillRect(0,0,480,480)
   },40)
   return stream
  }})
 },jpg)
 await page.goto('./')
 await expect(page.locator('.sourceNotice, #duel a[download]')).toHaveCount(0)
 if(open){
  await expect(page.getByText('Ghi tọa độ động tác',{exact:true})).toBeVisible()
  await page.getByText('Ghi tọa độ động tác',{exact:true}).click()
  for(const id of ['record','replay','csv','json'])await expect(page.locator('#'+id)).toBeVisible()
  await page.getByText('Ghi tọa độ động tác',{exact:true}).click()
  await page.getByText('Mô hình vợt',{exact:true}).click()
  await expect(page.locator('#importModel')).toBeVisible()
  await page.getByText('Mô hình vợt',{exact:true}).click()
  await expect(page.locator('.drawerTop a[href="./about.html"]')).toHaveCount(0)
  await expect(page.locator('#closeSettings')).toBeVisible()
  const link=page.locator('.drawerScroll footer a[href="./about.html"]')
  await expect(link).toHaveCount(1)
  await expect(link).toBeVisible()
  const [about]=await Promise.all([page.waitForEvent('popup'),link.click()])
  await expect(about.locator('a[download]')).toHaveAttribute('href','./ShuttleMotion-P12.zip')
  await expect(about.locator('a[href="./AGPL-3.0.txt"]')).toBeVisible()
  const copyright=about.locator('a[href="./COPYRIGHT.txt"]')
  await expect(copyright).toBeVisible()
  const notice=await about.request.get(new URL('./COPYRIGHT.txt',about.url()).href)
  expect(notice.ok()).toBe(true)
  expect(await notice.text()).toContain('Copyright © 2026 Nguyễn Bá Thành')
  await about.close()
  await page.bringToFront()
 }else await expect(page.locator('a[href="./about.html"]')).toHaveCount(0)
 const onnx=page.waitForResponse(r=>r.url().includes('/models/racket/racket.onnx?v='))
 await page.click('#camera')
 await expect(page.locator('#importModel')).toBeHidden()
 await expect(page.locator('#racketStatus')).toHaveText('Mô hình vợt đã tải',{timeout:35000})
 await expect(page.locator('#racketReadout')).toContainText('phát hiện',{timeout:12000})
 const model=await onnx
 expect(new URL(model.url()).searchParams.get('v')).toBe(open?'7ff14055525ed36fe757c984317f13a3d45d6f08f6f4fef5030f1563c7d2a1a4':'b2b5de5090780ede88e7232b5d2f8dcd277ce2bad46fe68b4f2abdf4267a7ac6')
 if(jpg)await expect(page.locator('#autoRacket')).toContainText('AI · 5 điểm',{timeout:12000})
 for(const suffix of ['models/racket/racket.json','models/racket/racket.onnx','vision/ort/ort-wasm-simd-threaded.wasm']){
  expect(loaded.filter(p=>p.endsWith(suffix))).toHaveLength(1)
 }
 await page.click('#sim')
 expect(errors).toEqual([])
})
