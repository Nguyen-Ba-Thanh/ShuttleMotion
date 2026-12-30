export const liveTemplate=`
<dialog id="club" aria-labelledby="clubTitle">
 <div class="clubTop"><div><small>SHUTTLEMOTION &nbsp; / &nbsp; TRỰC TUYẾN</small><h2 id="clubTitle">Sảnh thi đấu</h2></div><button id="dismissClub" aria-label="Đóng sảnh">×</button></div>
 <div class="clubMode"><span id="clubMode"></span><button id="switchMode"></button></div>
 <div id="findCourts">
  <div id="myCourt"><div><small>SÂN CỦA BẠN</small><strong id="courtName"></strong></div><button class="primary" id="createCourt">+ Tạo phòng</button></div>
  <div class="searchCourt"><input type="text" id="roomNumber" maxlength="6" inputmode="numeric" placeholder="Mã phòng 6 số" aria-label="Mã phòng 6 số"><button id="enterCourt">Vào chơi</button><button id="watchCourt">Xem</button></div>
  <button id="randomCourt">⇄ &nbsp; Vào phòng ngẫu nhiên</button>
  <div class="clubTop"><b>Sân đang mở</b><button id="refreshRooms" aria-label="Cập nhật danh sách">↻ Làm mới</button></div>
  <div id="courtList"></div>
 </div>
 <div id="waitingCourt" hidden><small>MÃ PHÒNG</small><strong id="inviteNumber"></strong><p>Chờ đối thủ vào sân. Gửi liên kết hoặc mã cho bạn bè.</p><button id="copyLink" class="primary">Sao chép link mời</button> <button id="copyNumber">Chép mã</button> <button id="cancelCourt">Hủy</button></div>
 <p role="status" id="clubStatus"></p>
 <label class="optStats"><input type="checkbox" id="shareClub">Góp dữ liệu cho đồ án · Mã trình duyệt ngẫu nhiên, số phiên, thời gian chơi và xem</label>
 <p class="clubNote">Phòng công khai · 2 tay vợt và tối đa 12 khán giả. Camera chỉ xử lý trên máy bạn.</p>
</dialog>
<div id="social" hidden>
 <div class="clubTop"><button id="toggleChat" aria-expanded="false" aria-controls="chatPane"><i></i><span id="liveCode"></span><span id="audience"></span> <span id="chatToggleText">Chat</span></button><button id="leaveLive">Rời sân</button></div>
 <div id="chatPane" hidden>
  <div class="clubTop"><button id="watchLink">Mời bạn xem</button><small id="ping"></small></div>
  <div id="messages" role="log" aria-label="Bình luận trong phòng"></div>
  <div id="emotes"><button>👏</button><button>🔥</button><button>❤️</button><button>😮</button><button>🏸</button></div>
  <form id="comment"><input id="message" placeholder="Bình luận…" aria-label="Bình luận" autocomplete="off" maxlength="160" required><button>Gửi</button></form>
 </div>
 <div id="chatToast" hidden></div>
</div>
<dialog id="survey" aria-labelledby="surveyTitle">
 <div class="clubTop"><h2 id="surveyTitle">Góp ý cho đồ án</h2><button id="dismissSurvey" aria-label="Đóng đánh giá">×</button></div>
 <p>Nếu bạn đồng ý, trò chơi lưu mã trình duyệt ngẫu nhiên, số phiên, thời gian chơi, thời gian xem và số sao. Không lưu tin nhắn hay hình ảnh camera trong báo cáo.</p>
 <label><input type="checkbox" id="shareUsage">Đồng ý gửi thống kê từ bây giờ</label>
 <p>Bạn thấy trải nghiệm hôm nay thế nào?</p>
 <div id="stars" aria-label="Đánh giá từ một đến năm sao"></div>
 <p id="sentRating" role="status"></p>
</dialog>`
