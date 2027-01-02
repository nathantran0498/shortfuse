# Quy trình dựng và rig model Shortfuse

Áp dụng cho nhân vật, kẻ địch, vũ khí, trang bị và tài sản bản đồ. Mỗi lần dựng mới hoặc chỉnh sửa đều dùng **Bob và OpenCV** trong quy trình tự động. Dùng Blender để tạo lưới, ghép chi tiết, làm vật liệu, rig và kiểm tra bản xuất theo phạm vi công việc.

1. **Đối chiếu mẫu.** Dùng OpenCV đo đường bao, tỷ lệ và vị trí chi tiết đặc trưng. Giữ bản gốc để so sánh. Ghi rõ các mặt khuất phải suy ra từ hình tham chiếu.
2. **Dựng hình.** Lưu các chi tiết tham số dưới dạng mã Bob `.pipe`. Chạy `bob eval` để kiểm tra các khối. Với lưới có sẵn, dùng `bob inspect --json` để phát hiện biên hở hoặc cạnh bất thường. Phân biệt khe hở có chủ đích với lỗi lưới.
3. **Bề mặt và rig.** Dùng Blender ghép chi tiết, kiểm tra UV và vật liệu. Dùng OpenCV đo lại dáng, đọc các kênh texture và so các khung hình. Khi rig, kiểm tra riêng cấu trúc từng model, khớp ngón, điểm tì, giao lưới và chân tiếp đất. Đo đường bao 2D cần đi kèm kiểm tra lưới 3D khi đánh giá điểm chạm.
4. **Kiểm tra đầu ra.** Mở lại GLB trong Blender, kiểm tra hình học bằng Bob và đối chiếu ảnh chiếu bằng OpenCV. Thử các góc nhìn và từng clip có trong phòng xem HTML ngoại tuyến. Với kẻ địch ECHO, dùng hiệu ứng tia trúng đạn của đặc vụ trong `src/core/reactions.js` cho đầu, thân, chân và cú đánh hạ gục. Hiệu ứng được phát ở điểm chạm trong trình xem, độc lập với lưới GLB.
5. **Bàn giao.** Giữ mã dựng lại, lệnh chạy và kết quả kiểm tra cùng bản làm việc. Gửi HTML sau khi sửa model. Khi có VFX, gửi kèm video mẫu.

## Chuyển động HELIOS trong ECHO

Lần chỉnh này dùng năm rig gốc của Trooper, Specter, Marksman, Bulwark và Engineer. Các file gốc và các mốc va chạm, kích hoạt, nổ súng đều cần được giữ để đối chiếu. Xem [hướng dẫn dựng lại](../tools/echo/locomotion/README.md).

1. **Đo theo từng cơ thể.** Đọc chiều dài xương, đế giày, vị trí thiết bị và trục ngón tay từ từng GLB. Dùng hệ mét, +Y hướng lên, +Z hướng di chuyển. So cả góc trước, góc nghiêng và góc ba phần tư khi chuyển trọng lượng. Quan sát bước tiếp đất, chịu lực, đạp mũi chân, pha bay và đổi chân. Đây là phần áp dụng từ cách đọc dáng và so chu kỳ của Rig Hero cho Spine 2D.
2. **Giải chuyển động trước, chỉnh da sau.** Theo cách tách chuyển động và skinning của GameFactory-3A, đặt nhịp và quãng đường trước, giải khớp từ chân trụ lên hông và từ vật cầm về khuỷu tay. Đo trượt chân sau khi bù chuyển động của nhân vật. Chạy lại cùng clip với trọng số cũ và mới, so phân vị 99 và cực đại của tỷ số chiều dài cạnh khi biến dạng so với tư thế gốc. Kiểm tra hình tại khung có giá trị lớn. Giữ phần cứng và các điểm nắm cố định.
3. **Kiểm tra trong Blender.** Theo tài liệu Blender Skills về character rigging, animation và asset QA, kiểm tra trọng số chuẩn hóa, tối đa bốn ảnh hưởng mỗi đỉnh, khớp cổ tay và các khoảng hở quanh phụ kiện. Quay lại file đã lưu, chuyển clip không theo thứ tự rồi so tọa độ xương cùng thời điểm. Kênh băng đạn và khóa nòng cần đặt lại ở cả những clip mà chúng đứng yên.
4. **Kiểm tra trong phòng xem.** Phát các clip theo đồng hồ tuyệt đối. Tua về cùng khung hình sau khi nạp đạn, ngã hoặc tàng hình. So sánh bằng OpenCV. Phân biệt tay nắm chủ ý với giao cắt lưới. Kiểm tra chéo bằng tam giác của lưới biến dạng trong Blender. Chỉ phát hiệu ứng trúng đạn tại điểm va chạm đã xác nhận. Với cảnh mới, kiểm tra mặt đất, tỉ lệ và phương hướng từ camera người chơi, kiểm tra riêng va chạm và đường đi AI.

Tài liệu đối chiếu gồm các mục motion, 3D object, 3D scene, VFX, game-feel và bộ đọc clip Blender trong GameFactory-3A, tài liệu gốc của [Rig Hero](https://github.com/enoch3712/rig-hero-skill) và [HumanML3D](https://github.com/EricGuo5513/HumanML3D). HumanML3D chuẩn có 22 khớp tới cổ tay ở 20 fps. Khi dùng để huấn luyện, cần kiểm tra quyền sử dụng dữ liệu gốc, ánh xạ trục và thời gian, tách tập kiểm thử và xử lý ngón tay, vũ khí riêng. Các clip của lần chỉnh này được giải từ rig có sẵn.

## Môi trường

Công cụ chạy ở máy làm asset, tách khỏi trang game và quy trình phát hành Pages. Dùng Python 3.12, Node 24 trở lên và các gói npm của dự án. Từ thư mục gốc chạy `python3 -m pip install -r tools/requirements-models.txt` trong môi trường Python dùng để dựng model. Nếu chưa có các gói npm, chạy `npm ci`. Kết quả mặc định nằm trong `.model-build/`. Có thể đặt `--output` riêng cho từng lần đo để giữ hai phiên bản.

## Kiểm tra tay bằng Bob

Khi đã cài [Bob](https://github.com/bndrwe/bob) và có lệnh `bob` trong PATH, dùng Node 24 để kiểm tra tất cả đặc vụ hoặc chỉ định từng người.

```sh
npm run --silent model:bob
npm run --silent model:bob -- Vitra Warden
node --test tests/scout-arms.mjs
```

Bob kiểm tra mỗi bàn tay có một khối kín, không có cạnh hở hoặc cạnh nối quá hai mặt. Công cụ đọc riêng bộ xương và trọng số trong GLB để kiểm tra năm chuỗi ngón, mỗi chuỗi ba đốt. Trường `tipVerticesOverHalfWeight` đếm số đỉnh chịu hơn 50% ảnh hưởng của từng đốt cuối. Cấu trúc đúng vẫn có thể bị chồng bề mặt khi gập ngón. Dùng bài kiểm thử chuyển động và kiểm tra vùng tiếp xúc bên dưới để rà tư thế thực tế. Bob chạy ngoại tuyến trong các bước dựng và kiểm tra.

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

## Thiết bị và bề mặt LAB

Chạy từ thư mục gốc với Bob 1.4 và môi trường Python đã cài các gói của `tools/requirements-models.txt`.

```sh
bob eval --scene --out assets/models/LabKit.glb tools/lab/hardware.pipe
bob inspect --json assets/models/LabKit.glb
python3 tools/lab/materials.py
node --test tests/lab-art.mjs tests/temple.mjs tests/skill-contact.mjs
```

- `LabKit.glb` là thư viện mười chi tiết rời. Các chi tiết dùng chung gốc cục bộ để lắp ráp trong `lab-equipment.js`. Kiểm tra độ kín của từng phần trong Bob. Các mặt lắp thẳng đứng xoay quanh trục X khi nạp. Giá và nắp ống giữ trục Y dọc.
- OpenCV tạo bốn ảnh WebP trong `assets/textures/lab/`. Các vùng của ảnh `instruments` được khai báo bằng pixel từ góc trái trên trong `lab-equipment.js`. Ảnh xám `deck` điều khiển độ nổi và độ tối tại các khe sàn. Màu và vạch đường được vẽ theo tọa độ bản đồ.
- Mặt kính ngoài là bề mặt va chạm. Chỉ lớp sau của bình ghi độ sâu để che đối thủ. Bề mặt chất lỏng, sinh vật, bọt khí và chi tiết trang trí bỏ qua phép dò tia. Khi đổi chiều cao nước, kiểm tra lại cả mực nước sát kính, mặt nước, vị trí bọt và giới hạn chuyển động trong `tests/lab-art.mjs`.
- Trong bản phát hành, đóng gói sẵn GLB và WebP. Chỉ LAB nạp chúng. Sau khi thay nội dung, tăng phiên bản URL tương ứng để trình duyệt tải lại.

### TEMPLE

Dựng lại bộ phụ kiện và vật liệu từ thư mục gốc bằng Bob 1.4, NumPy và OpenCV.

```sh
bob eval --scene --out assets/models/TempleKit.glb tools/temple/fittings.pipe
python3 -B tools/temple/materials.py
node --test tests/temple-art.mjs tests/temple.mjs tests/skill-contact.mjs tests/radio-strategy.mjs
```

- File GLB chứa thân chuông rỗng, gờ miệng, quai, núm đồng, chụp đèn và miệng máng nước. Vị trí, tỉ lệ và vật liệu được gán trong `src/maps/temple-art.js`.
- Các ảnh `*-n.webp` lưu pháp tuyến ở không gian tiếp tuyến. Giữ chúng ở chế độ dữ liệu tuyến tính. Những ảnh màu còn lại dùng sRGB. Đổi mã phiên bản tải trong `temple-materials.js` khi xuất lại tài nguyên.
- Dùng chung tọa độ trong `temple-layout.js` cho tường, cửa hầm, cầu và vùng va chạm. Sau khi thay kích thước mái cổng, kiểm tra cả mặt dưới và độ vươn của mái với đồ ném.

### HEIST

Từ thư mục gốc, dùng Bob 1.4, NumPy và OpenCV để dựng lại các chi tiết của ngân hàng Aurelia.

```sh
bob eval --scene --out assets/models/HeistKit.glb tools/heist/fittings.pipe
python3 -B tools/heist/materials.py
node --test tests/heist-art.mjs tests/temple.mjs tests/skill-contact.mjs tests/radio-strategy.mjs
```

- HEIST dùng mã bản đồ `bank`. Mô hình GLB gồm mười chi tiết. Khi lắp cửa két, hướng các chốt, tay quay và vành thép theo trục nghiêng chung trong `bank-art.js`. Các thỏi vàng và bó tiền có mặt chắn đạn riêng.
- Tám ảnh WebP trong `assets/textures/heist/` dùng cho bề mặt kiến trúc, đồ gỗ và thảm. `bank-print.js` tạo chứng từ, màn hình và kính. Đổi phiên bản tải trong `bank-materials.js` sau khi thay GLB hoặc WebP. Nếu thay ảnh bìa, đồng bộ phiên bản trong `index.html`, `map-art.js` và bài kiểm tra phát hành.
- Khi thay đèn chùm, kiểm tra cả phần trần treo và khoảng trống dưới đèn trong `bank-layout.js`. Từng tầng đèn dùng các dải va chạm nằm trong đĩa tròn để vật ném vẫn lướt qua góc ngoài. Dùng `bankGround` khi kiểm tra cao độ vì hai site cách nhau 9,2 đơn vị theo trục Y.
