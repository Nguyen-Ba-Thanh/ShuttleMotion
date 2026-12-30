// Lateral return to the calibrated middle. Ignore stationary strokes and broken tracks.
export class Recovery {
 private pending?:{from:number;last:number;entered?:number}
 private sum=0
 latest?:number
 count=0
 get mean(){return this.count?Math.round(this.sum/this.count):undefined}
 get waiting(){return !!this.pending}
 cancel(){this.pending=undefined}
 start(ms:number,x:number){
  this.latest=undefined
  this.pending=Math.abs(x)>.32?{from:ms,last:ms}:undefined
 }
 sample(ms:number,x:number){
  const p=this.pending
  if(!p||ms<=p.last)return
  if(ms-p.last>320||ms-p.from>2800||!Number.isFinite(x))return this.cancel()
  p.last=ms
  if(Math.abs(x)>.24){p.entered=undefined;return}
  p.entered??=ms
  if(ms-p.entered<140)return
  this.latest=Math.round(p.entered-p.from)
  this.sum+=this.latest
  this.count++
  this.cancel()
 }
}
