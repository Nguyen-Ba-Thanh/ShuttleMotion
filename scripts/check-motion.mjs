import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.SHUTTLE_BROWSER==='edge'?'msedge':'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(!/^(http:\/\/127.0.0.1:|blob:|data:)/.test(r.url()))errors.push(r.url())})
 await page.goto(process.env.SHUTTLE_URL??'http://127.0.0.1:5173/')
 const open=()=>page.click('#motion summary')
 await open()
 await page.setInputFiles('#motionFile',process.argv[2])
 await page.waitForSelector('#learnMotion:enabled')
 await page.fill('#motionTime','0.27')
 await page.click('#learnMotion')
 await page.waitForSelector('#learnMotion:enabled',{timeout:30000})
 const text=await page.innerText('#motionStatus')
 console.log(text,errors)
 assert.match(text,/Đã lưu/)
 await page.reload()
 await open()
 assert.match(await page.innerText('#motionStatus'),/Đã lưu/)
 await page.click('#resetMotion')
 assert.match(await page.innerText('#motionStatus'),/Mẫu phối/)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
