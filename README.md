# Shortfuse

Bản web có Trường Tập Bắn (5 bia trong 60 giây) và Sinh tử đội với bot.

## Chơi trên trình duyệt

Từ thư mục gốc, chạy `python3 -m http.server 3000`, mở http://localhost:3000 và chọn chế độ chơi. Bản web dùng Three.js và tải mô hình trực tiếp từ thư mục `models/`.

Dùng WASD để di chuyển, giữ Shift để chạy, di chuột để ngắm, nhấn chuột trái để bắn và R để nạp đạn. Esc tạm dừng trò chơi.

## Vết đạn, vết dao và âm thanh

AK-47 để lại lỗ lớn có mép sứt, USP có vết nhỏ hơn. Khi đứng sát tường hoặc cúi nhìn sàn, chém nhẹ tạo vết xước theo đường mũi dao, đâm mạnh tạo vết ngắn. Mỗi sân giữ tối đa 96 vết gần nhất và xóa khi bắt đầu lượt mới.

Nhấn **Esc** để chỉnh âm lượng. Cả hai chế độ dùng chung mức âm lượng. Âm thanh được tổng hợp trên trình duyệt sau khi vào chơi. Tiếng tháo băng, lắp băng và kéo khóa nòng đi theo hoạt ảnh. Trong Cảng Đôi, tiếng bot và súng rơi thay đổi theo hướng và khoảng cách. Vứt súng về phía tường để nghe hai tiếng va vào tường rồi chạm đất.

## Sinh tử đội trên web

Vào [Cảng Đôi](./deathmatch.html). Bạn và hai đồng đội máy đấu với ba bot đội cam. Mỗi lần hạ đối thủ được một điểm. Đội đầu tiên đạt 15 điểm hoặc dẫn trước khi hết 3 phút sẽ thắng. Hồi sinh sau 2,5 giây. Chế độ này chạy cục bộ trong trình duyệt, chưa hỗ trợ đấu mạng.

- **1** chọn AK-47, giữ chuột trái để bắn liên thanh. **2** chọn USP giảm thanh. **3** rút dao. **R** thay băng. Trường Tập Bắn cho dùng ngay cả ba vũ khí.
- **B** mở cửa hàng, tạm dừng trận với bot. B hoặc nút Trở lại trận đóng cửa hàng.
- **G** vứt súng đang cầm. Ngắm vào súng dưới đất trong phạm vi 3,25 m rồi nhấn **F** để nhặt và đổi khẩu cùng ô. Chạy qua súng tự nhặt khi ô đó trống. Số viên còn trong băng được giữ nguyên, kể cả khi băng rỗng.
- **Esc** tạm dừng và chỉnh độ nhạy chuột hoặc âm lượng. Trình duyệt lưu mức đã chọn cho cả hai chế độ.
- Với dao, nhấn chuột trái để chém nhẹ, chuột phải để đâm mạnh. Mỗi lần nhấn thực hiện một đòn. Phải hướng về mục tiêu khi đòn chạm.
- **V** đổi giữa góc nhìn thứ nhất và thứ ba khi ở Cảng Đôi. Camera tự thu gần khi lùi sát vật chắn.
- Có thể dùng các phím mũi tên để ngắm và Space để bắn hoặc chém nhẹ nếu trình duyệt chặn khóa chuột.

| Đòn dao | Sát thương | Thời điểm chạm | Thời gian giữa hai đòn | Tầm tối đa |
| --- | ---: | ---: | ---: | ---: |
| Chém nhẹ | 35 | 0,14 s | 0,45 s | 1,78 m |
| Đâm mạnh | 80 | 0,30 s | 0,90 s | 2,03 m |

## Cửa hàng và thưởng round

Mỗi trận Cảng Đôi là một round. Bắt đầu với 800$, USP miễn phí và dao. Khi bị hạ, người chơi mất giáp và đánh rơi các súng đang có. Hồi sinh với USP và dao. Giáp mới thay giáp cũ và hấp thụ 66% sát thương cho tới khi hết điểm giáp. Giáp nhẹ giá 450$ có 25 điểm, giáp nặng giá 1.000$ có 50 điểm.

| Súng | Giá | Băng | Đầu | Thân | Chân |
| --- | ---: | ---: | ---: | ---: | ---: |
| AK-47 | 2.900$ | 30 | 160 | 40 | 33 |
| USP | 0$ | 12 | 78 | 26 | 22 |

Mỗi người nhận 200$ cho mạng đầu tiên trong round và 50$ cho từng mạng tiếp theo. Thắng nhận 2.900$ và xóa chuỗi thua. Thua lần đầu nhận 1.900$, lần hai liên tiếp nhận 2.500$, từ lần ba nhận 2.900$. Hòa giữ chuỗi và không có thưởng kết quả. Chọn **Round tiếp theo** để giữ tiền, chuỗi thua và trang bị còn lại. Tải lại trang bắt đầu phiên mới.

## Dùng lại bản đồ và mẫu Scout

Mở [trang xem Scout](./scout.html) để chọn góc nhìn, đổi vũ khí và xem chậm từng động tác. Khi xem toàn thân, có thể kéo để xoay, cuộn để phóng to, đổi màu đội và bật khung xương. Nút tải GLB lưu mẫu tương ứng với góc nhìn đang chọn.

- `models/Scout.glb` có 61 xương, gồm thân, đầu, vai, cánh tay, cổ tay, ngón tay, hông, chân, bàn chân và mũi chân. Trục Y hướng lên, nhân vật nhìn về −Z. Dùng vật liệu `Team` để đổi màu. Xương gốc là `Root`. Cụm vũ khí gắn vào `Chest` qua `WeaponMount`.
- Mở [Trúng đạn](./scout.html#impact) để xem ở tốc độ thường hoặc chậm 4 lần. Các đoạn `HitHead`, `HitBody`, `HitLegL`, `HitLegR` tác động lên tư thế hiện tại trong 0,42 giây. Hiệu ứng tia trắng được dựng trong `reactions.js`.
- `DeathFront`, `DeathBack`, `DeathLeft`, `DeathRight` đặt tên theo hướng đạn đến so với hướng nhìn của Scout. Ví dụ, `DeathFront` là trúng đạn từ phía trước và ngã ngửa. Mỗi đoạn dài 1,23 giây, giữ tư thế cuối cho đến khi hồi sinh.
- `Hold` tạo chuyển động thở, `Walk` điều khiển hông và chân. Có thể phát hai lớp này cùng chuyển động tay. Tư thế mặc định cầm USP. Phát `KnifeHold` lặp lại khi cầm dao.
- Hai góc nhìn dùng chung tên và thời lượng hoạt ảnh vũ khí. AK-47 có `AKHold`, `AKDraw`, `AKFire`, `AKReload`. USP có `Draw`, `Fire`, `Reload`. Dao có `KnifeDraw`, `KnifeHold`, `Slash`, `Stab`. Giữ cả cây đối tượng khi nhập để chuyển động tay, vũ khí và băng đạn khớp nhau.
- `models/Port.glb` có dữ liệu va chạm trên nút `Port`. Trong `extras`, mỗi phần tử `walls` gồm tọa độ tâm X, Z, chiều rộng, chiều sâu và chiều cao tính bằng mét. `bounds` chứa nửa kích thước sân. `spawns` chứa ba điểm xuất phát. Xoay 180° quanh tâm để có vị trí đội đối diện.
- Chạy `node tests/arena.mjs`, `node tests/game-assets.mjs`, `node tests/reactions.mjs`, `node tests/weapon-effects.mjs` và `node tests/economy.mjs` với Node 22.7 trở lên để kiểm tra đối xứng, đường đi, khung xương và hoạt ảnh vũ khí.

## Dự án Godot

Bản Godot hiện chỉ có Trường Tập Bắn. Mở `godot/project.godot` bằng Godot 4.7 rồi nhấn F5 để chạy bản mẫu Godot. Nhấn R trong lúc chơi để nạp đạn hoặc sau khi kết thúc để chơi lại.

## Mẫu tay và chuyển động

Mở [trang xem tay](./hands.html) qua máy chủ web để thử từng ngón, cổ tay và khung xương. Chọn **Xem tay cầm USP** để phát từng động tác ở tốc độ thực hoặc chậm 4 lần.

- `models/Hands-Base.glb` chứa hai tay mở, mỗi bên có 21 xương đã gắn trọng số. Dùng mẫu này để thiết kế tay mới.
- `models/Hands.glb` chứa rig góc nhìn thứ nhất với USP, dao và các hoạt ảnh tương ứng.
- Hai mẫu dùng cùng tên xương và có tư thế gốc khác nhau. Khi đổi mẫu, căn lại tư thế cầm trước khi chuyển hoạt ảnh.
