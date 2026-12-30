import {studioTemplate} from './studioTemplate'
import {labels} from '../coach/analysis'
import {strokes} from '../sim/drill'
import {choices,variants} from '../coach/profile'

const shots=strokes.map(s=>`<option value="${s}">${labels[s]}</option>`).join('')
export const labTemplate=`
<dialog id="lab" aria-labelledby="labTitle">
 <div class="coachTitle">
  <div><span class="kicker">SHUTTLEMOTION / SÂN TẬP</span><h2 id="labTitle">HLV cá nhân</h2></div>
  <button id="closeLab" aria-label="Đóng HLV cá nhân" autofocus>×</button>
 </div>
 <div id="labControls">
  <nav aria-label="HLV cá nhân">
   <button data-lab="plan" aria-pressed="true">Lộ trình</button>
   <button data-lab="review" aria-pressed="false">Soi động tác</button>
   <button data-lab="labModel" aria-pressed="false">Dáng 3D</button>
   <button data-lab="studio" aria-pressed="false">Tạo kỹ năng</button>
   <button data-lab="memory" aria-pressed="false">Hồ sơ</button>
  </nav>
  <span id="labIdentity"></span>
 </div>
 <div class="labBody">
  <div id="labNotice" role="status" hidden></div>
  <div id="plan">
   <div id="welcome">
    <div><b>Biến mỗi đường cầu thành một bài tập</b>
    <p>Chơi bằng phím để mở kỹ năng. Dùng camera để xem lại dáng và cá nhân hóa nhân vật. Chỉ lưu tiến độ và thông số chuyển động trên trình duyệt này.</p></div>
    <button class="primary" id="enableCoach">Bật HLV</button>
   </div>
   <div class="labGrid">
    <section class="labCard">
     <div class="labHeading"><span class="kicker">BÀI TẬP · 6 LƯỢT</span><span id="labInput"></span></div>
     <div class="lessonPick">${strokes.map(s=>`<button data-focus="${s}">${labels[s]}</button>`).join('')}</div>
     <div id="lesson"><h3 id="lessonTitle"></h3><p id="lessonText"></p>
      <label id="dropPick" hidden>Độ cao cầu đến
       <select id="dropFeed"><option value="high">Cao · Bỏ nhỏ</option><option value="low">Thấp · Hãm sát lưới</option><option value="alternate">Xen kẽ cao và thấp</option></select>
      </label></div>
     <div id="learningLine"><span>Dáng cá nhân</span><b id="learned"></b></div>
     <progress id="learnBar" max="3" aria-label="Số mẫu để cá nhân hóa"></progress>
     <p id="learnText"></p>
     <button id="startLesson" class="primary">Tập ngay</button>
     <p id="lessonHelp"></p>
    </section>
    <section class="labCard">
     <div class="labHeading"><span class="kicker">KỸ NĂNG MỞ RỘNG</span><span id="skillCount"></span></div>
     <p>Trả cầu hợp lệ để mở khóa. Trang bị một kỹ năng để dùng khi tập hoặc đấu máy.</p>
     <div class="skillList">${choices.map((id,i)=>{
      const s=variants[id]
      return `<article><div class="labHeading"><h3><span>0${i+1}</span>${s.name}</h3><kbd>${s.key}</kbd></div>
       <p>${s.detail}</p><div class="skillAction"><div><b id="${id}Count"></b><progress id="${id}Bar" max="${s.goal}" aria-label="Mở ${s.name}"></progress></div>
       <button data-skill="${id}">Luyện</button></div></article>`
     }).join('')}</div>
    </section>
   </div>
  </div>
  ${studioTemplate}
  <div id="review" hidden>
   <div class="labButtons" id="shadowControls">
    <label>Tập không cầu <select id="takeShot">${shots}</select></label>
    <button id="startTake">Thử một nhịp</button>
    <span id="takeState" role="status"></span>
   </div>
   <div class="labGrid" id="scopeGrid">
    <section class="labCard playback">
     <div class="labHeading"><span class="kicker">CHUYỂN ĐỘNG 2D</span><span id="reviewTime"></span></div>
     <canvas id="motionScope" width="864" height="566" role="img" aria-label="Vai, khuỷu, cổ tay và đường vung đã chuẩn hóa"></canvas>
     <div class="labTransport">
      <button id="playTrace">Phát chậm</button>
      <input type="range" min="0" max="1" value="0" id="traceTime" aria-label="Thời điểm trong động tác">
      <button id="atStrike">Mốc vung</button>
     </div>
     <label id="compareLabel"><input id="traceCompare" type="checkbox" checked> Nét vàng hiện mẫu ổn định cùng kỹ thuật</label>
     <p>Quy về tay phải để so sánh. Mốc 0 là lúc nhận diện cú vung, có thể lệch thời điểm chạm cầu.</p>
    </section>
    <section class="labCard">
     <span class="kicker">NHẬN XÉT TỪ ĐIỂM KHỚP</span>
     <select id="chooseTrace" aria-label="Chọn cú đánh"></select>
     <div id="traceHint" role="status"><h3 id="traceTitle"></h3><p id="traceAdvice"></p></div>
     <p id="traceDetail"></p>
     <div class="labButtons"><button id="retryMotion">Luyện cú này</button><button id="buildFromTrace" hidden>Tạo kỹ năng</button><button id="shareTrace">Xuất mẫu</button></div>
     <p>Chỉ chia sẻ khi có sự đồng ý. Mẫu chứa chuyển động thân trên, không có ảnh hay âm thanh.</p>
    </section>
   </div>
   <details id="reviewVideo"><summary>Phân tích video trên máy · MP4 / WebM</summary>
    <p>Chọn video đã được người tập đồng ý. Dùng đoạn rõ vai và tay vợt của một người. Tạm dừng ở nhịp đánh, cách mỗi đầu clip ít nhất 0,4 giây. Video không được gửi đi hoặc lưu trong hồ sơ.</p>
    <input type="file" accept="video/mp4,video/webm" id="clipVideoFile" aria-label="Chọn video để phân tích">
    <div id="clipWindow" hidden>
     <video id="labVideo" hidden muted playsinline controls preload="auto"></video>
     <span id="clipBox" hidden></span>
    </div>
    <div id="clipFocus" hidden>
     <label>Vùng người tập
      <select id="clipZoom"><option value="1">Cả khung</option><option value="1.6">Phóng 1,6×</option><option value="2">Phóng 2×</option><option value="2.6">Phóng 2,6×</option><option value="3.4">Phóng 3,4×</option></select>
     </label>
     <button id="nearSide">Nửa sân gần</button>
     <label>Ngang<input type="range" min="0" max="100" value="50" id="clipX"></label>
     <label>Dọc<input type="range" min="0" max="100" value="50" id="clipY"></label>
    </div>
    <div class="labButtons">
     <label>Kỹ thuật <select id="clipType">${shots}</select></label>
     <label>Thuận tay trái <input id="clipLeft" type="checkbox"></label>
     <label>Quay lưng <input id="clipBack" type="checkbox"></label>
     <label>Thử lại gần vai nếu thiếu điểm <input id="autoClip" type="checkbox" checked></label>
    </div>
    <div class="labButtons">
     <button id="clipAnalyse" disabled>Phân tích nhịp này</button>
     <button id="clipRemove" hidden>Bỏ video</button>
     <span id="clipFeedback" role="status"></span>
    </div>
   </details>
   <details id="reviewFile"><summary>Xem động tác của bạn tập · JSON / CSV</summary>
    <p>Đọc cục bộ mẫu HLV hoặc bản ghi điểm khớp ShuttleMotion, tối đa 8 MB. Tệp ngoài không làm thay đổi hồ sơ.</p>
    <div class="labButtons">
     <label>Cú đánh <select id="reviewShot">${shots}</select></label>
     <label>Mốc vung (giây) <input id="reviewAt" type="number" min="0" step="0.01" placeholder="Tự tìm"></label>
    </div>
    <p>Hai tùy chọn trên áp dụng cho bản ghi gốc. Mẫu HLV có sẵn mốc vung và tên cú đánh.</p>
    <input id="reviewUpload" type="file" accept=".csv,.json" aria-label="Tệp động tác"><button id="readReview">Phân tích tệp</button>
    <span id="reviewError" role="alert"></span>
   </details>
  </div>
  <section id="labModel" hidden>
   <div class="labButtons">
    <label>Kỹ thuật <select id="modelShot">${shots}</select></label>
    <label id="previewVariant"><input type="checkbox" id="modelExtra" checked> <span id="previewExtra"></span></label>
    <label>Góc nhìn <input type="range" id="spinModel" min="-180" max="180" value="35"></label>
   </div>
   <div class="modelFrame">
    <div class="modelLabels"><b>Dáng gốc</b><b id="modelName"></b></div>
    <canvas id="modelCanvas" width="1080" height="540" role="img" aria-label="Hai nhân vật đồng bộ trước và sau khi áp dụng dáng mới"></canvas>
   </div>
   <div class="labTransport">
    <button id="playModel">Phát chậm</button>
    <input type="range" id="modelPhase" aria-label="Pha đánh" min="-490" max="490" value="210" step="5">
    <button id="modelImpact">Chạm cầu</button>
   </div>
   <div class="labHeading"><b id="modelTime"></b><button id="backStudio" hidden>Về kỹ năng</button><button id="modelTrain">Tập cú này</button></div>
   <p id="modelStatus" role="status"></p>
  </section>
  <div id="memory" hidden>
   <div class="labGrid">
    <section class="labCard">
     <span class="kicker">TRÊN THIẾT BỊ NÀY</span>
     <label>Bật HLV cá nhân<input type="checkbox" id="coachOn"></label>
     <label>Người tập<select id="labSlot"><option value="0">Người 1</option><option value="1">Người 2</option><option value="2">Người 3</option></select></label>
     <label>Dùng dáng đã học<input id="applyStyle" type="checkbox"></label>
     <p>Đổi tay cầm vợt ở Căn chỉnh để dùng hồ sơ của tay kia. Dáng đã học chỉ tác động đến vai, khuỷu và tay giữ thăng bằng ngoài nhịp chạm cầu.</p>
     <p>HLV lưu bộ đếm, tối đa 9 bộ thông số mỗi cú và 6 kỹ năng riêng cho mỗi tay. 12 lượt xem gần nhất chỉ ở bộ nhớ tạm, được xóa khi đổi hồ sơ, tắt HLV hoặc tải lại trang.</p>
     <div class="labButtons"><button id="clearSlot">Xóa hồ sơ này</button><button id="clearAll">Xóa mọi hồ sơ</button></div>
     <div id="confirmClear" hidden><p id="clearMessage"></p><button id="cancelClear">Hủy</button> <button id="doClear">Xác nhận xóa</button></div>
    </section>
    <section class="labCard">
     <span class="kicker">TIẾN BỘ THEO KỸ THUẬT</span>
     <div id="labStats"></div>
     <p id="labTrend"></p>
     <p id="nextText"></p>
     <div class="labButtons"><button id="nextLesson" hidden></button><button id="exportLab">Tải thống kê CSV</button></div>
     <p>Hợp lệ tính theo đường cầu trong game. Ổn định tính trên lượt camera đủ dữ liệu, kể cả đánh hụt. Đây là gợi ý từ góc nhìn 2D.</p>
    </section>
   </div>
  </div>
 </div>
</dialog>`
