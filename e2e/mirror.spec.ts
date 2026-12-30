import {expect,test,type Page} from '@playwright/test'
import {readFileSync} from 'node:fs'

async function cameraFixture(page:Page,path='./'){
 test.setTimeout(90000)
 const errors:string[]=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 const allowed=process.env.SHUTTLE_PUBLIC?'https://nguyen-ba-thanh.github.io/ShuttleMotion/':'http://127.0.0.1:4173/'
 page.on('request',r=>{if(!r.url().startsWith(allowed)&&!/^(blob:|data:)/.test(r.url()))errors.push(r.url())})
 // Inject a deterministic, front-facing pose at the worker boundary. No personal footage.
 await page.addInitScript(()=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=600
  const context=canvas.getContext('2d')!
  function sample(){
   const mode=document.body.dataset.fixture
   const worldLandmarks=Array.from({length:33},()=>({x:0,y:-.69,z:-.09,visibility:1}))
   for(const n of [0,1]){
    const s=n?-1:1
    const set=(i:number,x:number,y:number,z:number)=>{worldLandmarks[i+n]={x:s*x,y,z,visibility:1}}
    set(7,.085,-.71,.02)
    set(11,.21,-.48,0)
    set(23,.11,0,0)
    set(25,.18,.42,-.15)
    set(27,.23,.84,0)
    set(29,.23,.88,.035)
    set(31,.24,.89,-.13)
    const high=n===1&&mode!=='down'
    set(13,.43,high?-.67:-.23,-.06)
    for(let i=15;i<=21;i+=2)set(i,.47,high?-.99:.08,-.14)
   }
   if(document.body.dataset.partial)for(const p of worldLandmarks.slice(23))p.visibility=0
   const landmarks=worldLandmarks.map(p=>({...p,x:.5+p.x*.41+(mode==='left'?.17:mode==='right'?-.17:0),y:.53+p.y*.41}))
   if(mode==='present'||mode==='release'){
    landmarks[15].x=.53;landmarks[15].y=mode==='present'?.4:.36
    landmarks[16].x=mode==='present'?.38:.485
    landmarks[16].y=mode==='present'?.51:.426
   }
   if(document.body.dataset.floor)for(const p of landmarks.slice(27))p.y+=mode==='toward'?-.076:mode==='away'?-.26:-.17
   if(mode==='dip')for(const p of landmarks)p.y+=.055
   context.fillStyle='#0c2632';context.fillRect(0,0,600,600)
   context.fillStyle='#164051'
   for(let x=0;x<600;x+=40)for(let y=0;y<600;y+=40)context.fillRect(x,y,2,2)
   context.fillStyle='#5f8fa1';context.beginPath();context.arc(300,142,33,0,Math.PI*2);context.fill()
   context.strokeStyle='#355e72';context.lineWidth=26;context.lineCap='round'
   for(const [i,j] of [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]]){
    if(!landmarks[j].visibility)continue
    context.beginPath();context.moveTo(landmarks[i].x*600,landmarks[i].y*600)
    context.lineTo(landmarks[j].x*600,landmarks[j].y*600);context.stroke()
   }
   return mode==='lost'?{landmarks:[],worldLandmarks:[]}:{landmarks,worldLandmarks}
  }
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
   const stream=canvas.captureStream(24)
   const draw=setInterval(()=>{if(stream.getTracks()[0]?.readyState==='ended')clearInterval(draw);else sample()},42)
   return stream
  }})
  const WorkerBase=window.Worker
  window.Worker=class extends WorkerBase{
   private seq=0
   private stroke=0
   private wrist=0
   override postMessage(data:{base?:string;seq:number;captureMs:number;bitmap?:ImageBitmap}){
    data.bitmap?.close()
    if('image' in data){
     (data.image as ImageBitmap).close()
     this.dispatchEvent(new MessageEvent('message',{data:{at:performance.now(),boxes:[]}}))
     return
    }
    if('bytes' in data||data.base){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:{ready:true}})));return}
    const emit=(body:ReturnType<typeof sample>,captureMs:number)=>{
     const frame={...body,seq:++this.seq,captureMs,width:600,height:600}
     this.dispatchEvent(new MessageEvent('message',{data:frame}))
    }
    const mode=document.body.dataset.fixture
    if(mode==='shadowSwing'){
     // Six distinct capture frames of release, then hold the follow-through.
     const ratio=Math.min(1,++this.wrist/6)
     const body=sample(),p=body.landmarks
     p[15].x=.53;p[15].y=.4-.04*ratio
     p[16].x=.38+.105*ratio;p[16].y=.51-.084*ratio
     emit(body,data.captureMs)
    }else if(mode==='swingLeft'||mode==='swingRight'){
     const body=sample()
     if(!this.stroke)emit({landmarks:[],worldLandmarks:[]},data.captureMs-1)
     const d=[1,1,1,.38,-.38,-.95][this.stroke++]
     const x=d*.42*(mode==='swingLeft'?-1:1)
     body.worldLandmarks[16]={x,y:-.24,z:-.33,visibility:1}
     body.landmarks[16]={x:.5+x*.41,y:.53-.24*.41,z:-.33,visibility:1}
     emit(body,data.captureMs)
     if(this.stroke===6){this.stroke=0;document.body.dataset.fixture='down'}
    }else emit(sample(),data.captureMs)
   }
  }
 })
 await page.goto(path)
 await page.bringToFront()
 return errors
}
test('mirror drives the skinned athlete, loses and reacquires pose, then releases the camera',async({page})=>{
 const errors=await cameraFixture(page)
 await page.click('#mirror')
 await expect(page.locator('#mirrorState')).toHaveText('Đang bám cơ thể',{timeout:15000})
 const mode=async(value:string)=>page.evaluate(m=>document.body.dataset.fixture=m,value)
 const screenshot=async(name:string)=>{
  await page.waitForTimeout(800)
  if(name!=='match')await expect(page.locator('#mirrorState')).toHaveText('Đang bám cơ thể')
  await page.screenshot({path:'docs/evidence/outdoors/mirror-'+name+'.jpg',quality:90})
 }
 await screenshot('raised')
 await mode('down')
 await screenshot('rest')
 await mode('lost')
 await expect(page.locator('#mirrorState')).toHaveText('Chờ nhận diện')
 await mode('up')
 await expect(page.locator('#mirrorState')).toHaveText('Đang bám cơ thể')
 await page.click('#mirror')
 await expect(page.locator('#poseMode')).toHaveValue('live')
 await page.selectOption('#poseMode','gesture')
 await page.selectOption('#poseMode','live')
 await page.evaluate(()=>document.body.dataset.floor='true')
 await page.selectOption('#quality','1',{force:true})
 await page.click('#guided')
 await page.bringToFront()
 await expect(page.locator('#setupBanner')).toBeVisible()
 await page.screenshot({path:'docs/evidence/outdoors/court-center.jpg',quality:90})
 await expect(page.locator('#depth')).toBeDisabled()
 const status=page.locator('#cameraStatus')
 await expect(status).toHaveText('Bước sang trái',{timeout:13000})
 await mode('left')
 await expect(status).toHaveText('Bước sang phải')
 await mode('right')
 await expect(status).toHaveText('Bước lên phía lưới')
 await page.screenshot({path:'docs/evidence/outdoors/court-setup.jpg',quality:90})
 await mode('toward')
 await expect(status).toHaveText('Lùi về cuối sân')
 await mode('away')
 await expect(status).toHaveText('Trở về giữa sân')
 await mode('up')
 await expect(status).toHaveText('Vung tay về trái')
 await page.waitForTimeout(500)
 await mode('swingLeft')
 await expect(status).toHaveText('Vung tay về phải')
 await page.waitForFunction(()=>document.body.dataset.fixture==='down')
 await page.waitForTimeout(520)
 await mode('swingRight')
 await expect(status).toHaveText('Sẵn sàng')
 await expect(page.locator('#depth')).toBeChecked()
 await page.getByText('Thiết lập bài tập',{exact:true}).click()
 await page.selectOption('#pattern','center')
 await page.click('#quick')
 await page.waitForFunction(()=>document.querySelector('#feedback')?.textContent==='Vung vợt ngay',null,{timeout:14000})
 await mode('swingRight')
 await expect(page.locator('#score')).toContainText('1 hợp lệ',{timeout:6000})
 await expect(page.locator('#cameraPanel')).toBeVisible()
 await expect(page.locator('#cameraPanel')).not.toHaveClass(/setup/)
 await expect(page.locator('#jointToggle')).toHaveAttribute('aria-pressed','true')
 // Verify the overlay itself contains painted pixels, even after a delayed video frame.
 const hasJoints=()=>page.locator('#guide').evaluate((canvas:HTMLCanvasElement)=>{
  const data=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data
  return data.some((channel,i)=>i%4===3&&channel>100)
 })
 await expect.poll(hasJoints).toBe(true)
 await page.screenshot({path:'docs/evidence/outdoors/mirror-match.jpg',quality:90})
 await page.click('#jointToggle')
 await expect(page.locator('#jointToggle')).toHaveAttribute('aria-pressed','false')
 await expect.poll(hasJoints).toBe(false)
 await page.click('#jointToggle')
 const z=()=>page.locator('#lanePlayer').evaluate(el=>parseFloat(el.style.top))
 await mode('toward')
 // Default trapezoid projects the centre, forward and back heel/toe
 // midpoints (.72285, .81685, .63285) to these rail positions at 1×.
 await expect.poll(async()=>Math.abs(await z()-28.94)).toBeLessThan(2)
 await mode('away')
 await expect.poll(async()=>Math.abs(await z()-76.13)).toBeLessThan(2)
 await mode('down')
 await page.click('#swapCorner')
 await expect(page.locator('#cameraPanel')).toHaveClass(/opposite/)
 await page.click('#zoomCam')
 await expect(page.locator('#cameraPanel')).toHaveClass(/large/)
 await expect.poll(hasJoints).toBe(true)
 await mode('lost')
 await expect(page.locator('#feedback')).toContainText('Tìm lại vị trí')
 await mode('up')
 await expect(page.locator('#feedback')).toContainText('Chuẩn bị tiếp tục')
 await page.keyboard.press('Escape')
 await page.click('#sim')
 expect(await page.locator('#video').evaluate(v=>(v as HTMLVideoElement).srcObject)).toBeNull()
 expect(errors).toEqual([])
})

test('camera room denies keyboard joins, then accepts camera and rejects keyboard strokes',async({page,browser,baseURL})=>{
 const guest=await browser.newPage({baseURL,viewport:{width:1150,height:820}})
 try{
  await cameraFixture(page)
  await page.selectOption('#quality','1',{force:true})
  await expect(page.locator('#chooseKeys')).toHaveAttribute('aria-pressed','true')
  await page.locator('#settings').screenshot({path:'docs/evidence/outdoors/mode-picker.png'})
  await page.evaluate(()=>document.body.dataset.fixture='present')
  await page.click('#chooseCamera')
  await expect(page.locator('#cameraStatus')).toContainText('Toàn thân',{timeout:17000})
  await page.click('#openLive')
  await expect(page.locator('#clubMode')).toContainText('Bạn đang dùng · Camera')
  await page.click('#createCourt')
  await expect(page.locator('#inviteNumber')).toHaveText(/^\d{6}$/,{timeout:15000})
  const code=await page.innerText('#inviteNumber')
  await cameraFixture(guest,'./#join='+code+'&mode=camera')
  test.setTimeout(125000)
  await expect(guest.locator('#clubStatus')).toContainText('phòng Camera')
  await guest.click('#enterCourt')
  await expect(guest.locator('#clubStatus')).toContainText(/chỉ dùng camera/i,{timeout:18000})
  await expect(guest.locator('#courtList')).toContainText(code,{timeout:18000})
  await guest.locator('#club').screenshot({path:'docs/evidence/outdoors/mode-lobby.png'})
  await guest.click('#switchMode')
  await expect(guest.locator('#cameraStatus')).toContainText('Toàn thân',{timeout:15000})
  await guest.click('#openLive')
  await expect(guest.locator('#roomNumber')).toHaveValue(code)
  await guest.click('#enterCourt')
  await expect(guest.locator('#matchType')).toContainText('Online · Camera',{timeout:18000})
  await page.bringToFront()
  await expect(page.locator('#feedback')).toContainText('Thả cầu',{timeout:16000})
  for(const key of ['f','e','a','Space'])await page.keyboard.press(key)
  await expect(page.locator('#rallyLabel')).toHaveText('0 chạm')
  await expect(page.locator('#feedback')).toContainText('Thả cầu')
  await page.evaluate(()=>document.body.dataset.fixture='release')
  await expect(page.locator('#rallyLabel')).toHaveText('1 chạm',{timeout:9000})
  await page.keyboard.press('Escape')
  await expect(page.locator('#chooseKeys')).toBeDisabled()
  await expect(page.locator('#mirror')).toBeDisabled()
  await page.click('#sim')
  await expect(page.locator('#chooseKeys')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#matchHud')).toBeHidden()
  await expect(guest.locator('#club')).toBeVisible({timeout:15000})
 }finally{await guest.close()}
})

test('close camera plays practice directly with shoulders, a step, a stroke and a dip',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=async(value:string)=>page.evaluate(m=>document.body.dataset.fixture=m,value)
 await page.evaluate(()=>document.body.dataset.partial='true')
 await mode('down')
 await page.click('#camera')
 await page.click('#cameraPractice')
 const cam=page.locator('#cameraPanel')
 await expect(cam).toHaveClass(/compact/)
 await expect(cam).not.toHaveClass(/setup/)
 await expect(page.locator('#camCaption')).toContainText('Thân trên',{timeout:12000})
 await expect(page.locator('#lanePlayer')).toBeVisible()
 const size=await cam.boundingBox()
 expect(size!.width).toBeLessThan(page.viewportSize()!.width*.26)
 await mode('left')
 await expect.poll(()=>page.locator('#lanePlayer').evaluate(el=>parseFloat(el.style.left))).toBeLessThan(34)
 await mode('down')
 await expect.poll(()=>page.locator('#lanePlayer').evaluate(el=>parseFloat(el.style.left))).toBeGreaterThan(46)
 await page.waitForFunction(()=>document.querySelector('#feedback')?.textContent==='Vung vợt ngay',null,{timeout:13000})
 await mode('swingRight')
 await expect(page.locator('#feedback')).toHaveText('Chạm cầu',{timeout:3000})
 await page.screenshot({path:'docs/evidence/outdoors/camera-practice.jpg',quality:90})
 await mode('dip')
 await page.waitForTimeout(300)
 await mode('down')
 await expect(page.locator('#cameraPanel')).toHaveAttribute('data-air','true')
 await mode('lost')
 await expect(page.locator('#feedback')).toContainText('Tìm lại vị trí')
 await expect(cam).not.toHaveClass(/setup/)
 await page.click('#stopCamera')
 await expect(cam).toBeHidden()
 expect(errors).toEqual([])
})

test('camera shadow practice works without a shuttle and leaves progress alone',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=(name:string)=>page.evaluate(n=>document.body.dataset.fixture=n,name)
 await mode('present')
 await page.click('#camera')
 await page.click('#openLab')
 await page.click('#enableCoach')
 await page.click('[data-lab="review"]')
 await page.selectOption('#takeShot','serve')
 await page.click('#startTake')
 await expect(page.locator('#takeState')).toContainText('Vung ngay',{timeout:12000})
 await mode('shadowSwing')
 await expect(page.locator('#chooseTrace')).toContainText('Tập không cầu',{timeout:6000})
 await expect(page.locator('#traceDetail')).toContainText('Khoảng cách tay')
 await page.click('[data-lab="memory"]')
 await expect(page.locator('#labStats')).not.toContainText('1/1')
 await page.click('#closeLab')
 expect(errors).toEqual([])
})
test('camera coach joins observed gestures to outcomes, shares only joint samples and clears them on opt-out',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=(name:string)=>page.evaluate(n=>document.body.dataset.fixture=n,name)
 await mode('present')
 await page.click('#camera')
 await page.click('#openLab')
 await page.click('#enableCoach')
 await page.click('[data-focus="serve"]')
 await page.click('#startLesson')
 await expect(page.locator('#feedback')).toContainText('Thả cầu',{timeout:18000})
 await page.waitForTimeout(450)
 await mode('release')
 await expect(page.locator('#phase')).toContainText('Đường cầu trả',{timeout:7500})
 await expect(page.locator('#score')).toContainText('1 hợp lệ',{timeout:12500})
 await page.click('#options')
 await page.click('#openLab')
 await page.click('[data-lab="review"]')
 await expect(page.locator('#chooseTrace')).toContainText('Giao cầu')
 await expect(page.locator('#traceDetail')).toContainText('Hợp lệ')
 await expect(page.locator('#shareTrace')).toBeVisible()
 await page.screenshot({path:'docs/evidence/outdoors/coach-service.jpg',quality:85})
 const [file]=await Promise.all([page.waitForEvent('download'),page.click('#shareTrace')])
 const text=readFileSync(await file.path(),'utf8')
 expect(text).not.toMatch(/session|landmarks|captureMs|worldLandmarks|racket|video/)
 expect(JSON.parse(text).format).toBe('sm-review-1')
 await page.click('#reviewFile summary')
 await page.locator('#reviewUpload').setInputFiles({name:'shared.json',mimeType:'application/json',buffer:Buffer.from(text)})
 await page.click('#readReview')
 await expect(page.locator('#traceDetail')).toContainText('Mẫu ngoài')
 await page.click('[data-lab="memory"]')
 await expect(page.locator('#labStats')).toContainText('1/1')
 await page.uncheck('#coachOn')
 await page.click('[data-lab="review"]')
 await expect(page.locator('#chooseTrace')).toContainText('Minh họa')
 await page.click('#closeLab')
 expect(errors).toEqual([])
})

test('three accepted camera gestures personalize only that hand and survive reload',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=(name:string)=>page.evaluate(n=>document.body.dataset.fixture=n,name)
 await mode('present')
 await page.click('#camera')
 await page.click('#openLab')
 await page.click('#enableCoach')
 await page.click('[data-focus="serve"]')
 await page.click('#startLesson')
 for(let i=1;i<=3;i++){
  await expect(page.locator('#feedback')).toContainText('Thả cầu',{timeout:18000})
  await page.waitForTimeout(420)
  await mode('release')
  await expect(page.locator('#phase')).toContainText('Đường cầu trả',{timeout:7000})
  await expect(page.locator('#score')).toContainText(i+' hợp lệ',{timeout:9000})
  await mode('present')
 }
 await page.click('#options')
 await page.click('#openLab')
 await expect(page.locator('#learned')).toHaveText('Đang áp dụng')
 await page.click('[data-lab="review"]')
 await expect(page.locator('#compareLabel')).toBeVisible()
 await page.click('[data-lab="labModel"]')
 await expect(page.locator('#modelName')).toHaveText('Dáng đã học')
 await page.screenshot({path:'docs/evidence/outdoors/coach-personal.jpg',quality:85})
 await page.click('[data-lab="memory"]')
 const [csv]=await Promise.all([page.waitForEvent('download'),page.click('#exportLab')])
 expect(readFileSync(await csv.path(),'utf8')).toContain('serve,3,3,3,3,0,3')
 await page.reload()
 await page.click('#openLab')
 await page.click('[data-focus="serve"]')
 await expect(page.locator('#learned')).toHaveText('Đang áp dụng')
 await page.click('#closeLab')
 await page.selectOption('#hand','left',{force:true})
 await page.click('#openLab')
 await page.click('[data-focus="serve"]')
 await expect(page.locator('#learned')).toHaveText('0 / 3')
 expect(errors).toEqual([])
})

test('measured space and first person two-hand serve',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=(name:string)=>page.evaluate(n=>document.body.dataset.fixture=n,name)
 await mode('present')
 await page.click('#camera')
 await expect(page.locator('#stepGain')).toHaveValue('1')
 await page.fill('#floorLength','2.5')
 await page.click('#fitArea')
 await expect(page.locator('#gainValue')).toHaveText('2.2×')
 await page.click('#scaleOne')
 if(process.env.SHUTTLE_PAGES||process.env.SHUTTLE_PUBLIC)await expect(page.locator('#importModel')).toBeHidden()
 await page.click('[data-mode="serve"]')
 await expect(page.locator('#feedback')).toContainText('Thả cầu',{timeout:16000})
 await page.screenshot({path:'docs/evidence/outdoors/service-hands.jpg',quality:90})
 await mode('release')
 await expect(page.locator('#phase')).toContainText('Đường cầu trả',{timeout:6000})
 await page.screenshot({path:'docs/evidence/outdoors/service-follow.jpg',quality:90})
 expect(errors).toEqual([])
})

if(process.env.SHUTTLE_PRIVATE)test('private inference requires opt-in, stops immediately and never serves weights',async({page})=>{
 const errors=await cameraFixture(page)
 expect(new URL(page.url()).origin).toBe('http://127.0.0.1:4173')
 const payloads:number[]=[]
 page.on('request',r=>{if(r.url().endsWith('/api/racket'))payloads.push(r.postDataBuffer()?.length??0)})
 await page.click('#camera')
 await expect(page.locator('#privateVision')).not.toBeChecked()
 await page.waitForTimeout(700)
 expect(payloads).toEqual([])
 const done=page.waitForResponse(r=>r.url().endsWith('/api/racket')&&r.ok())
 await page.check('#privateVision')
 expect(await (await done).json()).toHaveLength(20)
 await page.click('#stopVision')
 await expect(page.locator('#privateVision')).not.toBeChecked()
 await page.waitForTimeout(200)
 const count=payloads.length
 await page.waitForTimeout(500)
 expect(count).toBeGreaterThan(0)
 expect(payloads).toEqual(Array(count).fill(160*160*3))
 // Probe a labelled wrist crop on the loopback server, independently of the fake webcam.
 const dir='.racket-work/wrist-head-export/'
 const result=await page.evaluate(async jpg=>{
  if(location.origin!=='http://127.0.0.1:4173')throw Error('Local test only')
  const im=new Image()
  im.src='data:image/jpeg;base64,'+jpg
  await im.decode()
  const canvas=new OffscreenCanvas(160,160),ctx=canvas.getContext('2d')!
  ctx.drawImage(im,0,0,160,160)
  const rgb=Uint8Array.from(ctx.getImageData(0,0,160,160).data.filter((_,i)=>i%4!==3))
  const res=await fetch('/api/racket',{method:'POST',mode:'same-origin',redirect:'error',body:rgb,
   headers:{'Content-Type':'application/octet-stream','X-Racket-Consent':'session'}})
  return await res.json() as number[]
 },readFileSync(dir+'smoke.jpg').toString('base64'))
 const truth=JSON.parse(readFileSync(dir+'expected.json','utf8')).points as number[][]
 expect(result[4]).toBeGreaterThanOrEqual(.5)
 truth.forEach(([x,y],i)=>{
  const j=5+3*i
  expect(result[j+2]).toBeGreaterThanOrEqual(.55)
  expect(Math.hypot(x-result[j]/160,y-result[j+1]/160)).toBeLessThan(.06)
 })
 await page.check('#privateVision')
 await page.click('#sim')
 await page.click('#camera')
 await expect(page.locator('#privateVision')).not.toBeChecked()
 for(const url of ['/models/racket/racket.onnx','/.racket-work/wrist-head-export/racket.onnx','/api/racket']){
  expect((await page.request.get(url)).ok()).toBe(false)
 }
 expect(errors).toEqual([])
})


test('designer captures a local stroke, previews, binds, plays and erases it',async({page})=>{
 const errors=await cameraFixture(page)
 const mode=(name:string)=>page.evaluate(n=>document.body.dataset.fixture=n,name)
 const snap=async(tag:string)=>page.screenshot({path:'artifacts/p11-'+tag+'.jpg',quality:87})
 const uploads:string[]=[]
 page.on('request',r=>{if(r.method()!=='GET')uploads.push(r.url())})
 await mode('present')
 test.setTimeout(175000)
 await page.click('#openStudio')
 await page.click('#enableStudio')
 await expect(page.locator('#studioEditor')).toBeVisible()
 await page.fill('#skillName','Gió ngang')
 await page.selectOption('#skillKind','lift')
 await page.click('#captureMove')
 await expect(page.locator('#captureMessage')).toContainText('Vung ngay',{timeout:14000})
 await snap('capture')
 await mode('shadowSwing')
 await expect(page.locator('#captureMessage')).toContainText('Đã nhận',{timeout:9000})
 await page.selectOption('#skillKey','X')
 await page.locator('#skillDepth').fill('6.25')
 await page.locator('#skillLoft').fill('82')
 await page.locator('#skillX').fill('-1.75')
 await page.locator('#skillSpeed').fill('104')
 await page.click('#showMove')
 await expect(page.locator('#modelName')).toHaveText('Gió ngang')
 await page.click('#playModel')
 await page.waitForTimeout(540)
 await snap('3d')
 await page.click('#backStudio')
 await page.click('#saveSkill')
 await expect(page.locator('#skillStatus')).toContainText('Đã lưu')
 await snap('saved')
 await page.click('#trySkill')
 await expect(page.locator('#lab')).toBeHidden()
 await expect(page.locator('#feedback[data-ready="true"]')).toBeVisible({timeout:17000})
 await page.keyboard.press('x')
 await expect(page.locator('#stage')).toHaveAttribute('data-custom','X',{timeout:8000})
 await expect(page.locator('#stage')).toHaveAttribute('data-contact','lift')
 await page.waitForTimeout(680)
 await snap('live')
 for(let i=1;i<6;i++){
  await expect(page.locator('#feedback[data-ready="true"]')).toBeVisible({timeout:19000})
  await page.keyboard.press('x')
  await expect(page.locator('#feedback[data-ready="true"]')).toBeHidden({timeout:4500})
 }
 await expect(page.locator('#result')).toBeVisible({timeout:15000})
 await expect(page.locator('#summary')).not.toContainText('Vùng')
 await expect(page.locator('#skillReport')).toContainText('Trung bình 6 cú vào sân')
 await expect(page.locator('#skillReport')).toContainText(/6,2[456] m từ lưới/)
 await snap('report')
 await page.click('#refineSkill')
 await expect(page.locator('#skillName')).toHaveValue('Gió ngang')
 await page.reload()
 await page.click('#openLab')
 await page.click('[data-lab="studio"]')
 await expect(page.locator('#skillList')).toContainText('Gió ngang')
 const saved=await page.evaluate(()=>localStorage.getItem('sm.coach.1.0.right.skills'))
 expect(saved).not.toMatch(/landmarks|camera|frame|wrist|captureMs|face|video/i)
 await page.click('[data-edit="X"]')
 await expect(page.locator('#skillDepth')).toHaveValue('6.25')
 await page.fill('#skillName','Gió cuối sân')
 await page.selectOption('#skillKey','Z')
 await page.click('#showMove')
 await page.click('#backStudio')
 await expect(page.locator('#skillKey')).toHaveValue('Z')
 await page.click('#saveSkill')
 await expect(page.locator('#skillList')).toContainText('Gió cuối sân')
 await expect(page.locator('[data-edit="X"]')).toHaveCount(0)
 await page.setViewportSize({width:375,height:800})
 await snap('mobile')
 expect(await page.locator('#lab .labBody').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBe(true)
 await page.click('[data-remove="Z"]')
 await page.click('#confirmRemove')
 await expect(page.locator('#skillList')).not.toContainText('Gió cuối sân')
 expect(await page.evaluate(()=>localStorage.getItem('sm.coach.1.0.right.skills'))).toBeNull()
 expect(uploads).toEqual([])
 expect(errors).toEqual([])
})

test('the editor opens only on request and stops its camera on cancellation, close and slot switch',async({page})=>{
 const errors=await cameraFixture(page)
 await page.evaluate(()=>document.body.dataset.fixture='present')
 const recording=()=>page.locator('#video').evaluate(v=>
  !!((v as HTMLVideoElement).srcObject as MediaStream|null)?.getTracks().some(t=>t.readyState==='live'))
 await page.click('#openStudio')
 expect(await recording()).toBe(false)
 await page.click('#enableStudio')
 await page.fill('#skillName','Bản nháp')
 for(const cancel of ['button','slot','esc']){
  await page.click('#captureMove')
  await expect.poll(recording,{timeout:9000}).toBe(true)
  if(cancel==='button')await page.click('#captureMove')
  if(cancel==='slot'){
   await page.click('[data-lab="memory"]')
   await page.selectOption('#labSlot','1')
   await page.click('[data-lab="studio"]')
   await expect(page.locator('#skillName')).toHaveValue('')
  }
  if(cancel==='esc')await page.keyboard.press('Escape')
  await expect.poll(recording,{timeout:6000}).toBe(false)
 }
 await page.click('#openStudio')
 await page.locator('#skillUpload').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"format":"sm-review-1","shot":"serve"}')})
 await expect(page.locator('#captureMessage')).toContainText('Cần tệp JSON')
 await expect(page.locator('#saveSkill')).toBeDisabled()
 expect(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.endsWith('.skills')))).toBe(false)
 expect(errors).toEqual([])
})
