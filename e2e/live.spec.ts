import {test,expect} from '@playwright/test'

test('public lounge, real singles and read-only live spectator',async({page,browser,baseURL})=>{
 test.setTimeout(130000)
 const guest=await browser.newPage({baseURL,viewport:{width:1024,height:690}})
 const viewer=await browser.newPage({baseURL,viewport:{width:1366,height:768}})
 const errors:string[]=[]
 const capture=(name:string)=>'docs/evidence/outdoors/club-'+name+'.jpg'
 try{
  for(const p of [page,guest,viewer]){
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto('./')
   await p.selectOption('#quality','1',{force:true})
   await p.click('#openLive')
   await expect(p.locator('#courtList')).not.toBeEmpty({timeout:13000})
  }
  await page.click('#createCourt')
  await expect(page.locator('#inviteNumber')).toHaveText(/^\d{6}$/)
  const code=await page.innerText('#inviteNumber')
  await expect(guest.locator('#courtList')).toContainText(code,{timeout:18000})
  await guest.screenshot({path:capture('lounge')})
  if(process.env.SHUTTLE_PUBLIC)await guest.locator('.courtRow').filter({hasText:code}).getByRole('button').click()
  else await guest.click('#randomCourt')
  await expect(guest.locator('#matchType')).toContainText('Online')
  await viewer.fill('#roomNumber',code)
  await viewer.click('#watchCourt')
  await expect(viewer.locator('#matchType')).toContainText('Trực tiếp')
  await expect(page.locator('#audience')).toContainText('1 xem')
  await viewer.fill('#message','Pha cầu đẹp quá!')
  await viewer.press('#message','Enter')
  await expect(page.locator('#messages')).toContainText('Pha cầu đẹp quá!')
  await viewer.keyboard.press('Escape')
  await viewer.keyboard.press('f')
  await expect(page.locator('#rallyLabel')).toHaveText('0 chạm')
  await page.screenshot({path:capture('court')})
  await viewer.screenshot({path:capture('viewer')})
  await viewer.locator('#emotes button').first().click()
  await expect(guest.locator('#messages')).toContainText('👏')
  await page.keyboard.press('f')
  await expect(viewer.locator('#rallyLabel')).toContainText('1 chạm',{timeout:7000})
  await expect(viewer.locator('#homePoints')).toHaveText('1',{timeout:9000})
  await expect(guest.locator('#awayPoints')).toHaveText('1')
  await viewer.click('#leaveLive')
  await expect(page.locator('#audience')).toHaveText('0 xem')
  await viewer.close()
  await guest.click('#leaveLive')
  await expect(page.locator('#clubStatus')).toContainText('đã rời sân')
  await guest.close()
  await page.bringToFront()
  await page.click('#dismissClub')
  if(process.env.SHUTTLE_PUBLIC){expect(errors).toEqual([]);return}
  await page.click('#duel .surveyLink')
  await page.check('#shareUsage')
  await page.click('[aria-label="4 sao"]')
  await expect(page.locator('#sentRating')).toContainText('Đã lưu 4 sao')
  await page.uncheck('#shareUsage')
  expect(errors).toEqual([])
 }finally{await guest.close();await viewer.close()}
})

test('invite URL and guest return through the numbered room',async({page,browser,baseURL})=>{
 test.setTimeout(110000)
 const guest=await browser.newPage({baseURL,viewport:{width:990,height:640}})
 try{
  await page.goto('./')
  await page.selectOption('#quality','1',{force:true})
  await page.click('#openLive')
  await page.click('#createCourt')
  await expect(page.locator('#inviteNumber')).toHaveText(/^\d{6}$/,{timeout:15000})
  const code=await page.innerText('#inviteNumber')
  await page.context().grantPermissions(['clipboard-read','clipboard-write'])
  await page.bringToFront()
  await page.click('#copyLink')
  const link=await page.evaluate(()=>navigator.clipboard.readText())
  expect(link).toBe(baseURL+'#join='+code)
  await guest.goto(link)
  await expect(guest.locator('#roomNumber')).toHaveValue(code)
  await guest.click('#enterCourt')
  await expect(guest.locator('#matchType')).toContainText('Online',{timeout:17000})
  await expect(page.locator('#ping')).toContainText('ms',{timeout:15000})
  await expect(page.locator('#feedback')).not.toContainText('tạm dừng')
  await page.keyboard.press('f')
  await expect(guest.locator('#feedback')).toHaveText('F · Đánh ngay',{timeout:10000})
  await guest.keyboard.press('f')
  await expect(page.locator('#rallyLabel')).toHaveText('2 chạm',{timeout:9000})
  await expect(page.locator('#awayPoints')).toHaveText('1',{timeout:15000})
  await expect(guest.locator('#homePoints')).toHaveText('1')
 }finally{await guest.close()}
})

test('two browsers without WebRTC play over Cloudflare and deduplicate an opted-in match',async({page,browser,baseURL})=>{
 test.skip(!process.env.SHUTTLE_PUBLIC&&!process.env.SM_EDGE_TEST)
 test.setTimeout(100000)
 const guest=await browser.newPage({baseURL})
 const records:{match?:{id:string;kind:string}}[]=[]
 const isPublic=!!process.env.SHUTTLE_PUBLIC
 try{
  for(const tab of [page,guest]){
   await tab.addInitScript(()=>Object.defineProperty(window,'RTCPeerConnection',{value:undefined}))
   tab.on('request',r=>{if(r.url().endsWith('/stats'))records.push(r.postDataJSON())})
   await tab.goto('./')
   await tab.selectOption('#quality','1',{force:true})
   await tab.click('#openLive')
   if(!isPublic)await tab.check('#shareClub')
  }
  await page.click('#createCourt')
  await expect(page.locator('#inviteNumber')).toHaveText(/^\d{6}$/,{timeout:12000})
  await guest.fill('#roomNumber',await page.innerText('#inviteNumber'))
  await guest.click('#enterCourt')
  for(const tab of [page,guest])await expect(tab.locator('#ping')).toContainText('Cloudflare',{timeout:18000})
  await page.keyboard.press('f')
  await expect(guest.locator('#rallyLabel')).toHaveText('1 chạm',{timeout:10000})
  await expect(guest.locator('#awayPoints')).toHaveText('1',{timeout:15000})
  if(isPublic)expect(records).toHaveLength(0)
  else{
   const pvp=records.filter(r=>r.match?.kind==='pvp')
   expect(pvp.length).toBeGreaterThanOrEqual(2)
   expect(new Set(pvp.map(r=>r.match!.id)).size).toBe(1)
   expect(JSON.stringify(records)).not.toMatch(/landmark|keypoint|bitmap|image|video|audio|positions/i)
  }
 }finally{await guest.close()}
})
