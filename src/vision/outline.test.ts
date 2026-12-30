import {expect,test} from 'vitest'
import {findOutline} from './outline'
test('image evidence requires a rim, rejects a rod alone and follows a rotated racket',()=>{
 for(const angle of [-1.3,-.6,.46,1.54]){
  const data=new Uint8Array(224**2).fill(180)
  for(let i=0;i<2;i++){
   data.forEach((_,j)=>{
    const dx=j%224-112,dy=Math.floor(j/224)-112
    const a=dx*Math.cos(angle)+dy*Math.sin(angle),b=dy*Math.cos(angle)-dx*Math.sin(angle)
    if(a>=0&&a<=43&&Math.abs(b)<1.3||i&&Math.abs(Math.hypot((a-60)/19,b/14)-1)<.086)data[j]=20
   })
   const detected=findOutline(data,224,112,112,94,angle+.28)
   if(!i)expect(detected).toBeUndefined()
   else{
    expect(detected?.points?.rimA).toBeDefined()
    expect(detected!.points!.tip.x).toBeCloseTo(.5+79*Math.cos(angle)/224,1)
   }
  }
 }
})
