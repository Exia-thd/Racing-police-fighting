# Nguồn và giấy phép tài nguyên

Cập nhật 2026-12-31. Chỉ liệt kê thứ có trong `public/assets`.

## Phải ghi công (CC-BY 4.0)

| Tệp | Mô hình | Tác giả | Nguồn |
|---|---|---|---|
| player | Car Concept | Eric Chadwick (Khronos), dựa trên xe CC0 của Unity Fan | [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) |
| cop | Fairheaven Cop Cruiser | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/61766c1e6e1e4b2b803c174f33433a74), tải qua bản chép Objaverse |
| armored | MD '84 Armored | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/26e809cce40e4359a3199649f12ef295), tải qua bản chép Objaverse |
| phoenix | Phoenix 455 '71 | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/955edc733c6d44fabc0ad7c246a15896), tải qua bản chép Objaverse |
| taxi | (xem trang nguồn) | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/9e8f92a215784f3d8aaaaeab1bef54c4), tải qua bản chép Objaverse |
| kiri | Kiri '86 | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/5c17c582ef9549798f694b660feea42a), tải qua bản chép Objaverse |
| fair84 | (xem trang nguồn) | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/aa0becb6e854422596cac6b21bf79787), tải qua bản chép Objaverse |
| lct07 | (xem trang nguồn) | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/3be03b6a43aa41898c9ca806b8787052), tải qua bản chép Objaverse |
| shvan | (xem trang nguồn) | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/09d718c9cf72401b8534d265a06a803f), tải qua bản chép Objaverse |
| milano | (xem trang nguồn) | DanielZhabotinsky | [Sketchfab](https://sketchfab.com/3d-models/122a22d210234596ad23623588d0d166), tải qua bản chép Objaverse |

Đã sửa: giảm lưới, đổi cỡ và hướng, tách bánh xe, nén ảnh sang WebP, thay vật liệu sơn và kính.
Car Concept: đã gỡ logo Khronos và 3D Commerce khỏi lốp, thân xe và khoang lái, vì giấy phép không gồm logo.
Các xe khác: không vẽ lớp phù hiệu.

## Phải kèm dòng bản quyền (MIT)

Nhân vật trong `public/assets/people`, lấy từ [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), Copyright (c) 2020 Microsoft. Nguyên văn giấy phép: `public/assets/people/LICENSE-rocketbox.txt`, phải đi kèm mọi bản phát hành.

| Tệp | Mô hình | Vai |
|---|---|---|
| me | Male_Adult_10 | Người chơi |
| fist | Police_Male_03 | Cảnh sát tay không |
| baton | Police_Male_01 | Cảnh sát dùi cui |
| taser | Police_Male_06 | Cảnh sát súng điện |
| shield | Police_Male_02 | Lính khiên |
| captain | Police_Male_04 | Đội trưởng |

Đã sửa: bỏ súng, gộp xương mặt vào đầu, đổi sang mét, thu nhỏ ảnh sang WebP. Dùi cui, súng điện và khiên tự làm bằng mã.

## Không bắt buộc ghi công (CC0)

[Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app) (phần mỹ thuật ghi CC0 trong README và LICENSE-CC0): 36 động tác trong `people/clips.glb`, đã chuyển sang bộ xương Rocketbox bằng `tools/pack-people.mjs`.

[Poly Haven](https://polyhaven.com/license): mặt tiền chung cư và nhà máy, thang thoát hiểm, đèn đường, rào bê tông, trụ nước, túi rác, tủ điện; các bộ ảnh nhựa đường, gạch, bê tông, vữa; 10 ảnh bầu trời.

Thế giới mở, cũng của Poly Haven: ảnh trong `public/assets/land` lấy từ coast_sand_01, leafy_grass, aerial_rocks_02, forrest_ground_01, clay_roof_tiles_02, painted_plaster_wall, palm_tree_bark, pine_bark, và ảnh lá của fir_tree_01, jacaranda_tree; bầu trời kloofendal_48d_partly_cloudy_puresky.

## Tự làm

Thế giới mở: địa hình, đường, nhà, cây và biển đều sinh bằng mã (`land.ts`, `build.ts`, `flora.ts`, `scape.ts`).

Ảnh khu phố trong `public/assets/maps`: chụp từ chính game.

Toàn bộ âm thanh (động cơ, còi hú, va chạm, lốp, đấm, mưa) tổng hợp bằng mã, không dùng tệp thu âm.

Tháp kính, siêu đô thị phía xa, xe bay, bảng neon (tên hiệu tự đặt), hàng rào năng lượng, container, biển hiệu, cổng, mưa, tuyết, cát và mọi hiệu ứng đều vẽ bằng mã.

## Cần làm trước khi phát hành

- Trang Ghi công trong menu đã có; đổi mô hình thì sửa cả ở đó (`index.html`, mục `p-cred`).
- Mở lại trang nguồn từng xe để chép đúng tên mô hình và xác nhận giấy phép chưa đổi.
