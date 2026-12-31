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
| Space | Phanh tay |
| Shift hoặc chuột trái | Nitro |
| Rê chuột, lăn chuột | Nhìn quanh, kéo camera gần xa |
| Chuột phải | Nhìn sau |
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

## Kiểm thử

`npm run test:logic` cho máy chơi cả 100 màn và tự đánh tay đôi, không cần đồ họa. `npm run test:game` mở game trong Chrome ẩn, cần `npm run dev` đang chạy. Đặt biến `EXE` là đường dẫn tới file exe để chạy cùng bài test trên bản exe.

Sửa sức xe, map hoặc luật chơi thì chạy lại `npm run levels`.

Nhân vật và động tác: `node tools/fetch-people.mjs` tải tệp gốc vào `raw`, `node tools/pack-people.mjs` đóng gói vào `public/assets/people`. Chỉ cần khi đổi nhân vật.

Kế hoạch: [docs/PLAN.md](docs/PLAN.md). Nguồn mô hình và giấy phép: [docs/LICENSES.md](docs/LICENSES.md).
