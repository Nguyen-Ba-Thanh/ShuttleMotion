import { clamp } from '../sim/court'
export type Point = { x:number;y:number }
export type Quad = [Point,Point,Point,Point]
export const defaultQuad:Quad=[{x:.16,y:.91},{x:.84,y:.91},{x:.7,y:.54},{x:.3,y:.54}]
export function viewport(width:number,height:number,sourceWidth:number,sourceHeight:number,mirror=true,cover=false) {
  const scale=(cover?Math.max:Math.min)(width/sourceWidth,height/sourceHeight)
  const w=sourceWidth*scale,h=sourceHeight*scale,x=(width-w)/2,y=(height-h)/2
  return {
    draw:(p:Point):Point=>({x:x+(mirror?1-p.x:p.x)*w,y:y+p.y*h}),
    read:(p:Point):Point=>({x:mirror?1-(p.x-x)/w:(p.x-x)/w,y:(p.y-y)/h}),
  }
}
export function homography(quad:Quad) {
  for(let i=0;i<4;i++){
    const [a,b,c]=[quad[i],quad[(i+1)%4],quad[(i+2)%4]]
    if((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>-.012) return
  }
  const dest=[{x:-1,y:1},{x:1,y:1},{x:1,y:0},{x:-1,y:0}]
  const matrix=quad.flatMap(({x,y},i)=>{
    const {x:u,y:v}=dest[i]
    return [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]
  })
  for(let i=0;i<8;i++){
    let best=i
    for(let j=i+1;j<8;j++) if(Math.abs(matrix[j][i])>Math.abs(matrix[best][i]))best=j
    ;[matrix[best],matrix[i]]=[matrix[i],matrix[best]]
    const pivot=matrix[i][i]
    if(Math.abs(pivot)<1e-8)return
    matrix[i]=matrix[i].map(value=>value/pivot)
    for(let j=0;j<8;j++)if(j!==i)matrix[j]=matrix[j].map((value,k)=>value-matrix[j][i]*matrix[i][k])
  }
  const [a,b,c,d,e,f,g,h]=matrix.map(row=>row[8])
  const project=({x,y}:Point):Point=>({x:(a*x+b*y+c)/(g*x+h*y+1),y:(d*x+e*y+f)/(g*x+h*y+1)})
  project.inverse=({x,y}:Point):Point=>{
    const A=a-g*x,B=b-h*x,D=d-g*y,E=e-h*y
    const det=A*E-B*D
    return {x:((x-c)*E-B*(y-f))/det,y:(A*(y-f)-D*(x-c))/det}
  }
  return project
}
export class FootFilter {
  point?:Point
  update(front:Point,back:Point,airborne:boolean) {
    if(airborne) return this.point
    const next={x:(front.x+back.x)/2,y:(front.y+back.y)/2}
    if(!this.point)this.point=next
    else if(Math.hypot(next.x-this.point.x,next.y-this.point.y)>.006) this.point={
      x:clamp(this.point.x+(next.x-this.point.x)*.45,-2,2),
      y:clamp(this.point.y+(next.y-this.point.y)*.45,-1,2),
    }
    return this.point
  }
}
