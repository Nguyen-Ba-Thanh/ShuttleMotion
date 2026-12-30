export type ShoulderBox={x:number;y:number;width:number}
type Rect=[number,number,number,number]
export function refineRegion(width:number,height:number,base:Readonly<Rect>,points:ShoulderBox[]):Rect|undefined{
 if(points.length<5)return
 const median=(k:keyof ShoulderBox)=>points.map(p=>p[k]).sort((a,b)=>a-b)[Math.floor(points.length/2)]
 const [left,top,w,h]=base
 const cx=median('x'),cy=median('y'),span=median('width')*w
 if(![cx,cy,span].every(Number.isFinite)||span<8||span/Math.min(h,w)>.19)return
 if(points.filter(p=>Math.abs(p.x-cx)<.24&&Math.abs(p.y-cy)<.24).length<.7*points.length)return
 const side=Math.round(Math.min(width,height,Math.max(height*.255,Math.min(height*.472,8*span))))
 if(side>=Math.min(h,w))return
 const x=Math.min(width-side,Math.max(0,Math.round(left+cx*w-side/2)))
 const y=Math.min(height-side,Math.max(0,Math.round(top+cy*h-side/2)))
 return [x,y,side,side]
}
export type FocusRegion={zoom:number;x:number;y:number}
export function region(w:number,h:number,zoom:number,x:number,y:number):[number,number,number,number]{
 if(![zoom,x,y].every(Number.isFinite)||zoom<=1)return [0,0,w,h]
 const width=Math.round(w/Math.min(4,zoom)),height=Math.round(h/Math.min(4,zoom))
 return [Math.min(w-width,Math.max(0,Math.round(w*x-width/2))),
         Math.min(h-height,Math.max(0,Math.round(h*y-height/2))),width,height]
}
