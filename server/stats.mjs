import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

export const database=process.env.SM_DB||'.shuttle-data/usage.sqlite'
export function openStats(path=database){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true})
 const db=new DatabaseSync(path)
 db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS usage (
 session TEXT PRIMARY KEY, visitor TEXT NOT NULL, day TEXT NOT NULL,
 play INTEGER NOT NULL, watch INTEGER NOT NULL, rating INTEGER
 );`)
 const save=db.prepare(`INSERT INTO usage VALUES(?,?,date('now','+7 hours'),?,?,?)
 ON CONFLICT(session) DO UPDATE SET play=max(play,excluded.play),watch=max(watch,excluded.watch),
 rating=coalesce(excluded.rating,rating) WHERE visitor=excluded.visitor`)
 return {db,record({session,user,play,watch,rating}){
  if(![session,user].every(s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s))||
    ![play,watch].every(n=>Number.isInteger(n)&&n>=0&&n<=86400)||
    !(rating==null||[1,2,3,4,5].includes(rating)))return false
  save.run(session,user,play,watch,rating??null)
  return true
 }}
}
export function summary(db){
 const metrics=`count(distinct visitor) users,count(*) sessions,
 count(distinct case when play>0 then visitor end) players,
 count(distinct case when watch>0 then visitor end) viewers,
 coalesce(sum(play),0) play,coalesce(sum(watch),0) watch,
 count(rating) ratings,round(avg(rating),2) stars`
 return {
  total:db.prepare('select '+metrics+' from usage').get(),
  days:db.prepare('select day,'+metrics+' from usage group by day order by day desc').all(),
  distribution:db.prepare('select rating,count(*) votes from usage where rating is not null group by rating').all()
 }
}
