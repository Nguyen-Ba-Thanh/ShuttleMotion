import type {Landmark,Observation} from './fit'

// Camera-independent lengths: rotating a backcourt player must not shrink a step.
export function footPose(points:Landmark[],t:number):Observation|undefined{
 if(points.length<29)return
 const quality=Math.min(...[11,12,23,24,25,26,27,28].map(i=>points[i].visibility??1))
 if(quality<.48)return
 const mid=(a:number,b:number,k:'x'|'y'|'z')=>(points[a][k]+points[b][k])/2
 const length=Math.hypot(...(['x','y','z'] as const).map(k=>mid(11,12,k)-mid(23,24,k)))
 if(length<.24||length>.82)return
 const scale=.51/length
 const span=(a:number,b:number)=>Math.hypot(points[a].x-points[b].x,points[a].z-points[b].z)
 const values=[span(27,28),mid(27,28,'y')-mid(23,24,'y'),Math.abs(points[28].y-points[27].y),
  span(25,26),Math.hypot(mid(11,12,'x')-mid(23,24,'x'),mid(11,12,'z')-mid(23,24,'z'))].map(v=>v*scale)
 if(!values.every(Number.isFinite)||values[0]>1.55||values[1]<.24||values[1]>1.1||values[2]>.52)return
 return {t,values,weight:quality**2}
}

// Align on a wide, loaded stance. Discard stationary clips or missing transitions.
export function plant(frames:Observation[]){
 if(frames.length<10)return
 const width=frames.map(f=>f.values[0])
 if(Math.max(...width)-Math.min(...width)<.16)return
 const score=(f:Observation)=>f.values[0]-.55*f.values[1]-.4*f.values[2]
 const centers=frames.slice(3,-3)
 const peak=centers.reduce((a,b)=>score(a)>score(b)?a:b)
 const start=frames[0].t,end=frames.at(-1)!.t
 return {peak:peak.t,rows:frames.map(f=>({...f,t:.5*(f.t-peak.t)/(f.t<peak.t?peak.t-start:end-peak.t)}))}
}
