import { expect,test,type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { constantOnnx } from './onnx-fixture'
const evidence=process.env.SHUTTLE_BROWSER==='edge'?'edge':'chrome'
async function syntheticCamera(page:Page){
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      const canvas=document.createElement('canvas')
      canvas.width=640;canvas.height=480
      const context=canvas.getContext('2d')!
      const stream=canvas.captureStream(25)
      const track=stream.getVideoTracks()[0]
      let n=0
      const draw=()=>{
        context.fillStyle='#1c3831';context.fillRect(0,0,640,480)
        context.fillStyle='#6cb690';context.fillRect(48+n++%400,160,36,36)
      }
      draw()
      const timer=setInterval(()=>{
        if(track.readyState==='ended')clearInterval(timer)
        else draw()
      },40)
      return stream
    }})
  })
}
test('arena, stats, serve transition, pause, restart and private local requests',async({page})=>{
  const errors:string[]=[], external:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('blob:'))external.push(r.url())})
  await page.goto('./')
  await expect(page.locator('#stage > canvas')).toBeVisible()
  await page.screenshot({path:'docs/evidence/'+evidence+'-setup.png'})
  await page.getByRole('button',{name:'Linh Vy'}).click()
  await expect(page.getByRole('button',{name:'Linh Vy'})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('slider',{name:/Bật cao/}).fill('5')
  await expect(page.locator('#stats')).toContainText('0.73 m')
  await page.getByRole('button',{name:'Khôi phục chỉ số'}).click()
  await expect(page.locator('#stats')).toContainText('0.35 m')
  await page.getByRole('button',{name:'Tập giao cầu'}).click()
  await expect(page.locator('#feedback')).toContainText('Đưa tay', {timeout:15_000})
  await page.screenshot({path:'docs/evidence/'+evidence+'-serve.png'})
  await page.keyboard.press('e')
  await expect(page.locator('#feedback')).toHaveText('Chạm cầu')
  await expect(page.locator('#phase')).toContainText('Đường cầu trả')
  await page.screenshot({path:'docs/evidence/'+evidence+'-return.png'})
  await page.getByRole('button',{name:'Tạm dừng'}).click()
  await expect(page.locator('#feedback')).toHaveText('Đang tạm dừng')
  await page.getByRole('button',{name:'Đặt lại'}).click()
  await expect(page.locator('#phase')).toContainText('Góc nhìn thứ nhất')
  expect(errors).toEqual([])
  expect(external).toEqual([])
})
test('camera denial preserves simulation and reports missing racket files',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('denied fixture','NotAllowedError')}})
  })
  await page.goto('./')
  await page.getByRole('button',{name:'Bật camera'}).click()
  await expect(page.locator('#cameraStatus')).toHaveText('Quyền camera bị từ chối')
  await expect(page.locator('#source')).toContainText('Mô phỏng')
  if(process.env.SHUTTLE_PAGES||process.env.SHUTTLE_DEMO||process.env.SHUTTLE_PUBLIC){
    await expect(page.locator('#importModel')).toBeHidden()
  }else{
    await page.getByText('Mô hình vợt',{exact:true}).click()
    await page.getByRole('button',{name:'Nạp mô hình cục bộ'}).click()
    await expect(page.locator('#racketStatus')).toContainText('Chọn tệp')
  }
  await expect(page.locator('#equipment')).toBeDisabled()
  await page.getByRole('button',{name:'Tập phòng thủ'}).click()
  await expect(page.locator('#phase')).toContainText('Cầu đến',{timeout:20_000})
  await page.evaluate(()=>window.scrollTo(0,0))
  await page.screenshot({path:(process.env.SM_EDGE_TEST?'artifacts/':'docs/evidence/')+evidence+'-defense.png'})
  await expect(page.locator('#feedback')).toContainText(/muộn|lưới/,{timeout:12_000})
})
test('local pose WASM loads on a synthetic camera and the preview can be hidden',async({page})=>{
  await syntheticCamera(page)
  const remote:string[]=[]
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173/')&&!r.url().startsWith('blob:'))remote.push(r.url())})
  await page.goto('./')
  test.setTimeout(90_000)
  await page.bringToFront()
  const localModels:string[]=[]
  page.on('response',r=>{if(r.ok()&&r.url().endsWith('/models/pose.task'))localModels.push(r.url())})
  page.on('console',m=>{if(m.text().startsWith('Pose Landmarker:'))console.warn(m.text())})
  await page.getByRole('button',{name:'Bật camera'}).click()
  await expect.poll(()=>localModels.length,{timeout:12000}).toBe(1)
  await expect(page.locator('#cameraStatus')).toHaveText('Để hai vai trong khung',{timeout:48_000})
  await page.screenshot({path:'docs/evidence/'+evidence+'-camera-fixture.png'})
  await page.keyboard.press('Escape')
  await expect(page.locator('aside')).toBeHidden()
  await expect(page.locator('#cameraPanel')).toBeVisible()
  await expect(page.locator('#cameraPanel')).not.toHaveClass(/setup/)
  await page.click('#playNow',{trial:true})
  await page.click('#options')
  await page.click('#closeSettings')
  await expect(page.locator('aside')).toBeHidden()
  await page.click('#options')
  await page.getByLabel('Ẩn hình camera').check()
  await expect(page.locator('#cameraPanel')).toBeHidden()
  await page.getByRole('button',{name:'Dùng bàn phím'}).click()
  await expect(page.locator('#cameraStatus')).toHaveText('Camera đang tắt')
  expect(await page.locator('#cameraPanel video').evaluate(v=>(v as HTMLVideoElement).srcObject)).toBeNull()
  expect(remote).toEqual([])
})
for(const pose of [false,true])test('local ONNX worker loads a zero-detection transport fixture '+(pose?'pose':'box'),async({page})=>{
  test.skip(!!(process.env.SHUTTLE_PAGES||process.env.SHUTTLE_DEMO||process.env.SHUTTLE_PUBLIC),'Model import is local only')
  await syntheticCamera(page)
  const wasm:string[]=[]
  page.on('response',r=>{if(r.ok()&&r.url().endsWith('/vision/ort/ort-wasm-simd-threaded.wasm'))wasm.push(r.url())})
  const model=constantOnnx(pose?14:5)
  const sha256=createHash('sha256').update(model).digest('hex')
  await page.goto('./')
  await page.getByText('Mô hình vợt',{exact:true}).click()
  await page.locator('#model').setInputFiles({name:'transport.onnx',mimeType:'application/octet-stream',buffer:model})
  await page.locator('#manifest').setInputFiles({name:'transport.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
    className:'badminton_racket',size:320,confidence:.4,iou:.45,sha256,
    ...(pose?{schema:2,layout:'1x14xN',keypoints:['butt','throat','tip']}:{schema:1,layout:'1x5xN'}),
  }))})
  await page.getByRole('button',{name:'Nạp mô hình cục bộ'}).click()
  await expect(page.locator('#racketStatus')).toHaveText('Mô hình vợt đã tải',{timeout:20000})
  expect(wasm).toHaveLength(1)
  await page.getByRole('button',{name:'Bật camera'}).click()
  await expect(page.locator('#cameraStatus')).toHaveText('Để hai vai trong khung',{timeout:15000})
  await expect(page.locator('#racketReadout')).toContainText((pose?'3 điểm':'Khung vợt')+' · 0 phát hiện')
  await expect(page.locator('#racketStatus')).toHaveText('Mô hình vợt đã tải')
})



test('full defense set reaches results at 1920 by 1080',async({page})=>{
  await page.setViewportSize({width:1920,height:1080})
  await page.addInitScript(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    let last=0,simulated=performance.now()
    window.requestAnimationFrame=(callback:FrameRequestCallback)=>raf(now=>{
      if(now!==last){last=now;simulated+=240}
      callback(simulated)
    })
  })
  await page.goto('./')
  await page.getByText('Thiết lập bài tập').click()
  await page.getByLabel('Kiểu phát cầu').selectOption('center')
  await page.getByRole('button',{name:'Tập phòng thủ'}).click()
  await expect(page.getByRole('heading',{name:'Hoàn thành bài tập'})).toBeVisible({timeout:30000})
  await expect(page.locator('#score')).toContainText('20 / 20')
  await expect(page.locator('#summary')).toContainText('0/20')
  await page.screenshot({path:'docs/evidence/'+evidence+'-results-1920.png'})
  await page.getByRole('button',{name:'Tập lại'}).click()
  await expect(page.locator('#result')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.click('#exitMatch')
  await expect(page.locator('#settings')).toBeVisible()
  await page.click('#closeSettings')
  await expect(page.locator('#playNow')).toBeVisible()
})

