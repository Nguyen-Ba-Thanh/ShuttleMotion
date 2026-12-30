const id=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)
const int=(x,max=86400)=>Number.isInteger(x)&&x>=0&&x<=max
const iso=ms=>new Date(ms+25200000).toISOString().slice(0,10)
const date=ms=>iso(ms)
export function record(db,s,now=Date.now()){
 if(!s||!id(s.sid)||!id(s.uid)||![s.online,s.play,s.watch].every(n=>int(n))||
 s.play+s.watch>s.online+2||!int(s.stars,5)||!int(s.visible,1)||
 !['desktop','mobile'].includes(s.device)||typeof s.feedback!=='string'||s.feedback.length>240||
 ![s.frames,s.tracked,s.racket,s.lag].every(v=>int(v,1e10))||s.frames>150*(s.online+5)||s.tracked>s.frames||s.racket>s.frames||s.lag>s.frames*3000)return
 const q=[db.prepare(`INSERT INTO sessions VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
 ON CONFLICT(sid) DO UPDATE SET last=excluded.last,online=excluded.online,
 play=excluded.play,watch=excluded.watch,visible=excluded.visible,stars=excluded.stars,
 frames=excluded.frames,tracked=excluded.tracked,racket=excluded.racket,lag=excluded.lag,feedback=excluded.feedback
 WHERE sessions.uid=excluded.uid AND sessions.online<=excluded.online`).bind(
 s.sid,s.uid,date(now),Math.floor(now/1000),s.online,s.play,s.watch,s.visible,s.stars,s.device,
 s.frames,s.tracked,s.racket,s.lag,s.feedback.trim(),'P12')]
 if(s.match){
  const m=s.match
  if(!id(m.id)||!['pvp','bot','training'].includes(m.kind)||!['keyboard','camera'].includes(m.mode)||
    !int(m.arena,5)||![0,5,10,15].includes(m.goal)||!int(m.seconds)||!int(m.finished,1)||
    !int(m.best,100000)||!int(m.ping,5000)||!['local','relay','direct'].includes(m.route))return
  q.push(db.prepare(`INSERT INTO matches VALUES (?,?,?,?,?,?,?,?,?,?,?)
   ON CONFLICT(id) DO UPDATE SET seconds=max(seconds,excluded.seconds),
   finished=max(finished,excluded.finished),best=max(best,excluded.best),ping=excluded.ping,route=excluded.route
   WHERE matches.finished=0 AND matches.kind=excluded.kind`).bind(m.id,date(now),m.kind,m.mode,m.arena,m.goal,m.seconds,m.finished,m.best,m.ping,m.route))
 }
 if(s.visible)q.push(db.prepare(`INSERT INTO peaks SELECT ?,count(distinct uid) FROM sessions
 WHERE last>=? AND visible=1 ON CONFLICT(day) DO UPDATE SET users=excluded.users
 WHERE excluded.users>peaks.users`).bind(date(now),Math.floor(now/1000)-90))
 return db.batch(q)
}
export async function report(db,days,now=Date.now()){
 const today=date(now),since=date(now-(days-1)*86400000)
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 const sessions=`count(*) visits,count(distinct uid) users,sum(online) online,sum(play) play,sum(watch) watch,
 count(nullif(stars,0)) votes,round(avg(nullif(stars,0)),2) rating,sum(frames) frames,sum(tracked) tracked,sum(racket) racket,sum(lag) lag,
 sum(device='mobile') mobile`
 const games=`count(*) games,sum(finished) finished,sum(seconds) seconds,max(best) best,round(avg(nullif(ping,0))) ping`
 const results=await db.batch([
  q('SELECT '+sessions+' FROM sessions WHERE day>=?',since),
  q('SELECT count(distinct uid) live FROM sessions WHERE last>=? AND visible=1',Math.floor(now/1000)-90),
  q('SELECT day,'+sessions+' FROM sessions WHERE day>=? GROUP BY day ORDER BY day DESC',since),
  q('SELECT day,kind,mode,arena,goal,route,'+games+' FROM matches WHERE day>=? GROUP BY day,kind,mode,arena,goal,route ORDER BY day DESC',since),
  q('SELECT day,stars,feedback FROM sessions WHERE day>=? AND feedback<>\'\' ORDER BY last DESC LIMIT 100',since),
  q('SELECT stars,count(*) n FROM sessions WHERE day>=? AND stars>0 GROUP BY stars',since),
  q('SELECT count(*) returningUsers FROM (SELECT uid FROM sessions WHERE day>=? GROUP BY uid HAVING count(distinct day)>1)',since),
  q('SELECT coalesce(max(users),0) peak FROM peaks WHERE day>=?',since),
  q(`WITH initial AS (SELECT uid,min(day) first FROM sessions GROUP BY uid),
  offsets(n) AS (VALUES(1),(7),(30))
  SELECT n,count(*) eligible,sum(EXISTS(SELECT 1 FROM sessions s WHERE s.uid=initial.uid
   AND s.day=date(first,'+'||n||' days'))) retained
  FROM initial CROSS JOIN offsets WHERE first>=? AND date(first,'+'||n||' days')<? GROUP BY n`,since,today)
 ])
 const [total,live,daily,matches,feedback,stars,retention,peak,cohorts]=results.map(r=>r.results)
 return {since,today,total:{...total[0],...live[0],...retention[0],...peak[0]},cohorts,daily,matches,feedback,stars}
}
