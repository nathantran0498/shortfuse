# ECHO / 01 — BREACH

**Hai tiếng gõ** · Kịch bản nhiệm vụ · Bản 01

Đột nhập trạm trung chuyển của HELIOS trên đèo tuyết, tìm máy chủ chứa dữ liệu chiến đấu bị đánh cắp và thu hồi dữ liệu trước khi nó rời căn cứ.

Một người chơi và ba bot. Mỗi người giữ đủ bộ kỹ năng. Dự kiến 7–9 phút giao tranh với bốn phase. Thời gian thao tác và nhịp xuất hiện của địch là thông số đề xuất cho lần chơi thử đầu.

**Tuyến đi** · Đường đèo → cổng kiểm soát → sân liên lạc hai nhánh → phòng điều khiển → bãi hàng → hầm dẫn tới nhà ga.

Xem [bản thiết kế 3D, hướng dẫn đi thử và quy trình kiểm tra](../tools/echo/breach/README.md).

**Bản chơi thử ngoại tuyến** · [Hướng dẫn ECHO-01-Play.html](../tools/echo/breach/PLAYTEST.md). Myth là nhân vật chơi được. Scout, Bastion và Miro tự phối hợp, tìm đường và cứu đồng đội. Đoạn thoại dùng phụ đề. Bản thử kết thúc ở cửa TRANSIT, trước bước chọn CHIPSET. Kịch bản bên dưới cũng mô tả các cảnh và cơ chế dự kiến dành cho phiên bản chiến dịch đầy đủ.

## 01 · Qua cổng

**Mục tiêu trên HUD** · Vượt cổng an ninh → Tập hợp trong kho → Giữ kho → Lấy thẻ chỉ huy → Quét thẻ mở cửa ra sân.

### Cảnh mở màn

Trời vừa sập tối. Đèn pha quét ngang sườn núi. Một xe tải phủ bạt chạy lên dốc, bánh xe nghiến qua lớp tuyết gần chỗ cả đội đang nấp. Từ bên dưới thùng xe, máy quay nhìn thấy cổng mở, hàng rào thứ hai và tháp bắn tỉa phía sau. Trả góc nhìn cho người chơi khi chiếc xe còn cách trạm một đoạn.

> Chỉ huy — “Máy chủ ở phía sau trạm kiểm soát. Lấy dữ liệu rồi rút.”
>
> Đồng đội đi đầu — “Tôi qua trước. Nghe hai tiếng gõ thì theo tôi.”

### Diễn biến

- **Đi kín.** Núp sau thùng xe để khuất camera rồi lách qua khi barie mở. Khói che tầm nhìn, flash cắt nhịp quan sát của lính và súng giảm thanh giúp xử lý mục tiêu lẻ. Đội hình nào cũng có thể qua bằng cách căn thời điểm.
- **Tự mở cổng.** Nếu lỡ xe, theo rãnh thoát nước tới chòi gác, giữ tương tác 3 giây để mở cửa phụ. Cửa phụ có chốt mở từ cả hai phía để đồng đội quay lại đón người bị kẹt. Có thể đánh thẳng vào chòi ngay từ đầu.
- **Khi bị lộ.** Tiếng động khiến Trooper tới kiểm tra. Khi lính hoặc camera xác nhận mục tiêu, còi đỏ vang lên, trạm B gọi viện binh và Marksman trên tháp bắt đầu tìm góc bắn. Tia đỏ báo trước phát SVD khoảng 1,15 giây. Cả đội vẫn tiếp tục nhiệm vụ.

- **Kho kiểm tra hàng.** Chống ba đợt, mỗi đợt chia hai hướng. Trooper mở màn, sau đó là Bulwark che khiên. Ban đầu có 13 lính trong ba đợt, tăng lên 16 khi đội đã báo động ở cổng. Đèn đỏ và âm báo chỉ cửa sắp mở. Chỉ huy Bulwark ở đợt cuối đánh rơi thẻ. Nhặt thẻ rồi quét ở đầu đọc bên phải cửa. Tiếp viện trong kho vẫn tới nếu chậm lấy hoặc quét thẻ.

### Đồng đội và chuyển cảnh

Khi lối đi đã an toàn, đồng đội gõ hai tiếng lên vách xe hoặc khung cửa phụ. Bot đi sau giữ súng, núp theo xe, tránh tự khai hỏa hoặc dùng kỹ năng gây tiếng động khi chưa lộ. Nếu đội bị chia cắt, người gần chòi gác nhất mở cửa phụ. Khi tất cả người còn sống vào kho, cửa chống lạnh khép lại. Không yêu cầu săn lính tuần tra ngoài cổng.

> Chưa bị lộ — “Họ vẫn cho xe qua. Mình còn thời gian.”
>
> Đã báo động — “Có xe tiếp viện trên dốc. Tìm trạm phát!”

## 02 · Cắt liên lạc

**Mục tiêu trên HUD** · Vô hiệu hóa hai trạm báo động 0/2. Bên cạnh từng trạm hiển thị tác dụng của nó.

### Cảnh vào sân

Cửa kho hé mở. Một bó cáp màu hổ phách chạy lên tháp A bên trái. Bên phải, cáp xanh dẫn đến ăng-ten trạm B ở bãi xe. Qua ô kính giữa sân có thể thấy cả hai đèn trạng thái trên cửa phòng điều khiển.

> Đồng đội — “A là mắt. B gọi quân. Cắt bên nào trước đây?”

### Diễn biến

- **A · Trạm quan sát.** Vượt cầu bảo trì dưới góc ngắm của Marksman. Giữ tương tác 4 giây để tắt camera, đèn quét và đường truyền đánh dấu của Wasp. Wasp vẫn có thể trực tiếp khai hỏa. Lính còn khả năng nhìn và nghe tại chỗ.
- **B · Trạm tiếp viện.** Băng qua bãi xe để cắt máy phát vô tuyến trong 4 giây. Lệnh gọi quân bên ngoài bị hủy, cửa xe tiếp viện khóa lại. Những toán đã vào sân vẫn chiến đấu.
- **Thứ tự tự do.** Nếu còn bí mật, cắt A trước để vượt sân an toàn. Nếu còi đang hú, B giúp chặn áp lực sớm. Khi báo động và B còn hoạt động, một toán Bulwark che cho Trooper tiến từ bãi xe. Chỉ gọi toán kế sau khi toán cũ đã bị hạ và hết 25 giây chờ. Lính đồn trú phản công ở trạm còn lại. Sau khi tắt B, quân nội bộ vẫn tới cho đến khi tắt cả hai trạm.
- **Hai người mỗi hướng hoặc cả đội đi chung.** Có thể thao tác đồng thời. Trạm đã tắt giữ nguyên trạng thái, kể cả khi những người còn lại phải hoàn thành trạm thứ hai một mình.

### Đồng đội và chuyển cảnh

Một bot theo người chơi và canh lưng khi thao tác. Hai bot còn lại chỉ tách đội nếu có đường an toàn. Nếu bị ghìm ở cầu, chúng rút về giao lộ, gọi hỗ trợ và đổi hướng. Khi cả hai đèn chuyển xanh, khóa cửa trung tâm bật mở. Tiếng còi tắt hẳn. Từ dưới sàn vọng lên tiếng bánh sắt đi qua ray.

> Đồng đội — “Nghe thấy không? Có đường ray ngay dưới chân chúng ta.”

## 03 · Phòng máy trống

**Mục tiêu trên HUD** · Chiếm phòng điều khiển → Kết nối máy trạm → Giữ kết nối 0/45 giây.

### Cảnh phát hiện

Sau cửa kính là những khay máy chủ trống, dây cáp còn đung đưa. Vệt bánh xe kéo hàng kết thúc ở một thang vận chuyển đã khóa. Đèn trên bàn điều khiển vẫn nhấp nháy.

> Chỉ huy — “Họ rút máy chủ rồi. Lấy nhật ký vận chuyển. Tôi cần biết nó đi đâu.”

### Diễn biến

- **Bắt đầu.** Dọn lính gác ban đầu cùng Engineer và ụ súng của hắn rồi kết nối máy trạm. Có thể thao tác khi quân tiếp viện đang tới. Cửa an ninh nội bộ mở. Lực lượng trực sẵn trong căn cứ phản công từ cầu kính phía tây và hành lang kỹ thuật phía đông. Trạm B đã tắt nên không có xe chở thêm quân từ bên ngoài.
- **Giữ kết nối.** Chỉ cần một đồng minh còn sống trong vùng của bàn máy. Người giữ được bắn và dùng kỹ năng. Khi cả đội rời vùng, đồng hồ tạm dừng và giữ nguyên tiến độ. Một tấm chắn trượt dùng chung cho hai cửa. Đổi bên mất 3 giây, trong lúc đó cả hai hướng đều hở.
- **Áp sát.** Specter xông qua cửa mở, tàng hình theo chu kỳ, tăng tốc và chém luân phiên hai tay.
- **15 giây.** Màn hình phát lại dấu vết đầu tiên HELIOS thật sự thu được ngoài cổng hoặc trong sân. Nếu không có ghi nhận, chỉ thấy nhiễu tuyết cùng dòng “Không nhận diện được mục tiêu”. Bulwark che cho Trooper tiến vào từ cửa đang mở.
- **30 giây.** Engineer tìm góc đặt ụ súng, Wasp bay qua giếng kỹ thuật. Màn hình bật sơ đồ đường ray. Một điểm sáng đang rời trạm chuyển hàng, hướng về nhà ga. Nếu kéo dài, quân nội bộ luân phiên gây áp lực theo giới hạn địch đang sống.
- **45 giây.** Tải xong lộ trình và mã mở hầm. Ngừng điều quân mới. Đội dọn số địch đang giao tranh trong phòng rồi rời qua thang hàng.

### Đồng đội và chuyển cảnh

Một bot giữ máy khi người chơi ra ngoài. Hai người còn lại chia góc, ưu tiên hạ Engineer và Wasp. Bot thay người giữ vùng nếu người đó gục và không tự đảo tấm chắn người chơi vừa chọn. Trên màn hình, ngay bên dưới mã chuyến tàu xuất hiện một dòng chữ nhỏ.

> Màn hình — “ECHO / MẪU HÀNH VI / ĐANG GHI”
>
> Đồng đội — “Khoan. Họ vừa bắt đầu ghi… đúng lúc mình kết nối.”
>
> Chỉ huy — “Máy chủ đang trên tàu. Đi qua bãi hàng, xuống ga ngay!”

## 04 · Sentinel

**Mục tiêu trên HUD** · Gọi thang → Hạ Sentinel và đối phó quân hộ tống → Nhập mã TRANSIT → Dọn bãi → Tập hợp tại cửa hầm xuống ga.

### Cảnh xuất kích

Thang hàng chạm đất. Qua khe cửa, một dải đèn trắng chiếu vào màn tuyết. Sáu bánh xe lăn qua vũng băng, tháp pháo xoay ngược chiều thân xe. Phát đạn đầu tiên đánh văng cánh cổng sắt bên cạnh đội, cho thấy sức phá của nòng chính. Người chơi lấy lại điều khiển sau khối bê tông che chắn.

> Đồng đội — “Hai bên xe có cảm biến đánh chặn. Phá một bên, tôi sẽ vòng qua bên đó!”

### Diễn biến

- **Sân đấu.** Giữa sân là đường xe chạy. Hai rãnh bảo trì có mái che ở hai sườn nối với lối vòng sau xe. Vạch ngắm của pháo chính và vòng rơi tên lửa được báo trước trên mặt sàn. Các trụ bê tông lớn luôn có thể dùng để cắt đường ngắm.
- **100–70% máu.** Sentinel giữ cửa hầm, xoay tháp để bám người đang thu hút hỏa lực. Sau phát bắn, nòng giật lùi và để lộ khớp pháo. Đội có thể bắn hỏng pháo ngay từ đầu hoặc vòng ra sau để bắn thẳng vào thân xe.
- **70–35% máu.** Xe di chuyển ngang sân. Các bệ còn hoạt động phóng tên lửa vào đường di chuyển dự đoán. Wasp xuất kích một lần từ nhà chứa. Đổi rãnh trú khi vòng cảnh báo chặn lối.
- **Dưới 35% máu.** Xe quay gấp để che đuôi. Sau mỗi lần xoay, khe tản nhiệt mở trong 4 giây và nhận sát thương gấp đôi. Đây là cơ hội kết liễu nhanh. Sát thương vào thân vẫn có hiệu lực suốt trận.

### Năm bộ phận có thể phá

Hộ tống đầu trận gồm hai Trooper và một Bulwark. Mốc 70% gọi hai Wasp và một Bulwark. Dưới 35% có thêm hai Specter đánh sườn cùng hai Trooper. Khi Sentinel bị phá, lính bảo vệ cửa hầm vẫn tiếp tục đến cho tới lúc nhập mã TRANSIT.

Súng máy trên nóc xe xoay độc lập với pháo chính và dùng chung máu với thân xe. Dù cả năm cụm đều bị phá, Sentinel vẫn bắn đạn thường cho đến khi hết máu. Mỗi loạt bốn viên cách nhau 0,14 giây, mỗi viên gây 5 sát thương trước giáp. Đèn màu hổ phách báo lúc ngắm. Đội có thể cắt tầm nhìn bằng khói, nấp sau vật chắn hoặc đi ngang sau phát đầu. Khi không còn vũ khí hạng nặng hoạt động, thời gian nghỉ giữa các loạt rút từ 3,25 xuống 1,65 giây.

- **Pháo chính** ngừng bắn khi khớp tháp pháo bị phá.
- **Bệ tên lửa trái và phải** hoạt động độc lập. Phá bên nào, xe mất loạt phóng bên đó.
- **Cảm biến trái và phải** đánh chặn vật phóng từ phía tương ứng. Phá cảm biến bằng súng để mở đường cho lựu đạn và kỹ năng dạng đạn bay. Đạn súng vẫn xuyên qua vùng đánh chặn.
- Mỗi cụm vỡ một lần rồi bốc khói và cháy liên tục cho đến khi xe bị hạ. Cụm hỏng không hoạt động lại khi đổi ngưỡng máu. Có thể thắng chỉ bằng súng, không cần phá đủ năm cụm.

### Đồng đội và chuyển cảnh

Người đang bị pháo bám giữ xe quay về phía mình, hai người khác đánh sườn. Bot đổi vai theo mục tiêu thực tế của xe và ưu tiên cứu người bị dồn góc. Khi xe bị hạ, giữ F tại bảng mã bên phải cửa hầm để cắt tiếp viện. Hạ nốt lính tại bãi rồi tập hợp những người còn sống.

> Chỉ huy — “Mã đã nhận. Mở cửa đi.”

## Kết màn · Phía bên kia

**0–4 giây.** Bàn tay người đi đầu chạm bảng mã. Âm thanh chiến đấu lùi dần. Từ phía bên kia cửa thép vang lên hai tiếng gõ, đúng khoảng cách giữa hai tiếng ở đầu màn.

**4–9 giây.** Cả đội dừng lại. Máy quay lướt qua những người còn sống, tất cả đều ở cùng một phía cánh cửa. Loa nhà ga rè nhẹ, phát lại câu nói đầu tiên bằng đúng giọng đồng đội.

> Loa nhà ga — “Tôi qua trước. Nghe hai tiếng gõ thì theo tôi.”

**9–14 giây.** Cửa trượt mở. Hầm vắng tanh. Ở cuối đường ray, đèn hậu đỏ của đoàn tàu khuất sau khúc cua. Cắt đen khi tiếng loa lặp lại từ cuối cùng.

**Chuyển màn** · Mỗi thành viên chọn một trong hai thẻ CHIPSET. Sang **TRANSIT**, nhiệm vụ đầu tiên là chiếm nhà ga để lên tàu.

## Quy tắc xuyên màn

- Sau ba phase đầu, báo hoàn thành trong 5 giây, vẫn di chuyển được rồi mở shop. Khóa sinh toán mới ngay khi mục tiêu hoàn thành. Khi chờ tương tác, địch tiếp tục tới theo nhóm. Hoàn thành thao tác sẽ hủy lượt chưa xuất hiện. Dọn toàn bộ địch đã vào khu vực trước khi chuyển cảnh. Tuần tra ngoài cửa chống lạnh ở lại phía ngoài.
- Đồ vật cần thao tác có viền sáng và hiển thị phím tương tác hiện tại, mặc định là F. Khi giữ để thao tác, người chơi và bot hạ súng, có thể thả để chiến đấu. Thời gian tải tự động ở phase 3 vẫn cho phép bắn.
- Khi chỉ còn một người, mọi mục tiêu vẫn hoàn thành được. Nếu cả đội gục, cho chọn chơi lại BREACH từ đầu màn hoặc kết thúc lượt theo quy tắc chiến dịch.
- HELIOS chỉ dùng thông tin quan sát, âm thanh và kỹ năng thực sự phát hiện được trong lượt hiện tại. Đoạn thoại cuối là thoại dựng sẵn trong kịch bản. Không ghi âm người chơi. Xóa dấu vết chiến thuật khi lượt kết thúc hoặc hết hạn.
