import * as ort from 'onnxruntime-web/wasm'
import {projectBox} from './wrist'
import { decode, type RacketManifest } from './racket'

let session:ort.InferenceSession|undefined
let manifest:RacketManifest
let canvas:OffscreenCanvas
self.onmessage=async ({data})=>{
  if(data.bytes){
    try {
      manifest=data.m
      ort.env.wasm.numThreads=1
      ort.env.wasm.wasmPaths=new URL('vision/ort/',data.base).href
      session=await ort.InferenceSession.create(data.bytes,{executionProviders:['wasm']})
      if(session.inputNames.length!==1||session.outputNames.length!==1)throw Error('Expected one input and one output')
      canvas=new OffscreenCanvas(manifest.size,manifest.size)
      self.postMessage({ready:true})
    }catch(error){self.postMessage({error:String(error)})}
    return
  }
  const image:ImageBitmap=data.image
  try{
    if(!session)throw Error('Session unavailable')
    const s=manifest.size,ctx=canvas.getContext('2d',{willReadFrequently:true})!
    const ratio=Math.min(s/image.width,s/image.height),w=image.width*ratio,h=image.height*ratio
    ctx.fillStyle='#727272';ctx.fillRect(0,0,s,s)
    const view=data.view
    if(view)ctx.drawImage(image,view.x*image.width,view.y*image.height,view.w*image.width,view.h*image.height,0,0,s,s)
    else ctx.drawImage(image,(s-w)/2,(s-h)/2,w,h)
    const rgba=ctx.getImageData(0,0,s,s).data
    const pixels=s*s,values=new Float32Array(3*pixels)
    for(let i=0;i<pixels;i++){
      for(let c=0;c<3;c++)values[c*pixels+i]=rgba[i*4+c]/255
    }
    const outputs=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',values,[1,3,s,s])})
    const result=outputs[session.outputNames[0]]
    const channels=manifest.schema===3?20:manifest.schema===2?14:5
    if(result.dims.length!==3||result.dims[0]!==1||result.dims[1]!==channels||!result.dims[2]||!(result.data instanceof Float32Array)) throw Error(`Expected float32 [1,${channels},N]`)
    const boxes=decode(result.data,result.dims[2],s,view?s:image.width,view?s:image.height,manifest.confidence,manifest.iou)
    self.postMessage({at:data.at,boxes:view?boxes.map(box=>projectBox(box,view)).filter(Boolean):boxes})
  }catch(error){self.postMessage({error:String(error)})}
  finally{image.close()}
}
