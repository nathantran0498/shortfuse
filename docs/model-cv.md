# OpenCV trong quy trình dựng model Shortfuse

Công cụ chạy ở máy làm asset, tách khỏi trang game và quy trình phát hành Pages. Dùng Python 3.12, Node 24 trở lên và các gói npm của dự án. Từ thư mục gốc chạy `python3 -m pip install -r tools/requirements-models.txt` trong môi trường Python dùng để dựng model. Nếu chưa có các gói npm, chạy `npm ci`. Kết quả mặc định nằm trong `.model-build/`. Có thể đặt `--output` riêng cho từng lần đo để giữ hai phiên bản.

## Kiểm tra tay bằng Bob

Khi đã cài [Bob](https://github.com/bndrwe/bob) và có lệnh `bob` trong PATH, dùng Node 24 để kiểm tra tất cả đặc vụ hoặc chỉ định từng người.

```sh
npm run --silent model:bob
npm run --silent model:bob -- Vitra Warden
node --test tests/scout-arms.mjs
```

Bob kiểm tra mỗi bàn tay có một khối kín, không có cạnh hở hoặc cạnh nối quá hai mặt. Công cụ đọc riêng bộ xương và trọng số trong GLB để kiểm tra năm chuỗi ngón, mỗi chuỗi ba đốt. Trường `tipVerticesOverHalfWeight` đếm số đỉnh chịu hơn 50% ảnh hưởng của từng đốt cuối. Cấu trúc đúng vẫn có thể bị chồng bề mặt khi gập ngón. Dùng bài kiểm thử chuyển động và kiểm tra vùng tiếp xúc bên dưới để rà tư thế thực tế. Bob chỉ dùng khi kiểm tra ngoại tuyến.

## Kiểm tra sau khi rig hoặc thay skin

```sh
npm run model:cv -- grips --agent Dune --weapon m700 --all-skins
npm run model:cv -- grips --all-skins
```

Mở `.model-build/grips.html` trong trình duyệt hiện đại có WebGL và DecompressionStream. Chọn đặc vụ, vũ khí, tay, động tác rồi chọn vùng đo. Nhấn **Dáng nghỉ** để đối chiếu lưới trước khi gập khớp. Tắt **Hiện súng** để xem ngón khuất. Bảng bên dưới cho phép mở nhanh mỗi trường hợp. Bản xem dùng vật liệu đơn sắc, chứa lưới của trò chơi và có thể dùng ngoại tuyến. Bỏ `--all-skins` khi chỉ cần súng mặc định.

- `tools/grip-samples.mjs` gọi đúng bộ nạp tay, vũ khí và hoạt ảnh trong game. Với mỗi tay, lấy mẫu lúc cầm và một mốc giật súng. Các mốc là giây trong clip, không nhất thiết là thời gian thực sau khi đổi tốc độ phát.
- `tests/grip-surface.js` kiểm tra cạnh và tam giác 3D trong vùng cầm. Dấu cam chỉ điểm giao, không biểu diễn độ xuyên. Khoảng cách lấy mẫu gần nhất có thể bỏ sót một phần ngón bị hở. Tay trái khi cầm súng lục có thể tựa vào tay phải.
- `tools/grip_cv.py` lấy các điểm trên cạnh cắt qua mặt phẳng giữa mỗi đốt ngón, vùng giữa lòng bàn tay và hai vị trí trên cẳng tay. Đầu ngón dùng ước tính từ lưới. Các điểm đó được theo dõi qua biến dạng. OpenCV dùng PCA để tìm mặt phẳng riêng cho mỗi tập điểm, tính bao lồi, diện tích và đường kính tương đương. Đường bao được căn hướng theo các điểm tương ứng, giữ nguyên tỷ lệ.
- Nên xem **mặt cắt kín** trước. Mục **kể cả vùng nối** xếp cả phần lưới hở do phân vùng theo xương. Vùng gốc ngón cái nối vào lòng bàn tay thường có dấu *. Đường bao ở đây hữu ích để tìm nếp gập nhưng không đo được độ dày toàn ngón. Chênh lệch diện tích chiếu không xác nhận mất thể tích.
- Khi có GLB gốc giữ UV và topology, chạy thêm `python3 tools/check_arm_shape.py /path/Arm_Vitra.glb assets/models/VitraArms.glb`. Phép so này kiểm tra dáng nghỉ sau căn chỉnh đồng dạng. Nó không xác nhận kích thước tuyệt đối của file đầu vào.

Nếu phát hiện co, kiểm tra trục xoay và trọng số xương của đúng đặc vụ. Thử điều chỉnh cục bộ cạnh ngoài khớp, giữ các điểm tì vào cò và báng, rồi đo lại ở cùng một góc. Khi chỉ một skin có điểm giao, kiểm tra chính chi tiết giao với tay trước. Chạy thêm `node --test tests/scout-arms.mjs tests/cherry-blossom.mjs tests/firecracker.mjs tests/rewind.mjs`. Báo cáo hai tư thế không bao phủ toàn bộ thao tác thay đạn, rút súng, inspect, cận chiến hoặc cầm kỹ năng.

## Tạo lại phần bù khi nắm súng

```sh
npm run model:cv -- fit --agent Dune
```

Lệnh này đọc tay trong `assets/models`, tạm bỏ phần bù cũ khi lấy mẫu và xuất bản sao `.model-build/DuneArms.glb`. Công cụ tính riêng cho từng tay, giữ các điểm đang tì lên súng hoặc tay đối diện và làm mượt theo kết nối trên bề mặt. Hai thuộc tính `_PISTOL_FIT` và `_RIFLE_FIT` chứa bốn số nguyên 8 bit có dấu trên mỗi đỉnh. Ba số đầu lưu độ dịch theo bước 0,025 mm. Số cuối chia cho 127 là hệ số trộn trọng số xương. Game áp dụng phần bù theo mức nắm súng rồi trả tay về lưới gốc khi buông.

Để đánh giá bản vừa tạo, thay GLB tương ứng trong một bản sao của dự án. Chạy `npm run model:cv -- grips --all-skins` và `node --test tests/grip-volume.mjs tests/scout-arms.mjs` ở bản sao đó. Lệnh đo luôn lấy model từ `assets/models`. Lưu ý trình xem GLB thông thường chỉ hiển thị lưới gốc nếu không có mã áp dụng phần bù.

## Hiệu chỉnh từng tay theo súng

`npm run model:rig` là bước ngoại tuyến dành cho máy dựng model. Game chỉ nạp GLB đã xuất. Trên máy dựng Shortfuse, môi trường Python, Pose Shape Keys và mô hình nhận diện nằm trong `.model-build/`. Có thể dùng lại bản tay trước vòng hiệu chỉnh này trong `.model-build/rig-baseline/`.

### Chuẩn bị máy dựng mới

Dùng Blender 4.3.2 và [Pose Shape Keys 1.0.0](https://extensions.blender.org/add-ons/pose-shape-keys/versions/). Bản dùng ở đây được đóng gói từ [mã nguồn Blender Studio](https://projects.blender.org/studio/blender-studio-tools/src/commit/ab3b2da1088c998bd92ac9e9362e1f6d6dd9dc08/scripts-blender/addons/pose_shape_keys). Khi đã tải thư mục mã nguồn của add-on, thay đường dẫn trong lệnh build bên dưới. Linux cần libGLESv2, có trong gói Debian libgles2. Chạy từ thư mục gốc của dự án.

```sh
npm ci
python3 -m venv .model-build/rig-env
.model-build/rig-env/bin/python -m pip install -r tools/requirements-rig.txt
export BLENDER_USER_RESOURCES="$PWD/.model-build/blender"
mkdir -p "$BLENDER_USER_RESOURCES"
blender -b --command extension build --source-dir /path/to/pose_shape_keys --output-dir .model-build
blender -b --command extension install-file --repo user_default --enable "$PWD/.model-build/pose_shape_keys-1.0.0.zip"
curl -fLSs https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task -o .model-build/hand_landmarker.task
echo 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1  .model-build/hand_landmarker.task' | sha256sum -c -
```

### Chạy và đọc kết quả

```sh
npm run model:rig -- --agent Scout --output .model-build/scout-01
npm run model:rig -- --output .model-build/batch-01
```

Có thể thêm `--baseline .model-build/rig-baseline` nếu đã có đủ bản tay với hai bảng bù cơ bản, chưa có `gripPads`. Nếu bỏ tham số này, công cụ tính lại hai bảng từ lưới gốc. Mỗi lần chạy dùng thư mục kết quả mới. Lệnh chỉ tạo bản sao và giữ nguyên `assets/models`. Cần vài GB trống cho một lượt đầy đủ. Chỉ lấy GLB từ `models/` sau khi lệnh thành công và đã xem lại tư thế.

1. Công cụ nạp cả skin và vũ khí thường bằng rig của game. Three Mesh BVH lấy khoảng cách từ đỉnh lưới đã biến dạng đến vật cầm và đến găng tay đối diện khi đỡ súng lục. Vùng sát điểm tì được cố định.
2. MediaPipe kiểm tra 21 mốc trên ảnh trực giao ở dáng nghỉ. Xem các ảnh và `landmarks/landmarks.json`. Mốc nhận diện chỉ dùng để rà soát, nhất là khi găng có phụ kiện hoặc ngón bị khuất. Không dùng chúng để cưỡng ép vị trí khớp. Với video tham chiếu có sẵn, chạy `.model-build/rig-env/bin/python tools/rig_landmarks.py clip.mp4 .model-build/reference --video` để lấy điểm theo thời gian. Phần này cần cùng thư viện hệ thống và môi trường với `tools/model-rig.sh`.
3. Blender dựng lại ma trận xương ở dáng cầm, so lưới với Three.js, dùng Preserve Volume và Corrective Smooth rồi chuyển kết quả về dáng nghỉ qua Pose Shape Keys. SciPy khớp kích thước mặt cắt và tính phần hiệu chỉnh riêng cho từng vũ khí. Mỗi bản ghi `gripPads` gồm chỉ số đỉnh 16 bit little-endian và ba độ dịch 8 bit có dấu theo bước 0,025 mm.
4. Trình kiểm tra nạp lại GLB vừa tạo. Nếu phát hiện giao tam giác, công cụ giữ nguyên vùng quanh điểm giao và tính lại cho đặc vụ liên quan. Lỗi còn lại sẽ khiến lệnh thất bại. Xem `contacts-qa.json` và chạy thêm kiểm thử rút súng, nạp đạn, inspect sau khi đưa bản sao vào dự án thử.

## Khi nhận ảnh tham chiếu

```sh
npm run model:cv -- blockout assets/textures/Gilded-Spring-USP-S.webp --width-mm 100 --depth-mm 3
npm run model:cv -- compare reference.png candidate.png
```

Ảnh đầu vào là mask thang xám hoặc ảnh có alpha trong suốt. `blockout.glb` là hình đùn phẳng theo đường bao và lỗ rỗng, dùng để kiểm tra tỷ lệ trước khi dựng các mặt khuất trong Blender. Bề rộng và chiều sâu do người dựng chọn. Giảm `--epsilon` (pixel) nếu mất chi tiết nhỏ. Cần kiểm tra lỗ, cạnh tự cắt và góc khuất bằng mắt trước khi dùng tiếp.

Khi đã render hai mẫu cùng camera, cùng độ phân giải và cùng nền trong suốt, `compare` xuất `overlay.png`. Cam chỉ phần riêng của ảnh tham chiếu, xanh ngọc chỉ phần riêng của ảnh hiện tại, màu xám chỉ phần trùng. IoU là tỷ lệ diện tích giao trên diện tích hợp, không đánh giá được vật thể xuyên nhau ở chiều sâu.

## Trước khi đưa texture vào game

```sh
npm run model:cv -- textures assets/models/VitraArms.glb --preview-size 512
npm run model:cv -- textures assets/models/*.glb
```

Xem `textures.json` để kiểm tra kích thước, số kênh, ảnh không đọc được, ảnh nằm ngoài GLB hoặc trong suốt hoàn toàn. Tuỳ chọn `--preview-size` ghi bản PNG xem thử trong thư mục kết quả. Lệnh không ghi đè GLB, không sửa UV hay thay đổi vật liệu PBR.
