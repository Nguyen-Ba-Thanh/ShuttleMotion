export type PlayMode='camera'|'keyboard'
export const modeLabel=(mode:PlayMode)=>mode==='camera'?'Camera':'Bàn phím'
export const modeRequired=(mode:PlayMode)=>'Phòng chỉ dùng '+modeLabel(mode)+'. Chọn '+modeLabel(mode)+' trong Thiết lập sân.'
export type Listing={mode:PlayMode;code:string;world:number;limit:number;playing:boolean;count:number;score:number[]}
export function listing(data:unknown):data is Listing{
 const r=data as Listing
 return !!r&&(r.mode==='camera'||r.mode==='keyboard')&&typeof r.code==='string'&&/^\d{6}$/.test(r.code)&&Number.isInteger(r.world)&&r.world>=0&&r.world<=5&&
  typeof r.playing==='boolean'&&Number.isInteger(r.count)&&r.count>=0&&r.count<=12&&[5,10,15].includes(r.limit)&&
  Array.isArray(r.score)&&r.score.length===2&&r.score.every(s=>Number.isInteger(s)&&s>=0&&s<=r.limit)
}
export function openCourt(rows:Listing[],own:string,mode:PlayMode){
 const waiting=rows.filter(r=>r.mode===mode&&!r.playing&&r.code!==own)
 return waiting[Math.floor(Math.random()*waiting.length)]
}
