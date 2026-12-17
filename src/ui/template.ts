export const template = `
<header><div class="brand"><span class="logo" aria-hidden="true"><i></i><i></i><i></i></span><div><h1>ShuttleMotion</h1></div></div><span id="source" class="source">Mô phỏng · Bàn phím</span></header>
<button id="options" hidden>Thiết lập</button>
<div class="layout">
<section aria-label="Sân tập">
<div id="stage" class="stage">
 <div class="sceneTitle"><small id="place">THUNG LŨNG</small><h2 id="title">Rừng mùa xuân</h2></div>
 <div class="hud"><span id="phase"><strong>Sân tập</strong></span><span id="legend" hidden><i></i> Chỗ đón &nbsp; <b></b> Điểm rơi</span><span id="score">0 / 20 lượt</span></div>
 <div id="feedback" class="feedback" aria-live="polite">Chọn bài tập để bắt đầu</div>
 <div id="metrics" class="metrics" hidden></div>
 <div id="cameraPanel" class="cam setup" hidden><video id="video" muted playsinline></video><canvas id="guide" aria-label="Bốn góc vùng tập"></canvas><div id="camCaption" class="cam-caption">Đứng giữa khung</div></div>
 <div id="result" class="result" hidden><article><h2>Hoàn thành bài tập</h2><p id="summary"></p><p id="misses" class="muted"></p><button id="retry" class="primary">Tập lại</button></article></div>
</div>
<div class="helpbar"><p id="help" class="muted">Mũi tên để di chuyển · Space bật nhảy · 1–6 đánh cầu</p><div class="actions"><button id="pause" disabled>Tạm dừng</button><button id="restart" disabled>Đặt lại</button></div></div>
</section>
<aside aria-label="Thiết lập">
<section class="panel"><h2>Sân đấu</h2><div class="places"><button data-place="0">Rừng núi</button><button data-place="4">Vịnh biển</button></div>
<select id="world" aria-label="Chọn sân"><option value="0">Rừng · Xuân</option><option value="1">Rừng · Hè</option><option value="2">Rừng · Thu</option><option value="3">Rừng · Đông</option><option value="4">Biển · Vịnh xanh</option><option value="5">Nhà thi đấu</option></select>
<div class="switches"><label>Hoàng hôn<input type="checkbox" id="evening"></label>

<label>Trợ đánh<input type="checkbox" id="assist" checked></label></div>
<label>Thời tiết<input id="weather" type="range" min="0" max="1" step=".05" value=".65"></label>
<div class="row" id="events" hidden><button id="fish">Cá nhảy</button><button id="sail">Thuyền</button></div></section>
<section class="panel"><h2>Vận động viên</h2><div id="roster" class="roster"></div>
<button class="primary" id="quick">Vào sân · Phòng thủ</button><label>Xoay nhân vật<input id="rotate" type="range" min="-3.14" max="3.14" step=".02" value="0"></label><details id="motion"><summary>Chuyển động từ video</summary><div>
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
<section class="panel"><h2>Chọn bài tập khác</h2><div class="mode"><button class="primary" data-mode="defense">Tập phòng thủ</button><button data-mode="serve">Tập giao cầu</button><button data-mode="practice">Tập tự do</button></div>
<details><summary>Thiết lập bài tập</summary><div>
<label>Kiểu phát cầu <select id="pattern"><option value="alternating">Luân phiên</option><option value="center">Giữa sân</option><option value="random">Ngẫu nhiên</option></select></label>
<label>Nhịp <select id="pace"><option value=".87">Nhẹ</option><option value="1" selected>Vừa</option><option value="1.14">Nhanh</option></select></label>
<label>Báo trước <input id="lead" type="range" min=".35" max="1.4" step=".05" value=".7"></label>
<label>Nghỉ giữa lượt <input id="rest" type="range" min=".5" max="3" step=".1" value="1"></label>
<label>Quỹ đạo dự đoán <input id="forecast" type="checkbox" checked></label>
<label>Giảm chuyển động <input id="reduced" type="checkbox"></label>
<label>Chất lượng<select id="quality"><option value="1">Nhẹ</option><option value="1.5" selected>Cao</option><option value="2">Tối đa</option></select></label>
<button id="full">Toàn màn hình</button>
<label>Thiên nhiên<input type="range" id="nature" min="0" max="1" step=".05" value=".55"></label>
<label>Thi đấu<input type="range" id="sport" min="0" max="1" step=".05" value=".8"></label>
<label>Âm lượng <input id="volume" type="range" min="0" max="1" step=".05" value=".45"></label>
<label>Chẩn đoán <input id="debug" type="checkbox"></label>
</div></details></section>
<section class="panel"><h2>Camera &amp; vùng tập</h2><p>Dọn người, đồ đạc và vật phía trên khỏi vùng tập. Thử tay không trước. Khung chỉ đánh dấu vùng nhìn thấy.</p>
<div class="row"><button id="camera">Bật camera</button><button id="sim" hidden>Dùng bàn phím</button></div><p id="cameraStatus" role="status">Camera đang tắt</p>
<div id="calibration" class="panel cam-controls" hidden>
<label>Thiết bị <select id="device" aria-label="Thiết bị camera"></select></label>
<label>Tay cầm vợt <select id="hand"><option value="right">Phải</option><option value="left">Trái</option></select></label>
<label>Vùng tập nhỏ <input id="compact" type="checkbox"></label>
<label>Di chuyển sâu <input id="depth" type="checkbox" disabled></label>
<label>Nhún gối để bật nhảy <input id="impact" type="checkbox" checked></label>
<label>Ẩn hình camera <input id="hideCamera" type="checkbox"></label>
<label>Lưu góc vùng tập trên máy <input id="saveGuide" type="checkbox"></label>
<label>Hỗ trợ cú trên cao <select id="preset"><option value="">Tự nhận</option><option value="smash">Đập</option><option value="clear">Phông</option><option value="drop">Bỏ nhỏ</option></select></label>
<p id="checklist" class="checks"></p><button id="recalibrate">Căn chỉnh lại</button>
</div>
<details><summary>Mô hình vợt</summary><div><p id="racketStatus">Chưa có mô hình vợt</p><label>ONNX</label><input id="model" type="file" accept=".onnx" aria-label="Mô hình ONNX"><label>Manifest</label><input id="manifest" type="file" accept=".json" aria-label="Manifest mô hình"><button id="importModel">Nạp mô hình cục bộ</button><label>Dùng chế độ có vợt <input id="equipment" type="checkbox" disabled></label></div></details>
</section>
<section class="panel"><details><summary>Ghi tọa độ động tác</summary><div>
 <label>Động tác <select id="label"><option value="">Chưa gắn nhãn</option><option value="smash">Đập</option><option value="clear">Phông</option><option value="drop">Bỏ nhỏ</option><option value="drive">Tạt</option><option value="lift">Nâng</option><option value="serve">Giao</option><option value="neutral">Di chuyển thường</option></select></label>
 <label>Hướng <select id="direction"><option value="">Chưa rõ</option><option value="left">Trái</option><option value="center">Giữa</option><option value="right">Phải</option></select></label>
 <div class="row"><button id="record">Ghi</button><button id="stopRecord">Dừng ghi</button><button id="erase">Xóa</button></div>
 <div class="row"><button id="json">JSON</button><button id="csv">CSV</button></div>
 <input id="replay" type="file" accept=".json,.csv" aria-label="Mở tệp phát lại"><p id="clipStatus">0 mẫu · Tọa độ khớp lưu trong phiên</p>
</div></details></section>
</aside></div>`
