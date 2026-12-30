export const template = `
<header><div class="brand">${import.meta.env.VITE_LIVE_URL?.includes('shuttlemotion-stage.')?'<strong style="font:700 11px system-ui;color:#ffcf7e">BẢN THỬ</strong>':''}<svg viewBox="0 0 42 42" width="38" height="38" fill="currentColor" aria-hidden="true"><g transform="rotate(38 21 21)"><path d="M6 4h8l4 21h-5zm10 0h10l-3 21h-4zm12 0h8l-7 21h-5zM13 28h16a8 8 0 0 1-16 0"/></g></svg><h1>Shuttle<em>Motion</em></h1></div>
<div class="tools"><span id="source" class="source">Mô phỏng · Bàn phím</span>
<button id="options" aria-controls="settings" hidden>Thiết lập <kbd>Esc</kbd></button></div></header>
<div class="layout">
<section aria-label="Sân tập">
<div id="stage" tabindex="-1" class="stage">
 <div class="sceneTitle"><small id="place">THUNG LŨNG</small><h2 id="title">Rừng mùa xuân</h2><div id="courtLaunch"><button class="primary" id="playNow">Vào sân</button><button id="openCamera">Camera</button></div></div>
 <div class="hud">
<div id="matchHud" hidden><div class="matchMeta"><span id="matchType"></span><span id="race"></span></div>
<div class="competitor" id="homeRow"><i></i><span id="homeLabel">Bạn</span><b id="homePoints">0</b></div>
<div class="competitor" id="awayRow"><i></i><span id="rivalLabel">Đối thủ</span><b id="awayPoints">0</b></div>
<div class="rallyMeta"><span id="serverLabel"></span><span id="rallyLabel"></span></div></div>
<div class="scorePanel" id="practiceHud"><span id="phase">Sân tập</span><strong id="score">0 / 20 lượt</strong><span id="run">Chuỗi 0</span><span id="coach" hidden></span><span id="activeLesson" hidden></span><span id="labCue" role="status" hidden></span><progress id="roundProgress" max="20" value="0" aria-label="Tiến độ bài tập"></progress></div><span id="legend" hidden><i></i> Chỗ đón &nbsp; <b></b> Điểm rơi</span></div>
 <div id="shotNote" hidden></div>
 <div id="feedback" class="feedback" aria-live="polite">Chọn bài tập để bắt đầu</div>
 <div id="mirrorInfo" hidden><b>Gương 3D</b><span id="mirrorState" role="status">Đang mở camera</span><button id="leaveMirror">Rời gương</button><button class="primary" id="mirrorPlay">Vào tập</button></div>
 <div id="metrics" class="metrics" hidden></div>
 <div id="cameraPanel" class="cam setup" hidden><video id="video" muted playsinline></video><canvas id="guide" aria-label="Bốn góc vùng tập"></canvas>
 <span id="airCue" hidden>Bật nhảy</span><div class="cam-tools"><button id="jointToggle" aria-pressed="true" title="Hiện hoặc ẩn điểm khớp">Khớp</button><button id="swapCorner" aria-label="Đổi bên camera" title="Đổi bên camera">⇄</button><button id="zoomCam" aria-label="Đổi kích thước camera" title="Đổi kích thước">⤢</button><button id="stopCamera" aria-label="Tắt camera" title="Tắt camera">×</button></div>
 <div id="setupBanner" hidden><span id="setupNumber"></span><strong id="setupPrompt"></strong><progress id="setupHold" max="1" value="0"></progress></div>
 <div id="rimCue" hidden></div>
 <div id="camCaption" class="cam-caption">Đứng giữa khung</div>
 <div id="courtStrip" aria-label="Vị trí trên sân" hidden><div class="lane"><b id="laneBall"></b><i id="lanePlayer"></i><i id="laneBody"></i></div><div><span>Bạn</span><span>Nhân vật</span><span>Đón cầu</span></div></div></div>
 <div id="celebrate" aria-hidden="true"></div>
 <div id="award" role="status" hidden></div>
 <div id="result" class="result" hidden><article><h2 id="resultHeading">Hoàn thành bài tập</h2><p id="summary"></p><p id="coachSummary" hidden></p><p id="labSummary" hidden></p><p id="skillReport" hidden></p><button id="refineSkill" hidden aria-haspopup="dialog" aria-controls="lab">Tinh chỉnh kỹ năng</button><p id="misses" class="muted"></p><button id="retry" class="primary">Tập lại</button><button id="labResult" aria-haspopup="dialog">HLV cá nhân</button><button id="returnMenu">Về sảnh</button></article></div>
</div>
<div class="helpbar"><p id="help" class="muted">Mũi tên để di chuyển · Space bật nhảy · F tự chọn</p><div class="actions"><button id="centerMe" hidden>Đặt tâm</button><button id="pause" disabled>Tạm dừng</button><button id="restart" disabled>Đặt lại</button></div></div>
</section>
<aside id="settings" aria-label="Thiết lập">
<div class="drawerTop"><div><h2>Thiết lập sân</h2>
<button id="closeSettings" aria-label="Đóng thiết lập" title="Đóng thiết lập (Esc)">×</button></div>
<div class="inputPick" role="group" aria-label="Cách điều khiển">
 <button type="button" id="chooseCamera" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="3"/><path d="m16 10 6-3v10l-6-3z"/></svg>Camera</button>
 <button type="button" id="chooseKeys" aria-pressed="true"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="1" y="5" width="22" height="14" rx="3"/><path d="M5 9h.3M9.5 9h.3M14 9h.3M18.5 9h.3M5 12h.3M9.5 12h.3M14 12h.3M18.5 12h.3M8 15.5h8"/></svg>Bàn phím</button>
</div>
<div class="labRow"><p id="inputHint" role="status">Phòng online chỉ ghép người cùng cách điều khiển.</p><button id="openLab" aria-haspopup="dialog" aria-controls="lab">HLV cá nhân</button></div>
<nav aria-label="Mục thiết lập"><button data-section="duel">Đấu đơn</button><button data-section="venue">Sân &amp; người chơi</button><button data-section="drills">Bài tập</button><button data-section="vision">Căn chỉnh</button></nav></div>
<div class="drawerScroll">
<section id="duel" class="panel">
 <div class="duelTitle"><div><small>SHUTTLEMOTION</small><h2>Thi đấu đơn</h2></div><svg viewBox="0 0 60 40" width="65" fill="none" stroke="currentColor" stroke-width="1.6"><g transform="skewX(-14) translate(10 2)"><rect x="1" y="1" width="44" height="34"/><path d="M23 0v36M9 1v34m28 0V1M1 18h8m28 0h8"/><path stroke="#ffdc91" d="M4 27Q21 4 41 10"/><circle cx="41" cy="10" r="2" fill="#ffdc91"/></g></svg></div>
 <div class="matchLine"><b>Đối thủ máy</b><span id="botStyle">Đổi hướng linh hoạt</span></div>
 <div class="picks" id="botPick"><button data-bot="0" aria-pressed="false">Dễ</button><button data-bot="1" aria-pressed="true">Vừa</button><button data-bot="2" aria-pressed="false">Khó</button><button data-bot="3" aria-pressed="false">Địa ngục</button></div>
 <div class="matchLine"><b>Chạm điểm</b><span>Ai đạt trước sẽ thắng</span></div>
 <div class="picks" id="limitPick"><button data-limit="5" aria-pressed="true">5</button><button data-limit="10">10</button><button data-limit="15">15</button></div>
 <button class="primary" id="vsBot">Đấu với máy <span>→</span></button>
 <button id="openLive"><i></i>Sảnh online <span>Chơi hoặc xem →</span></button>
 <button class="surveyLink">☆ Đánh giá &amp; thống kê</button>
 <details id="online"><summary>Kết nối riêng bằng mã WebRTC</summary>
 <p>Kết nối trực tiếp giữa hai máy. Chỉ chia sẻ mã riêng với người tin cậy. Máy đối phương có thể biết IP của bạn. Đối thủ không nhận hình camera.</p>
 <button id="makeRoom">1 · Tạo mã mời</button>
 <label for="codeIn">Mã nhận từ bạn chơi</label><textarea id="codeIn" rows="2" autocomplete="off" spellcheck="false" placeholder="Dán mã mời hoặc mã trả lời"></textarea>
 <button id="joinRoom">2 · Nhận lời / Xác nhận mã</button>
 <textarea id="codeOut" rows="2" aria-label="Mã gửi cho bạn" readonly hidden></textarea>
 <button id="copyCode" hidden>Sao chép mã</button>
 <p id="roomState" role="status">Chủ phòng chọn mốc điểm rồi tạo mã. Người nhận dán mã và gửi lại mã trả lời để chủ phòng xác nhận.</p>
 </details>
</section>
<section class="panel" id="venue"><h2>Sân đấu</h2><div class="places"><button data-place="0">Rừng núi</button><button data-place="4">Vịnh biển</button></div>
<select id="world" aria-label="Chọn sân"><option value="0">Rừng · Xuân</option><option value="1">Rừng · Hè</option><option value="2">Rừng · Thu</option><option value="3">Rừng · Đông</option><option value="4">Biển · Vịnh xanh</option><option value="5">Nhà thi đấu</option></select>
<div class="switches"><label>Hoàng hôn<input type="checkbox" id="evening"></label>

<label>Trợ đánh<input type="checkbox" id="assist" checked></label></div>
<label>Thời tiết<input id="weather" type="range" min="0" max="1" step=".05" value=".65"></label>
<div class="row" id="events" hidden><button id="fish">Cá nhảy</button><button id="sail">Thuyền</button></div></section>
<section class="panel"><h2>Vận động viên</h2><div id="roster" class="roster"></div>

<p id="mirrorHelp" hidden>Giơ tay, khuỵu gối hoặc xoay vai. Chọn Tập tự do với camera để chơi.</p><label>Xoay nhân vật<input id="rotate" type="range" min="-3.14" max="3.14" step=".02" value="0"></label><details id="motion"><summary>Chuyển động từ video</summary><div>
<label>Kỹ thuật <select id="motionShot"><option value="smash">Đập</option><option value="clear">Phông</option><option value="drop">Bỏ nhỏ</option><option value="drive">Tạt</option><option value="lift">Nâng</option><option value="serve">Giao</option></select></label>
<label>Bộ pháp <select id="stepChoice"><option value="split">Nhún tách chân</option><option value="shuffle">Bước đuổi ngang</option><option value="retreat">Lùi cuối sân</option><option value="lunge">Chùng chân lên lưới</option><option value="recover">Thu chân về giữa</option><option value="scissor">Bật đổi chân đập cầu</option></select></label>
<button id="previewStep">Xem chậm bộ pháp</button>
<p id="motionStatus" role="status"></p>
<button id="previewMotion">Xem chậm cú đánh</button>
<p>Chọn clip một người thấy rõ toàn thân. Dừng ở lúc vợt chạm cầu. Máy chỉ lưu các thông số khớp cho nhân vật và kỹ thuật đã chọn.</p>
<input type="file" accept="video/*" id="motionFile" aria-label="Chọn video kỹ thuật">
<video id="motionVideo" muted controls playsinline hidden></video>
<label>Chạm cầu (giây) <input id="motionTime" type="number" min="0" step="0.001" value="0"></label>
<label>Người trong clip thuận tay trái <input id="motionLeft" type="checkbox"></label>
<div class="row"><button id="learnMotion" disabled>Học từ clip</button><button id="resetMotion" disabled>Khôi phục mẫu</button></div>
</div></details><div id="stats"></div><button id="resetStats">Khôi phục chỉ số</button></section>
<section class="panel" id="drills"><h2>Chọn bài tập</h2><div class="mode"><button class="primary" data-mode="defense">Tập phòng thủ</button><button data-mode="serve">Tập giao cầu</button><button data-mode="practice">Tập tự do</button></div>
<button id="openStudio" aria-haspopup="dialog" aria-controls="lab">Tạo kỹ năng từ camera</button>
<details><summary>Phím đánh cầu và trợ đánh</summary><div>
<p><kbd>Q</kbd> Nâng sâu　<kbd>W</kbd> Tạt　<kbd>E</kbd> Giao</p>
<p><kbd>A</kbd> Đập　<kbd>S</kbd> Phông　<kbd>D</kbd> Bỏ nhỏ / hãm</p>
<p>D bỏ nhỏ nhanh từ trên cao hoặc hãm nhẹ khi cầu thấp. Trước khi vợt chạm cầu, bấm phím khác để đổi cú. Bài tập riêng chỉ nhận phím của bài. Dùng Z X C V B N cho các kỹ năng đã lưu khi tập và đấu máy bằng phím.</p>
<p>Di chuyển bằng mũi tên. Giữ J hoặc L để ngắm trái hoặc phải. F tự chọn cú đánh. Nhấn Space rồi A hoặc F để đập trên cao.</p>
<p>Bật trợ đánh khi đấu đơn để đỡ cú đập sát người nếu bạn chưa ra đòn hoặc nhảy. Đập không ngắm sẽ hướng chéo sân.</p>
</div></details>
<details><summary>Thiết lập bài tập</summary><div>
<label>Kiểu phát cầu <select id="pattern"><option value="alternating">Luân phiên</option><option value="center">Giữa sân</option><option value="random">Ngẫu nhiên</option></select></label>
<label>Nhịp <select id="pace"><option value=".87">Nhẹ</option><option value="1" selected>Vừa</option><option value="1.14">Nhanh</option><option value="1.27">Rất nhanh</option></select></label>
<label>Báo trước <input id="lead" type="range" min=".35" max="1.4" step=".05" value=".7"></label>
<label>Nghỉ giữa lượt <input id="rest" type="range" min=".5" max="3" step=".1" value="1"></label>
<label>Quỹ đạo dự đoán <input id="forecast" type="checkbox" checked></label>
<label>Hiệu ứng đập <select id="smashFx"><option value="1">Điện ảnh</option><option value="0.45">Nhẹ</option><option value="0">Tắt</option></select></label>
<label>Giảm chuyển động <input id="reduced" type="checkbox"></label>
<label>Chất lượng<select id="quality"><option value="1">Nhẹ</option><option value="1.5" selected>Cao</option><option value="2">Tối đa</option></select></label>
<button id="full">Toàn màn hình</button>
<label>Thiên nhiên<input type="range" id="nature" min="0" max="1" step=".05" value=".55"></label>
<label>Thi đấu<input type="range" id="sport" min="0" max="1" step=".05" value=".8"></label>
<label>Âm lượng <input id="volume" type="range" min="0" max="1" step=".05" value=".45"></label>
<label>Chẩn đoán <input id="debug" type="checkbox"></label>
</div></details></section>
<section class="panel" id="vision"><h2>Camera &amp; vùng tập</h2><p>Dọn người, đồ đạc và vật phía trên khỏi vùng tập. Thử tay không trước. Khung chỉ đánh dấu vùng nhìn thấy.</p>
<div class="row"><button id="camera">Bật camera</button><button id="sim" hidden>Dùng bàn phím</button></div><p id="cameraStatus" role="status">Camera đang tắt</p>
<div id="calibration" class="panel cam-controls" hidden>
<div id="autoRacket">Đưa cả tay và vợt vào khung hình</div>
<div class="measure">
 <b>Khoảng cách di chuyển · Toàn sân</b>
 <label>Độ nhạy <input id="stepGain" type="range" min=".5" max="4" value="1" step=".1"><output id="gainValue">1×</output></label>
 <p>Đo vùng sàn trống bằng mét. Kéo bốn góc trắng trùng bốn góc vùng đã đo. Giữ camera cố định, thấy đủ hai chân.</p>
 <div class="row"><label>Rộng <input type="number" min="1" max="12" step=".1" id="floorWidth" value="5.2"></label><label>Sâu <input type="number" min="1" max="12" step=".1" id="floorLength" value="5.3"></label></div>
 <p id="areaAdvice" role="status"></p>
 <div class="row"><button id="scaleOne">Đặt 1×</button><button id="fitArea">Gợi ý độ nhạy</button></div>
</div>
<div class="courtChoice">
<button class="primary" id="guided">Toàn sân · Bắt đầu 6 bước</button>
<p id="setupIntro">Để thấy hai chân. Hoàn tất 6 bước để mở di chuyển trái, phải, tiến và lùi.</p>
<div id="stepsPanel" hidden><ol id="stepList"></ol><b id="checklist" aria-live="polite"></b><p id="stepHint"></p>
<button id="recalibrate">Làm lại từ đầu</button></div>
<button id="cameraPractice">Chơi nhanh · Chỉ di chuyển ngang</button>
<p id="quickHint">Dùng vai để sang hai bên khi chỉ thấy thân trên. Chế độ này không đo khoảng cách theo mét.</p></div>
<label>Điều khiển <select id="poseMode"><option value="live">Bám cơ thể</option><option value="gesture">Chỉ nhận lệnh</option></select></label>
<label>Thiết bị <select id="device" aria-label="Thiết bị camera"></select></label>
<label>Tay cầm vợt <select id="hand"><option value="right">Phải</option><option value="left">Trái</option></select></label>
<label>Hướng người <select id="facing"><option value="auto">Tự nhận</option><option value="front">Đối diện camera</option><option value="back">Quay lưng</option></select></label>
<label>Vị trí <select id="positionMode"><option value="auto">Chân hoặc vai</option><option value="upper">Chỉ thân trên</option></select></label>
<label>Căn toàn sân <input id="floorSetup" type="checkbox"></label>
<label>Tiến và lùi <input id="depth" type="checkbox" disabled></label>
<label>Hỗ trợ nhún rồi bật <input id="impact" type="checkbox" checked></label>
<label>Ẩn hình camera <input id="hideCamera" type="checkbox"></label>
<label>Lưu góc vùng tập trên máy <input id="saveGuide" type="checkbox"></label>
<label>Hỗ trợ cú trên cao <select id="preset"><option value="">Tự nhận</option><option value="smash">Đập</option><option value="clear">Phông</option><option value="drop">Bỏ nhỏ</option></select></label>

</div>
<details><summary>Mô hình vợt</summary><div><p id="racketStatus">Chưa có mô hình vợt</p><output id="racketReadout"></output><p>${import.meta.env.MODE==='demo'?'Bản web dùng vợt ảo. Bạn có thể nạp mô hình riêng.':'Mô hình 5 điểm tự bật khi có camera.'} Góc hiển thị là độ nghiêng đường nối hai mép so với phương ngang trên ảnh. Chỉ nạp tệp nếu muốn đổi mô hình.</p><p>Chọn cùng lúc tệp .onnx và .json hoặc chọn riêng từng tệp. Chỉ nạp mô hình tin cậy.</p><label for="model">Mô hình và thông số</label><input id="model" type="file" multiple accept=".onnx,.json" aria-label="Mô hình ONNX"><label for="manifest" id="manifestLabel">Thông số riêng</label><input id="manifest" type="file" accept=".json" aria-label="Manifest mô hình"><button id="importModel">Nạp mô hình cục bộ</button><p id="pilotInfo" hidden>YOLO Pose thử nghiệm · Hướng vợt 2D. Để thấy cổ tay, vai và hông. Nếu động tác bị bỏ sót, bỏ chọn chế độ có vợt.</p><label>Chỉ tính cú đánh có vợt <input id="equipment" type="checkbox" disabled></label></div></details>
</section>
<section class="panel"><details><summary>Ghi tọa độ động tác</summary><div>
 <label>Động tác <select id="label"><option value="">Chưa gắn nhãn</option><option value="smash">Đập</option><option value="clear">Phông</option><option value="drop">Bỏ nhỏ</option><option value="drive">Tạt</option><option value="lift">Nâng</option><option value="serve">Giao</option><option value="neutral">Di chuyển thường</option></select></label>
 <label>Hướng <select id="direction"><option value="">Chưa rõ</option><option value="left">Trái</option><option value="center">Giữa</option><option value="right">Phải</option></select></label>
 <div class="row"><button id="record">Ghi</button><button id="stopRecord">Dừng ghi</button><button id="erase">Xóa</button></div>
 <div class="row"><button id="json">JSON</button><button id="csv">CSV</button></div>
 <input id="replay" type="file" accept=".json,.csv" aria-label="Mở tệp phát lại"><p id="clipStatus">0 mẫu · Tọa độ khớp lưu trong phiên</p>
</div></details></section>
${import.meta.env.VITE_OPEN_SOURCE==='1'?`<footer class="communityInfo"><span>© 2026 ShuttleMotion</span><a href="./about.html" target="_blank" rel="noopener" aria-label="Giấy phép và mã nguồn (mở thẻ mới)">Giấy phép và mã nguồn</a></footer>`:''}
</div>
<div class="drawerFoot"><button id="exitMatch" hidden>Về sảnh</button><button class="primary" id="quick">Vào sân · Phòng thủ</button><button id="mirror" aria-pressed="false" title="Soi chuyển động bằng webcam">Gương 3D</button></div>
</aside></div>`
