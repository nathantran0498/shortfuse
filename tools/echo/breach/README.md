# BREACH · Thiết kế bản đồ 3D

Tuyến đi của Stage 1 dài 170 m tính theo trục Z của cả khu. Trục Y hướng lên. Người chơi xuất phát ở đầu đường đèo, đi theo hướng Z giảm dần đến hầm. Sân sau thấp hơn cổng 4,5 m. Đầu cầu A có dốc lên 1,4 m. Vị trí của Sentinel dùng để kiểm tra kích thước, đường vòng và tầm nhìn. Bản khảo sát chạy riêng với menu Chiến dịch.

## Đi thử

Tải BREACH.html rồi mở bằng Chrome hoặc Edge có WebGL 2. Mọi tài nguyên hiển thị đã được nhúng vào HTML. Dùng WASD hoặc các phím mũi tên để đi, Shift để chạy, kéo chuột để nhìn. Nhấp đúp vào cảnh để khóa chuột, Esc để thả. F để tương tác. M mở sơ đồ 3D đã ẩn mái. Kéo để xoay, cuộn để phóng to. Nhấn H để ẩn giao diện. Các phím 1–4 đưa người xem đến đầu khu tương ứng và đặt lại trạng thái nhiệm vụ theo khu đó. Trên điện thoại dùng cần ảo, vuốt màn hình và chạm nút tương tác.

1. Đến sát đuôi xe tải rồi nhấn F để xe qua trạm, hoặc mở cửa phụ ở bảng cạnh chòi gác. Băng qua kho hàng.
2. Tắt hai trạm trên sân theo thứ tự tùy chọn. Dây cam đến cầu A. Dây xanh ngọc đến trạm B. Cửa CONTROL mở khi cả hai trạm đã tắt.
3. Đi qua cửa phía đông. Bấm F ở máy giữa phòng để mở thang. Máy bên cạnh đổi phía chắn. Vào giữa thang, bấm F để xuống bãi hàng. Có thể đi ngược lại.
4. Đi giữa sân hoặc qua lối bảo trì có mái. Đến bảng bên phải cửa TRANSIT để mở hầm nhà ga. Có thể đi vào 14 m đầu của đoạn hầm dài 50,4 m. Phần đường ray khuất dần phía sau dùng cho cảnh chuyển màn.

Bản GLB là cảnh tĩnh theo mét, có các nhóm cửa, xe tải, thang nâng, bối cảnh và mái riêng. Ẩn nhóm Cutaway khi xem nội thất từ trên cao. Ánh sáng, mây trời, đèn quét, tuyết rơi và chuyển động là phần chạy trong HTML. Bản này dành cho khảo sát không gian. Chưa có AI đối thủ và đồng đội, hội thoại, giao tranh hay trận boss.

## Nguồn và dựng lại

- Hình học, chia lô, vật liệu, ánh sáng và cảnh quan nằm trong src/maps/breach*.js. Dữ liệu va chạm và mốc nhiệm vụ nằm trong breach-layout.js. Module này cũng được kiểm tra qua createArena của game.
- Vật cản đúc sẵn dùng Bob. Radar và bản tĩnh từ Sentinel dùng Blender. Chỉ dùng phiên bản tĩnh trong bản khảo sát. Bản chơi thử dùng GLB có rig. Bob tạo vỏ lốp và mâm xe H-094, Blender bổ sung gai lốp, đai ốc và căn trục bánh xe.
- Màn hình trạm A/B, máy chủ, bảng đổi cửa và đầu đọc thẻ lấy trạng thái từ nhiệm vụ. Máy chủ chỉ vẽ lại khi số giây tải hoặc nội dung thay đổi. Vòm hầm và ánh sáng bên trong được dựng riêng để sương ngoài trời không làm sáng điểm tụ.
- Bộ vật liệu PBR có albedo, normal OpenGL, roughness, che khuất phần tiếp đất và phản chiếu môi trường. OpenCV tính mặt nạ tuyết ẩm, đường lốp, độ nhám và bóng tiếp xúc. Cây thông dùng thân 3D, cành nhiều lớp và alpha cutout. File BREACH.glb lưu hình học bề mặt phục vụ dựng cảnh, gồm cả cành và địa hình hở.

Chạy từ thư mục gốc Shortfuse. Dùng thư mục tạm dành riêng cho bản dựng. Ví dụ dưới đây giả định các biến CACHE, SENTINEL và OUT đã trỏ đến thư mục tạm, GLB có rig gốc và thư mục bàn giao. Có thể dùng lại bộ vật liệu có sẵn và bỏ qua bước tải đầu vào.

```sh
bob eval tools/echo/breach/barricade.pipe --out assets/models/breach/jersey.glb
bob inspect --json assets/models/breach/jersey.glb
bob eval --scene tools/echo/breach/wheel.pipe --out "$CACHE/rim.glb"
blender -b --python-exit-code 1 -P tools/echo/breach/wheel.py -- "$CACHE/rim.glb"
bob inspect --json assets/models/breach/wheel.glb
python3 tools/echo/breach/enamel.py
python3 tools/echo/breach/textures.py "$CACHE/raw" --fetch
blender -b --python-exit-code 1 -P tools/echo/breach/props.py -- "$CACHE" "$SENTINEL"
node tools/echo/breach/build.mjs "$CACHE/sentinel.glb" "$OUT/BREACH.html"
EXPORT_MAP=1 node tools/echo/breach/build.mjs "$CACHE/sentinel.glb" "$CACHE/export.html"
node tools/echo/breach/verify.cjs "$CACHE/export.html" "$OUT/BREACH.glb" "$CACHE"
blender -b --python-exit-code 1 -P tools/echo/breach/inspect_scene.py -- "$OUT/BREACH.glb"
bob inspect --json "$OUT/BREACH.glb"
python3 tools/echo/breach/frames.py "$CACHE"
node --test tests/echo-breach*.mjs tests/sentinel.mjs tests/specter.mjs
```

Lệnh kiểm tra trình duyệt dùng Playwright và Chromium. Các ảnh đo được ghi trong CACHE. Các giá trị so sánh là kết quả đo từ khung hình, không phải dự đoán FPS trên máy của người chơi.

## Tư liệu

Các ảnh nguồn từ [Poly Haven](https://polyhaven.com/license) theo CC0. Các mẫu sau được phối lại cho BREACH.

| Tác giả | Nguồn |
| --- | --- |
| Rob Tuytel | [Snow 02](https://polyhaven.com/a/snow_02), [Snow 04](https://polyhaven.com/a/snow_04), [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate), [Metal Plate](https://polyhaven.com/a/metal_plate), [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) |
| eye-candy.xyz | [Asphalt Snow](https://polyhaven.com/a/asphalt_snow) |
| Amal Kumar | [Concrete Layers](https://polyhaven.com/a/concrete_layers), [Box Profile Metal Sheet](https://polyhaven.com/a/box_profile_metal_sheet), [Rusty Metal Sheet](https://polyhaven.com/a/rusty_metal_sheet) |
| Dimitrios Savva | [Rock Face 04](https://polyhaven.com/a/rock_face_04) |
| Jenelle van Heerden, Dimitrios Savva | [Worn Corrugated Iron](https://polyhaven.com/a/worn_corrugated_iron) |
| Greg Zaal, Dimitrios Savva, Jarod Guest | [Belfast Sunset](https://polyhaven.com/a/belfast_sunset_puresky) |

Phông Be Vietnam Pro theo OFL. Three.js theo MIT. Bản quyền và giấy phép đi kèm trong vendor của dự án.

## Bản chơi thử ECHO-01-Play.html

[Hướng dẫn chơi](PLAYTEST.md) · Bản thử có chiến đấu sử dụng cùng bản đồ, thay mẫu xe tĩnh bằng rig Sentinel. Biến ECHO trỏ đến thư mục model có các thư mục con Trooper/Motion, Marksman/Motion, Engineer/Motion, Bulwark/Motion, Wasp/Motion và Sentinel/Motion. CACHE là một thư mục tạm riêng, OUT là thư mục bàn giao. Chạy từ thư mục gốc dự án.

```sh
python3 -B tools/echo/breach/pack.py "$ECHO" "$CACHE/actors"
node tools/echo/breach/play-build.mjs "$CACHE/actors" "$OUT/ECHO-01-Play.html"
node --test tests/echo-breach*.mjs tests/sentinel.mjs
```

OpenCV thu nhỏ bản sao texture khi đóng gói. Tệp GLB gốc, rig và track hoạt ảnh được giữ nguyên. Tệp HTML chứa toàn bộ tài nguyên, không yêu cầu máy chủ hoặc thông tin đăng nhập. Không đặt PLAY_CHECK khi đóng gói bản gửi người chơi.
