import { createHash } from 'node:crypto'
import { cp, mkdir, writeFile } from 'node:fs/promises'

const source='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const response=await fetch(source)
if(!response.ok) throw Error('Pose model download failed: '+response.status)
const bytes=Buffer.from(await response.arrayBuffer())
const sha=createHash('sha256').update(bytes).digest('hex')
if(sha!=='59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a') throw Error('Pose model checksum mismatch')
await mkdir('public/vision/ort',{recursive:true})
await mkdir('public/models',{recursive:true})
await cp('node_modules/@mediapipe/tasks-vision/wasm','public/vision',{recursive:true})
for(const ext of ['mjs','wasm']) await cp('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.'+ext,'public/vision/ort/ort-wasm-simd-threaded.'+ext)
await writeFile('public/models/pose.task',bytes)
console.log('Installed Pose Landmarker Lite v1 and local WASM files')

