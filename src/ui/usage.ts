import {cloud} from '../net/edge'
type Match={id:string;mode:string;arena:number;goal:number;kind:string;seconds:number;finished:number;best:number;ping:number;route:string}
const el=(id:string)=>document.getElementById(id)!
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')

export function usage(send:(obj:unknown)=>boolean,connect:()=>void){
 const pages=import.meta.env.VITE_PAGES==='1'
 const key=cloud?'sm.research.v1':pages?'sm.pages.v1':'sm.usage.v1'
 const survey=el('survey') as HTMLDialogElement
 const share=el('shareUsage') as HTMLInputElement
 const shortcut=el('shareClub') as HTMLInputElement
 let submitted=''
 const feedback=document.createElement('textarea')
 if(cloud){
  survey.classList.add('research')
  shortcut.parentElement!.lastChild!.textContent='Tự nguyện gửi thống kê về Cloudflare · Mã ngẫu nhiên, thời gian, trận, hiệu năng và tỷ lệ nhận diện. Không gửi hình hay tọa độ.'
  survey.querySelector('p')!.textContent='Nếu đồng ý, game gửi mã trình duyệt ngẫu nhiên, loại thiết bị, thời gian hoạt động, trận đấu, độ trễ, số khung nhận diện cơ thể và vợt, số sao và góp ý tới Cloudflare cho đồ án. Không gửi ảnh, keypoint hay chat vào báo cáo. Bạn có thể tắt bất cứ lúc nào.'
  feedback.maxLength=240;feedback.rows=2;feedback.style.width='100%'
  feedback.placeholder='Góp ý tùy chọn · Tránh ghi thông tin cá nhân'
  feedback.setAttribute('aria-label','Góp ý cho đồ án')
  el('stars').after(feedback)
  const submit=document.createElement('button')
  submit.textContent='Gửi góp ý'
  submit.onclick=()=>{if(!share.checked)note('Hãy chọn đồng ý trước khi gửi.');else {submitted=feedback.value;flush()}}
  feedback.after(submit)
 }else if(pages){
  shortcut.parentElement!.lastChild!.textContent='Lưu thời gian và đánh giá riêng trên trình duyệt này'
  share.parentElement!.lastChild!.textContent='Lưu thống kê trên máy này'
  survey.querySelector('p')!.textContent='Bản GitHub Pages chỉ lưu trên trình duyệt của bạn. Bạn có thể tải tệp và tự chia sẻ với nhóm đồ án.'
  const download=document.createElement('button')
  download.textContent='Tải thống kê cá nhân (CSV)'
  download.onclick=()=>{
   flush()
   const lines=['session,play_seconds,watch_seconds,stars']
   for(const k of Object.keys(localStorage)){
    if(!/^sm\.session\.[a-f0-9]{32}$/.test(k))continue
    const values=localStorage.getItem(k)
    if(values&&/^\d+,\d+,[0-5]$/.test(values))lines.push(k.slice(11)+','+values)
   }
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}))
   a.download='ShuttleMotion.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  survey.append(download)
 }
 let user='',session=token(),play=0,watch=0,rating=0
 try{user=localStorage.getItem(key)||''}catch{/* Private browser */}
 shortcut.checked=share.checked=!!user
 shortcut.onchange=()=>{share.checked=shortcut.checked;share.dispatchEvent(new Event('change'))}
 const note=(s:string)=>el('sentRating').textContent=s
 let online=0,frames=0,tracked=0,racket=0,lag=0,last=performance.now()
 let match:Match|undefined
 function clock(){
  const now=performance.now()
  if(!document.hidden&&share.checked)online+=Math.min(65,(now-last)/1000)
  last=now
 }
 const flush=()=>{
  if(!share.checked||!user)return
  if(cloud){
   clock()
   const sid=session,stars=rating
   const body=JSON.stringify({uid:user,sid,online:Math.floor(Math.max(online,play+watch)),play:Math.floor(play),watch:Math.floor(watch),
    visible:document.hidden?0:1,stars,device:matchMedia('(pointer:coarse)').matches?'mobile':'desktop',
    frames,tracked,racket,lag,feedback:submitted,match:match&&{...match,seconds:Math.floor(match.seconds)}})
   void fetch(cloud+'/stats',{method:'POST',body,keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>{
    if(!r.ok)throw Error()
    if(sid===session&&share.checked){
     if(submitted){note('Đã nhận góp ý. Cảm ơn bạn!');return}
     if(stars)saved(stars)
     else note('Đã gửi thống kê. Bạn có thể tắt bất cứ lúc nào.')
    }
   }).catch(()=>{if(sid===session&&share.checked)note('Chưa gửi được. Game sẽ thử lại khi đang chơi.')})
   return
  }
  if(pages){
   try{
    localStorage.setItem('sm.session.'+session,[Math.floor(play),Math.floor(watch),rating].join(','))
    if(rating)saved(rating)
   }catch{note('Trình duyệt không cho lưu thống kê.')}
   return
  }
  if(!send({kind:'usage',user,session,play:Math.floor(play),watch:Math.floor(watch),rating:rating||null}))connect()
 }
 const saved=(stars:number)=>{if(stars&&rating===stars&&share.checked)note('Đã lưu '+stars+' sao. Cảm ơn bạn!')}
 const stars=el('stars')
 function update(){
  feedback.disabled=!share.checked
  if(cloud)el('duel').querySelector('.surveyLink')!.textContent=share.checked?'✓ Đang góp thống kê · Đánh giá':'☆ Góp thống kê & đánh giá cho đồ án'
  Array.from(stars.children).forEach((item,i)=>{
   const b=item as HTMLButtonElement
   b.disabled=!share.checked
   b.classList.toggle('lit',i<rating)
   b.setAttribute('aria-pressed',String(i+1===rating))
  })
 }
 let pending=0
 for(let n=1;n<=5;n++){
  const b=document.createElement('button')
  b.textContent='★';b.setAttribute('aria-label',n+' sao')
  b.onclick=()=>{
   rating=n;update();note('Đang lưu đánh giá…')
   clearTimeout(pending);pending=window.setTimeout(flush,600)
  }
  stars.append(b)
 }
 share.onchange=()=>{
  shortcut.checked=share.checked
  if(share.checked){
   last=performance.now()
   user=token()
   try{localStorage.setItem(key,user)}catch{/* Use a session-only ID */}
   note('Bạn có thể tắt thống kê bất cứ lúc nào.')
   flush()
  }else{
   try{localStorage.removeItem(key)}catch{/* Session only */}
   match=undefined;submitted=feedback.value='';online=frames=tracked=racket=lag=0
   user='';session=token();play=watch=rating=0
   note('Đã dừng thống kê. Các phiên trước đó vẫn được giữ lại.')
  }
  update()
 }
 const extra=document.createElement('button')
 extra.textContent='☆ Đánh giá';extra.className='surveyLink'
 el('returnMenu').after(extra)
 for(const b of document.querySelectorAll<HTMLButtonElement>('.surveyLink'))b.onclick=()=>survey.showModal()
 el('dismissSurvey').onclick=()=>{flush();survey.close()}
 update();flush()
 window.setInterval(()=>{if(!document.hidden)flush()},cloud?60000:10000)
 if(cloud)window.setInterval(clock,1000)
 document.addEventListener('visibilitychange',()=>{last=performance.now();if(cloud||document.hidden)flush()})
 window.addEventListener('pagehide',flush)
 return {flush,saved,matchId:undefined as string|undefined,route:'local',
  begin(kind:string,mode:string,arena:number,goal:number){
   if(!cloud)return
   this.end()
   if(!share.checked||mode==='replay'||kind==='viewer'||kind==='pvp'&&!this.matchId)return
   match={id:kind==='pvp'?this.matchId!:token(),kind,arena,goal,mode:mode==='camera'?'camera':'keyboard',
    seconds:0,finished:0,best:0,ping:0,route:kind==='pvp'?'relay':'local'}
   this.matchId=undefined
   flush()
  },
  pose(ok:boolean,seen:boolean,ms:number){
   if(!cloud||!share.checked||document.hidden||!Number.isFinite(ms))return
   frames++;if(ok)tracked++;if(seen)racket++
   lag+=Math.max(0,Math.min(3000,Math.round(ms)))
  },
  progress(best:number,ping:number,done:boolean){
   if(!match)return
   match.best=best
   if(match.kind==='pvp'){
    match.ping=Math.max(0,Math.min(5000,Math.round(ping)))
    if(this.route!=='local')match.route=this.route
   }
   if(done){match.finished=1;this.end()}
  },
  end(){if(match){flush();match=undefined}},
  tick(dt:number,viewer:boolean){
  if(!share.checked||document.hidden)return
  if(match)match.seconds+=dt
  if(viewer)watch+=dt
  else play+=dt
 }}
}
