# Quy chuẩn thiết kế bản đồ Shortfuse

Áp dụng khi tạo bản đồ mới hoặc chỉnh sửa bố cục bản đồ hiện có. Quy tắc về site A và B dành cho chế độ Đặt Bom.

Khi chia màn hoặc thay đổi tài nguyên bản đồ, áp dụng [quy chuẩn nạp dữ liệu theo trận, stage và phase](game-quality.md).

## Bốn nguyên tắc

1. **Hai bên không cần đối xứng.** Có thể thiết kế riêng từng đường Main, lối vào site, góc kê và cụm vật cản. Đánh giá cân bằng qua thời gian tiếp cận, mức độ che chắn và các lựa chọn di chuyển của mỗi đội.
2. **Đường biên có hình dạng tự do.** Cho đường biên bám theo địa hình và kiến trúc. Kích thước bao ngoài chỉ mô tả phạm vi tối đa của bản đồ. Vùng chơi có thể thu hẹp, mở rộng hoặc lệch sang một bên.
3. **Mỗi bản đồ có các vị trí boosting.** Bố trí những bề mặt có thể đáp lên bằng kỹ năng di chuyển như Phi Bộ của Myth để lấy góc quan sát hoặc góc bắn mới. Chọn số lượng, vị trí và độ cao phù hợp với từng bản đồ.
4. **Hai site không nhìn thấy nhau.** Dùng kiến trúc hoặc địa hình cố định để chắn tầm nhìn trực tiếp từ A sang B và từ B sang A. Tính cả mép site, khe giữa vật cản và các vị trí boosting trong site.

## Kiểm tra trước khi bàn giao

- Đi thử từ cả hai spawn đến các vị trí giao tranh đầu tiên. So sánh thời gian đến nơi, góc bắn và đường rút.
- Đi và nhảy dọc các đoạn biên lồi, lõm. Đối chiếu giới hạn di chuyển với minimap và bản đồ kỹ năng của Bastion.
- Thử nhảy thường và dùng Phi Bộ ở từng điểm boosting. Kiểm tra khả năng đáp, đứng, rời bệ và nguy cơ vượt biên.
- Với bản đồ Đặt Bom, kiểm tra tầm nhìn cả hai chiều ở nhiều vị trí và độ cao, gồm tư thế ngồi, đứng, lúc nhảy và khi đứng trên bệ. Thử khi không có khói và khi các vật cản có thể phá đã bị phá.

Tham khảo cách kiểm tra [tầm nhìn giữa hai site](../tests/defuse.mjs) và [điểm cao, va chạm đường biên](../tests/temple.mjs) của DOCK. Khi áp dụng cho bản đồ khác, dùng tọa độ và cao độ thực tế của bản đồ đó.
