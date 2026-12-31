# Racing Police Fighting

Game đua xe đường phố và trốn cảnh sát, làm bằng Three.js, đóng gói exe bằng Electron. 10 khu phố, 100 màn. Chưa có phần xuống xe đánh nhau và chưa có âm thanh.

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
| 1 2 3 4 | Mức đồ họa |
| F11 | Bật tắt toàn màn hình (bản exe) |

## Kiểm thử

`npm run test:logic` cho máy chơi cả 100 màn không cần đồ họa. `npm run test:game` mở game trong Chrome ẩn, cần `npm run dev` đang chạy. Đặt biến `EXE` là đường dẫn tới file exe để chạy cùng bài test trên bản exe.

Sửa sức xe, map hoặc luật chơi thì chạy lại `npm run levels`.

Kế hoạch: [docs/PLAN.md](docs/PLAN.md). Nguồn mô hình và giấy phép: [docs/LICENSES.md](docs/LICENSES.md).
