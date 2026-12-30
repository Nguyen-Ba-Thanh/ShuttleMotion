import type {PoseFrame,RacketObservation,RacketPoint} from './types'

type View={x:number;y:number;w:number;h:number}

// Keep the original wrist centred at the edge of the video. Outside pixels are padded.
export function wristView(frame:PoseFrame):View|undefined{
 const {width,height,landmarks:l}=frame
 const hand=l[frame.handedness==='right'?16:15]
 const visible=(p:typeof hand)=>p&&p.visibility>=.55&&Number.isFinite(p.x)&&Number.isFinite(p.y)
 if(!visible(hand)||hand.x<0||hand.x>1||hand.y<0||hand.y>1||width<=0||height<=0)return
 const torso=[11,12].filter(i=>visible(l[i])&&visible(l[i+12])).map(i=>
  Math.hypot((l[i].x-l[i+12].x)*width,(l[i].y-l[i+12].y)*height))
 if(!torso.length)return
 const side=Math.max(...torso)*3.8
 if(!Number.isFinite(side)||side<64||side>2*Math.max(width,height))return
 const w=side/width,h=side/height
 return {x:hand.x-w/2,y:hand.y-h/2,w,h}
}

export function projectBox(box:RacketObservation,view:View):RacketObservation|undefined{
 const {x,y,w,h}=view
 const left=Math.max(0,x+w*box.x),top=Math.max(0,y+h*box.y)
 const right=Math.min(1,x+w*(box.x+box.w)),bottom=Math.min(1,y+h*(box.y+box.h))
 if(right<=left||bottom<=top)return
 const project=(p:RacketPoint)=>({x:x+p.x*w,y:y+p.y*h,confidence:p.confidence})
 const shaft=box.points
 const points=shaft&&{butt:project(shaft.butt),throat:project(shaft.throat),tip:project(shaft.tip),
  ...(shaft.rimA&&shaft.rimB?{rimA:project(shaft.rimA),rimB:project(shaft.rimB)}:{})}
 if(points&&Object.values(points).some(p=>p.x<0||p.x>1||p.y<0||p.y>1))return
 return {x:left,y:top,w:right-left,h:bottom-top,confidence:box.confidence,points}
}
