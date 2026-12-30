# P12 · Sảnh trực tuyến và báo cáo đồ án

## Người chơi
Mở Thiết lập → Đấu đơn → Sảnh online. Chọn cùng kiểu điều khiển. Một người tạo phòng, người kia nhập 6 số, mở link mời hoặc chọn ghép ngẫu nhiên. Có thể xem một phòng đang thi đấu. Phòng công khai, người xem có thể đọc chat. Không gửi thông tin riêng. Người chơi có thể biết IP của đối thủ khi kết nối trực tiếp.

Hai máy đều kết nối tới Cloudflare bằng WSS. Đầu trận truyền qua WSS, nếu WebRTC kết nối được thì hai người trao đổi dữ liệu trận trực tiếp. Khi kênh trực tiếp bị chặn hoặc ngừng phản hồi, dùng lại WSS. Khán giả xem qua WSS. Mất kết nối sảnh sẽ đóng trận và thử vào lại sảnh tối đa 3 lần. Người tạo phòng vẫn mô phỏng trận. Đây chưa phải máy chủ xác minh kết quả xếp hạng.

## Báo cáo
Chọn Góp thống kê & đánh giá trong Đấu đơn, đọc thông tin và đánh dấu đồng ý. Lựa chọn cũ chỉ lưu trên máy không có tác dụng gửi dữ liệu. Có thể bỏ chọn để ngừng gửi. Tắt lựa chọn không xóa dữ liệu đã gửi. Góp ý tối đa 240 ký tự, chỉ gửi khi nhấn Gửi góp ý. Không chia sẻ video, âm thanh, tọa độ, chat hoặc khóa quản trị.

Trang /admin trên Worker yêu cầu khóa ADMIN. Nhập khóa vào biểu mẫu, chọn khoảng ngày rồi xem báo cáo. Có tệp CSV theo ngày, CSV trận tổng hợp theo các nhóm, bảng tính XML mở bằng Excel và in ra PDF. Khóa không được đưa vào mã, liên kết hay cấu hình Vite. Chỉ lưu ở nơi riêng của quản trị viên. Đổi khóa bằng wrangler secret put ADMIN nếu cần.

- Mỗi mã trình duyệt là một người dùng ước tính. Xóa bộ nhớ hoặc đổi trình duyệt có thể tăng số đếm. Nhiều tab tạo nhiều phiên. Chỉ tính mẫu tự nguyện. Không suy rộng thành toàn bộ lượt truy cập website.
- Phiên cập nhật khi vào, thoát, ẩn/hiện, đánh giá, bắt đầu/kết thúc ván và mỗi 60 giây đang hiển thị. Hoạt động trực tuyến ước tính trong cửa sổ 90 giây. Thời lượng khi đóng đột ngột có thể thiếu. Dữ liệu tính theo ngày bắt đầu ở UTC+7.
- Mỗi ván PvP dùng một ID chung cho hai bên. Không cộng khán giả vào số trận. Để có thống kê trận, ít nhất một tay vợt cần đồng ý trước khi bắt đầu. Luyện tập tính riêng. Tổng hợp cả các ván dang dở. Tỷ lệ nhận diện dùng số mẫu camera có tín hiệu chia cho mẫu gửi về từ bộ nhận diện, không xác định độ chính xác.
- Khi dùng cho báo cáo, ghi rõ cỡ mẫu và khoảng thời gian. Dữ liệu do trình duyệt tự khai báo, có thể sai. Người vận hành cần đặt thời gian lưu phù hợp với đề tài, kiểm tra góp ý trước khi chia sẻ và xóa dữ liệu khi kết thúc mục đích sử dụng.

## Dựng môi trường riêng
Dùng Node 26 và Wrangler 4.177.0. Tạo D1 của riêng bạn, thay database_id, ORIGIN và tên Worker trong cloud/wrangler.toml. ORIGIN chỉ gồm giao thức và tên miền. Chạy từ thư mục gốc.

```powershell
npx wrangler@4.177.0 d1 execute shuttlemotion-reports -c cloud/wrangler.toml --local --file cloud/schema.sql
npx wrangler@4.177.0 dev -c cloud/wrangler.toml --port 8792 --local
# Terminal khác
node --test cloud/reports.test.mjs cloud/rooms.test.mjs
$env:VITE_LIVE_URL='http://127.0.0.1:8792'
npm run package:pages
```

Trên máy chủ dùng --remote thay --local cho D1, deploy -c cloud/wrangler.toml và secret put ADMIN -c cloud/wrangler.toml bằng Wrangler. Đặt VITE_LIVE_URL theo URL Worker HTTPS của bạn trước khi đóng gói. Không đặt bí mật trong VITE_*. npm run dev thông thường dùng Node và SQLite cục bộ. Gói Pages công khai dùng Cloudflare.

Giới hạn chi phí bằng gói Free, không cấp mã TURN và không tự nâng cấp. Dùng một Durable Object SQLite cho sảnh thử nghiệm, tối đa 160 kết nối và 12 khán giả mỗi phòng. Hạn mức tính cả tin nhắn WebSocket vào Durable Object. Theo dõi Workers, Durable Objects và D1 trên Cloudflare. Hết hạn mức có thể mất sảnh hoặc mất mẫu thống kê. Chơi offline với bot và luyện tập không phụ thuộc Worker.
