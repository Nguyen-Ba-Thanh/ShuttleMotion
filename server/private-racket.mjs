import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const pixels=160*160
export async function privateRacket(){
 const bytes=await readFile('.racket-work/wrist-head-export/racket.onnx')
 if(createHash('sha256').update(bytes).digest('hex')!=='b2b5de5090780ede88e7232b5d2f8dcd277ce2bad46fe68b4f2abdf4267a7ac6')
  throw Error('Unexpected private racket model')
 const ort=await import('onnxruntime-web/wasm')
 ort.env.wasm.numThreads=1
 const session=await ort.InferenceSession.create(bytes)
 return racketHandler(async rgb=>{
  const data=new Float32Array(3*pixels)
  for(let i=0;i<pixels;i++)for(let c=0;c<3;c++)data[c*pixels+i]=rgb[3*i+c]/255
  const result=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',data,[1,3,160,160])})
  return Array.from(result[session.outputNames[0]].data)
 })
}

export function racketHandler(infer){
 let pending=0
 return async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const stop=code=>{res.writeHead(code);res.end()}
  if(req.method!=='POST')return stop(405)
  const headers=req.headers
  if(headers['x-racket-consent']!=='session'||!['https://'+headers.host,'http://'+headers.host].includes(headers.origin)||
     headers['content-type']!=='application/octet-stream'||
     (headers['sec-fetch-site']&&headers['sec-fetch-site']!=='same-origin'))return stop(403)
  if(+headers['content-length']!==3*pixels)return stop(413)
  if(pending>=4)return stop(429)
  pending++
  const rgb=Buffer.alloc(3*pixels)
  try{
   req.setTimeout(2500,()=>req.destroy())
   let received=0
   for await(const chunk of req){
    if(received+chunk.length>rgb.length)return stop(413)
    received+=chunk.copy(rgb,received)
   }
   if(received!==rgb.length)return stop(400)
   const out=await infer(rgb)
   if(out.length!==20||!out.every(Number.isFinite))return stop(503)
   res.setHeader('Content-Type','application/json')
   res.end(JSON.stringify(out))
  }catch{if(!res.destroyed)stop(503)}
  finally{rgb.fill(0);pending--}
 }
}
