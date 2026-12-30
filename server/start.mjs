import {createServer} from 'node:http'
import {createServer as localListener,BlockList} from 'node:net'
import {networkInterfaces} from 'node:os'
import {createReadStream,statSync,readdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {attach} from './hub.mjs'

// Serve only the demo build. Reports, application sources and weights are outside this root.
const predict=process.argv.includes('--private-racket')?await (await import('./private-racket.mjs')).privateRacket():undefined
const root=resolve(predict?'artifacts/private-web':'artifacts/web-demo')
const types={html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',mp3:'audio/mpeg',ogg:'audio/ogg',wasm:'application/wasm',glb:'model/gltf-binary',txt:'text/plain',task:'application/octet-stream',hdr:'application/octet-stream'}
const files=new Map()
function index(dir=''){
 for(const item of readdirSync(join(root,dir),{withFileTypes:true})){
  if(item.name.startsWith('.'))continue
  const key=dir+item.name
  if(item.isDirectory())index(key+'/')
  else if(item.isFile()&&Object.hasOwn(types,key.split('.').pop()))files.set('/'+key,join(root,key))
 }
}
index()
if(!files.has('/index.html'))throw Error('Run npm run package:web first')
let stamp=statSync(files.get('/index.html')).mtimeMs
const server=createServer((req,res)=>{
 const url=req.url.split('?')[0]||'/'
 if(predict&&url==='/api/racket')return predict(req,res)
 if(url==='/'||url==='/index.html'){
  const modified=statSync(join(root,'index.html'),{throwIfNoEntry:false})?.mtimeMs
  if(modified&&stamp!==modified){files.clear();index();stamp=modified}
 }
 const file=files.get(url==='/'?'/index.html':url)
 if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
 const info=statSync(file,{throwIfNoEntry:false})
 if(!info){res.writeHead(404);res.end();return}
 res.writeHead(200,{
  'Content-Type':types[file.split('.').pop()],'Content-Length':info.size,
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'Cache-Control':url.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'
 })
 if(req.method==='HEAD'){res.end();return}
 const stream=createReadStream(file)
 stream.on('error',()=>res.destroy()).pipe(res)
 res.on('close',()=>stream.destroy())
})
attach(server)
server.on('upgrade',(req,socket)=>{if(req.url!=='/live')socket.destroy()})
const port=Number(process.env.PORT||8787)
const lan=process.argv.includes('--lan')
server.listen(port,lan?'127.0.0.1':process.env.HOST||'127.0.0.1',()=>console.log('ShuttleMotion listening on '+server.address().port))
if(lan){
 const target=process.env.SM_LAN||'Wi-Fi'
 const nic=networkInterfaces()[target]?.find(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
 if(!nic?.cidr)throw Error('Choose a private IPv4 network adapter with SM_LAN')
 const subnet=new BlockList()
 subnet.addSubnet(nic.address,Math.max(24,Number(nic.cidr.split('/')[1])))
 const listener=localListener(socket=>{
  if(!subnet.check(socket.remoteAddress)){socket.destroy();return}
  server.emit('connection',socket)
 })
 listener.listen(port,nic.address,()=>console.log('LAN http://'+nic.address+':'+port+'/'))
}
