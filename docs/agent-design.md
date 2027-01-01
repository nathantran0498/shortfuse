# Quy chuẩn thiết kế đặc vụ Shortfuse

Áp dụng cho mọi đặc vụ mới và các lần chỉnh sửa hình ảnh, kỹ năng hoặc nội dung hiển thị. Dùng Dune làm mốc cho cách vẽ nhân vật, Suture cho thao tác hai mục tiêu và Bastion cho thao tác chọn điểm trên bản đồ.

Khi thêm model, tay góc nhìn thứ nhất hoặc hiệu ứng, áp dụng [quy chuẩn nạp dữ liệu theo đội hình và phase](game-quality.md).

## 1. Bộ ba ảnh đặc vụ

Mỗi lần thiết kế mới hoặc làm lại tạo hình, bàn giao đủ ba ảnh riêng như bộ Speare. Giữ nhất quán khuôn mặt, kiểu tóc, màu sắc, trang phục và phụ kiện giữa các ảnh.

1. **Ảnh toàn thân cho Meshy** — PNG dọc 2:3, gợi ý 1024 × 1536 px. Nhân vật nhìn chính diện, đứng tư thế A-pose trên nền sáng trung tính. Giữ trọn từ đỉnh đầu đến đế giày, hai tay cách thân, các ngón tay tách rõ.
2. **Chân dung chọn đặc vụ** — Ảnh dọc bán thân có nền minh họa theo phong cách Shortfuse. Giữ bản PNG độ phân giải cao để làm mẫu cho icon.
3. **Ảnh khuôn mặt HUD** — Tách đầu và một phần cổ từ chân dung chọn đặc vụ, lưu PNG nền trong suốt. Kiểm tra độ rõ khi thu nhỏ.

Xuất thêm bản WebP cho hai ảnh dùng trong game theo bảng quy cách bên dưới.

### Mẫu chân dung và icon nhận diện

| Dune | Bastion | Myth | Miro | Scout | Suture |
|:--:|:--:|:--:|:--:|:--:|:--:|
| ![Dune](../assets/textures/agents/Dune-card.webp) | ![Bastion](../assets/textures/agents/Bastion-card.webp) | ![Myth](../assets/textures/agents/Myth-card.webp) | ![Miro](../assets/textures/agents/Miro-card.webp) | ![Scout](../assets/textures/agents/Scout-card.webp) | ![Suture](../assets/textures/agents/Suture-card.webp) |
| ![Dune](../assets/textures/agents/Dune.webp) | ![Bastion](../assets/textures/agents/Bastion.webp) | ![Myth](../assets/textures/agents/Myth.webp) | ![Miro](../assets/textures/agents/Miro.webp) | ![Scout](../assets/textures/agents/Scout.webp) | ![Suture](../assets/textures/agents/Suture.webp) |

- Vẽ bán thân theo phong cách minh họa game chiến thuật. Dựng khối bằng mảng sáng tối dứt khoát, giữ những vệt cọ nhỏ ở rìa. Tập trung chi tiết vào mắt, tóc hoặc mặt nạ. Chọn góc ba phần tư hướng sang phải, cằm hơi nâng, máy nhìn hơi từ dưới lên.
- Giữ trọn đỉnh đầu và phụ kiện quan trọng. Đặt đường mắt gần một phần ba phía trên, hai vai chạm mép dưới. Thử cả khung dọc lớn và ô chọn bị cắt ở hai bên.
- Chọn một màu chủ đạo, một màu nhấn và một dấu hiệu nhận diện có thể đọc ở kích thước nhỏ. Với Dune, đó là khăn chàm viền vàng và viên ngọc lam hình thoi. Mỗi đặc vụ mới cần dấu hiệu riêng.
- Nền có vệt cọ chéo, sáng hơn phía sau vai. Dùng ánh viền để tách nhân vật, tránh chữ, logo hoặc khung in sẵn. Đặt tên và vai trò bằng giao diện Be Vietnam.
- Tạo icon từ chân dung đã duyệt. Giữ cùng hướng nhìn, nét mặt, màu sắc và phụ kiện. Cắt sát đầu đến cổ, kết thúc bằng cạnh vát dưới cằm, bỏ vai và nền. Kiểm tra viền trên cả nền sáng lẫn tối.

| Tệp trong `assets/textures/agents/` | Quy cách | Vị trí dùng |
| --- | --- | --- |
| `Tên-card.webp` | Thẻ dọc cao khoảng 720 px, rộng 430–480 px, có nền | Màn chọn đặc vụ và màn hình tải trận |
| `Tên.webp` | Cao 224 px, giữ tỷ lệ tự nhiên, nền trong suốt có kênh alpha | Đội hình, bảng điểm, thông báo hạ gục, báo cáo sát thương |

Tên tệp phải khớp chữ hoa và chữ thường với khóa trong [src/agents/agents.js](../src/agents/agents.js). Dùng [src/ui/avatars.js](../src/ui/avatars.js) để lấy ảnh. Giữ nguyên màu trang phục, găng và tay áo của đặc vụ khi đổi phe. Ở góc nhìn người chơi và khi xem đồng đội, chỉ đối thủ có viền đỏ và ánh đỏ nhẹ trên phần cơ thể đang nhìn thấy. Vật cản và khói phải che viền. Khi bị Hoang Tưởng, áp dụng dấu hiệu đối thủ cho cả đồng đội trong thời gian hiệu ứng. Giữ lại rig tay, khớp ngón và vị trí cầm vũ khí. Kiểm tra cả tay người chơi lẫn model toàn thân.

### Chân dung khi tải trận

Đội mình luôn ở bên trái. Chỉ lật ngang ảnh chân dung của đội đối thủ bên phải để hai đội nhìn về phía nhau. Giữ nguyên chiều chữ, biểu tượng và ảnh gốc. Chỉ công khai đội hình đối thủ sau khi đếm ngược kết thúc.

## 2. Icon kỹ năng và thanh HUD

![Thanh kỹ năng Dune và các mẫu bong bóng thao tác](agent-hud.svg)

- Vẽ bốn biểu tượng riêng theo thứ tự **Q · C · E · X**. SVG có `viewBox="0 0 48 48"`, màu trắng `#fff`, nền xuyên thấu. Dùng mảng đặc, khoảng âm và nét tròn khoảng 3 đơn vị. Không gắn ảnh bitmap, ô nền, chữ hoặc màu riêng của tướng vào SVG.
- Thể hiện cơ chế chính bằng hình dễ phân biệt. Dune dùng màn cát dựng đứng, xoáy hút xuống, cầu cát và lốc xoáy. Kiểm tra ở cỡ 24–32 px. Nếu kỹ năng hạ gục đối thủ, dùng lại đúng SVG trên killfeed.
- Từ trên xuống là icon, thanh lượt dùng và phím. Một lượt tương ứng một đoạn ngang có cùng chiều rộng. Còn lượt dùng màu `#59ff91`, đã dùng màu `#89939b`. X dùng một chấm cho mỗi điểm tối đa.
- Chỉ hiện số giây hồi, tiến độ hoặc dấu ↻ khi có tác dụng. Không hiện tên kỹ năng trong thanh HUD. Giữ tên, phím và số lượt trong `aria-label`.

### Cận Thị và bản đồ nhỏ

Mọi kỹ năng gây Cận Thị, kể cả kỹ năng mới, dùng chung trạng thái `kit.nearsight`. Khi trạng thái này còn hiệu lực, bản đồ nhỏ của người đang được xem chỉ hiển thị nhiễu sóng. Hiệu ứng này không phát tiếng rè, kể cả khi đứng trong vùng Nhiễu Loạn. Khôi phục bản đồ ngay khi hết Cận Thị. Khi nhiều nguồn chồng lên nhau, giữ nhiễu đến khi nguồn cuối cùng hết hiệu lực. Không đặt đồng hồ nhiễu riêng cho từng kỹ năng.

### Hologram đặt kỹ năng

Khi trang bị kỹ năng cần chọn vị trí, hiển thị hình chiếu riêng cho người đặt. Dùng xanh ngọc ở vị trí hợp lệ và đỏ ở vị trí bị chặn. Dùng chung phép tính va chạm với lần thi triển thật. Với vùng lấy người chơi làm tâm, vẽ đường biên trên sàn và cập nhật theo chuyển động. Giữ thoáng tâm ngắm, ẩn hình chiếu khi hủy hoặc thi triển. Xem `src/effects/placement-view.js` và `skills.preview`.

### Mô tả kỹ năng

- Viết ngắn gọn bằng tiếng Việt, tập trung vào cơ chế chính và hiệu ứng. Nêu rõ ai bị ảnh hưởng khi chiêu có thể tác động đến đồng đội. Giữ lại thao tác đặc biệt nếu cần để hiểu cơ chế, chẳng hạn kích nổ sớm hoặc tái kích hoạt.
- Không đưa số sát thương, bán kính, tầm ném, thời lượng, hồi chiêu, phần trăm hay thông số kỹ thuật khác vào mô tả. Giá, số lượt và điểm chiêu cuối được hiển thị riêng ở cửa hàng hoặc HUD.
- Dùng chung trường `text` trong [src/agents/agents.js](../src/agents/agents.js) cho phần xem trước, thẻ đã khóa và chú giải ở cửa hàng. Giữ các thông số cân bằng trong dữ liệu và logic trò chơi.

**Tường Cát** · Đẩy màn cát về phía trước để che tầm nhìn. Kích hoạt lại để dừng màn cát.

## 3. Bong bóng hướng dẫn thao tác

Dùng `skillSlot` và `mouseHint` trong [src/ui/skill-icons.js](../src/ui/skill-icons.js) cùng `.skillHint` trong [styles/agents.css](../styles/agents.css). Bong bóng nằm chính giữa phía trên kỹ năng đang trang bị. Đuôi tam giác trỏ xuống đúng icon. Dùng nền xanh đen, viền tím nhạt và chuột trắng tô sáng đúng nửa nút. Chỉ dùng hình trong bong bóng. Mô tả tiếng Việt nằm trong nhãn hỗ trợ đọc màn hình.

| Tình huống | Chuột trái | Chuột phải |
| --- | --- | --- |
| Ném, đặt, gắn tường, điều khiển drone | Quỹ đạo, mũi tên đặt, mũi tên vào tường hoặc tay cầm | Dấu × hủy |
| E của Suture | Mũi tên thẳng vào đồng đội | Mũi tên quay về bản thân |
| Bản đồ cổ tay Bastion | Ghim để chọn hoặc bỏ điểm | Dấu ✓ xác nhận, mờ khi chưa chọn điểm |
| Laser Scout | Tâm ngắm | Ẩn nửa phải vì không có thao tác |

- Tô xanh ngọc cho thao tác chính, tím nhạt cho thao tác phụ và đỏ cho hủy. Khi vị trí sai, chuyển viền cùng biểu tượng chính sang đỏ.
- Chỉ hiện thao tác có thể dùng. Ẩn khi kích hoạt tức thì, hết lượt, đã thả kỹ năng, đang xem camera hoặc drone, hoặc khi hủy trang bị. Tái kích hoạt bằng phím dùng dấu ↻.
- Với thao tác mới, bổ sung vào `actions` và `clicks`. Kiểm tra nút đã tô sáng thực hiện đúng hành động trong [src/agents/casting.js](../src/agents/casting.js).

## 4. Kiểm tra trước khi tích hợp

1. Đối chiếu đủ ba ảnh toàn thân, chân dung chọn đặc vụ và khuôn mặt HUD. Đặt thẻ mới cạnh các thẻ ở trên. So tỷ lệ mặt, ánh viền, khoảng trống và độ rõ khi thu nhỏ.
2. Kiểm tra icon trên nền sáng, tối và các dòng killfeed sát nhau. Xem cả chế độ đồng minh và đối thủ trong [phòng xem nhân vật](../scout.html?hero=Dune).
3. Kiểm tra từng phím khi sẵn sàng, đang cầm, dùng sai vị trí, đã dùng, hết lượt và đang hồi. Thử hủy bằng chuột phải rồi đổi vũ khí. Kiểm tra cả trường hợp một và hai nút chuột.
4. Thêm ánh xạ thao tác mong đợi trong [tests/effects.mjs](../tests/effects.mjs) và chạy `node --test tests/*.mjs`. Số đặc vụ có thể tăng mà đội Đặt Bom vẫn gồm năm người mỗi bên.

## 5. Kiểm tra mỹ thuật 3D trước khi bàn giao

Áp dụng mỗi khi dựng mới hoặc sửa model Shortfuse. Đánh giá trên tệp đã xuất và kiểm tra lại các phần liên quan sau mỗi lần sửa.

1. **Khối và tỷ lệ.** Đối chiếu với hình mẫu từ trước, sau, hai bên và góc ba phần tư. Kiểm tra dáng toàn thân ở khoảng cách chơi thực tế rồi soi cận cảnh đường viền, độ dày vải, nếp gấp và vị trí phụ kiện.
2. **Bề mặt.** Tìm cạnh hở ngoài ý muốn, mặt trùng, mặt lộn và chỗ nhìn xuyên thấu trên nền tương phản. Kiểm tra cả hai phía của đường cắt khi tách trang phục. Với vật thể kín, ghép các đỉnh cùng vị trí và trọng số xương trước khi đếm cạnh hở để loại trừ đường nối UV. Giữ nguyên các khoảng mở có chủ đích như gấu áo.
3. **Khớp và chuyển động.** Xem từ phía dưới khi giơ tay, từ sau khi xoay vai và từ bên khi ngồi. Dừng ở đầu, giữa, biên độ lớn nhất và cuối động tác. Soi hai nách, vai, khuỷu, cổ tay, kẽ ngón, háng, đầu gối và chỗ áo choàng chạm người. Sửa các vùng bị kéo nhọn, xẹp, xuyên nhau hoặc lộ nền.
4. **Vật liệu và trang phục.** Soi đường nối UV, họa tiết kéo giãn, độ bóng, màu da và chi tiết kim loại dưới ánh sáng game. Thử cả hai màu đội. Quan sát khi đổi đặc vụ để phát hiện phụ kiện hoặc vật liệu còn sót.
5. **Góc nhìn và tương tác.** Kiểm tra tay người chơi và toàn thân khi rút, ngắm, bắn, thay đạn, chém, đâm và dùng từng kỹ năng. Kiểm tra ngón trỏ chạm cò, bàn tay đỡ, băng đạn, điểm tiếp xúc vật cầm và đồng bộ thời điểm thả. Với vật thể không có rig, kiểm tra các điểm đặt, tỷ lệ và va chạm tương ứng.
6. **Bản xuất.** Mở lại GLB bằng trình xem, chạy thử trong game và kiểm tra các chuyển động liên quan. So sánh trước và sau bằng cùng góc máy, tư thế và ánh sáng. Nếu thấy lỗi, sửa rồi lặp lại phép thử đã làm lộ lỗi. Ghi rõ các góc hoặc tình huống chưa kiểm tra khi bàn giao.

[Kiểm thử lưới Dune, Suture, Bastion, Myth và Scout](../tests/dune-mesh.mjs) bảo vệ đường may thân và tay áo. Kiểm tra trực quan vẫn cần thiết để phát hiện vải xuyên nhau hoặc biến dạng khi chuyển động.


### Kiểm tra trang phục khi đổi khung xương

Áp dụng cho mỗi model nhập mới và mỗi lần sửa rig. Giữ một bản gốc để đối chiếu. Dùng tư thế nghỉ và tỷ lệ của chính đặc vụ đó để xác định hông, vai, khuỷu, cổ tay, đầu gối và vùng vải. Chọn mốc kiểm tra riêng cho từng model.

1. Tách vùng kiểm tra theo liên kết tam giác. Ghép tạm các đỉnh cùng vị trí ở đường nối UV. Cắt vùng kiểm tra ngang eo, lần theo bề mặt từ vạt áo và chân lên để tránh chọn nhầm bàn tay buông cạnh hông. Nếu tay áo, áo choàng và quần bị dính liền do quét 3D, tách đúng đường tiếp xúc, khép hai mặt trong và kiểm tra lại UV, pháp tuyến và chiều mặt.
2. Kiểm tra **tất cả trọng số khác 0** trên từng đỉnh, kể cả ảnh hưởng nhỏ và các bản sao UV. Tổng trọng số mỗi đỉnh bằng 1. Cấm xương vai, cánh tay, cổ tay và ngón tay điều khiển vùng dưới thắt lưng. Vạt ngắn có thể chuyển dần từ hông sang đùi cùng bên. Tà rời dài dùng xương vải riêng gắn ở hông. Với Dune, cả hai dãy xương vải phải được dùng, mỗi dãy ba khớp.
3. Thêm cấu hình của đặc vụ trong [kiểm thử rig](../tests/native-rig.mjs) và dùng [checkArmIsolation](../tests/garment-check.js). Đo `waist` ở độ cao cắt qua eo, `below` ở độ cao có vạt áo nhưng nằm dưới đầu ngón tay, theo tọa độ lưới gốc. Bật `freePanel` cho tà áo rời kiểu Dune. Với áo tách nhiều mesh, kiểm tra từng phần theo tên và danh sách xương được phép như Amoré. Thêm model vào [kiểm thử đường may](../tests/dune-mesh.mjs).
4. Giữ thân dưới đứng yên rồi lần lượt giơ tay, bóp cò, thay đạn và dùng kỹ năng. Bài kiểm thử tự động xoay riêng xương tay trong từng clip và so sánh vị trí đỉnh trước và sau. So sánh vạt áo ở cùng tư thế hông từ trước, ngang và sau. Tiếp tục thử chạy, nhảy, khuỵu một gối và ngã. Kiểm tra bàn chân xuyên vải, viền bị kéo nhọn, các lỗ ở nách, khăn chạm mặt và vải chui xuống sàn.
5. Sau khi xuất GLB, chạy `node --test tests/native-rig.mjs tests/dune-mesh.mjs tests/game-assets.mjs`. Kiểm tra lại trong game ở cả hai góc nhìn, gồm cả lúc giữ kỹ năng trước khi tung. Kiểm tra thêm góc nhìn phía sau để thấy vạt áo.

### Giữ thoáng tầm nhìn khi dùng kỹ năng

- Áp dụng cho mọi đặc vụ. Khi rút, giữ và thi triển kỹ năng, đặt tay, vật phẩm và quầng sáng ở vùng thấp hoặc lệch bên. Giữ tâm ngắm và khoảng quan sát mục tiêu xung quanh luôn thông thoáng. Điều chỉnh vị trí cổ tay và kích thước vật phẩm, giữ nguyên tỉ lệ xương.
- Với vật phẩm lơ lửng, giữ khe hở giữa đầu ngón tay và bề mặt vật phẩm cả trong không gian 3D lẫn trên hình chiếu góc nhìn thứ nhất. Kiểm tra cả nhịp lấy đà.
- Ngay khi phóng, ẩn vật phẩm trên tay ở cả hai góc nhìn. Hiệu ứng bay và vệt sáng bám theo đường đi trong thế giới. Kiểm tra cả khi quay camera ngay sau khi thả. Dùng viền mảnh và lõi nhỏ để biểu diễn vùng tác động rộng, tránh lóe sáng sát mắt người thi triển.
- Kiểm tra lúc giữ lâu, bấm nhanh, hủy thao tác, khi xem đồng đội và trong trang Đặc vụ. Phân biệt hiệu ứng trang trí với cơ chế che tầm nhìn có chủ đích như khói hay mù.

### Dùng chung chuyển động tay góc nhìn thứ nhất

- Giữ nhịp rút súng, bắn, thay đạn và dùng dao của `Hands.glb` và `src/agents/hand-motion.js`. Kỹ năng lấy nhịp từ `src/agents/cast-motion.js` và tư thế từ `src/modes/pvp/case-motion.js`. [Bộ chuyển động tay](../src/agents/arm-retarget.js) lấy vị trí cổ tay và góc xoay từng khớp từ bộ điều khiển này.
- Lấy file tay gốc của từng đặc vụ làm chuẩn. Đo riêng hai bên từ nếp cổ tay tới khớp bàn, bề dày lòng và mu bàn tay, chiều dài đốt, độ xòe ngón, gốc ngón cái và độ dày găng. Giữ các đặc điểm riêng khi chuyển động. Dùng chung nhịp và hướng di chuyển, tránh ép lưới theo hình dáng găng của đặc vụ mẫu.
- Đặt tâm khớp theo từng ngón của mẫu gốc. Mỗi tay có 21 xương cơ bản, dùng tên khớp như Scout. Tách trọng số theo bề mặt từng ngón để không kéo theo ngón bên cạnh. Giữ chiều dài xương, chỉ dịch gốc cẳng tay và xoay khớp. Mỗi khớp ngón gập tối đa 80° kể cả trong các khung chuyển tiếp. Nếu tay mất tiếp xúc sau khi giới hạn góc, căn lại tư thế cầm theo từng vũ khí, băng đạn hoặc thiết bị.
- Khi giữ UV và cấu trúc lưới, chạy [đối chiếu hình dáng](../tools/check_arm_shape.py) trên file gốc và GLB đã rig. Ví dụ với Warden, chạy `python3 tools/check_arm_shape.py Arm_Warden.glb assets/models/WardenArms.glb` với NumPy. Công cụ đo sai lệch ở tư thế nghỉ sau khi căn trục và tỉ lệ chung. Kiểm tra thêm tư thế động trên lưới đã biến dạng, vì hình dáng lúc nghỉ chưa thể hiện cách các khớp xoay.
- Nếu mẫu kết thúc ở cẳng tay, thêm bo tay `CuffR/L` và ống tay `SleeveR/L` gắn vào xương cẳng tay. Mép bo phủ kín chỗ cắt, phần ống tay xoay về vai quanh điểm nối và kết thúc ngoài khung hình. Giữ nguyên chiều dài từng phần khi vươn tay.
- Đăng ký mẫu trong `armFits` của `src/agents/uniforms.js` và `armModel` của `src/core/game-assets.js`. Với phụ kiện cứng như đồng hồ Bastion, gắn vào xương cẳng tay, lấy tâm mặt kính làm gốc cho cả hình chiếu và thao tác chạm. Nạp GLB cho người chơi, người xem đồng đội và trang xem đặc vụ. Khi đổi mẫu, kiểm tra chỉ có một đôi tay hiện ra. Xuất lại các clip trong GLB từ tư thế đã chỉnh để bản tải về khớp với game.
- Chạy `node --test tests/scout-arms.mjs tests/viewer.mjs` và bài kiểm tra kỹ năng riêng của đặc vụ. So với mẫu gốc từ phía lòng, mu và cạnh bàn tay. Xem chậm lúc rút, chém, đâm, bóp cò, thay băng ngắn và dài, kéo thanh nạp, trang bị và buông thiết bị. Kiểm tra ngón cái, khoảng hở giữa các ngón, điểm tì từng bàn tay, mép găng và hai mép dưới màn hình.

## 6. Demo chuyển động và kỹ năng

Sau khi sửa model hoặc hoạt ảnh, gửi tệp HTML phòng xem nhân vật có thể mở trực tiếp, kèm đủ tài nguyên để xem cả hai góc nhìn. Chỉ xuất video nếu thay đổi có liên quan đến VFX hoặc khi người dùng yêu cầu. Khi đó áp dụng [quy cách video 1P và 3P](agent-demo.md).
