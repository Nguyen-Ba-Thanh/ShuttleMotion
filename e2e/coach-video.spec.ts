import {expect,test} from '@playwright/test'

if(process.env.SHUTTLE_CLIP&&process.env.SHUTTLE_MARKS&&!process.env.SHUTTLE_PUBLIC){
 test('offline video, local pose inference and cancellation',async({page})=>{
  test.setTimeout(600000)
  const external:string[]=[],errors:string[]=[]
  page.on('request',r=>{
   if(r.url().startsWith('blob:')||r.url().startsWith('data:'))return
   if(!r.url().startsWith('http://127.0.0.1:4173/')||r.method()!=='GET')external.push(r.method())
  })
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto('./')
  await page.selectOption('#quality','1',{force:true})
  await page.click('#openLab')
  await page.click('[data-lab="review"]')
  await page.click('#reviewVideo summary')
  await page.locator('#clipVideoFile').setInputFiles(process.env.SHUTTLE_CLIP!)
  await expect(page.locator('#clipAnalyse')).toBeEnabled()
  await page.click('#nearSide')
  const counts:Record<string,number>={}
  const marks=JSON.parse(process.env.SHUTTLE_MARKS!) as [string,number][]
  for(const [kind,t] of marks){
   await page.selectOption('#clipType',kind)
   await page.locator('#labVideo').evaluate((el:HTMLVideoElement,t)=>new Promise<void>(resolve=>{
    el.onseeked=()=>resolve()
    el.currentTime=t
   }),t)
   await page.click('#clipAnalyse')
   await expect(page.locator('#clipAnalyse')).toBeEnabled({timeout:80000}).catch(async e=>{
    console.log(await page.locator('#clipFeedback').innerText(),errors);throw e
   })
   const status=await page.locator('#clipFeedback').innerText()
   console.log(kind,status)
   expect(status).toContain('giây ·')
   const key=status.split(' · ').at(-1)!
   counts[key]=(counts[key]??0)+1
  }
  console.log('Clip review',counts)
  await page.click('#clipAnalyse')
  await page.click('#closeLab')
  await expect(page.locator('#labVideo')).not.toHaveAttribute('src',/^blob:/)
  await expect(page.locator('#settings')).toBeVisible()
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('sm.coach.')))).toEqual([])
  expect(errors).toEqual([])
  expect(external).toEqual([])
 })
}
