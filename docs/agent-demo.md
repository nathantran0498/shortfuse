# Quy cách video demo đặc vụ Shortfuse

Dùng cho các bản demo chuyển động và kỹ năng từ bây giờ. Mẫu chính là `Scout-78-1P-3P.mp4`. Đối chiếu thêm Miro và Dune khi quay vải dài, Bastion khi quay thao tác trên bản đồ. Các mốc dưới đây đủ để dựng lại bố cục nếu không còn video mẫu.

Sau mỗi lần chỉnh model hoặc hoạt ảnh trong Shortfuse, quay video mẫu từ chính bản vừa sửa và gửi kèm kết quả. Khi chỉ sửa một động tác, tập trung vào động tác đó ở các góc nhìn liên quan. Với thao tác phụ thuộc thời điểm bấm, đánh dấu khung hình nhận lệnh để đối chiếu với chuyển động trong game.

## Bản bàn giao

- Dựng **1P trước, 3P sau**, nối thẳng ở giây 18. Mỗi góc 18 giây, 540 khung hình, cùng kịch bản. Bản ghép dài 36 giây, 1.080 khung hình. Đặt lại cảnh, tư thế, trang bị, mục tiêu và thanh tiến trình khi đổi góc.
- Xuất ba tệp MP4 có tiếng, gồm `<tên>-1P-3P.mp4`, `<tên>-1P.mp4` và `<tên>-3P.mp4`. Khi so sánh rig, thêm số xương vào tên như `Scout-78` hoặc `Miro-84`. Hai bản riêng dùng đúng hình và tiếng từ hai nửa bản ghép.
- Khung ngang 16:9, 1280 × 720, tốc độ cố định 30 fps, H.264 High 4:2:0, âm thanh AAC-LC stereo 44,1 kHz. Đặt metadata MP4 ở đầu tệp để phát sớm trên trình duyệt. Bàn giao bằng liên kết riêng, giữ video, ảnh trung gian và tệp âm thanh tạm ngoài thư mục game.

## Kịch bản một góc nhìn

Mặc định quay tại **Khu Cảng Bỏ Hoang**, ở làn có vạch vàng, container và tường đủ gần để thử kỹ năng. Dùng đúng model, rig, tay, vũ khí, hoạt ảnh và hiệu ứng của bản game đang kiểm tra. Chạy lại cùng chuỗi đầu vào cho hai góc, bước mô phỏng 1/30 giây. Khung hình trong bảng tính từ 0 ở mỗi góc, gồm cả hai đầu. Cộng 540 để tìm khung 3P trong bản ghép.

| Khung | Bắt đầu | Nhãn mẫu Scout | Hành động cần thấy |
|---|---:|---|---|
| 0–22 | 0,00 s | Rút AK-47 | Tay vào vị trí, kéo thanh nạp, súng ổn định. |
| 23–45 | 0,77 s | Chạy | Bắt đầu tiến từ khung 16, thấy nhịp tay và bước chân. |
| 46–72 | 1,53 s | Nhảy và tiếp đất | Lấy đà, rời đất và tiếp đất. |
| 73–98 | 2,43 s | Khuỵu gối · Bắn | Hạ một gối, bắn ở khung 82, 86, 90. Thấy giật và vỏ đạn. |
| 99–177 | 3,30 s | Thay băng đạn | Giữ tư thế thấp đến hết khung 130, đứng lên, lắp băng và kéo thanh nạp. |
| 178–196 | 5,93 s | Rút dao | Chuyển sang dao, thấy tay đổi tư thế cầm. |
| 197–216 | 6,57 s | Chém | Chém nhẹ rồi thu tay. |
| 217–241 | 7,23 s | Đâm | Đâm mạnh rồi trở lại tư thế sẵn sàng. |
| 242–309 | 8,07 s | Q / Túi Mù | Ném ở 268, thấy điểm bám, kích nổ sớm ở 306. |
| 310–375 | 10,33 s | C / Drone Do Thám | Thả ở 337, lái ở 345–367 và thoát ở 369. |
| 376–442 | 12,53 s | E / Bẫy Ảnh | Ném ở 404, thấy bẫy trên sàn và chuyển sang trạng thái sẵn sàng. |
| 443–539 | 14,77 s | X / Laser Bộc Phá | Nâng súng, bắn ở 477, thấy đường tia và thời điểm phát nổ. |

**Khi đổi đặc vụ**, lấy tên và phím Q, C, E, X từ [dữ liệu kỹ năng](../agents.js). Giữ thứ tự, thay nội dung và mốc kích hoạt bằng cơ chế thực của từng chiêu. Ví dụ, Bastion bắt đầu Q, C, E, X ở các khung 242, 270, 327, 401 để dành thời gian cho bản đồ và pháo kích. Dùng cùng bộ mốc mới cho 1P và 3P.

## Góc máy và hiệu ứng

- **1P** dùng camera, trường nhìn và hướng ngắm của người chơi. Giữ tâm ngắm nhỏ, thấy rõ hai tay, tiếp xúc với vật cầm, lấy đà, thả và thu tay. Khi chuyển sang drone hoặc camera, ẩn tay và dùng giao diện thiết bị. Giữ bản đồ hologram khi thao tác chọn điểm. Ẩn các bảng phụ che động tác.
- **3P** mở bằng cận cảnh ba phần tư rồi chuyển ra sau và sang ngang để thấy toàn thân khi chạy, nhảy và khuỵu gối. Bám theo nhân vật, giữ mặt đất và bàn chân trong khung. Khi thay băng, tiến gần bên tay thao tác. Khi dùng dao, chừa khoảng trống theo đường chém. Dành một góc phía sau để soi vai, hông và vạt áo.
- Mốc máy 3P của Scout dùng khoảng cách ngang 2–2,6 m và trường nhìn dọc 36–40° khi quay tay, 3–4 m và 38–44° khi quay toàn thân. Điều chỉnh theo dáng và phụ kiện từng đặc vụ. Di chuyển máy mượt, tránh xuyên tường và cắt mất ngón tay hoặc đầu vũ khí.
- **Mỗi kỹ năng** cần thấy lúc chuẩn bị, hành động kích hoạt, vật thể hoặc quỹ đạo và kết quả. Quay gần khi lấy đà, lùi ra sau vai hoặc sang ngang khi cần thấy điểm chạm. Với chiêu tức thì, bắt đầu ngay ở thao tác bấm. Với chiêu đặt, cho thấy vị trí hợp lệ, lúc đặt và lúc sẵn sàng. Với chiêu tác động lên đơn vị, bố trí mục tiêu phù hợp.
- **Demo thực chiến hoặc chiêu có độ trễ dài** có thể kéo dài cả hai góc để thấy trọn cơ chế, hoặc bổ sung cảnh riêng có nhãn. Giữ tốc độ game và thời gian hồi thực tế. Nếu có tua hoặc quay chậm để phân tích, ghi rõ trên hình. Khi đổi thời lượng, tính lại tiến trình, nhãn, tiếng và điểm cắt theo số khung thực của mỗi góc.

## Chữ, màu và âm thanh

Các tọa độ dưới đây tính bằng pixel từ góc trái trên ở 720p. Tăng theo cùng tỷ lệ khi xuất lớn hơn.

- Dùng Be Vietnam, chữ trắng ngà `#f3f9f9`, phủ chuyển sắc tối nhẹ trong 120 px sát mép trên và dưới. Màu nhấn riêng theo đặc vụ. Scout dùng `#86ebff` ở 1P và `#6bd8ff` ở 3P.
- Trên trái đặt thẻ tối bán trong suốt tại (35, 30), cao 46 px, bo góc 7 px. Hiển thị **TÊN ĐẶC VỤ • GÓC NHÌN THỨ NHẤT** hoặc **THỨ BA**. Tên cỡ 23 đậm 800, nhãn góc cỡ 15 đậm 600. Nới thẻ theo tên.
- Dưới trái tại (42, 654) ghi động tác hoặc `Q / Túi Mù` cỡ 23 đậm 800. Dưới phải căn phải tại (1242, 654), ghi `SHORTFUSE / TÊN BẢN ĐỒ` cỡ 15. Thanh tiến trình cao 3 px từ x=40 đến 1240 ở y=687, chạy từ đầu đến cuối từng góc.
- Đồng bộ tiếng bước chân, tiếp đất, súng, băng đạn, dao và kỹ năng với sự kiện game. Q, C, E dùng câu A ở 1P, câu B ở 3P nếu có. X dùng câu đồng minh trong bản mẫu, đổi sang câu đối phương khi quay từ phe địch. Phát thoại lúc kích hoạt thành công, tránh phát khi mới trang bị. Ưu tiên nghe rõ thoại, giữ trọn âm cuối và tránh tiếng bật khi nối cảnh.

## Duyệt trước khi gửi

1. Xem lại cả ba tệp có tiếng. So sánh cùng khung giữa hai góc, kiểm tra đầu và cuối từng chiêu, điểm nối 1P sang 3P, nhãn, tiến trình và tiếng sau khi tách.
2. Soi chậm các khung đổi tay, kéo thanh nạp, chạm đất, khuỵu gối, thả vật, đổi camera và thu tay. Kiểm tra súng lơ lửng, tay thừa, chân trượt, khớp gãy và vạt áo bị kéo theo tay theo [quy chuẩn mỹ thuật](agent-design.md#kiểm-tra-trang-phục-khi-đổi-khung-xương).
3. Kiểm tra bằng `ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,sample_rate,channels -of compact TEN_TEP.mp4`. Với mẫu chuẩn, hình và tiếng cùng dài 18 hoặc 36 giây. Nếu thiếu góc hoặc chưa thể hiện được kết quả kỹ năng, quay bù hoặc ghi rõ phần chưa xác minh.
