import { defaultQuad, homography, viewport, type Point, type Quad } from './mapping'
import {stick} from './play'
import type { PoseFrame } from '../vision/types'
export class Guide {
  quad:Quad=structuredClone(defaultQuad)
  frame?:PoseFrame
  feet:Point[]=[]
  goal?:Point
  athlete?:Point
  debug=false
  mirror=false
  joints=true
  inMatch=false
  showFloor=false
  private selected=-1
  constructor(private canvas:HTMLCanvasElement,private onEdit:()=>void) {
    canvas.onpointerdown=e=>{
      if(this.mirror||this.inMatch||!this.showFloor)return
      const p=this.transform().read(this.pointer(e))
      this.selected=this.quad.findIndex(q=>Math.hypot(p.x-q.x,p.y-q.y)<.10)
      if(this.selected>=0)canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(this.selected<0)return
      const p=this.transform().read(this.pointer(e))
      const quad=structuredClone(this.quad)
      quad[this.selected]={x:Math.min(.99,Math.max(.01,p.x)),y:Math.min(.99,Math.max(.01,p.y))}
      if(homography(quad)){this.quad=quad;this.onEdit()}
    }
    canvas.onpointerup=canvas.onpointercancel=()=>{this.selected=-1}
  }
  private pointer(e:PointerEvent) {
    const rect=this.canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  private transform() {
    return viewport(this.canvas.clientWidth,this.canvas.clientHeight,this.frame?.width??1280,this.frame?.height??720,false)
  }
  draw() {
    const {canvas}=this
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const dpr=Math.min(devicePixelRatio,2)
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    }
    const c=canvas.getContext('2d')!
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,w,h)
    if(!this.frame)return
    const map=this.transform().draw
    const line=(points:Point[],color:string,closed=false)=>{
      c.strokeStyle=color;c.lineWidth=1.8;c.beginPath()
      points.map(map).forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y))
      if(closed)c.closePath()
      c.stroke()
    }
    const dot=(p:Point,color:string,r=5)=>{
      const v=map(p)
      c.fillStyle=color;c.beginPath();c.arc(v.x,v.y,r,0,Math.PI*2);c.fill()
    }
    if(this.mirror||this.debug||this.joints){
      const points=this.frame.landmarks
      const visible=(i:number)=>points[i]?.visibility>=.5
      const project=(i:number)=>({x:1-points[i].x,y:points[i].y})
      for(const [a,b] of [[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]]){
        if(visible(a)&&visible(b))line([project(a),project(b)],a%2?'#5bffd6':'#ffc467')
      }
      for(let i=11;i<=32;i++)if(visible(i))dot(project(i),'white',2.7)
      const rod=stick(this.frame)
      if(rod&&!this.frame.racket?.points){
        const points=[rod.wrist,rod.tip].map(p=>({x:1-p.x,y:p.y}))
        c.setLineDash([5,3])
        const [base,tip]=points,dx=tip.x-base.x,dy=tip.y-base.y
        const ratio=this.frame.width/this.frame.height
        const head=Array.from({length:29},(_,i)=>{
          const t=i*Math.PI/14,a=.79+.21*Math.cos(t),b=.15*Math.sin(t)
          return {x:base.x+a*dx-b*dy/ratio,y:base.y+a*dy+b*dx*ratio}
        })
        line([base,head[14]],'#86caff')
        line(head,'#86caff')
        c.setLineDash([])
        dot(points[1],'#86caff',3.5)
      }
    }
    if(this.showFloor&&!this.mirror&&!this.inMatch){
    const [a,b,d,c0]=this.quad
    const lerp=(u:Point,v:Point,t:number)=>({x:u.x+(v.x-u.x)*t,y:u.y+(v.y-u.y)*t})
    line(this.quad,'#65f2bc',true)
    c.setLineDash([5,6])
    line(this.quad.map(p=>({x:.5+(p.x-.5)*1.12,y:.72+(p.y-.72)*1.12})),'#ecd58a',true)
    c.setLineDash([])
    for(const t of [.33,.66])line([lerp(a,b,t),lerp(c0,d,t)],'#65f2bc')
    for(const t of [.33,.66])line([lerp(a,c0,t),lerp(b,d,t)],'#65f2bc')
    const center=lerp(lerp(a,b,.5),lerp(c0,d,.5),.5)
    line([{x:center.x-.025,y:center.y},{x:center.x+.025,y:center.y}],'white')
    line([{x:center.x,y:center.y-.025},{x:center.x,y:center.y+.025}],'white')
    line([{x:.22,y:.16},{x:.78,y:.16}],'#ecd58a')
    this.quad.forEach((p,i)=>{
      dot(p,'#ffffff')
      const v=map(p)
      c.fillStyle='white';c.font='11px sans-serif'
      c.fillText(['Trái gần','Phải gần','Phải xa','Trái xa'][i],v.x+7,v.y-6)
    })
    if(this.goal){
      const target=homography(this.quad)?.inverse(this.goal)
      if(target){
        const v=map(target)
        c.beginPath();c.ellipse(v.x,v.y,Math.max(15,w*.048),Math.max(7,h*.036),0,0,Math.PI*2)
        c.fillStyle='#46ffba55';c.fill()
        c.strokeStyle='#72ffdc';c.lineWidth=3;c.stroke()
        dot(target,'white',3)
      }
    }
    for(const foot of this.feet)dot(foot,'#ffe187')
    if(this.athlete)dot(this.athlete,'#81b9ff')
    }
    const frame=this.frame
    if(frame.racket){
      const {x,y,w,h,confidence,points}=frame.racket
      if(points){
        const shaft=[points.butt,points.throat,points.tip].map(p=>({x:1-p.x,y:p.y}))
        if(points.rimA&&points.rimB){
          const [a,b]=[points.rimA,points.rimB].map(p=>({x:1-p.x,y:p.y}))
          line([shaft[1],a,shaft[2],b],'#65ffec',true)
          line([a,b],'#65ffec')
          dot(a,'#65ffec',3);dot(b,'#65ffec',3)
        }
        line(shaft,'#ffda79')
        shaft.forEach((p,i)=>dot(p,i===2?'#fff':'#ffda79',3))
      }
      const start=map({x:1-x-w,y}),end=map({x:1-x,y:y+h})
      c.strokeStyle='#e6b3ff';c.strokeRect(start.x,start.y,end.x-start.x,end.y-start.y)
      c.fillStyle='#e6b3ff';c.fillText(Math.round(confidence*100)+'%',start.x,start.y-4)
    }
    if(this.debug){
      for(const p of frame.landmarks)if(p.visibility>.55)dot({x:1-p.x,y:p.y},'#fff',2)
    }
  }
}
