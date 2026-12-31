# Việc tiếp theo: đánh nhau với cảnh sát và âm thanh

Tệp này là bản giao việc cho Claude Code trên máy khác. Mở Claude Code trong thư mục kho rồi gõ: "Đọc docs/DANH-NHAU.md rồi làm theo".

Máy cần có Git, Node 24, Chrome và tài khoản GitHub vào được kho này. Trả lời chủ dự án bằng tiếng Việt, ngắn, dễ hiểu; gọi anh, xưng em.

## Kết quả (bản 0.3.0)

Năm chặng dưới đây đã làm xong trên nhánh `feat/danh-nhau`. Khác với bản giao việc:

- Trận do máy đánh khá thường chỉ 7–17 giây, ngắn hơn mức 20–40 giây.
- FPS mới so trên Intel UHD Graphics 630 (xem `docs/PLAN.md` mục 5), chưa đo trên GTX 970M.
- Phải hạ ít nhất nửa số cảnh sát mới được lên lại xe, để không bấm F xuống rồi lên ngay.

## Bối cảnh

- Game đua xe trốn cảnh sát kiểu Need for Speed Most Wanted 2005, thêm đánh nhau với cớm. Three.js 0.172, TypeScript, Vite, đóng exe bằng Electron.
- Bản 0.2.1 có 10 map, 100 màn, cảnh sát tuần tra, xe móp méo, mũi tên dẫn đường. Chưa có đánh nhau và âm thanh.
- Đọc trước: `README.md`, `docs/PLAN.md` (nhất là mục 3, 4, 8, 9), `docs/LICENSES.md`, `src/game.ts`, `src/chase.ts`, `src/drive.ts`, `src/stage.ts`, `src/main.ts`.
- Luật chơi (`world`, `drive`, `chase`, `game`) không dính phần hình, nên máy tự chơi được cả 100 màn bằng Node. Giữ nguyên cách tách này.
- Tài nguyên đã nén nằm sẵn trong `public/assets`. Thư mục `raw` không có trên git; chỉ chạy `npm run assets` khi cần đóng gói lại.

## Thiết kế

- Một trận 20–40 giây, có đồng hồ quân tiếp viện. Mục tiêu là mở đường về xe, không phải hạ hết.
- Lái giỏi thì có thể không bao giờ phải xuống xe.
- Cảnh sát chỉ bị đánh gục, không chết. Không máu me, không súng cho người chơi.
- Đòn: đấm nhẹ, đấm nặng, đỡ, phản đòn, né, vật, kết liễu bằng cửa xe hoặc nắp capo.
- Mỗi lúc chỉ 1–2 cảnh sát ra đòn, số còn lại vây quanh. Trước khi ra đòn phải có dấu hiệu báo trước.
- Thắng thì được chọn: lấy bộ đàm (hiện mọi xe cảnh sát và chốt trên bản đồ một lúc) hoặc cướp xe cảnh sát. Thua thì bị bắt như hiện nay.

| Sao truy nã | Cảnh sát xuống xe |
|---|---|
| 1 | 1–2 người, tay không |
| 2 | 2–3 người, có dùi cui |
| 3 | Thêm súng điện, phải né |
| 4 | Thêm lính khiên, phải phá thế đỡ |
| 5 | Thêm đội trưởng |

Phím gợi ý khi đi bộ. Khi lái, chuột mặc định tắt; bật trong Cài đặt thì chuột trái là nitro và chuột phải là nhìn sau.

| Phím | Tác dụng |
|---|---|
| F | Xuống hoặc lên xe |
| W A S D, rê chuột | Đi, nhìn quanh |
| Chuột trái, giữ chuột trái | Đấm nhẹ, đấm nặng |
| Chuột phải | Đỡ, bấm đúng lúc thì phản đòn |
| Space | Né |
| E | Vật hoặc kết liễu |

## Các chặng

Xong chặng nào thì chạy test rồi commit chặng đó.

1. **Luật đánh bằng khối xám.** `src/fight.ts` thuần số liệu, có khung thời gian ra đòn, trúng và hồi, kèm máy tự đánh để test. Xuống và lên xe được ở chế độ chạy tự do.
   Đạt khi: máy đánh khá thắng phần lớn trận 1–2 sao, máy đứng yên luôn thua, trận dưới 40 giây, không ai kẹt trong tường hoặc trong xe.
2. **Nhân vật và động tác.** Người có xương cho người chơi và cảnh sát. Ưu tiên nguồn CC0, ví dụ xem thử bộ nhân vật và động tác của Quaternius; tự kiểm lại giấy phép tại trang gốc. Bộ nào cần đăng nhập mới tải được (Mixamo, Sketchfab) thì ghi link và tên tệp để anh tự tải, không dùng tài khoản hay token có sẵn trên máy.
   Đạt khi: chuyển động tác mượt, trúng đòn có khựng hình và rung camera.
3. **Nối vào truy đuổi.** Khi thanh BẮT gần đầy hoặc xe bị kẹp thì hiện phím F để chống trả, ở mọi màn có cảnh sát và chạy tự do.
   Đạt khi: 100 màn cũ vẫn thắng được mà không cần đánh.
4. **Âm thanh.** Động cơ theo vòng tua, còi hú theo khoảng cách, va chạm, lốp rít, đấm, tiếng mưa. Có chỉnh âm lượng và tắt tiếng, lưu lại được.
5. **Đóng gói.** Cập nhật `README.md`, `docs/PLAN.md`, `docs/LICENSES.md`, tăng lên 0.3.0, chạy `npm run pack:win` rồi test trên chính file exe.

## Quy tắc

- Tác giả commit là tài khoản git của anh. Không để tên Claude trong author, `Co-Authored-By` hay dòng "Generated with" ở commit và PR; kiểm lại trước mỗi lần push.
- Làm trên nhánh `feat/danh-nhau` và được push nhánh đó. Không đụng vào `main` khi anh chưa bảo.
- Test không được giữ chuột hay bật cửa sổ lên màn hình anh: dùng Chrome ẩn như `tests/lib.mjs`, và `--game-offscreen` cho exe.
- Chỉ dùng tài nguyên được phép dùng thương mại. Không lấy đồ từ game khác, không dùng tên hay logo xe thật, không dùng tên Need for Speed hay tài sản của EA. Mỗi món thêm một dòng trong `docs/LICENSES.md` trước khi đưa vào.
- Máy mục tiêu là GTX 970M 3 GB, bản 0.2.1 đạt khoảng 60 FPS ở 1080p mức Cao. Phần mới không được làm tụt quá 5 FPS: so bản trước và sau trên cùng một máy, ghi rõ card nào.
- Số ô phố mỗi chiều trong `maps.json` phải chẵn. `levels.json` do máy sinh, không sửa tay; đổi sức xe, map hoặc luật truy đuổi thì chạy `npm run levels`.
- Lỗi hay test chưa chạy thì nói thẳng.

## Test

| Lệnh | Kiểm gì |
|---|---|
| `npm run test:logic` | Máy chơi 100 màn, vị trí xuất phát, bắt người đứng yên, tuần tra |
| `npm run test:game` | Chơi bằng phím và chuột, mở 100 màn trong Chrome ẩn. Cần `npm run dev` đang chạy |
| `npm run bench` | FPS, chỉ đo lúc máy rảnh |

Đặt biến `EXE` là đường dẫn file exe thì `test:game` và `bench` chạy trên bản exe.

## Bắt đầu

Chạy `npm install`, rồi `npm run test:logic` để chắc bản gốc chạy tốt, sau đó làm chặng 1. Anh đang bận: tự quyết chi tiết nhỏ và ghi lại, chỉ hỏi khi thật sự bị kẹt. Xong mỗi chặng thì báo ngắn: đã làm gì, kết quả test, còn thiếu gì, kèm ảnh chụp.
