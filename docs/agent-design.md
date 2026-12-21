# Quy chuẩn thiết kế đặc vụ Shortfuse

Áp dụng cho mọi đặc vụ mới và các lần làm lại hình ảnh. Dùng Dune làm mốc cho cách vẽ nhân vật, Suture cho thao tác hai mục tiêu và Bastion cho thao tác chọn điểm trên bản đồ.

## 1. Chân dung và icon nhận diện

| Dune | Bastion | Myth | Miro | Scout | Suture |
|:--:|:--:|:--:|:--:|:--:|:--:|
| ![Dune](../models/agents/Dune-card.webp) | ![Bastion](../models/agents/Bastion-card.webp) | ![Myth](../models/agents/Myth-card.webp) | ![Miro](../models/agents/Miro-card.webp) | ![Scout](../models/agents/Scout-card.webp) | ![Suture](../models/agents/Suture-card.webp) |
| ![Dune](../models/agents/Dune.webp) | ![Bastion](../models/agents/Bastion.webp) | ![Myth](../models/agents/Myth.webp) | ![Miro](../models/agents/Miro.webp) | ![Scout](../models/agents/Scout.webp) | ![Suture](../models/agents/Suture.webp) |

- Vẽ bán thân theo phong cách minh họa game chiến thuật. Dựng khối bằng mảng sáng tối dứt khoát, giữ những vệt cọ nhỏ ở rìa. Tập trung chi tiết vào mắt, tóc hoặc mặt nạ. Chọn góc ba phần tư hướng sang phải, cằm hơi nâng, máy nhìn hơi từ dưới lên.
- Giữ trọn đỉnh đầu và phụ kiện quan trọng. Đặt đường mắt gần một phần ba phía trên, hai vai chạm mép dưới. Thử cả khung dọc lớn và ô chọn bị cắt ở hai bên.
- Chọn một màu chủ đạo, một màu nhấn và một dấu hiệu nhận diện có thể đọc ở kích thước nhỏ. Với Dune, đó là khăn chàm viền vàng và viên ngọc lam hình thoi. Mỗi đặc vụ mới cần dấu hiệu riêng.
- Nền có vệt cọ chéo, sáng hơn phía sau vai. Dùng ánh viền để tách nhân vật, tránh chữ, logo hoặc khung in sẵn. Đặt tên và vai trò bằng giao diện Be Vietnam.
- Tạo icon từ chân dung đã duyệt. Giữ cùng hướng nhìn, nét mặt, màu sắc và phụ kiện. Cắt sát đầu đến cổ, kết thúc bằng cạnh vát dưới cằm, bỏ vai và nền. Kiểm tra viền trên cả nền sáng lẫn tối.

| Tệp trong `models/agents/` | Quy cách | Vị trí dùng |
| --- | --- | --- |
| `Tên-card.webp` | Thẻ dọc cao khoảng 720 px, rộng 430–480 px, có nền | Màn chọn đặc vụ |
| `Tên.webp` | Cao 224 px, giữ tỷ lệ tự nhiên, nền trong suốt có kênh alpha | Đội hình, bảng điểm, thông báo hạ gục, báo cáo sát thương |

Tên tệp phải khớp chữ hoa và chữ thường với khóa trong [agents.js](../agents.js). Dùng [avatars.js](../avatars.js) để lấy ảnh. Trên model 3D, giữ dấu hiệu nhận diện ở cả hai phe, dành một phần trang phục cho màu đội. Giữ lại rig tay, khớp ngón và vị trí cầm vũ khí. Kiểm tra cả tay người chơi lẫn model toàn thân.

## 2. Icon kỹ năng và thanh HUD

![Thanh kỹ năng Dune và các mẫu bong bóng thao tác](agent-hud.svg)

- Vẽ bốn biểu tượng riêng theo thứ tự **Q · C · E · X**. SVG có `viewBox="0 0 48 48"`, màu trắng `#fff`, nền xuyên thấu. Dùng mảng đặc, khoảng âm và nét tròn khoảng 3 đơn vị. Không gắn ảnh bitmap, ô nền, chữ hoặc màu riêng của tướng vào SVG.
- Thể hiện cơ chế chính bằng hình dễ phân biệt. Dune dùng màn cát dựng đứng, xoáy hút xuống, cầu cát và lốc xoáy. Kiểm tra ở cỡ 24–32 px. Nếu kỹ năng hạ gục đối thủ, dùng lại đúng SVG trên killfeed.
- Từ trên xuống là icon, thanh lượt dùng và phím. Một lượt tương ứng một đoạn ngang có cùng chiều rộng. Còn lượt dùng màu `#59ff91`, đã dùng màu `#89939b`. X dùng một chấm cho mỗi điểm tối đa.
- Chỉ hiện số giây hồi, tiến độ hoặc dấu ↻ khi có tác dụng. Không hiện tên kỹ năng trong thanh HUD. Giữ tên, phím và số lượt trong `aria-label`.

## 3. Bong bóng hướng dẫn thao tác

Dùng `skillSlot` và `mouseHint` trong [skill-icons.js](../skill-icons.js) cùng `.skillHint` trong [agents.css](../agents.css). Bong bóng nằm chính giữa phía trên kỹ năng đang trang bị. Đuôi tam giác trỏ xuống đúng icon. Dùng nền xanh đen, viền tím nhạt và chuột trắng tô sáng đúng nửa nút. Chỉ dùng hình trong bong bóng. Mô tả tiếng Việt nằm trong nhãn hỗ trợ đọc màn hình.

| Tình huống | Chuột trái | Chuột phải |
| --- | --- | --- |
| Ném, đặt, gắn tường, điều khiển drone | Quỹ đạo, mũi tên đặt, mũi tên vào tường hoặc tay cầm | Dấu × hủy |
| E của Suture | Mũi tên thẳng vào đồng đội | Mũi tên quay về bản thân |
| Bản đồ cổ tay Bastion | Ghim để chọn hoặc bỏ điểm | Dấu ✓ xác nhận, mờ khi chưa chọn điểm |
| Laser Scout | Tâm ngắm | Ẩn nửa phải vì không có thao tác |

- Tô xanh ngọc cho thao tác chính, tím nhạt cho thao tác phụ và đỏ cho hủy. Khi vị trí sai, chuyển viền cùng biểu tượng chính sang đỏ.
- Chỉ hiện thao tác có thể dùng. Ẩn khi kích hoạt tức thì, hết lượt, đã thả kỹ năng, đang xem camera hoặc drone, hoặc khi hủy trang bị. Tái kích hoạt bằng phím dùng dấu ↻.
- Với thao tác mới, bổ sung vào `actions` và `clicks`. Kiểm tra nút đã tô sáng thực hiện đúng hành động trong [casting.js](../casting.js).

## 4. Kiểm tra trước khi tích hợp

1. Đặt thẻ mới cạnh các thẻ ở trên. So tỷ lệ mặt, ánh viền, khoảng trống và độ rõ khi thu nhỏ.
2. Kiểm tra icon trên nền sáng, tối và các dòng killfeed sát nhau. Xem cả màu đỏ và xanh trong [phòng xem nhân vật](../scout.html?hero=Dune).
3. Kiểm tra từng phím khi sẵn sàng, đang cầm, dùng sai vị trí, đã dùng, hết lượt và đang hồi. Thử hủy bằng chuột phải rồi đổi vũ khí. Kiểm tra cả trường hợp một và hai nút chuột.
4. Thêm ánh xạ thao tác mong đợi trong [tests/effects.mjs](../tests/effects.mjs) và chạy `node --test tests/*.mjs`. Số đặc vụ có thể tăng mà đội Đặt Bom vẫn gồm năm người mỗi bên.
