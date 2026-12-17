# Chuyển động từ video

## Dùng trong trò chơi

1. Trước khi vào sân, chọn Minh An, Gia Huy hoặc Linh Vy. Mở **Chuyển động từ video** dưới thanh xoay nhân vật. Chọn kỹ thuật rồi nhấn **Xem chậm cú đánh**. Để xem chân, chọn một trong sáu mục **Bộ pháp** và nhấn **Xem chậm bộ pháp**. Dùng thanh xoay để kiểm tra từ phía sau hoặc nhìn ngang.
2. Chọn tệp MP4 H.264 hoặc WebM cục bộ mà bạn có quyền sử dụng. Dùng một cảnh liên tục có một người, thấy được vợt và hai bàn chân. Góc nhìn phía sau hoặc phía trước cho kết quả dễ kiểm tra nhất. Cắt vùng quanh người chơi nếu có nhiều người.
3. Dừng ở khung vợt chạm cầu. Có thể nhập chính xác số giây vào ô **Chạm cầu**. Chọn đúng tay thuận của người trong clip. Nên để dư nửa giây ở mỗi phía. Chọn **Học từ clip**.
4. Xoay nhân vật để xem lại điểm chạm, bước chân và đường thu vợt. Mẫu mới thay mẫu trước của đúng nhân vật và kỹ thuật. **Khôi phục mẫu** xóa bản tùy chỉnh này. Các vai khác giữ nguyên. Khi đang chơi, hãy bắt đầu lượt mới nếu đổi nhân vật.

Máy đọc tối đa 25 mẫu trong một giây quanh điểm chạm. Video chỉ mở qua URL tạm trong trình duyệt. Mỗi mẫu lưu tại localStorage gồm 25 hàng, 17 thông số chuyển động mỗi hàng, không lưu hình hay âm thanh. Mẫu lưu trên trình duyệt và địa chỉ đang dùng. Xóa dữ liệu trang sẽ mất mẫu tùy chỉnh.

## Dữ liệu và cách học

Ba nhân vật dùng chung một thư viện. Chỉ số di chuyển, độ bật, lực đánh, hồi phục, bộ đồ và mẫu tùy chỉnh vẫn riêng. Xem [video bộ pháp](evidence/outdoors/footwork.webm) và [video đánh cầu](evidence/outdoors/athletes.webm).

### Sáu video tham khảo

Đã mở trong Chrome và đối chiếu ảnh ở các mốc 10%, 30%, 50%, 70% và 90% thời lượng. Chỉ dùng các ví dụ này để phân tích kỹ thuật. Mẫu đo khớp lấy từ bộ dữ liệu có giấy phép ở phần sau.

| Nguồn | Mốc quan sát | Áp dụng vào trò chơi |
| --- | --- | --- |
| [Yêu Cầu Lông](https://www.tiktok.com/@yeucaulong.com/video/7549366242558151952) | 2,19 và 19,73 giây | Chân hướng ra góc sân và mở ngang theo hướng di chuyển. |
| [Aura with Quin](https://www.tiktok.com/@aurawithquin/video/7640690289979526420) | 15,14 và 45,43 giây | Xoay thân khi lùi, hạ hông khi cứu cầu, giữ tay tự do đối trọng. |
| [Xóm Cầu Lông](https://www.tiktok.com/@xm.cu.lng/video/7716059381049167111) | 16,30 giây | Bước đuổi khi lùi sân, chân trước thu vào theo nhịp chân sau. |
| [Lên Sân](https://www.tiktok.com/@lensan.badminton/video/7702381862743756039) | 10,69 và 17,82 giây | Phông, bỏ nhỏ và đập có chung nhịp chuẩn bị trên đầu trước khi đổi hướng vung. |
| [Cầu lông](https://www.tiktok.com/@caulongcaula0/video/7666807553359138068) | 6,35 và 19,06 giây | Phân biệt độ cao của phông thuận tay và tạt ngang. |
| [BadminLab](https://www.tiktok.com/@badminlab.com/video/7705744152423812373) | 7,27 đến 50,87 giây | Mở vai, nâng tay đối trọng, xoay người, duỗi tay tới điểm cao rồi thu vợt chéo thân. |

### Đo chuyển động và đưa vào khung xương

Nguồn là [Khandakar và cộng sự, Mendeley Data V1](https://doi.org/10.17632/3sp4xntp34.1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mỗi hàng của hai bảng ghi mã mục trong ZIP tính từ 0, SHA-256 của MP4 gốc, mốc theo giây của bản WebM, loại động tác và số mẫu thực sự dùng. Phép kiểm tra loại trùng dùng cả mã mục và mã băm. Không đóng gói hình ảnh hoặc âm thanh gốc trong game.

| Nhóm | Clip | Mẫu | Thành phần |
| --- | ---: | ---: | --- |
| [Bộ pháp](evidence/outdoors/footwork-fit.json) | 35 | 755 | 11 lùi sân, 13 di chuyển ngang và phòng thủ, 11 lên lưới |
| [Đánh cầu](evidence/outdoors/motion-fit.json) | 22 | 389 | 5 đập, 5 bỏ nhỏ, 4 phông, 3 nâng, 5 tạt |

MediaPipe Pose Landmarker Lite chạy trên CPU để ước lượng khớp 3D ở 24 mẫu mỗi giây. Bộ lọc chân kiểm tra vai, hông, gối và cổ chân, yêu cầu ít nhất 10 khung hình hợp lệ và biến thiên độ mở chân từ 16 cm theo tỷ lệ thân chuẩn. Mỗi đoạn được căn theo lúc mở chân và hạ trọng tâm. Năm đường tín hiệu mô tả độ mở cổ chân, độ cao hông, chênh lệch độ cao hai chân, độ mở gối và độ nghiêng thân. Game chọn và phối theo hướng đi, quãng đường, nhịp bật và nhịp chùng chân.

Các cú đánh dùng 17 thông số, căn theo thời điểm chạm ước lượng. Hồi quy tuyến tính cục bộ với cửa sổ Gauss cho 25 mốc chuyển động mỗi nhóm. Các khung rõ được ưu tiên trong từng clip. Mỗi clip đóng góp cùng tổng trọng số. Khớp vai, khuỷu tay, cổ tay và đầu gối được điều chỉnh theo điểm chạm bằng động học nghịch. Giao cầu mặc định, đường bật theo trọng lực hiệu dụng, nhịp tách chân và cách phối động tác được dựng bằng mã. Mỗi GLB có 16 clip tại chỗ, phần dịch chuyển toàn thân do trò chơi điều khiển. Đây là phép khớp đường cong từ video đơn camera bằng bộ ước lượng sẵn có. Độ sâu khi khớp bị che và thời điểm vợt chạm trong clip nguồn là ước lượng.

### Trợ đánh

Khi bật **Trợ đánh**, di chuyển về vòng xanh lam và nhấn **F** lúc thấy **F · Đánh ngay** hoặc vung tay khi dùng camera. Game tính trước tối đa 660 ms, thử các tư thế theo chiều cao cầu và bước bù tối đa 92 cm bên cạnh tầm với của tay và vợt. Khoảng cách tính từ điểm đón dự kiến của vợt, thay đổi theo hướng, thời gian còn lại và độ cao. Nhân vật trở về đích điều khiển sau cú đánh.

Nhấn **Space** trước, sau đó **F** khi thấy **F · Đập ngay**. Bật nhảy hủy lệnh đón dưới đất. Trên không, game dự đoán tối đa 240 ms cho cầu cao, không tự bước thêm. Với cú vung tự do trên không, cửa sổ quét tăng từ ±90 lên ±160 ms khi bật hỗ trợ. Độ cao cầu và quỹ đạo vợt vẫn quyết định va chạm. Tắt hỗ trợ để tự căn thời gian. Minh An mặc định đạt 48 cm trong khoảng 0,69 giây trên không.

## Tái tạo các mẫu mặc định

Chạy trên máy phát triển có Chrome, Python 3.11+, FFmpeg có libvpx và Vite tại 127.0.0.1:5173. Dùng thư mục đích trống ngoài dự án. Tải Dataset.zip phiên bản 1 qua DOI bên trên. Bản này được tạo bằng cách đọc riêng các mục ZIP qua HTTP Range có kiểm tra CRC. Tiện ích dưới đây dành cho bản ZIP đầy đủ và kiểm tra SHA-256 do kho công bố.

```powershell
python scripts/prepare-motion.py D:\Data\Dataset.zip D:\Data\stroke-clips
node scripts/fit-motion.mjs D:\Data\stroke-clips
node scripts/athlete-export.mjs
node scripts/check-motion.mjs D:\Data\stroke-clips\12.webm
node scripts/motion-reel.mjs
node scripts/assist-sweep.mjs
node scripts/assist-reel.mjs
```

Hai lệnh tạo dữ liệu sẽ ghi lại tệp JSON và các GLB. Cập nhật mã băm trong ASSETS.md và kiểm tra lại ảnh khi thay dữ liệu. Dùng biến SHUTTLE_MOTION_CLIP trỏ đến 12.webm nếu cần chạy bài kiểm tra nhập video trong Playwright. Không cần bộ dữ liệu để chơi hoặc tự nhập clip.

