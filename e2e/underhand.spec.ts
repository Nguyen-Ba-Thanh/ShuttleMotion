import {test,expect} from '@playwright/test'

test('keyboard Q receives a low feed with the underhand stroke',async({page})=>{
 test.setTimeout(65000)
 await page.addInitScript(()=>{
  const schedule=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=callback=>schedule(t=>{
   if(document.body?.dataset.hold==='true')return
   callback(t)
   if(document.querySelector('#stage')?.getAttribute('data-contact')==='lift')document.body.dataset.hold='true'
  })
 })
 await page.goto('./')
 await page.selectOption('#quality','1',{force:true})
 await page.selectOption('#pattern','center',{force:true})
 await page.click('[data-mode="defense"]')
 const ready=page.locator('#feedback[data-ready="true"]')
 await expect(ready).toBeVisible({timeout:18000})
 await page.keyboard.press('f')
 await expect(page.locator('#phase')).toContainText('Đường cầu trả',{timeout:7000})
 await expect(page.locator('#score')).toContainText('· 2 /',{timeout:17000})
 await expect(ready).toBeVisible()
 await page.keyboard.press('d')
 await page.keyboard.press('q')
 await expect(page.locator('body')).toHaveAttribute('data-hold','true',{timeout:7000})
 await expect(page.locator('#stage')).toHaveAttribute('data-contact','lift')
 await page.screenshot({path:'docs/evidence/outdoors/lift-keyboard.jpg',quality:93})
})
