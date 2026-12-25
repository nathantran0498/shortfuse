# Kiểm tra độ khó bot Xếp hạng 5v5

## Bot quyết định thế nào?

- **Giao tranh.** Khi chạm địch bất ngờ, bot Iron cần 500–650 ms để nhận ra mục tiêu, Challenger cần 150–210 ms. Nếu đã có dấu hiệu ở gần vị trí đó hoặc đã kê đúng góc từ trước, thời gian nhận diện giảm 34%. Bot vẫn cần thấy mục tiêu để bắn. Thời gian tới phát súng đầu còn phụ thuộc hướng nhìn, di chuyển, thao tác tay và vũ khí.
- **Kỹ năng cá nhân.** Điểm trong bậc ảnh hưởng đến cách đặt tâm, dừng trước khi bắn, bù giật và chọn độ dài loạt đạn. Bot có thể nhấp góc để kiểm tra vị trí từng thấy, lùi về vật che sau khi hạ địch hoặc tách giao tranh khi bị kẹp. Súng vẫn dùng chung sát thương, độ giật và cơ số đạn với người chơi.
- **Tính cách.** Mỗi bot giữ một trong bảy thiên hướng suốt trận, gồm xông xáo, kiên nhẫn, thiên về kỹ năng bắn, chiến thuật, hỗ trợ, khó đoán hoặc bình tĩnh khi còn một mình. Vai trò đặc vụ ảnh hưởng đến xác suất chọn.
- **Gọi bài.** Đội trưởng bot bàn giao cho bot còn sống khi bị hạ. Mỗi đội ghi lại tối đa sáu ván cho mỗi phe, gồm góc đối phương hay giữ, đẩy sớm, đổi site, kỹ năng đã quan sát, vị trí đặt bom và kết quả. Đổi phe dùng bộ nhớ riêng. Kết thúc trận sẽ xóa bộ nhớ này.
- **Công và thủ.** Đội công có thể đánh nhanh, đi chậm, thăm dò, chia hướng, vòng sau, đi im đến khi gặp địch, đánh nghi binh hoặc chờ cuối ván. Đội thủ có thể giữ 2–1–2, kê chéo, thủ lệch site, đẩy sớm, phục kích hoặc chờ tái chiếm. Một số quyết định phụ thuộc trang bị và thông tin của đội.
- **Phối hợp.** Bot có thể dò trước, che đường tiếp viện, gây choáng hoặc làm mù rồi mới vào site. Khi đủ thành thạo, bot kiểm tra nguy cơ trúng đồng đội và tránh dùng trùng nhóm hiệu ứng gần cùng vị trí. Khi đồng đội bị hạ gần đó, bot cân nhắc đổi mạng.
- **Sau khi đặt bom.** Đội công giữ góc về bom, phản ứng với tiếng gỡ và có thể dùng kỹ năng ngăn gỡ. Đội thủ có thể tập hợp, chạm gỡ giả, nhả ở mốc nửa thanh hoặc gỡ liên tục khi sát giờ. Khi cơ hội gỡ thấp, bot có thể giữ súng cho lượt mua tiếp theo.

## Đọc tình huống phòng thủ

Mỗi bản đồ có năm vị trí cần theo dõi, gồm hai cửa chính, hai đường nối và Mid. Mỗi cửa có góc kê, vị trí đặt thiết bị trong rào và điểm thả khói bên hướng địch tiến vào. Trước khi đặt, bot kiểm tra điểm rơi hoặc mặt tường bằng cùng chức năng xem trước của người chơi.

Bot tổng hợp thông tin từ tầm nhìn, tiếng súng, tiếng bước chân, thiết bị và nơi đồng đội bị hạ. Nhiều người nghe cùng một nguồn chỉ tạo một dấu hiệu. Tin cũ giảm trọng số. Tín hiệu ở giữa Mid chưa đủ để kết luận A hay B. Khi một hướng có nhiều dấu hiệu, đồng đội xoay sang kê chéo và để người giữ site còn lại. Nếu bằng chứng đổi hướng, đội có thể hủy tiếp viện.

Bot có thể tiến tới cửa khi thấy một địch lẻ, có yểm trợ và còn đủ máu, thời gian. Nó hủy đẩy khi xuất hiện thêm đối thủ hoặc mất yểm trợ. Ở rank cao, bot xét nhiều góc đặt đồ hơn, cập nhật thông tin sớm hơn và kiểm tra đồng đội có thật sự nhìn được góc cần yểm trợ hay không.

## Giữ súng và né sát thương

Khi nhìn thấy địch, bot hai phe ưu tiên súng. Kỹ năng đã bắt đầu trước lúc thấy địch tiếp tục theo hoạt ảnh. Bot vẫn có thể kích hoạt lại thiết bị đã đặt. Bot giữ súng thêm một khoảng ngắn sau khi mất dấu, rồi có thể dùng kỹ năng theo vị trí vừa được báo.

Khi có cảnh báo, bot tìm đường ra khỏi pháo kích Bastion, laser Scout, lựu đạn và robot báo động đã kích hoạt của Miro. Bot xét đường đi, vật cản, đồng đội và các vùng nguy hiểm chồng nhau. Thời gian phản ứng phụ thuộc trình độ. Bot vẫn có thể trúng đòn nếu bị kẹt hoặc không kịp chạy. Khi đang đặt hay gỡ bom, bot cân nhắc mốc nửa thanh và thời gian còn lại trước khi bỏ thao tác.

## Chạy lại

Từ thư mục gốc, dùng Node.js 24 và các tệp bản đồ có sẵn trong dự án.

```sh
node tools/arena/balance.mjs --pairs 12 --seed 2077 --workers 4 --out /tmp/shortfuse.json
node --test tests/bot-simulation.mjs tests/playbook.mjs tests/ranked.mjs tests/defense.mjs tests/bot-danger.mjs
```

Mỗi lần lặp chạy 10 cặp cùng bậc và 9 cặp liền bậc. Mỗi cặp đấu hai trận trên cùng bản đồ, đảo bậc giữa hai phe xuất phát và dùng hai seed khác nhau. Mỗi trận dùng hai đội hình giống nhau, gồm một đặc vụ mỗi vai trò và một đặc vụ bổ sung. Mốc thử nghiệm là 150, 450, …, 2550 và 2700 điểm. Khoảng cách với Challenger chỉ là 150 điểm. Trong game, từng bot được bốc trình độ quanh Elo của sảnh.

Mặc định `--pairs 10` chạy 380 trận. Chọn số lặp chia hết cho 4 để mỗi cặp được thử đều trên cả bốn sân. Tham số `--dt` nhận từ 0,02 đến 0,1 giây. Mỗi worker chạy từng trận tuần tự và trả lại bộ sinh số ngẫu nhiên sau trận. Kết quả được sắp theo thứ tự seed.

Công cụ dùng chung logic di chuyển, gọi bài, chiến đấu, kỹ năng, kinh tế, đặt gỡ bom và luật thắng của game. Thắng trận cần ít nhất 9 ván và cách biệt 2. Mỗi ván overtime đảo phe, cấp 5.000$ và 5 điểm chiêu cuối. Công cụ ghi kết quả riêng, không sửa save, Elo hay RR người chơi.

**Giới hạn.** Mô phỏng dùng bước 100 ms ở cấu hình trên, tầm nhìn gần đúng và ba vùng trúng đạn trên mặt phẳng của mục tiêu thay cho cơ thể đang chuyển động. Bot thủ bắt đầu tại vị trí được giao. Công cụ bỏ qua nhặt súng rơi, sát thương dao và thao tác chủ động bắn phá thiết bị. Tỷ lệ thắng giúp so sánh các cấu hình AI, chưa thể dự báo chính xác trải nghiệm của người chơi.

## Kết quả trước khi bổ sung di chuyển trong giai đoạn mua

Phần dưới ghi lại lần kiểm tra trước khi đội công biết tập kết sát rào. [Báo cáo phối hợp](coordination.md) ghi riêng kết quả sau thay đổi này.

So sánh với commit `03d1195` trên cùng 456 trận, 114 trận mỗi bản đồ. Mỗi trận có cùng seed, bậc, phe xuất phát và đội hình ban đầu. Diễn biến và số ván có thể thay đổi sau khi bot ra quyết định khác. Mẫu cũ có 6822 ván và mẫu mới có 6643 ván. Bảng dùng một lượt tính cho mỗi seed, không cộng dồn các lần chạy lại khi chỉnh góc giữ cửa.

| Nhóm | Số trận | Thủ trước | Thủ sau | Công sau | Thủ thắng / ván sau |
|---|---:|---:|---:|---:|---:|
| Tất cả | 456 | 40,27% | 49,81% | 50,19% | 3309 / 6643 |
| Cùng bậc | 240 | 39,53% | 49,20% | 50,80% | 1712 / 3480 |
| Liền bậc | 216 | 41,08% | 50,49% | 49,51% | 1597 / 3163 |

Sau khi chốt góc giữ cửa ở 304 trận đầu, mình chạy thêm 152 trận với seed 2381–2532 và giữ nguyên AI. Riêng nhóm này, phe thủ thắng 1096/2224 ván (49,28%), so với 40,17% ở bản cũ. Cả hai nhóm đều có trong bảng tổng hợp.

### Phe thủ theo bản đồ

| Bản đồ | Trước | Sau | Thắng / số ván sau |
|---|---:|---:|---:|
| Khu Cảng Bỏ Hoang | 39,37% | 56,38% | 941 / 1669 |
| Phi Vụ Thế Kỷ | 38,63% | 39,73% | 656 / 1651 |
| Ngôi Đền Cổ | 40,60% | 56,17% | 919 / 1636 |
| Phòng Thí Nghiệm | 42,39% | 47,01% | 793 / 1687 |

### Phe thủ theo bậc

| Bậc | Trước | Sau | Thắng / số ván sau |
|---|---:|---:|---:|
| Iron | 37,71% | 42,94% | 222 / 517 |
| Bronze | 38,76% | 45,78% | 315 / 688 |
| Silver | 36,67% | 51,39% | 371 / 722 |
| Gold | 41,28% | 43,59% | 306 / 702 |
| Platinum | 39,94% | 51,52% | 357 / 693 |
| Diamond | 42,71% | 51,82% | 355 / 685 |
| Emerald | 40,08% | 50,00% | 349 / 698 |
| Amethyst | 40,73% | 54,84% | 385 / 702 |
| Prismatic | 42,76% | 52,71% | 370 / 702 |
| Challenger | 41,89% | 52,25% | 279 / 534 |

Bảng tính cả các trận liền bậc nên từng hàng có thể chịu ảnh hưởng từ sức mạnh đối thủ. Trong nhóm cùng bậc, hai đội có mức điểm bằng nhau.

Ở cấp độ **trận**, đội xuất phát bên thủ thắng 128/240 trận cùng bậc (53,33%). Trong các trận liền bậc, đội bậc trên thắng 146/216 trận (67,59%). Mỗi cặp cụ thể có 24 trận, vì vậy tỷ lệ từng cặp còn dao động.

Mô phỏng ghi nhận 8955 lần bot quyết định né. Một cảnh báo liên tục chỉ được tính một lần cho mỗi bot. Bot vẫn có thể chịu sát thương trong lúc di chuyển.

[Xem số liệu JSON](bot-balance.json). Trường `sides` đếm kết quả từng ván. Trường `groups` đếm kết quả trận. Tệp xuất bằng `--out` có thêm lịch sử từng ván, gồm chiến thuật và lý do kết thúc.
