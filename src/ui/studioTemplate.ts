import {keys,kinds,names} from '../coach/technique'

function range(id:string,title:string,lo:number,hi:number,step:number){
 return `<label class="skillRange"><span>${title}<output id="${id}Value" for="${id}"></output></span>
 <input type="range" id="${id}" min="${lo}" max="${hi}" step="${step}"></label>`
}
export const studioTemplate=`
<section id="studio" hidden>
 <div id="studioConsent" class="labCard">
  <h3>Từ cú vung thật đến một phím tắt</h3>
  <p>Tạo tối đa sáu kỹ năng cho từng người và tay thuận. Bật HLV để lưu trên trình duyệt này. Khi bạn bấm lưu, game giữ 13 mốc điều khiển dáng và thông số đường cầu. Video không được lưu.</p>
  <button id="enableStudio" class="primary">Bật HLV để tạo kỹ năng</button>
 </div>
 <div id="studioEditor">
  <div class="builderBar">
   <label>Tên kỹ năng<input id="skillName" placeholder="Ví dụ, Gió ngang" maxlength="28" autocomplete="off"></label>
   <label>Động tác gốc<select id="skillKind">${kinds.map(k=>`<option value="${k}">${names[k]}</option>`).join('')}</select></label>
   <label>Phím<select id="skillKey">${keys.map(k=>`<option>${k}</option>`).join('')}</select></label>
   <button id="newSkill">Tạo mới</button>
  </div>
  <div class="builderGrid">
   <section class="labCard" id="movePanel">
    <div class="labHeading"><span class="kicker">01 · ĐỘNG TÁC</span><span id="moveBadge">Chưa có mẫu</span></div>
    <div id="moveDisplay">
     <canvas width="864" height="566" id="moveCanvas" role="img" aria-label="Điểm khớp tay vợt lúc ghi động tác"></canvas>
     <div id="moveEmpty"><svg viewBox="0 0 220 148" fill="none" aria-hidden="true">
      <g stroke="#a6c1cc" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M126 69L78 80 55 106 36 84M78 80l34 53 14-64"/></g>
      <g stroke="#7ef0ce" stroke-width="5" stroke-linecap="round"><path d="M126 69l33 13 21-10" opacity=".22"/><path d="M126 69l35-8 11-26" opacity=".45"/><path d="M126 69l22-27-21-24"/></g>
      <path d="M180 72Q171 8 125 18Q91 24 77 59" stroke="#ffda8a" stroke-dasharray="3 5" stroke-width="2"/>
      <circle cx="126" cy="69" r="6" fill="#7ef0ce"/><circle cx="148" cy="42" r="6" fill="#7ef0ce"/><circle cx="127" cy="18" r="7" fill="#ffda8a"/>
     </svg><span>Minh họa đường vung</span></div>
    </div>
    <p id="captureMessage" role="status"></p>
    <div class="moveActions">
     <button id="captureMove">Ghi bằng camera</button>
     <button id="showMove" disabled>Xem 3D</button>
    </div>
    <label id="shiftControl" hidden>Mốc vung <output id="shiftLabel"></output>
     <input id="skillShift" type="range" min="-120" max="120" step="10" value="0">
    </label>
    <details id="skillImport">
     <summary>Dùng tệp điểm khớp của tôi</summary>
     <p>Chọn JSON từ “Xuất mẫu” trong Soi động tác. Chỉ dùng mẫu bạn có quyền sử dụng.</p>
     <input id="skillUpload" type="file" accept="application/json,.json" aria-label="Tệp mẫu động tác">
    </details>
   </section>
   <section class="labCard" id="flightPanel">
    <div class="labHeading"><span class="kicker">02 · ĐƯỜNG CẦU</span><button id="defaultFlight">Đặt lại</button></div>
    <div class="charts">
     <div><div class="plotTitle">Điểm rơi · Chạm để chọn</div>
      <svg id="flightMap" viewBox="0 0 200 220" aria-label="Nửa sân của đối phương. Chỉnh điểm rơi bằng hai thanh trượt bên dưới" role="img">
       <rect x="23" y="10" width="154" height="200" rx="1" fill="#135453" stroke="#94cebd" stroke-width="2"/>
       <path d="M23 151H177 M100 10V151" stroke="#94cebd" stroke-width="1.5"/>
       <path d="M23 32H177" stroke="#b8ebd7" stroke-dasharray="3 5" opacity=".44"/>
       <path d="M13 210H187" stroke="#f1f7e1" stroke-width="4"/>
       <path id="planLine" stroke="#ffdc8b" stroke-width="2" stroke-dasharray="4 4" fill="none"/>
       <g id="planPoint"><circle r="14" fill="#ffda8a" opacity=".22"/><circle r="7" fill="#ffda8a" stroke="#17282c" stroke-width="2"/></g>
      </svg>
     </div>
     <div><div class="plotTitle">Quỹ đạo · Nhìn ngang</div>
      <svg id="flightChart" viewBox="0 0 284 176" role="img" aria-label="Độ cao đường cầu so với lưới">
       <path d="M8 153H276M8 94H276M8 35H276" stroke="#a6c6d5" opacity=".19" stroke-dasharray="4 4"/>
       <path d="M8 153H276" stroke="#7fa7ae" stroke-width="2"/>
       <path d="M142 153V125.568" stroke="#ecf7ee" stroke-width="2"/>
       <text x="8" y="171">Bạn</text><text x="142" y="171" text-anchor="middle">Lưới</text><text x="276" y="171" text-anchor="end">Cuối sân</text>
       <path id="sideLine" fill="none" stroke="#78ebca" stroke-width="3" stroke-linecap="round"/>
       <circle id="sideStart" r="4" fill="#78ebca"/><circle id="sideEnd" r="5" fill="#ffda8a"/>
      </svg>
      <div id="flightReadout"></div>
     </div>
    </div>
    <div class="sliders">${range('skillX','Hướng',-2.35,2.35,.05)}${range('skillDepth','Sâu',.5,6.45,.05)}${range('skillLoft','Độ bổng',0,100,1)}${range('skillSpeed','Tốc độ',80,120,1)}</div>
    <p id="flightNote"></p>
   </section>
  </div>
  <div id="studioSave"><span id="skillStatus" role="status"></span>
   <button id="saveSkill" class="primary">Lưu kỹ năng</button>
   <button id="trySkill" disabled>Tập bằng phím</button>
  </div>
  <div id="skillShelf"><div class="labHeading"><h3>Phím của bạn</h3><span id="skillCountLocal"></span></div>
   <p>Chỉ dùng khi tập và đấu máy bằng bàn phím. Tắt HLV để tạm ngưng. Xóa hồ sơ sẽ xóa cả kỹ năng. Dữ liệu lưu trên thiết bị này.</p>
   <div id="skillList"></div>
   <div id="removeBox" hidden><span id="removeText"></span><button id="undoRemove">Hủy</button><button id="confirmRemove">Xóa kỹ năng</button></div>
  </div>
 </div>
</section>`
