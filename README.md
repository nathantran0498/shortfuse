# Shortfuse

Bản web có Trường Tập Bắn (5 bia trong 60 giây) và Sinh tử đội với bot.

## Chơi trên trình duyệt

Từ thư mục gốc, chạy `python3 -m http.server 3000`, mở http://localhost:3000 và chọn chế độ chơi. Bản web dùng Three.js và tải mô hình trực tiếp từ thư mục `models/`.

Dùng WASD để di chuyển, giữ Shift để chạy, di chuột để ngắm, nhấn chuột trái để bắn và R để nạp đạn. Esc tạm dừng trò chơi.

## Sinh tử đội trên web

Vào [Cảng Đôi](./deathmatch.html). Bạn và hai đồng đội máy đấu với ba bot đội cam. Mỗi lần hạ đối thủ được một điểm. Đội đầu tiên đạt 15 điểm hoặc dẫn trước khi hết 3 phút sẽ thắng. Hồi sinh sau 2,5 giây. Chế độ này chạy cục bộ trong trình duyệt, chưa hỗ trợ đấu mạng.

- **2** chọn USP giảm thanh, vũ khí phụ. **3** rút dao găm. Ô 1 được để trống.
- Với dao, nhấn chuột trái để chém nhẹ, chuột phải để đâm mạnh. Mỗi lần nhấn thực hiện một đòn. Phải hướng về mục tiêu khi đòn chạm. R chỉ nạp đạn cho USP.
- **V** đổi giữa góc nhìn thứ nhất và thứ ba khi ở Cảng Đôi. Camera tự thu gần khi lùi sát vật chắn.
- Có thể dùng các phím mũi tên để ngắm và Space để bắn hoặc chém nhẹ nếu trình duyệt chặn khóa chuột.

| Đòn dao | Sát thương | Thời điểm chạm | Thời gian giữa hai đòn | Tầm tối đa |
| --- | ---: | ---: | ---: | ---: |
| Chém nhẹ | 35 | 0,14 s | 0,45 s | 1,78 m |
| Đâm mạnh | 80 | 0,30 s | 0,90 s | 2,03 m |

## Dùng lại bản đồ và mẫu Scout

Mở [trang xem Scout](./scout.html) để chọn góc nhìn, đổi vũ khí và xem chậm từng động tác. Khi xem toàn thân, có thể kéo để xoay, cuộn để phóng to, đổi màu đội và bật khung xương. Nút tải GLB lưu mẫu tương ứng với góc nhìn đang chọn.

- `models/Scout.glb` có 61 xương, gồm thân, đầu, vai, cánh tay, cổ tay, ngón tay, hông, chân, bàn chân và mũi chân. Trục Y hướng lên, nhân vật nhìn về −Z. Dùng vật liệu `Team` để đổi màu. Xương gốc là `Root`. Cụm vũ khí gắn vào `Chest` qua `WeaponMount`.
- `Hold` tạo chuyển động thở, `Walk` điều khiển hông và chân. Có thể phát hai lớp này cùng chuyển động tay. Tư thế mặc định cầm USP. Phát `KnifeHold` lặp lại khi cầm dao.
- Hai góc nhìn dùng chung tên và thời lượng hoạt ảnh vũ khí. USP có `Draw`, `Fire`, `Reload`. Dao có `KnifeDraw`, `KnifeHold`, `Slash`, `Stab`. Giữ cả cây đối tượng khi nhập để chuyển động tay, vũ khí và băng đạn khớp nhau.
- `models/Port.glb` có dữ liệu va chạm trên nút `Port`. Trong `extras`, mỗi phần tử `walls` gồm tọa độ tâm X, Z, chiều rộng, chiều sâu và chiều cao tính bằng mét. `bounds` chứa nửa kích thước sân. `spawns` chứa ba điểm xuất phát. Xoay 180° quanh tâm để có vị trí đội đối diện.
- Chạy `node tests/arena.mjs` với Node 22.7 trở lên để kiểm tra đối xứng, đường đi, khung xương và hoạt ảnh vũ khí.

## Dự án Godot

Bản Godot hiện chỉ có Trường Tập Bắn. Mở `godot/project.godot` bằng Godot 4.7 rồi nhấn F5 để chạy bản mẫu Godot. Nhấn R trong lúc chơi để nạp đạn hoặc sau khi kết thúc để chơi lại.

## Mẫu tay và chuyển động

Mở [trang xem tay](./hands.html) qua máy chủ web để thử từng ngón, cổ tay và khung xương. Chọn **Xem tay cầm USP** để phát từng động tác ở tốc độ thực hoặc chậm 4 lần.

- `models/Hands-Base.glb` chứa hai tay mở, mỗi bên có 21 xương đã gắn trọng số. Dùng mẫu này để thiết kế tay mới.
- `models/Hands.glb` chứa rig góc nhìn thứ nhất với USP, dao và các hoạt ảnh tương ứng.
- Hai mẫu dùng cùng tên xương và có tư thế gốc khác nhau. Khi đổi mẫu, căn lại tư thế cầm trước khi chuyển hoạt ảnh.
