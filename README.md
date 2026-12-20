# Shortfuse

Demo FPS chơi đơn. Bắn trúng 5 bia trong 60 giây.

## Chơi trên trình duyệt

Từ thư mục gốc, chạy `python3 -m http.server 3000`, mở http://localhost:3000 và chọn **Vào Trường Tập Bắn**. Bản web dùng Three.js và tải mô hình trực tiếp từ thư mục `models/`.

Dùng WASD để di chuyển, giữ Shift để chạy, di chuột để ngắm, nhấn chuột trái để bắn và R để nạp đạn. Esc tạm dừng trò chơi.

## Dự án Godot

Mở `godot/project.godot` bằng Godot 4.7 rồi nhấn F5 để chạy bản mẫu Godot. Nhấn R trong lúc chơi để nạp đạn hoặc sau khi kết thúc để chơi lại.

## Mẫu tay và chuyển động

Mở [trang xem tay](./hands.html) qua máy chủ web để thử từng ngón, cổ tay và khung xương. Chọn **Xem tay cầm USP** để phát từng động tác ở tốc độ thực hoặc chậm 4 lần.

- `models/Hands-Base.glb` chứa hai tay mở, mỗi bên có 21 xương đã gắn trọng số. Dùng mẫu này để thiết kế tay mới.
- `models/Hands.glb` chứa tư thế cầm USP và hai hoạt ảnh `Fire` (0,29 giây) và `Reload` (1,94 giây). Giữ cả cây đối tượng khi nhập để các chuyển động của tay, cò, thân trượt và hai băng đạn khớp nhau.
- Hai mẫu dùng cùng tên xương và có tư thế gốc khác nhau. Khi đổi mẫu, căn lại tư thế cầm trước khi chuyển hoạt ảnh.
