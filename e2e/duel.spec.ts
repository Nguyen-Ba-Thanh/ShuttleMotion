import {test,expect,type Page} from '@playwright/test'

async function open(page:Page){
 await page.goto('./')
 await page.bringToFront()
 await page.selectOption('#quality','1',{force:true})
 await expect(page.locator('#vsBot')).toBeVisible()
}

test('singles menu, parity, bot rallies and result',async({page})=>{
 test.setTimeout(105000)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await open(page)
 await page.click('[data-bot="2"]')
 await page.click('[data-limit="10"]')
 await page.screenshot({path:'docs/evidence/outdoors/duel-menu.jpg',quality:90})
 await page.click('[data-limit="5"]')
 await page.click('#vsBot')
 await expect(page.locator('#serverLabel')).toContainText('Bạn giao · phải')
 await page.keyboard.press('f')
 await expect(page.locator('#rallyLabel')).toHaveText('2 chạm',{timeout:8000})
 await page.screenshot({path:'docs/evidence/outdoors/duel-play.jpg',quality:90})
 await expect(page.locator('#awayPoints')).toHaveText('1',{timeout:7000})
 await expect(page.locator('#serverLabel')).toHaveText('Máy giao · trái')
 await expect(page.locator('#result')).toBeVisible({timeout:50000})
 await expect(page.locator('#summary')).toContainText('0 – 5')
 await page.click('#retry')
 await expect(page.locator('#awayPoints')).toHaveText('0')
 expect(errors).toEqual([])
})

test('two independent peers exchange codes, play opposite ends and agree on score',async({page,browser})=>{
 test.setTimeout(120000)
 const errors:string[]=[]
 const guest=await browser.newPage({baseURL:process.env.SHUTTLE_SUBPATH?'http://127.0.0.1:4173/shuttle/':'http://127.0.0.1:4173/',viewport:{width:960,height:600}})
 try{
  for(const p of [page,guest]){
   p.on('pageerror',e=>errors.push(e.message))
   await open(p)
   await p.click('#online summary')
  }
  await page.click('#makeRoom')
  await expect(page.locator('#codeOut')).toBeVisible({timeout:12000})
  await guest.fill('#codeIn',await page.inputValue('#codeOut'))
  await guest.click('#joinRoom')
  await expect(guest.locator('#codeOut')).toBeVisible({timeout:12000})
  await page.fill('#codeIn',await guest.inputValue('#codeOut'))
  await page.click('#joinRoom')
  await expect(guest.locator('#matchType')).toContainText('Online',{timeout:20000})
  await expect(page.locator('#serverLabel')).toHaveText('Bạn giao · phải')
  await page.keyboard.press('f')
  await expect(guest.locator('#feedback')).toHaveText('F · Đánh ngay',{timeout:9000})
  await guest.keyboard.press('s')
  await guest.keyboard.press('d')
  await expect(page.locator('#rallyLabel')).toHaveText('2 chạm',{timeout:7000})
  await expect(guest.locator('#stage')).toHaveAttribute('data-contact','drop')
  await expect(page.locator('#awayPoints')).toHaveText('1',{timeout:10000})
  await expect(guest.locator('#homePoints')).toHaveText('1')
  await expect(guest.locator('#serverLabel')).toHaveText('Bạn giao · trái')
  await guest.screenshot({path:'docs/evidence/outdoors/duel-guest.jpg',quality:90})
  await guest.keyboard.press('Escape')
  await expect(page.locator('#feedback')).toContainText('tạm dừng')
  await guest.click('#exitMatch')
  await expect(page.locator('#roomState')).toContainText('ngắt kết nối',{timeout:10000})
  expect(errors).toEqual([])
 }finally{await guest.close()}
})

