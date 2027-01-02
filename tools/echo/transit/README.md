# ECHO 02 · TRANSIT

Bản khảo sát 3D chạy riêng. Tải TRANSIT-3D.html về máy và mở trong Chrome hoặc Edge có WebGL 2. Tất cả model, texture và phông chữ cần thiết đã được nhúng trong tệp. Khung cảnh cầu cạn lúc mở đầu cho thấy đoàn tàu còn nguyên sáu toa để tiện xem model. Khi đi theo tuyến kịch bản, chỉ bốn toa đầu tới cầu cạn.

## Điều khiển

- Chọn **Vào nhà ga** để đi bộ. Di chuyển bằng WASD hoặc phím mũi tên, giữ Shift để chạy, kéo chuột để nhìn. Nhấp đúp vào cảnh để khóa chuột, Esc để thả. Trên màn hình cảm ứng dùng cần ảo và vuốt để nhìn.
- Dùng **F** gần thiết bị hoặc chạm nút hiện ra. C để cúi. Khi đứng sát dầm thấp trên nóc, bản khảo sát tự hạ tầm nhìn để tránh xuyên vật thể.
- Nhấn **1–5** để tới bốn khu theo phase hoặc ga số 0. Đổi khu sẽ đặt lại các tương tác theo mốc đã chọn.
- **M** mở trình xem đoàn tàu, nhấn lại để trở về vị trí vừa rời. Chọn toa, kéo xoay, cuộn hoặc chụm hai ngón để phóng to. **X** tháo mái các khoang. **H** ẩn hoặc hiện giao diện. Phím cách tạm dừng chuyển động cảnh.

## Tuyến đi thử

1. Lên cầu thang trước phòng kính hoặc luồn qua hầm SERVICE 02 phía tây rồi lên thang phía bắc. Tại buồng điều độ mở khóa, xuống sân ga gạt cần ghi, đợi đầu máy kéo đoàn tàu tới. Hạ cầu, lên toa 06 và xác nhận rời ga.
2. Đi xuyên khoang hoặc dùng thang gần đuôi 06 để đi trên nóc. Xuống thang trên 05, nhả chốt, sang 04 kích hoạt bảng tách toa. Phần đuôi sẽ trôi ra xa cùng đầu máy tiếp viện.
3. Trên 03, cắm bộ giải mã, theo dây vàng tới hộp có hình tròn cuối toa, sau đó theo dây xanh ngọc tới tam giác đầu toa. Lấy khóa ở máy giữa khoang.
4. Quan sát Griffin từ sàn 04 hoặc cửa bên 02. Đến bàn lái 01 để đổi tuyến. Tại ga MIRAGE nhấn F để bắt đầu lại.

Bản này dùng để duyệt không gian, vật liệu, đường đi và thao tác với thiết bị. Các cảnh đổi trực tiếp theo mốc. Griffin chạy hoạt ảnh để duyệt tỷ lệ và tầm nhìn. Phần chiến đấu, AI, thời gian giải mã 45 giây, diễn biến boss, âm thanh và cinematic chưa được tích hợp.

## Mô hình

- TRANSIT.glb là cảnh tĩnh theo mét. Mỗi bối cảnh là một nhóm riêng, đặt song song theo trục X để mở trong Blender. Ga kiểm tra và đoàn tàu ở X = 0, hầm ở 64, ga MIRAGE ở 221, cầu cạn và núi ở 730. Dùng Outliner để chọn nhóm rồi nhấn phím dấu chấm trên bàn phím số để đưa nhóm vào khung hình. Đèn, thời tiết và hoạt ảnh chạy trong HTML.
- HLX-7749.glb chỉ chứa đoàn tàu. Tổng chiều dài 109,39 m kể cả khớp nối. Mỗi toa cách nhau 18 m tính từ tâm, trục Y hướng lên, đầu tàu hướng về Z âm. Nhóm Cut / 05 + 06 chứa hai toa cuối. Từng toa có nhóm Roof riêng. Sàn tại Y = 0, mặt nóc tại 3,56 m.
- Màu sơn đỏ cam, cửa kính vát, ký hiệu HLX-7749 và dãy núi cuối ngày là lựa chọn mỹ thuật cho lần dựng này. Bối cảnh dùng bộ vật liệu CC0 và môi trường của [BREACH](../breach/README.md), sơn thân tàu tạo riêng trong finish.py. Griffin dùng bản rig có sẵn, thu nhỏ texture của bản sao để chạy ngoại tuyến.

## Dựng và kiểm tra lại

Chạy từ thư mục gốc Shortfuse. Biến ECHO trỏ đến thư mục có Griffin/Motion. CACHE và OUT là hai thư mục có quyền ghi. Cần Three.js, esbuild, Node.js, Chromium, Playwright, Blender, Bob, Python, NumPy và OpenCV.

```sh
mkdir -p "$CACHE" "$OUT" assets/models/transit assets/textures/transit
D=tools/echo/transit
bob eval --scene "$D/axle.pipe" --out "$CACHE/lathes.glb"
blender -b --python-exit-code 1 -P "$D/wheel.py" -- "$CACHE/lathes.glb"
bob inspect --json assets/models/transit/wheel.glb
python3 "$D/finish.py"
python3 "$D/griffin.py" "$ECHO/Griffin/Motion/Griffin-Motion.glb" "$CACHE"
EXPORT_TRAIN=1 node "$D/build.mjs" "$CACHE/Griffin.gz" "$CACHE/inspect.html"
node "$D/verify.cjs" "$CACHE/inspect.html" "$CACHE" "$OUT/TRANSIT.glb" "$OUT/HLX-7749.glb"
node "$D/check-routes.mjs" "$CACHE/blocks.json"
node "$D/review.cjs" "$CACHE/inspect.html" "$CACHE" 0,2,5,6,10,14,15 1440
python3 "$D/frames.py" "$CACHE"
blender -b --python-exit-code 1 -P "$D/inspect_scene.py" -- "$OUT/TRANSIT.glb"
bob inspect --json "$OUT/TRANSIT.glb"
node "$D/build.mjs" "$CACHE/Griffin.gz" "$OUT/TRANSIT-3D.html"
node "$D/offline.cjs" "$OUT/TRANSIT-3D.html"
node --test tests/echo-transit.mjs tests/echo-breach-map.mjs tests/griffin.mjs
```

## Gameplay thử nghiệm

[Hướng dẫn chơi TRANSIT](PLAYTEST.md). Bản này dùng lại phần chiến đấu và giao diện BREACH. Đặt ECHO trỏ tới thư mục chứa các rig ECHO, CACHE trỏ tới thư mục nén, OUT là đường dẫn HTML cần tạo. Chạy từ thư mục gốc của Shortfuse.

```sh
python3 tools/echo/breach/pack.py "$ECHO" "$CACHE"
python3 tools/echo/transit/griffin.py "$ECHO/Griffin/Motion/Griffin-Motion.glb" "$CACHE"
python3 tools/echo/transit/griffin.py "$ECHO/Juggernaut/Motion/Juggernaut-Motion.glb" "$CACHE"
python3 tools/echo/transit/griffin.py assets/models/Myth.glb "$CACHE"
node tools/echo/transit/play-build.mjs "$CACHE" "$OUT"
node --test tests/echo-transit*.mjs tests/echo-breach*.mjs tests/griffin.mjs
```

Khi cần cập nhật bộ kiểm thử va chạm theo bản đồ mới, đóng gói bản riêng với PLAY_CHECK=1, lấy JSON của check.view.map.blocks để cập nhật tests/fixtures/echo-transit-blocks.json. Bản phát cho người chơi bỏ biến này. Tệp HTML chứa sẵn cả nhạc phim và tài nguyên hình ảnh.
