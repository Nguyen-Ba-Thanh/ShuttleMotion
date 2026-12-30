import {clamp} from '../sim/court'
import type {Point} from './mapping'

export const steps=['Giữa','Trái','Phải','Tiến','Lùi','Vung tay']
export class CourtSetup{
 private marks:Point[]=[]
 private hold?:Point
 private since=0
 private last=-Infinity
 private count=0
 private raised=false
 private left=false
 private right=false
 private centered=false
 private direction=1
 progress=0
 get step(){return this.marks.length}
 get ready(){return this.step===6}
 get target(){
  const p=this.marks[0]??{x:0,y:.52}
  const dx=this.step===1?-.42:this.step===2?.42:0
  const dy=this.step===3?.18:this.step===4?-.18:0
  return this.ready?undefined:{x:p.x+dx,y:p.y+dy*this.direction}
 }
 get instruction(){
  return ['Đứng giữa khung','Bước sang trái','Bước sang phải','Bước lên phía lưới','Lùi về cuối sân',
   !this.centered?'Trở về giữa sân':!this.raised?'Giơ tay cầm vợt lên':!this.left?'Vung tay về trái':'Vung tay về phải','Sẵn sàng'][this.step]
 }
 get hint(){
  const near=this.direction===1?'lại gần camera':'ra xa camera'
  const far=this.direction===1?'ra xa camera':'lại gần camera'
  return ['Đặt vòng xanh giữa hai bàn chân. Kéo bốn góc trắng để chỉnh sàn.',
   'Bước vừa tầm sang trái rồi đứng yên.','Bước qua giữa, sang phải rồi dừng.',
   'Về trục giữa, bước '+near+' rồi dừng.','Qua tâm sân, bước '+far+' rồi dừng.',
   !this.centered?'Đứng lại đúng mốc đầu tiên.':!this.raised?'Nâng cổ tay thuận cao hơn vai.':'Vung ngang qua trước ngực. Thử tay không.',
   'Đã mở trái, phải, tiến và lùi. Chọn Vào sân để chơi.'][this.step]
 }
 interrupt(){this.hold=undefined;this.progress=0;this.count=0}
 sample(t:number,p:Point,back:boolean,raised:boolean,swing:number){
  if(this.ready||!Number.isFinite(p.x+p.y)||t<=this.last)return
  if(t-this.last>280)this.interrupt()
  this.last=t
  if(!this.step)this.direction=back?-1:1
  const c=this.marks[0]??{x:0,y:.52}
  const dx=p.x-c.x,dz=(p.y-c.y)*this.direction
  const pass=[Math.abs(dx)<.34&&Math.abs(dz)<.31,dx<-.24&&Math.abs(dz)<.22,
    dx>.24&&Math.abs(dz)<.22,Math.abs(dx)<.36&&dz>.095,Math.abs(dx)<.36&&dz<-.095,
    Math.abs(dx)<.25&&Math.abs(dz)<.09][this.step]
  if(!pass){this.interrupt();this.centered=false;return}
  if(this.step===5){
   this.centered=true
   if(!this.raised)this.raised=raised
   else if(swing<0)this.left=true
   else if(swing>0)this.right=true
   this.progress=(+this.raised + +this.left + +this.right)/3
   if(this.raised&&this.left&&this.right)this.marks.push(p)
   return
  }
  if(!this.hold||Math.abs(p.x-this.hold.x)>.085||Math.abs(p.y-this.hold.y)>.055){
   this.hold={...p};this.since=t;this.count=0
  }
  this.progress=Math.min(1,(t-this.since)/220,++this.count/3)
  if(this.progress===1){this.marks.push({...p});this.interrupt()}
 }
 map(p:Point,gain:number,area?:{width:number;length:number}){
  if(!this.ready)return {x:0,z:3.65}
  const [center,left,right,front,back]=this.marks
  const dx=p.x-center.x,dz=(p.y-center.y)*this.direction
  if(area){
   // A homography maps width to [-1,1] and length to [0,1].
   // The six steps validate direction. They are not a ruler.
   const metres=(d:number)=>Math.abs(d)<.028?0:d*gain
   return {x:clamp(metres(dx*area.width/2),-2.55,2.55),
    z:clamp(3.65-metres(dz*area.length),1,6.2)}
  }
  const scale=(d:number,span:number,dead:number)=>{
   const a=Math.max(0,Math.abs(d)-dead)
   return clamp(Math.sign(d)*a*gain/(Math.abs(span)-dead),-1,1)
  }
  return {x:scale(dx,(dx<0?left:right).x-center.x,.04)*2.52||0,
    z:3.65-scale(dz,(dz>0?front:back).y-center.y,.032)*2.17}
 }
}

