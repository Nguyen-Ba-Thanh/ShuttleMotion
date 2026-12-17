import templates from './strokes.json'
import type {Track} from './fit'
import type {Shot} from '../sim/drill'
const overrides=new Map<string,Track|null>()
const key=(style:number,shot:Shot)=>'shuttle-motion-v1-'+style+'-'+shot
export function override(style:number,shot:Shot){
 if(typeof window==='undefined')return null
 const id=key(style,shot)
 if(!overrides.has(id)){
  let data=null
  try{
   const saved=JSON.parse(localStorage.getItem(id)??'null')
   if(Array.isArray(saved)&&saved.length===25&&saved.every(row=>Array.isArray(row)&&row.length===17&&row.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.4)))data=saved
  }catch{ /* Local persistence may be disabled. */ }
  overrides.set(id,data)
 }
 return overrides.get(id)
}
export function install(style:number,shot:Shot,track:Track|null){
 const id=key(style,shot)
 if(track)localStorage.setItem(id,JSON.stringify(track))
 else localStorage.removeItem(id)
 overrides.set(id,track)
}
export function motion(style:number,shot:Shot){
 return override(style,shot)??(shot==='serve'?undefined:templates[shot])
}
