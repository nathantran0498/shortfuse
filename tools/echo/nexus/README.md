# Shortfuse · ECHO 04 / NEXUS

[**ECHO-04-Play.html**](PLAYTEST.md) là bản chiến đấu bốn đợt, có đồng đội AI, ECHO Squad và hai cảnh kết.

**NEXUS-3D.html** là bản đi thử ngoại tuyến. Mở file đã tải bằng Chrome hoặc Edge trên máy hỗ trợ WebGL 2. Chờ game giải nén mô hình. Góc đầu tiên nhìn vào The Architect. Bấm **1** nếu muốn đi từ cửa thang MIRAGE.

**NEXUS.glb** chứa kiến trúc tĩnh theo mét, vật liệu, texture, đèn và các cụm cơ khí ở trạng thái ban đầu. Dùng Blender để mở qua File → Import → glTF 2.0. Mô hình nhân vật mẫu, chuyển động, hạt sáng, quầng đèn, phản chiếu sàn theo góc nhìn và điều khiển có trong HTML. Tùy phần mềm mở GLB, ánh sáng có thể khác bản trong game.

## Đi thử

Dùng **WASD** để đi, **Shift** để chạy. Kéo chuột hoặc chọn **Khóa chuột** rồi nhấn Esc để thả. Bấm **F** hoặc nút tương tác trên màn hình. Trên màn hình cảm ứng, dùng cần bên trái và vuốt để nhìn. Bấm **H** để ẩn giao diện. Mục **Góc xem** có 16 vị trí. Dùng **Hiển thị** để ẩn nhân vật, tắt phản chiếu khi máy chậm hoặc đặt lại cảnh.

| Phím | Địa điểm | Thao tác thử |
|---|---|---|
| 1 | Cầu dẫn quang | Bấm F ở nửa trái hoặc phải để thử đường laser. Đi tới gần bàn điều khiển cuối cầu rồi bấm F để xoay nhịp cầu. Đợi cầu tự trở về trước khi bước lên. |
| 2 | Kho A và B | Bấm F để đổi cửa chớp và kiểm tra đường ngắm chéo qua khe giữa hai kho. |
| 3 | Phòng in Replica | Bấm F để khép cửa, dựng kính và quét cả bốn buồng trong 2,7 giây. Kính hạ trước khi cửa mở lại. Bấm F lần nữa để dừng sớm. Tại dây chuyền trước phòng in, F hãm hoặc chạy bộ cấp điện. |
| 4 | The Architect | Đứng trong sân, bấm F để khóa cửa và dịch vách. Bấm lần hai để mở giáp lõi, lần ba để mở lại sân. Khi ở gần trạm A hoặc B, F điều khiển riêng trạm đó. |
| 5 | Lối thoát | Bấm F để trở lại cầu dẫn. |

Đổi góc sẽ đặt lại cửa và vách để có thể tự do khảo sát. Các cơ cấu vận hành theo lệnh thử. Bản này chưa có chiến đấu, AI, tính sát thương, phần thưởng hoặc phim kết.

## Dựng lại từ mã nguồn

Từ thư mục gốc của Shortfuse, dùng Bob, Blender 4.3, OpenCV, NumPy, Node 24, esbuild, Playwright và Chromium. Đặt thư mục ECHO có các thư mục con Architect/Motion và Replica/Motion tại ../shared/Shortfuse/ECHO, hoặc trỏ ECHO_ART_DIR tới thư mục nguồn. Các mô hình và chất liệu dùng đường dẫn cục bộ.

~~~sh
bash tools/echo/nexus/prepare.sh
node --test tests/echo-nexus.mjs
node tools/echo/nexus/build.mjs
W=1280 SAVE=1 node tools/echo/nexus/verify.mjs ui export Core Replica Print Bridge Relay Red Factory Halo Glass
node tools/echo/nexus/verify.mjs release
python3 tools/echo/nexus/validate.py
~~~

Bộ dựng lấy vật liệu nền từ ba lớp bề mặt riêng của NEXUS và dùng lại lớp kính, lưới thông gió, mặt chống trượt cùng quy trình phản chiếu của các màn trước. Các hàm trong src/maps/nexus-layout.js cung cấp vùng đi lại, va chạm và kiểm tra đường đi cho bốn khu. Bản chiến đấu dùng cùng dữ liệu hình học để tính đường đạn, cửa khóa và đường đi của AI.

## Đóng gói bản chiến đấu

Chạy sau khi đã chuẩn bị mô hình NEXUS và các bản thử BREACH, TRANSIT, MIRAGE. `ECHO_PACK` trỏ tới thư mục các rig nén của BREACH, `MIRAGE_PACK` chứa Myth và Juggernaut, `ACTOR_DIR` chứa Architect và Replica. Mặc định dùng các thư mục trong `../scratch`. Để trống `PLAY_CHECK` khi xuất bản chơi thử.

~~~sh
python3 tools/echo/breach/pack.py ../shared/Shortfuse/ECHO ../scratch/echo-play/cache
node tools/echo/mirage/pack.mjs
node --test tests/echo-nexus*.mjs
node tools/echo/nexus/play-build.mjs
~~~

Có thể truyền đường dẫn HTML đích làm đối số cuối. Bản HTML tự chứa mô hình, vật liệu, âm thanh, phông chữ và mã game.
