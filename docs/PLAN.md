# Kế hoạch: game đua xe, bị cảnh sát truy đuổi và đánh trả

Ngày lập: 2026-12-31. Trạng thái: anh đã chọn Three.js. Bản 0.7.0 chơi được 10 map, 100 màn, thế giới mở bản thử, có drift kiểu arcade, phong cách đêm neon, cảnh ngoài biên map, có đánh nhau với cảnh sát và âm thanh.

## 1. Tóm tắt

- **Ý tưởng:** đua xe đường phố kiểu Need for Speed Most Wanted 2005. Khi bị ép dừng, người chơi không thua ngay mà được xuống xe đánh nhau với cảnh sát để thoát.
- **Engine:** Three.js, chạy trên trình duyệt. Khi anh nâng máy thì tính chuyển sang Unity hoặc Unreal 5.
- **Đồ họa trên máy anh (GTX 970M, 3 GB VRAM):** nhắm ngang GTA V mức High, 1080p, 60 FPS, trên một khu phố nhỏ hơn GTA V nhiều. Vượt GTA V thì chỉ làm được ở vài điểm (sơn xe, đường ướt, garage) hoặc trên card mạnh hơn.
- **Đã làm:** lái, truy đuổi, 10 map, 100 màn, đánh nhau với cảnh sát, âm thanh, bản thử thế giới mở (1000 map sinh từ số). **Làm tiếp:** nhiệm vụ và đánh nhau trong thế giới mở, tiền truy nã, garage, nhạc.

## 2. Học gì từ Most Wanted 2005

| Hệ thống gốc | Vì sao hay | Đưa vào game mình |
|---|---|---|
| Mức truy nã (Heat) 1–5 | Càng gây rối, cảnh sát càng hung hăng và có thêm chiến thuật | Giữ 5 mức, xem bảng mục 4 |
| Tiền truy nã (bounty) | Ở lại càng lâu càng được nhiều, bị bắt thì mất phần của lần đó | Giữ, là động cơ chính để liều |
| Pursuit Breaker | Húc đổ công trình đè lên xe cảnh sát phía sau | 6–8 điểm trong bản đồ đầu |
| Speedbreaker | Làm chậm thời gian, lái nhạy hơn | Giữ, dùng chung thanh năng lượng với đánh nhau |
| Danh sách đối thủ | Mục tiêu rõ, hạ đối thủ thì mở mức truy nã cao hơn | 5 đối thủ ở bản đầu |
| Đội trưởng Cross | Kẻ thù có mặt mũi, không chỉ là xe vô danh | Một đội trưởng cảnh sát riêng, là trùm đánh tay đôi |

Các nguồn chưa thống nhất trực thăng xuất hiện từ mức 3 hay 4, nên bảng mục 4 là thiết kế của mình, không phải bản chép.

Mượn thêm từ Sleeping Dogs: phản đòn bằng một nút khi địch báo hiệu ra đòn, đòn kết liễu dùng đồ vật xung quanh, thúc ngang xe, và nhảy từ xe mình sang cướp xe khác.

## 3. Vòng chơi

1. Garage: chọn xe, nâng cấp, nhận cuộc đua hoặc thử thách.
2. Đua hoặc chạy tự do, gây chú ý, bị truy đuổi.
3. Truy đuổi: lách, húc, dùng Pursuit Breaker, tích tiền truy nã.
4. Kết thúc theo một trong ba cách:
   - **Cắt đuôi:** ra khỏi tầm nhìn, trốn đến khi hết giờ tìm kiếm.
   - **Bị ép dừng:** thanh BẮT đầy dần. Bấm nút kháng cự để vào đánh nhau.
   - **Bị bắt:** mất tiền của lần đó, xe bị ghi một án phạt.
5. Về garage, tiền mở xe, món nâng cấp và đối thủ kế tiếp.

### Đánh nhau gắn vào đua xe ra sao

Rủi ro lớn nhất là hai phần rời rạc, đang phóng nhanh thì bị bắt dừng đi bộ. Bốn quy tắc để tránh:

- **Ngắn:** một trận 20–40 giây.
- **Có sức ép:** đồng hồ quân tiếp viện chạy suốt. Mục tiêu là mở đường về xe, không phải hạ hết.
- **Có lợi cho phần lái:** thắng thì lấy được bộ đàm (thấy trước chốt chặn), chìa khóa (cướp xe cảnh sát) hoặc bàn chông.
- **Có lựa chọn:** người chơi lái giỏi có thể gần như không bao giờ phải xuống xe.

Ba tầng va chạm:

| Tầng | Lúc nào | Hành động |
|---|---|---|
| Xe với xe | Đang chạy | Húc, thúc ngang, ép vào rào, làm hỏng xe cảnh sát |
| Người với xe | Xe chậm hoặc bị kẹp | Cảnh sát kéo cửa, bám nắp capo. Lắc lái để hất ra, mở cửa để đẩy ngã |
| Tay đôi | Xe bị ép dừng | Đấm nhẹ, đấm nặng, đỡ và phản đòn, né, vật, kết liễu bằng cửa xe, capo, lan can |

Cảnh sát chỉ bị đánh gục, không chết. Cách này giữ giọng phim hành động và nhẹ hơn khi xếp hạng độ tuổi.

## 4. Mức truy nã

| Mức | Trên đường | Khi xuống xe |
|---|---|---|
| 1 | 2 xe tuần tra bám đuôi | 1–2 cảnh sát, tay không |
| 2 | 4 xe, chốt chặn đơn giản | 2–3 cảnh sát, có dùi cui |
| 3 | Xe đuổi tốc độ cao, kẹp trước sau | Thêm người cầm súng điện, phải né |
| 4 | SUV hạng nặng húc trực diện, bàn chông, trực thăng | Thêm lính khiên, phải phá thế đỡ |
| 5 | Đội đặc nhiệm và xe của đội trưởng | SWAT và đội trưởng, trận trùm |

**AI cảnh sát:** một bộ chỉ huy chung phân vai cho từng xe (bám đuôi, vượt lên chặn, ép hông, lập chốt), mỗi xe tự lái theo vai. Khi mất dấu, họ tìm quanh vị trí nhìn thấy cuối cùng, không biết trước chỗ người chơi. Mỗi lúc chỉ 1–2 cảnh sát ra đòn, số còn lại vây quanh, để người chơi đọc được đòn.

## 5. Engine

Anh chọn **Three.js** ngày 2026-12-31. Khi chuyển sang Unity hoặc Unreal sau này: mô hình, ảnh, thông số lái (`tuning.json`), map (`maps.json`) và 100 màn (`levels.json`) mang theo được; mã phải viết lại.

FPS đo trên bản exe 0.2.0, GTX 970M, 1080p, mức Cao, máy tự lái với 8 xe cảnh sát, mỗi map 5 giây:

| Map | FPS | Map | FPS |
|---|---|---|---|
| Phố Gạch | 60 | Bình Minh Sương | 61 |
| Cảng Đêm | 65 | Phố Cát | 66 |
| Trung Tâm Kính | 69 | Phố Tuyết | 56 |
| Chung Cư Mưa | 58 | Khu Công Nghiệp | 59 |
| Khu Neon | 63 | Đại Đô Thị | 62 |

Bản 0.3.0 so với 0.2.1, đo xen kẽ trên cùng một máy khác (Intel UHD Graphics 630, 1080p, mức Thấp, cùng cách đo): trung bình 26,2 so với 27,9 FPS, các lần đo của cùng một bản lệch nhau tới 4 FPS. Đi bộ với 4 cảnh sát chậm hơn ngồi trong xe khoảng 1 FPS. **Chưa đo trên GTX 970M.**

Map rộng gấp 4–5 lần bản đầu nên chậm hơn khoảng 10 FPS. Khoảng 1% khung hình khựng 40–90 ms, chưa rõ nguyên nhân.

### Map và màn chơi

10 map, mỗi map 10 màn: tính giờ, đua, cắt đuôi, bẫy tốc độ, giao hàng, cầm cự, vượt chốt chặn, hạ xe cảnh sát, đua bị truy nã, đấu trùm. Giờ giới hạn, mốc sao và sức đối thủ do `tools/make-levels.mjs` tính ra từ máy chơi thử. Màn đầu của mỗi khu mở sẵn.

### Cảnh sát tuần tra

Màn tính giờ, đua, bẫy tốc độ, giao hàng, vượt chốt chặn và chạy tự do bắt đầu yên ắng, cảnh sát chỉ đi tuần. Chạy quá 80 km/h trong tầm nhìn, lại gần dưới khoảng 30 m hoặc húc xe họ thì bị đuổi. Đuổi càng lâu càng nhiều sao và càng đông xe; khuất tầm nhìn đủ lâu thì họ quay lại đi tuần.

## 6. Đồ họa

**Cơ sở của mục tiêu:** Notebookcheck đo GTX 970M chạy GTA V 1080p High khoảng 69 FPS, còn mức cao nhất với 4xMSAA chỉ khoảng 28 FPS. GTA V là game tối ưu rất kỹ, nên đạt ngang mức High đã là mục tiêu khó.

**Phong cách:** hoàng hôn vàng cam sau mưa, đường còn ướt. Hợp không khí Most Wanted và có lợi kỹ thuật: thời điểm cố định nên nướng sẵn được phần lớn ánh sáng.

**Ngân sách ban đầu** (ước tính của em, chỉnh lại sau khi đo ở giai đoạn 0):

| Hạng mục | Giới hạn |
|---|---|
| Thời gian mỗi khung | 16,6 ms ở 1080p |
| VRAM | dưới 2,5 GB, trong đó texture khoảng 1,2 GB |
| Tam giác trên màn hình | 1,5–2 triệu |
| Xe người chơi | 60–100 nghìn tam giác |
| Xe cảnh sát, xe dân | 10–25 nghìn, có 3 mức LOD |
| Nhân vật | 20–40 nghìn, tối đa 6 người đánh cùng lúc |
| Cảnh sát trên đường | tối đa 8 xe |

**Thứ tự đầu tư:** sơn xe và phản chiếu, mặt đường ướt, ánh sáng, khói lốp và tia lửa, nhòe chuyển động, rồi mới đến chi tiết nhà cửa. Người chơi nhìn đuôi xe và mặt đường gần như suốt trận.

## 7. Mô hình 3D và giấy phép

Đã tra qua API ngày 2026-12-31. Các mô hình Sketchfab dưới đây đều được ghi CC-BY, cho tải: dùng thương mại được nhưng phải ghi tên tác giả. Em mới đọc thông tin và mô tả, **chưa mở tệp xem chất lượng**.

### Xe

| Vai trò | Mô hình | Tác giả | Tam giác | Ghi chú |
|---|---|---|---|---|
| Xe người chơi | [Phoenix 455 '71](https://sketchfab.com/3d-models/none-955edc733c6d44fabc0ad7c246a15896) | DanielZhabotinsky | 26 nghìn | Tên hư cấu, tác giả cho phép dùng trong sản phẩm số |
| Xe người chơi | [Iron Howl V8](https://sketchfab.com/3d-models/none-47a361137a3749858d21b2ce8bcbe21e) | dark_igorek | 409 nghìn | Phải giảm lưới |
| Siêu xe đối thủ | [V12 Goblin](https://sketchfab.com/3d-models/none-0a20e49ad5774d778567cb5c3f345786) | ollitei | 87 nghìn | Thiết kế hư cấu, không có nội thất |
| Xe nhập Nhật | [Kiri '86](https://sketchfab.com/3d-models/none-5c17c582ef9549798f694b660feea42a) | DanielZhabotinsky | 20 nghìn | Có nội thất |
| Cảnh sát mức 1–2 | [Fairheaven Cop Cruiser](https://sketchfab.com/3d-models/none-61766c1e6e1e4b2b803c174f33433a74) | DanielZhabotinsky | 20 nghìn | Ứng viên tốt nhất |
| Cảnh sát mức 3 | [Police car](https://sketchfab.com/3d-models/none-9166b13b6ae341f4bfc093edb71d74f4) | jeandiz | 256 nghìn | Giảm lưới, soi xem có giống xe thật |
| Xe chìm | [Negotiator '80](https://sketchfab.com/3d-models/none-892b2684fb37442299bfad9222cf331c) | DanielZhabotinsky | 20 nghìn | |
| SUV hạng nặng | [Generic SUV Police](https://sketchfab.com/3d-models/none-259fc16c23d548ba8d5802c563d8ebdc) | mk2design | 9 nghìn | Ít chi tiết, cần nâng cấp |
| Xe SWAT | [MD '84 Armored](https://sketchfab.com/3d-models/none-26e809cce40e4359a3199649f12ef295) | DanielZhabotinsky | 20 nghìn | |
| Xe dân | [Generic passenger car pack](https://sketchfab.com/3d-models/none-20f9af9b8a404d5cb022ac6fe87f21f5) | comrade1280 | 69 nghìn cả gói | Tác giả nói không giống xe thật |

Bốn xe của DanielZhabotinsky cùng một phong cách với xe cảnh sát, nên lấy làm xương sống để hình ảnh đồng bộ.

### Người, thành phố, vật liệu

| Hạng mục | Nguồn | Giấy phép |
|---|---|---|
| SWAT | [S.W.A.T. Operator Remaster](https://sketchfab.com/3d-models/none-f6923917c8014578b1c1cb2b4c249268), jeandiz, 72 nghìn tam giác | CC-BY. Ghép từ đồ của nhiều tác giả, phải kiểm từng phần |
| Nhân vật thường | [Eric Rigged](https://sketchfab.com/3d-models/none-a46bc9f67aaa415bb4f3241eef900e7f), Renderpeople, 21 nghìn tam giác, có xương | CC-BY |
| Động tác đánh nhau | Mixamo | Dùng trong game thương mại được, không được phát tán tệp gốc |
| Nhà cửa | [Poly Haven](https://polyhaven.com/models): mặt tiền chung cư và nhà máy ghép khối, thang thoát hiểm, đèn đường, rào bê tông, cột điện | CC0 |
| Nhà nhìn từ xa | [CCity Building Set 1](https://sketchfab.com/3d-models/none-a2d5c7bfcc2148fb8994864c43dfcc97), 18 nghìn tam giác | CC-BY. Tác giả làm để nhìn từ trên cao, chỉ đặt ở xa |
| Đường đèo | [American Road](https://sketchfab.com/3d-models/none-9558c1673bff4ec7b1c7154e4826699e), jimbogies | CC-BY |
| Bàn chông | [Traffic Spikes](https://sketchfab.com/3d-models/none-87e348bfe6484e45808bd5c84b56cc55), syedabbas0815 | CC-BY |
| Bầu trời, vật liệu | Poly Haven: 1.088 HDRI, 879 bộ texture | CC0 |

### Còn thiếu

- **Nhân vật và động tác (đã xong):** Microsoft Rocketbox (MIT) và Mesh2Motion (CC0), thay cho các mẫu ở bảng trên.
- **Trực thăng cảnh sát:** mẫu MD-902 tìm được có tên tệp giống đồ lấy từ game khác, nên tránh.
- **Âm thanh:** động cơ, còi hú, va chạm, lốp, đấm, mưa đã tổng hợp bằng mã trong `src/sound.ts`. Chưa có đài cảnh sát và nhạc.

### Quy tắc giấy phép

1. Không dùng mô hình lấy từ game khác, kể cả khi người đăng gắn CC-BY.
2. Không dùng City Sample của Epic (thành phố Matrix): chỉ được dùng với Unreal.
3. Không dùng tên, logo hay kiểu dáng xe thật. Tòa Mỹ từng xử cho Call of Duty thắng vụ Humvee, nhưng đó là một vụ cụ thể, không phải giấy phép chung cho game đua xe.
4. Không dùng tên Need for Speed, Blacklist, Rockport, Cross, hay xe và nhạc của EA. Chỉ học cách chơi.
5. Mỗi tài nguyên có một dòng trong `docs/LICENSES.md` trước khi đưa vào dự án: tên, tác giả, link, giấy phép, đã sửa gì.
6. Kho mã để riêng tư, tệp Mixamo gốc không đưa lên kho công khai.

## 8. Kỹ thuật

| Phần | Cách làm |
|---|---|
| Vật lý xe | Tự viết trong `src/drive.ts`, kiểu arcade |
| Luật chơi | `src/world.ts`, `chase.ts`, `game.ts`, `fight.ts` không dính phần hình, nên máy chơi thử được cả 100 màn ngoài trình duyệt |
| Bản đồ | Lưới phố sinh từ `public/data/maps.json`, đổi map không tải lại trang |
| Đánh nhau | Máy trạng thái, có khung thời gian cho ra đòn, trúng, phản đòn. Tự hút nhẹ về mục tiêu. Luật ở `src/fight.ts`, hình ở `src/people.ts` |
| Hư hỏng xe | Đã có móp méo đúng chỗ va, trầy sơn, nứt kính, tắt một bên đèn, khói và mảnh văng. Chưa ảnh hưởng tới sức xe |
| Thông số | Nằm trong tệp JSON để chỉnh mà không sửa code |
| Kiểm thử | Test logic chạy không cửa sổ. Bot tự lái đo FPS và tỷ lệ bị bắt. Không khóa chuột hay bật cửa sổ lên màn hình anh |

**Bản đồ hiện có:** 10 khu phố dạng ô vuông, từ khoảng 740 × 740 m tới 1290 × 890 m. Chưa có cao tốc, đường cong hay đèo.

## 9. Các giai đoạn

Mỗi giai đoạn có một điều kiện qua cửa. Chưa đạt thì sửa, không đi tiếp.

| GĐ | Làm gì | Qua cửa khi |
|---|---|---|
| **0. Đo máy (xong)** | Dựng một góc phố ướt với 1 xe và 8 xe cảnh sát, đo FPS và VRAM | Đạt 60 FPS ở 1080p, anh xem ảnh và ưng hướng hình |
| **1. Cảm giác lái (xong bản đầu, chờ anh lái thử)** | 1 xe, đường thử khối xám, camera, drift, nitro, Speedbreaker | Anh chạy vòng vòng không mục tiêu mà vẫn thấy vui |
| **2. Truy đuổi (xong bản đầu, chưa có tiền truy nã)** | AI cảnh sát mức 1–3, chốt chặn, thanh BẮT, cắt đuôi, tiền truy nã | Thua thì hiểu vì sao, và muốn thử lại |
| **3. Đánh nhau (xong bản đầu, chờ anh chơi thử)** | Tay đôi, phản đòn, kết liễu bằng xe, xuống và lên xe, cướp xe cảnh sát | Vào và ra trận mượt, trận dưới 40 giây |
| **4. Bản chơi thử** | Một khu phố đạt chất lượng cuối, 1 cuộc đua, 1 đối thủ, âm thanh | 10 phút trọn vẹn, giữ 60 FPS. **Anh quyết làm tiếp hay không** |
| **5. Mở rộng** | Đủ 2 × 2 km, 5 đối thủ, 6–8 xe, garage, nâng cấp, mức 4–5, trùm | Chơi được từ đầu đến cuối |
| **6. Hoàn thiện** | Cân bằng, tay cầm, cài đặt đồ họa, trang ghi công, đóng gói | Không lỗi chặn, đủ giấy phép |

**Không làm ở bản đầu:** chơi mạng, thành phố cỡ GTA, người đi bộ, súng, xe méo như thật, ngày đêm tự do.

## 10. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Lái và đánh rời rạc như hai game | Làm thử sớm ở GĐ 3 bằng khối xám, trước khi đổ công vào đồ họa |
| 3 GB VRAM không đủ | Đo ngay ở GĐ 0. Giảm texture, dùng chung vật liệu, thu nhỏ bản đồ |
| Mô hình từ nhiều tác giả nhìn chắp vá | Lấy một nhóm xe làm chuẩn, làm lại vật liệu theo cùng một bộ |
| Động tác đánh nhau cứng | Ít đòn nhưng kỹ: khoảng 15 động tác, thêm khựng hình, rung và âm thanh |
| Phình phạm vi | Bám danh sách không làm ở mục 9 |

## 11. Anh cần quyết

1. **Engine và máy:** đã chốt Three.js.
2. **Mục đích:** bán, phát miễn phí hay chơi riêng? Plan đang giả định có thể bán, nên lọc giấy phép chặt.
3. **Mô hình nhân vật:** đã có, từ Microsoft Rocketbox.

## Nguồn

- Truy đuổi Most Wanted: [StrategyWiki](https://strategywiki.org/wiki/Need_for_Speed%3A_Most_Wanted/Pursuit_system), [Wikipedia](https://en.wikipedia.org/wiki/Need_for_Speed:_Most_Wanted_(2005_video_game)), [GameSpot](https://www.gamespot.com/reviews/need-for-speed-most-wanted-review/1900-6140377/) (đọc qua trích đoạn tìm kiếm)
- Đánh nhau và cướp xe: [Prima Games](https://primagames.com/eguides/sleeping-dogs-eguide/essentials/how-to-play/how-to-go-above-the-law), [PC Gamer](https://www.pcgamer.com/sleeping-dogs-review/) (đọc qua trích đoạn tìm kiếm)
- GTA V trên GTX 970M: [Notebookcheck](https://www.notebookcheck.net/GTA-V-Benchmarked.140881.0.html)
- Unreal: [cấu hình khuyến nghị](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine), [City Sample chỉ dùng với Unreal](https://forums.unrealengine.com/t/license-question-city-sample/1185301)
- Giấy phép: [Mixamo](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775), [MetaHuman](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/), [vụ Humvee](https://www.hollywoodreporter.com/thr-esq/call-duty-wins-first-amendment-victory-use-humvees-1287882)
