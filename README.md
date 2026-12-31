# Racing Police Fighting

Game đua xe đường phố và trốn cảnh sát, làm bằng Three.js, đóng gói exe bằng Electron. 10 khu phố, 100 màn. Bị ép dừng thì xuống xe đánh tay đôi với cảnh sát được.

## Chạy

```
npm install
npm run dev        # http://localhost:4300
npm run pack:win   # ra exe trong release-win-x64
```

## Phím

| Phím | Tác dụng |
|---|---|
| W A S D hoặc mũi tên | Lái |
| Bẻ lái + Space (hoặc bẻ lái + S khi đang giữ ga) | Drift. Giữ lái để trượt tiếp, thả lái để thoát và được đẩy vọt; drift nạp nitro |
| Shift | Nitro |
| B | Nhìn sau |
| Chuột | Mặc định không dùng khi lái. Bật trong Cài đặt thì rê để nhìn quanh, trái là nitro, phải là nhìn sau |
| C, R, Esc | Đổi góc nhìn, đặt lại xe, tạm dừng |
| F | Xuống xe chống trả khi bị ép dừng |
| M | Tắt, bật tiếng (chỉnh âm lượng ở màn hình chính hoặc lúc tạm dừng) |
| 1 2 3 4 | Mức đồ họa |
| F11 | Bật tắt toàn màn hình (bản exe) |

Khi đi bộ:

| Phím | Tác dụng |
|---|---|
| W A S D, rê chuột | Đi, nhìn quanh |
| Chuột trái, giữ chuột trái | Đấm nhẹ, đấm nặng |
| Chuột phải | Đỡ, bấm đúng lúc thì phản đòn |
| Space | Né |
| E | Vật, hoặc kết liễu khi đối thủ yếu và ở cạnh xe |
| F | Lên xe. Xe mình: lấy bộ đàm, hiện mọi xe cảnh sát trên bản đồ 25 giây. Xe cảnh sát: cướp xe, 12 giây chưa bị nhận ra |

Phải hạ ít nhất nửa số cảnh sát mới lên xe được. Hết sức hoặc hết giờ tiếp viện thì bị bắt.

## Thế giới mở (bản thử)

Ở màn hình chính, vào Thế giới mở, chọn số map từ 1 đến 1000 (có bản đồ xem trước) rồi bấm Vào chơi. Mỗi số sinh ra một map 4,8 × 4,8 km có biển, thành phố, ngoại ô và núi; cùng một số luôn ra cùng một map. Vào thẳng khi phát triển: `http://localhost:4300/?land=1`.

Hiện chỉ chạy tự do và bị cảnh sát đuổi. Chưa có nhiệm vụ và chưa xuống xe đánh nhau được ở đây.

## Kiểm thử

`npm run test:logic` cho máy chơi cả 100 màn và tự đánh tay đôi, không cần đồ họa. `npm run test:game` mở game trong Chrome ẩn, cần `npm run dev` đang chạy. Đặt biến `EXE` là đường dẫn tới file exe để chạy cùng bài test trên bản exe.

`npm run test:land` sinh và soi cả 1000 map (khoảng 10 phút nếu chạy một luồng; chia khoảng số để chạy song song, ví dụ `node tests/land.mjs 1-125`). Đặt `KHONGANH=1` để không xuất ảnh bản đồ. `node tests/roam.mjs` cho máy lái thử, `node tests/open.mjs` lái bằng phím trong Chrome ẩn.

Sửa sức xe, map hoặc luật chơi thì chạy lại `npm run levels`.

Nhân vật và động tác: `node tools/fetch-people.mjs` tải tệp gốc vào `raw`, `node tools/pack-people.mjs` đóng gói vào `public/assets/people`. Chỉ cần khi đổi nhân vật.

Ảnh khu phố trong menu: `node tools/shoot-maps.mjs`, chụp lại khi đổi đồ họa.

Kế hoạch: [docs/PLAN.md](docs/PLAN.md). Nguồn mô hình và giấy phép: [docs/LICENSES.md](docs/LICENSES.md).
