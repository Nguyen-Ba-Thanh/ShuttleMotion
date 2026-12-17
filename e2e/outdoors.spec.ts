import {test,expect} from '@playwright/test'
test('outdoors assets, ten changes, athlete switches, assist and Esc',async({page})=>{
 test.setTimeout(90000)
 const failures:string[]=[]
 const files=new Set<string>()
 page.on('pageerror',e=>failures.push(e.message))
 page.on('response',response=>{
  if(/\.(glb|hdr)$/.test(response.url())){
    if(!response.ok())failures.push(response.url())
    files.add(response.url())
  }
 })
 page.on('console',msg=>{if(/Athlete asset|Shader Error/.test(msg.text()))failures.push(msg.text())})
 await page.goto('./')
 for(const name of ['Gia Huy','Linh Vy','Minh An'])await page.getByRole('button',{name:new RegExp(name)}).click()
 for(const id of [4,1,4,2,4,3,4,0,5,4]){
  await page.selectOption('#world',String(id))
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
 }
 await expect.poll(()=>files.size).toBe(5)
 await page.click('#fish')
 await page.click('#sail')
 await page.uncheck('#assist')
 await page.click('#quick')
 await expect(page.locator('aside')).toBeHidden()
 await page.keyboard.press('Escape')
 await expect(page.locator('aside')).toBeVisible()
 await expect(page.locator('#feedback')).toHaveText('Đang tạm dừng')
 await page.keyboard.press('Escape')
 await expect(page.locator('aside')).toBeHidden()
 expect(failures).toEqual([])
})

test('one-key receive and both local soundscapes decode during play',async({page})=>{
 await page.addInitScript(()=>{
   const decode=AudioContext.prototype.decodeAudioData
   AudioContext.prototype.decodeAudioData=function(data){
     return decode.call(this,data).then(buffer=>{
       if(buffer.duration>30)document.documentElement.dataset.track=String(Math.floor(buffer.duration))
       return buffer
     })
   }
 })
 await page.goto('./')
 await page.getByText('Thiết lập bài tập',{exact:true}).click()
 await page.selectOption('#pattern','center')
 await page.click('#quick')
 await page.waitForFunction(()=>document.querySelector('#feedback')?.textContent==='Đón cầu')
 await page.evaluate(()=>new Promise<void>(resolve=>{
   let previous=performance.now(),elapsed=0
   const frame=(time:number)=>{
     elapsed+=Math.max(0,Math.min(time-previous,250))
     previous=time
     if(elapsed>=1100)resolve()
     else requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
 }))
 await page.keyboard.press('f')
 await expect(page.locator('html')).toHaveAttribute('data-track',/4[12]/,{timeout:7000})
 await expect(page.locator('#score')).toContainText('1 hợp lệ')
 await page.keyboard.press('Escape')
 await page.selectOption('#world','4')
 await page.evaluate(()=>document.documentElement.removeAttribute('data-track'))
 await page.keyboard.press('Escape')
 await expect(page.locator('html')).toHaveAttribute('data-track',/39|40/,{timeout:7000})
})

test('fit a local demonstration, persist per athlete and restore factory motion',async({page})=>{
 const file=process.env.SHUTTLE_MOTION_CLIP
 test.skip(!file,'Provide an authorized test video in SHUTTLE_MOTION_CLIP')
 const remote:string[]=[]
 page.on('request',r=>{if(!/^(http:\/\/127.0.0.1:4173\/|blob:|data:)/.test(r.url()))remote.push(r.url())})
 await page.goto('./')
 await page.click('#motion summary')
 await expect(page.locator('#stepChoice option')).toHaveCount(6)
 await page.selectOption('#stepChoice','scissor')
 await page.click('#previewStep')
 await page.setInputFiles('#motionFile',file!)
 await expect(page.locator('#learnMotion')).toBeEnabled({timeout:15000})
 await page.fill('#motionTime','0.27')
 await page.click('#learnMotion')
 await expect(page.locator('#motionStatus')).toContainText('Đã lưu',{timeout:25000})
 await page.reload()
 await page.click('#motion summary')
 await expect(page.locator('#motionStatus')).toContainText('Đã lưu')
 await page.getByRole('button',{name:/Gia Huy/}).click()
 await expect(page.locator('#motionStatus')).toContainText('Mẫu phối')
 await page.getByRole('button',{name:/Minh An/}).click()
 await page.click('#resetMotion')
 await expect(page.locator('#motionStatus')).toContainText('Mẫu phối')
 expect(remote).toEqual([])
})
