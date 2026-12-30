import type {RacketObservation,Point3} from './types'

// A wrist-local contrast search. Require evidence on the shaft AND both arcs.
// Nothing is drawn from this detector if the image only contains a forearm.
export function findOutline(gray:Uint8Array,n:number,wristX:number,wristY:number,reach:number,forearm:number):RacketObservation|undefined{
 const pixel=(x:number,y:number)=>x>=0&&y>=0&&x<n-1&&y<n-1?gray[Math.round(y)*n+Math.round(x)]:NaN
 const contrast=(x:number,y:number,dx:number,dy:number)=>{
  const center=pixel(x,y),a=pixel(x+dx,y+dy),b=pixel(x-dx,y-dy)
  const dark=Math.min(a,b)-center,light=center-Math.max(a,b)
  return Math.min(1,Math.max(0,(Math.max(dark,light)-3)/19))||0
 }
 const lines:{angle:number;strength:number;offset:number}[]=[]
 for(let i=-36;i<=36;i++){
  const angle=forearm+i*Math.PI/90
  const u=Math.cos(angle),v=Math.sin(angle)
  for(const offset of [-4,-2,0,2,4]){
   let strength=0
   for(let j=0;j<18;j++){
    const d=reach*(.115+j*.018)
    strength+=contrast(wristX+u*d-v*offset,wristY+v*d+u*offset,-v*3,u*3)
   }
   if(strength>=5)lines.push({angle,strength:strength/18-.004*Math.abs(i),offset})
  }
 }
 lines.sort((a,b)=>b.strength-a.strength)
 let best=.51,result:RacketObservation|undefined
 for(const line of lines.slice(0,9)){
  const u=Math.cos(line.angle),v=Math.sin(line.angle)
  const x=wristX-v*line.offset,y=wristY+u*line.offset
  const point=(a:number,b:number)=>({x:(x+a*u-b*v)/n,y:(y+a*v+b*u)/n,confidence:.8})
  for(let size=.72;size<1.29;size+=.045){
   const len=reach*size
   for(const radius of [.095,.145,.185]){
    for(const skew of [-.055,0,.055]){
     let near=0,far=0
     for(let j=0;j<28;j++){
      const t=(j+.5)*Math.PI/14,c=Math.cos(t),s=Math.sin(t)
      const a=len*(.63+.205*c+skew*s),b=radius*len*s
      const nx=u*c-v*s,ny=v*c+u*s,px=x+u*a-v*b,py=y+v*a+u*b
      const score=Math.max(contrast(px,py,3*nx,3*ny),
       .85*contrast(px+nx,py+ny,3*nx,3*ny),.85*contrast(px-nx,py-ny,3*nx,3*ny))
      if(s>0)near+=score;else far+=score
     }
     if(Math.min(near,far)<3.1)continue
     const confidence=.38*line.strength+.62*(near+far)/28
     if(confidence<=best)continue
     const tip=point(.835*len,0),butt=point(-.12*len,0)
     const rimA=point((.63-skew)*len,-radius*len),rimB=point((.63+skew)*len,radius*len)
     const points={butt,tip,throat:point(.425*len,0),rimA,rimB}
     const xs=Object.values(points).map(p=>p.x),ys=Object.values(points).map(p=>p.y)
     if(Math.min(...xs,...ys)<0||Math.max(...xs,...ys)>1)continue
     const left=Math.min(...xs),top=Math.min(...ys)
     best=confidence
     result={x:left,y:top,w:Math.max(...xs)-left,h:Math.max(...ys)-top,confidence,points}
    }
   }
  }
 }
 return result
}
let patch:OffscreenCanvas|undefined
export function imageRacket(image:ImageBitmap,pose:Point3[],right:boolean){
 const i=right?16:15,w=pose[i],e=pose[i-2]
 if(!w||!e||Math.min(w.visibility,e.visibility,pose[11].visibility,pose[12].visibility)<.55)return
 const width=image.width,height=image.height
 const span=Math.abs(pose[11].x-pose[12].x)*width
 const dx=(w.x-e.x)*width,dy=(w.y-e.y)*height
 const size=Math.round(Math.max(span*1.65,Math.hypot(dx,dy)*2)*2.44)
 if(size<98||size>width*1.6)return
 const n=224
 patch??=new OffscreenCanvas(n,n)
 const ctx=patch.getContext('2d',{willReadFrequently:true})!
 const ox=w.x*width-size/2,oy=w.y*height-size/2
 ctx.clearRect(0,0,n,n)
 ctx.drawImage(image,ox,oy,size,size,0,0,n,n)
 const rgba=ctx.getImageData(0,0,n,n).data,gray=new Uint8Array(n*n)
 for(let j=0;j<gray.length;j++)gray[j]=(rgba[j*4]+2*rgba[j*4+1]+rgba[j*4+2])/4
 const box=findOutline(gray,n,n/2,n/2,n/2.44,Math.atan2(dy,dx))
 return box&&{box,view:{x:ox/width,y:oy/height,w:size/width,h:size/height}}
}
