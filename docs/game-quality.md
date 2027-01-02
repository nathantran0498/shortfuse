# Quy chuẩn chất lượng game Shortfuse

## Nạp tài nguyên theo trận, stage và phase

Áp dụng cho mọi chế độ, kể cả nội dung bổ sung sau này. Trước khi thêm model, texture, skin, VFX, SFX hoặc phim chuyển cảnh, xác định lúc tài nguyên được dùng lần đầu, lúc có thể giải phóng và những đối tượng còn tham chiếu đến nó.

| Phạm vi | Nạp khi nào | Giữ đến khi nào |
| --- | --- | --- |
| Đăng nhập và sảnh | Khi trình duyệt rảnh, tải nền mã shader và các tệp dùng chung cho mọi chế độ. Bỏ qua khi mạng chậm hoặc bật tiết kiệm dữ liệu | Tận dụng bộ nhớ đệm HTTP. Chỉ biên dịch shader và đưa dữ liệu lên GPU trong WebGL context của trận |
| Trận đấu | Khi đã biết chế độ, bản đồ và đội hình | Đến hết trận với rig dùng chung, vũ khí khả dụng và tài nguyên của các đặc vụ tham gia |
| Stage | Khi vào bản đồ tương ứng | Giữ cảnh nền, địa hình và vật thể xuyên suốt các phase của bản đồ. Giải phóng khi rời stage |
| Phase hoặc đợt | Trước lúc bắt đầu đợt, dựa trên đội hình địch, vũ khí, thẻ và nhiệm vụ | Giữ phần đợt tiếp theo còn dùng. Thu hồi phần còn lại trước khi vào giao tranh |
| Theo tình huống | Khi phát sinh nhu cầu, như lần đầu theo dõi một đồng đội | Giữ trong phạm vi cần dùng lại. Hủy yêu cầu đã hết hiệu lực hoặc bỏ qua kết quả trả về muộn |

### Cách chuyển đợt

1. Kết thúc mô phỏng của đợt cũ, lưu tiến trình và dừng các hiệu ứng, âm thanh còn chạy. Giữ nguyên kết quả chọn thẻ, điểm, trang bị và tiền.
2. Lập danh sách tài nguyên từ luật chơi thực tế. Tính cả quân tiếp viện, model dùng chung, góc nhìn khi chết và nhân vật trong phim cuối màn.
3. Tháo đối tượng cũ khỏi cảnh và các bộ nhớ đệm. Thu hồi geometry, skeleton, material, texture và ảnh giải mã khi không còn đối tượng nào khác sử dụng. Chỉ đóng WebGL context lúc kết thúc cả trận.
4. Tải phần còn thiếu. Tận dụng thời gian chọn đội, cửa hàng hoặc nghỉ giữa đợt. Nếu cần chờ, hiển thị tên màn, đợt và trạng thái tải. Cho phép thử lại khi lỗi, tránh cộng thưởng hoặc chọn thẻ lần nữa.
5. Chuẩn bị shader và âm thanh có thể kích hoạt ngay trong đợt. Kiểm tra cả đường vẽ trực tiếp và đường vẽ qua khói. Khôi phục trạng thái renderer trước khi trả quyền điều khiển. Bắt đầu tính thời gian chơi khi dữ liệu bắt buộc đã sẵn sàng.

### Các điểm áp dụng

- **OUTBREAK** dùng [danh sách tài nguyên theo đợt](../src/modes/campaign/phase-assets.js) và [luồng chuyển màn](../src/modes/campaign/scenario.js). Ở DOCK 07, đợt 1 và 2 chỉ dùng Walker và Runner. Spitter xuất hiện từ đợt 3 và Brute từ đợt 4. GREENHOUSE cần model Hive trong phim cuối màn. Alpha dùng chung model với Stalker. Đợt cuối HIVEMIND phải tính cả quân do boss gọi.
- **TDM** giữ kết quả chọn skin của cả trận. Trong khoảng nghỉ, nạp skin và âm thanh cho nhóm súng tiếp theo. Giữ dao xuyên suốt các phase. Xem [thư viện skin](../src/weapons/match-skins.js).
- **Đặt Bom và Xếp hạng** lấy bản đồ và đội hình đã chốt. Tính cả trang bị có thể mua, súng nhặt từ người khác và tay đồng đội cần khi theo dõi. Chế độ tập một mình chỉ cần tay người chơi.
- **Phòng tập** nạp tay theo đặc vụ đang chọn, tháo tay cũ khi đổi người. Chỉ tải âm thanh thời tiết khi đội hình hoặc người tập có Bruma.

## Giữ nhịp khung hình trong trận

- Dùng thời điểm do `requestAnimationFrame` cung cấp để tính bước mô phỏng. Tránh chạy thêm lượt AI chỉ vì trình duyệt bắt đầu xử lý khung hình muộn. Giữ nguyên thời gian di chuyển, hồi chiêu và tốc độ của cả người lẫn bot.
- Trong OUTBREAK, ước lượng số khung xương cần dùng từ đội hình và giới hạn quái của từng đợt. Chuẩn bị theo từng nhóm nhỏ khi tải, thử vẽ một mẫu mỗi loại, tái sử dụng khi quái chết và giải phóng phần dư khi chuyển đợt. Giữ khả năng tạo bổ sung nếu đội hình thực tế vượt dự kiến.
- Dùng chung tư thế đã tính cho va chạm, hiệu ứng và dựng hình. Vẫn cập nhật khớp của quái ngoài tầm nhìn. Kiểm tra riêng các góc nhìn qua thiết bị và khi theo dõi đồng đội.
- Theo dõi kích thước bảng nhiệm vụ bằng `ResizeObserver`. Tránh yêu cầu trình duyệt tính lại bố cục sau khi ghi HUD trong cùng một khung hình. Khi đứng yên, giảm tần suất vẽ bản đồ nhỏ và phản chiếu mặt nước. Cập nhật theo góc nhìn khi xoay hoặc di chuyển.
- Ở TDM, Đặt Bom, Xếp hạng và Phòng tập, [lập chỉ mục đường đạn](../src/maps/static-raycast.js) cho các khối hình học cố định lớn trong lúc tải bản đồ. Giữ nguyên thứ tự tam giác, bỏ qua vật thể biến dạng và các mesh có quy tắc raycast riêng. Đối chiếu điểm trúng, hướng bề mặt và khoảng cách bắn với raycast mặc định khi sửa bản đồ.
- Trong PvP, chỉ ẩn nhân vật ngoài góc nhìn ở bước vẽ. Giữ nguyên mô phỏng, phát hiện trúng đạn và cách tính tầm nhìn của bot. Lớp hiển thị đồng đội và kẻ địch bị đánh dấu dùng lại ma trận của lượt vẽ chính. Bản đồ nhỏ cập nhật tối đa 30 lần/giây khi đứng yên và cập nhật ngay khi di chuyển, xoay, đổi góc theo dõi hoặc mất tầm nhìn.
- Sau khi gắn trang bị đầu trận, [chuẩn bị trước các lượt vẽ đặc vụ](../src/core/prepare-graphics.js) dưới màn tải. Cho cả nhân vật ngoài khung hình đi qua lượt vẽ thường, viền địch, hiển thị đồng đội và đánh dấu mục tiêu. Thử cả đường vẽ trực tiếp và đường dùng bộ đệm độ sâu của khói. Giới hạn mỗi lượt thử ở một điểm ảnh và khôi phục trạng thái trước khi bắt đầu mô phỏng.
- Khi hoạt ảnh thu súng, dao hoặc băng đạn về 0 trên cả ba trục, [bỏ qua cụm đó](../src/core/weapon-visibility.js) trong các lượt vẽ của khung hình. Giữ nguyên vật thể đang rút ra hoặc thay đạn, kể cả khi kích thước rất nhỏ. Khôi phục đúng trạng thái ẩn của kỹ năng và góc theo dõi.
- Trên Quarters, tính chuyển động của vải theo thời gian tuyệt đối. Giảm số lần cập nhật khi ở xa và đồng bộ lại khi vải trở vào khung hình. Trong Phòng tập, chỉ vẽ lại bóng khi đặt lại sân, bia thay đổi trạng thái hoặc hình nhân di chuyển. Khi thêm vật thể đổ bóng động, cập nhật điều kiện vẽ lại.

## Kiểm tra trước khi phát hành

Chạy `npm run test:quality` để kiểm tra nhanh. Các bài này cũng nằm trong `npm test` của quy trình phát hành. Chạy `npm run build` để xác nhận các module nạp theo nhu cầu được đóng gói.

- Thử vào trận với cache trống, chơi lại, khôi phục checkpoint và chuyển qua các đợt liên tiếp. Trong Network, đối chiếu model, phim và âm thanh được yêu cầu với danh sách của từng đợt.
- Chặn tạm một file bắt buộc giữa hai đợt, thử lại rồi kiểm tra đội hình, thẻ, tiền và tiến trình. Thử cả khi chơi lại stage sau khi thua.
- Đứng yên 60 giây tại DOCK 07 và GREENHOUSE với bot đang chiến đấu. Ghi thời gian khung hình ở phân vị 95 và 99, số khung vượt 50 ms và thời điểm sinh quái. Tách thời gian CPU, bố cục HUD và dựng hình. Kiểm tra thêm khi quay nhanh, đổi kích thước cửa sổ và theo dõi đồng đội.
- Trong TDM và các trận 5v5, giữ góc nhìn cố định cho đến khi bot nổ súng. Kiểm tra thêm lúc quay người, ngắm, nhìn qua khói, theo dõi đồng đội và dùng thiết bị điều khiển từ xa. Ở Phòng tập, bắn bia, quan sát bóng khi bia biến mất và xuất hiện lại, rồi thử thách 5 bia.
- Đo riêng lần đầu một địch đi vào khung hình, một nhóm đồng đội xuất hiện, địch bước ra từ khói và khi tiến sát cả hai đội. So sánh với lần lặp lại cùng góc nhìn. Ghi số lần liên kết shader, cấp phát bộ đệm, lệnh vẽ và số tam giác của tất cả lượt vẽ trong một khung hình. Kiểm tra lại khi dùng skin súng khác.
- Đo thời gian khung hình ở lần đầu gặp quái, bắn súng, tung khói, dựng tường và kích hoạt nhiều thẻ. So sánh cùng bản đồ, đội hình, độ phân giải, thiết bị và kịch bản. Theo dõi các khung chậm nhất và số shader tạo trong trận bên cạnh FPS trung bình.
- Theo dõi số geometry, texture và bộ nhớ sau nhiều vòng chuyển màn. Kiểm tra tài nguyên riêng được giải phóng, tài nguyên chung vẫn hiển thị đúng. Phân biệt dung lượng tải xuống, bộ nhớ sau giải mã và cache HTTP của trình duyệt.
