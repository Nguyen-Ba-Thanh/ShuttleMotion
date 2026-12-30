import {mkdirSync,writeFileSync} from 'node:fs'
import {openStats,summary} from './stats.mjs'
const {db}=openStats()
const data=summary(db)
db.close()
const {total:t,days,distribution}=data
const folder='artifacts/reports'
mkdirSync(folder,{recursive:true})
const columns=['day','users','sessions','players','viewers','play','watch','ratings','stars']
const labels=['Ngày','Trình duyệt','Phiên','Người chơi','Người xem','Chơi (giây)','Xem (giây)','Lượt đánh giá','Sao TB']
const csv=[labels,...days.map(d=>columns.map(c=>d[c]))].map(row=>row.join(',')).join('\r\n')
const peak=Math.max(1,...days.map(d=>d.users))
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ShuttleMotion · Báo cáo</title><style>body{background:#081922;color:#edf8f6;font:16px system-ui;margin:5vw}h1,b{color:#ffda92}article{display:flex;flex-wrap:wrap;gap:12px}section{background:#143340;padding:20px;border-radius:16px;flex:1}b{display:block;font-size:26px}table{width:100%;text-align:right;white-space:nowrap;border-collapse:collapse}td,th{padding:12px;border-bottom:1px solid #29505b}p,th{color:#aed0d4}i{display:inline-block;height:10px;background:#65dfbc;margin-right:8px;border-radius:6px}div{overflow:auto}</style>
<h1>ShuttleMotion · Hoạt động trên sân</h1><p>Xuất lúc ${new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})} (UTC+7) · Chỉ tính phiên đồng ý thống kê. Mỗi mã trình duyệt là một người dùng ước tính. Phiên tính theo lần mở trang và ngày bắt đầu.</p>
<article>${[['Trình duyệt',t.users],['Phiên',t.sessions],['Phút chơi',(t.play/60).toFixed(1)],['Phút xem',(t.watch/60).toFixed(1)],['Sao trung bình',t.stars??'—']].map(([k,v])=>'<section>'+k+'<b>'+v+'</b></section>').join('')}</article>
<h2>Đánh giá · ${t.ratings} lượt</h2>
${[5,4,3,2,1].map(i=>{const n=distribution.find(r=>r.rating===i)?.votes||0;return '<p>'+i+' ★ &nbsp; <i style="width:'+70*n/Math.max(1,t.ratings)+'%"></i>'+n+'</p>'}).join('')}
<h2>Hoạt động theo ngày</h2><div><table><tr>${labels.map(s=>'<th>'+s+'</th>').join('')}</tr>${days.map(d=>'<tr>'+columns.map(k=>'<td>'+(k==='users'?'<i style="width:'+80*d.users/peak+'px"></i>':'')+(d[k]??'—')+'</td>').join('')+'</tr>').join('')}</table></div></html>`
for(const [ext,content] of Object.entries({html,json:JSON.stringify(data,null,2),csv:'\ufeff'+csv}))writeFileSync(folder+'/usage.'+ext,content)
console.log(folder+'/usage.html',t)
