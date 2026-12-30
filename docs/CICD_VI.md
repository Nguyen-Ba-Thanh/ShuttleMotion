# ShuttleMotion · CI/CD

Nguồn chính thức nằm trên nhánh main của Nguyen-Ba-Thanh/ShuttleMotion. Trên máy phát triển hiện tại, mở thư mục ShuttleMotion-main trong workspace. Không đưa nhánh phát triển cũ chứa tài liệu riêng vào lịch sử công khai.

## Cập nhật
1. Từ main, chạy git pull --ff-only. Tạo nhánh bằng git switch -c feature/ten-thay-doi.
2. Dùng Node 26, Python 3, PowerShell và Chrome. Chạy npm ci --ignore-scripts, npm run dev. Trước khi gửi thay đổi, chạy npm run typecheck, npm run lint, npm test, npm run test:server và node ops/ci.mjs. Kiểm tra git diff, chỉ thêm các tệp cần thiết rồi commit và push.
3. Mở pull request vào main. CI dùng D1 cục bộ, không nhận khóa đám mây. Kiểm tra kết quả trong Actions trước khi merge. Đẩy thẳng main cũng khởi động quy trình.
4. Khi main qua kiểm tra, triển khai staging, kiểm tra API, sảnh và giao diện. Tiếp theo cập nhật Worker production nếu mã API thay đổi, phát hành GitHub Pages, kiểm tra URL và lưu bản đã xác minh vào gh-pages. Đợi tác vụ cuối hoàn tất. Nhánh gh-pages chỉ giữ bản phục hồi.
5. Có thể chạy lại trong Actions → ShuttleMotion → Run workflow, chọn main và staging hoặc production. Chỉ chọn production khi muốn phát hành. Không dùng nhánh gh-pages để sửa game.

## Môi trường
- Cục bộ dùng Worker 127.0.0.1:8792 và D1 mô phỏng. npm run dev dùng Node và SQLite trên máy.
- Bản thử tại https://shuttlemotion-stage.shuttlemotion.workers.dev/, Worker và D1 shuttlemotion-stage. Chỉ dùng dữ liệu giả. Không nhập khóa quản trị thật vào bản thử.
- Bản chính thức tại https://nguyen-ba-thanh.github.io/ShuttleMotion/, Worker shuttlemotion-live và D1 shuttlemotion-reports. Khóa ADMIN nằm trong Worker. Không cần cung cấp khóa quản trị game cho Actions.
- GitHub Environment cloudflare chỉ cho nhánh main. CLOUDFLARE_ACCOUNT_ID là biến. CLOUDFLARE_API_TOKEN là secret cấp cho đúng tài khoản với Worker Scripts Edit, D1 Edit và đọc thông tin tài khoản. Không lưu OAuth hay file .env vào Git. Nếu thiếu token, chỉ chấp nhận API đang chạy khớp mã băm. Actions không cập nhật được Worker hay tài nguyên staging trong trường hợp này.

## Phục hồi
- Migrations trong cloud/migrations đánh số tăng dần, chỉ thêm cấu trúc tương thích và cập nhật cloud/schema.sql. Không sửa migrations đã chạy. Kiểm thử trên staging trước khi chạy thật. Không tự động phục hồi dữ liệu D1 vì có thể làm mất các trận mới.
- Nếu triển khai lỗi, xem log của bước rollback. Khi cần can thiệp, tạo commit git revert trên main rồi chạy lại. Có thể dùng node ops/edge.mjs production rollback VERSION_ID từ máy đã đăng nhập Wrangler để phục hồi Worker. Bản web đã qua kiểm tra nằm trên nhánh gh-pages.
- Không chạy thủ công hai lượt phát hành cùng lúc. Giữ nhánh main và môi trường triển khai giới hạn cho người tin cậy. Khi token hết hạn, thay secret trong GitHub Environment rồi chạy lại.
- Bản phát hành dùng node ops/site.mjs production. Bản thử dùng node ops/site.mjs staging từ thư mục build sạch. Kiểm tra riêng bằng node ops/edge.mjs staging check. Không dùng dữ liệu thật để kiểm thử.
