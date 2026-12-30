import dashboard from './dashboard.html'
import {record,report} from './reports.mjs'
export {Lobby} from './lobby.mjs'
export default {
 async fetch(req,env){
  const u=new URL(req.url), origin=req.headers.get('Origin')
  const local=u.hostname==='127.0.0.1'||u.hostname==='localhost'
  const allowed=origin===env.ORIGIN||local&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
  const reply=(status,body='')=>new Response(body,{status,headers})
  if(u.pathname==='/health'){
   headers['X-Backend-Revision']=env.REVISION||'local'
   return reply(200,'ShuttleMotion P12')
  }
  if(u.pathname==='/admin'&&req.method==='GET'){
   headers['Content-Type']='text/html;charset=utf-8'
   headers['Content-Security-Policy']="default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
   return reply(200,dashboard)
  }
  if(!(await env.LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'dev'})).success)return reply(429)
  if(u.pathname==='/report'&&req.method==='GET'){
   if(!env.ADMIN||env.ADMIN.length<32||req.headers.get('Authorization')!=='Bearer '+env.ADMIN)return reply(401)
   const days=Number(u.searchParams.get('days'))
   return Response.json(await report(env.DB,[1,7,30,90,365].includes(days)?days:30),{headers})
  }
  if(!allowed)return reply(403)
  if(u.pathname==='/live'&&req.headers.get('Upgrade')==='websocket'){
   const id=env.LOBBY.idFromName('single-v1')
   return env.LOBBY.get(id,{locationHint:'apac'}).fetch(req)
  }
  if(u.pathname!=='/stats'||req.method!=='POST')return reply(404)
  headers['Access-Control-Allow-Origin']=origin
  headers.Vary='Origin'
  if(!req.headers.get('Content-Type')?.startsWith('text/plain')||Number(req.headers.get('Content-Length')??9999)>2400)return reply(413)
  const input=await req.json().catch(()=>null)
  const saved=record(env.DB,input)
  if(!saved)return reply(400)
  await saved
  return reply(200,'ok')
 }
}
