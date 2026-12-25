# Kiểm tra độ khó bot Xếp hạng 5v5

## Bot quyết định thế nào?

- **Giao tranh.** Khi chạm địch bất ngờ, bot Iron cần 500–650 ms để nhận ra mục tiêu, Challenger cần 150–210 ms. Nếu đã có dấu hiệu ở gần vị trí đó hoặc đã kê đúng góc từ trước, thời gian nhận diện giảm 34%. Bot vẫn cần thấy mục tiêu để bắn. Thời gian tới phát súng đầu còn phụ thuộc hướng nhìn, di chuyển, thao tác tay và vũ khí.
- **Kỹ năng cá nhân.** Điểm trong bậc ảnh hưởng đến cách đặt tâm, dừng trước khi bắn, bù giật và chọn độ dài loạt đạn. Bot có thể nhấp góc để kiểm tra vị trí từng thấy, lùi về vật che sau khi hạ địch hoặc tách giao tranh khi bị kẹp. Súng vẫn dùng chung sát thương, độ giật và cơ số đạn với người chơi.
- **Tính cách.** Mỗi bot giữ một trong chín thiên hướng suốt trận, gồm xông xáo, kiên nhẫn, thiên về kỹ năng bắn, chiến thuật, hỗ trợ, khó đoán, bình tĩnh khi còn một mình, đi lẻ và bám site. Thắng thua và mạng hạ gục làm thay đổi độ tự tin. Ảnh hưởng của độ tự tin đến mức xử lý giới hạn ở ±0,035 trên thang 0–1.
- **Gọi bài.** Đội trưởng bot bàn giao cho bot còn sống khi bị hạ. Mỗi đội ghi lại tối đa sáu ván cho mỗi phe, gồm góc đối phương hay giữ, đẩy sớm, đổi site, kỹ năng đã quan sát, vị trí đặt bom và kết quả. Đổi phe dùng bộ nhớ riêng. Kết thúc trận sẽ xóa bộ nhớ này.
- **Công và thủ.** Đội công có thể đánh nhanh, đi chậm, thăm dò, chia hướng, vòng sau, đi im đến khi gặp địch, đánh nghi binh hoặc chờ cuối ván. Đội thủ có thể giữ 2–1–2, kê chéo, thủ lệch site, đẩy sớm, phục kích hoặc chờ tái chiếm. Một số quyết định phụ thuộc trang bị và thông tin của đội.
- **Phối hợp.** Bot có thể dò trước, che đường tiếp viện, gây choáng hoặc làm mù rồi mới vào site. Khi đủ thành thạo, bot kiểm tra nguy cơ trúng đồng đội và tránh dùng trùng nhóm hiệu ứng gần cùng vị trí. Khi đồng đội bị hạ gần đó, bot cân nhắc đổi mạng.
- **Sau khi đặt bom.** Đội công giữ góc về bom, phản ứng với tiếng gỡ và có thể dùng kỹ năng ngăn gỡ. Đội thủ có thể tập hợp, chạm gỡ giả, nhả ở mốc nửa thanh hoặc gỡ liên tục khi sát giờ. Khi cơ hội gỡ thấp, bot có thể giữ súng cho lượt mua tiếp theo.

## Điều chỉnh theo tình huống

- **Đọc thói quen.** Một đối thủ đi lẻ lộ diện muộn ở cánh xa trong nhiều round khiến bot kinh nghiệm giữ lại người canh hướng đó. Tiếng bước chân đều và chạy thẳng lặp lại có trọng số thấp hơn. Bot chỉ dự đoán khoảng trống sau khói khi đã thấy cùng một đối thủ dùng hai lần.
- **Vào site và retake.** Đội trưởng có thể phân công tối đa bốn người theo thứ tự dò đường, che góc, dọn vị trí và mở giao tranh. Kỹ năng vẫn phải có lượt, có đường dùng hợp lệ và qua kiểm tra an toàn. Khi gặp địch, bot ưu tiên súng. Lệnh đổi site của người chơi hủy chuỗi cũ.
- **Đấu súng.** Hai bot có thể phối hợp nhấp góc và bước rộng từ hai phía. Khi nghe M700 khai hỏa, bot có thể tận dụng lúc lên đạn. Tốc độ hiện tại ảnh hưởng đến lúc hãm bước trước khi bắn và độ cao tâm ngắm phụ thuộc địa hình.
- **Quân số và thời gian.** Khi hơn hai người, bot hạn chế truy đuổi. Khi một mình đối đầu nhiều người, bot tìm cách cắt tầm nhìn để đấu từng mục tiêu. Bot có thể chạm đặt hoặc gỡ giả, nhưng ưu tiên hoàn thành thao tác nếu sắp hết giờ.
- **Liên lạc.** Đội trưởng có thể gọi giữ, xông lên, đổi site hoặc để người đi lẻ báo ý định. Tín hiệu ngắn hạn nhường chỗ cho cuộc trao đổi đang diễn ra trên kênh V.
- **Kết thúc trận.** Sau khi ghi kết quả, game giải phóng cá tính, độ tự tin, thông tin đã nghe hoặc thấy, phân công, lịch sử của đội và bộ trang bị tạm. Mô phỏng dọn trong khối `finally`, kể cả khi dừng do lỗi. Save, thứ hạng và bảng điểm đã lưu được giữ nguyên.

## Đọc tình huống phòng thủ

Mỗi bản đồ có năm vị trí cần theo dõi, gồm hai cửa chính, hai đường nối và Mid. Mỗi cửa có góc kê, vị trí đặt thiết bị trong rào và điểm thả khói bên hướng địch tiến vào. Trước khi đặt, bot kiểm tra điểm rơi hoặc mặt tường bằng cùng chức năng xem trước của người chơi.

Bot tổng hợp thông tin từ tầm nhìn, tiếng súng, tiếng bước chân, thiết bị và nơi đồng đội bị hạ. Nhiều người nghe cùng một nguồn chỉ tạo một dấu hiệu. Tin cũ giảm trọng số. Tín hiệu ở giữa Mid chưa đủ để kết luận A hay B. Khi một hướng có nhiều dấu hiệu, đồng đội xoay sang kê chéo và để người giữ site còn lại. Nếu bằng chứng đổi hướng, đội có thể hủy tiếp viện.

Bot có thể tiến tới cửa khi thấy một địch lẻ, có yểm trợ và còn đủ máu, thời gian. Nó hủy đẩy khi xuất hiện thêm đối thủ hoặc mất yểm trợ. Ở rank cao, bot xét nhiều góc đặt đồ hơn, cập nhật thông tin sớm hơn và kiểm tra đồng đội có thật sự nhìn được góc cần yểm trợ hay không.

## Giữ súng và né sát thương

Khi nhìn thấy địch, bot hai phe ưu tiên súng. Kỹ năng đã bắt đầu trước lúc thấy địch tiếp tục theo hoạt ảnh. Bot vẫn có thể kích hoạt lại thiết bị đã đặt. Bot giữ súng thêm một khoảng ngắn sau khi mất dấu, rồi có thể dùng kỹ năng theo vị trí vừa được báo.

Khi có cảnh báo, bot tìm đường ra khỏi pháo kích Bastion, laser Scout, lựu đạn và robot báo động đã kích hoạt của Miro. Bot xét đường đi, vật cản, đồng đội và các vùng nguy hiểm chồng nhau. Thời gian phản ứng phụ thuộc trình độ. Bot vẫn có thể trúng đòn nếu bị kẹt hoặc không kịp chạy. Khi đang đặt hay gỡ bom, bot cân nhắc mốc nửa thanh và thời gian còn lại trước khi bỏ thao tác.

## Chạy lại

Bộ 760 trận bên dưới dùng phiên bản `e19d47e` với 3 điểm chiêu cuối ở ván 1 và 7. Để tái hiện kết quả, dùng phiên bản đó với Node.js 24 và chạy từ thư mục gốc. Phiên bản hiện tại bắt đầu hai ván này với 0 điểm nên số liệu có thể thay đổi.

```sh
node tools/arena/balance.mjs --pairs 20 --seed 8101 --workers 4 --out /tmp/shortfuse.json
node --test tests/bot-simulation.mjs tests/playbook.mjs tests/ranked.mjs tests/defense.mjs tests/bot-danger.mjs tests/tactical-radio.mjs tests/weapon-effects.mjs
```

Mỗi lần lặp chạy 10 cặp cùng bậc và 9 cặp liền bậc. Mỗi cặp đấu hai trận trên cùng bản đồ, đảo bậc giữa hai phe xuất phát và dùng hai seed khác nhau. Mỗi trận dùng hai đội hình giống nhau, gồm một đặc vụ mỗi vai trò và một đặc vụ bổ sung. Mốc thử nghiệm là 150, 450, …, 2550 và 2700 điểm. Khoảng cách với Challenger chỉ là 150 điểm. Trong game, từng bot được bốc trình độ quanh Elo của sảnh.

Mặc định `--pairs 10` chạy 380 trận. Chọn số lặp chia hết cho 4 để mỗi cặp được thử đều trên cả bốn sân. Tham số `--dt` nhận từ 0,02 đến 0,1 giây. Mỗi worker chạy từng trận tuần tự và trả lại bộ sinh số ngẫu nhiên sau trận. Kết quả được sắp theo thứ tự seed.

Công cụ dùng chung logic di chuyển, gọi bài, chiến đấu, kỹ năng, kinh tế, đặt gỡ bom và luật thắng của game. Thắng trận cần ít nhất 9 ván và cách biệt 2. Mỗi ván overtime đảo phe, cấp 5.000$ và 5 điểm chiêu cuối. Công cụ ghi kết quả riêng, không sửa save, Elo hay RR người chơi.

**Giới hạn.** Mô phỏng dùng bước 100 ms ở cấu hình trên, tầm nhìn gần đúng và ba vùng trúng đạn trên mặt phẳng của mục tiêu thay cho cơ thể đang chuyển động. Bot thủ bắt đầu tại vị trí được giao. Công cụ bỏ qua nhặt súng rơi, sát thương dao và thao tác chủ động bắn phá thiết bị. Tỷ lệ thắng giúp so sánh các cấu hình AI, chưa thể dự báo chính xác trải nghiệm của người chơi.

## Kết quả 760 trận xếp hạng

Mỗi bản đồ có 100 trận cùng bậc và 90 trận giữa hai bậc liền nhau. Các đội đổi phe trong trận nên bảng chia theo **round**. Mục tiêu thử nghiệm là mỗi phe thắng khoảng 47–53% số round trên từng bản đồ.

| Bản đồ | Trận | Round | Công thắng | Thủ thắng | Khoảng 95% của phe thủ |
|---|---:|---:|---:|---:|---:|
| Khu Cảng Bỏ Hoang | 190 | 2.747 | 1.404 · 51,11% | 1.343 · 48,89% | 46,34% – 51,44% |
| Phi Vụ Thế Kỷ | 190 | 2.797 | 1.454 · 51,98% | 1.343 · 48,02% | 45,74% – 50,29% |
| Ngôi Đền Cổ | 190 | 2.748 | 1.433 · 52,15% | 1.315 · 47,85% | 45,61% – 50,10% |
| Phòng Thí Nghiệm | 190 | 2.723 | 1.304 · 47,89% | 1.419 · 52,11% | 49,63% – 54,60% |
| **Tổng** | 760 | 11.015 | 5.595 · 50,79% | 5.420 · 49,21% | — |

Khoảng 95% là ước lượng gần đúng theo 95 cặp trận đảo phe xuất phát trên mỗi bản đồ. Mỗi cặp giữ nguyên các round của hai trận khi ước lượng độ biến động. Kết quả dùng để chỉnh chiến thuật trên mẫu thử. Cần thử thêm với seed khác để kiểm tra khả năng lặp lại.

Trong 360 trận liền bậc, đội bậc cao hơn thắng 257 trận (71,39%). Xem [số liệu tổng hợp](bot-balance.json) để đối chiếu từng cặp rank.

### So sánh trước và sau tinh chỉnh bản đồ

Cùng 760 mã trận, cùng các bậc và đội hình ban đầu. Chạy lại toàn bộ 190 trận của từng bản đồ có điều chỉnh. Kết quả cuối chỉ giữ một lượt cho mỗi mã trận. Bảng so sánh bắt đầu từ phiên bản đã có tám thay đổi AI.

| Bản đồ | Thủ thắng ở lượt đầu | Thủ thắng sau chỉnh |
|---|---:|---:|
| Khu Cảng Bỏ Hoang | 46,87% | 48,89% |
| Phi Vụ Thế Kỷ | 57,10% | 48,02% |
| Ngôi Đền Cổ | 47,85% | 47,85% |
| Phòng Thí Nghiệm | 39,15% | 52,11% |

- Ở Khu Cảng Bỏ Hoang, đội có súng trường chọn cặp giữ sâu khi chưa có thế thủ hiệu quả hoặc đã thấy đối thủ đổi hướng.
- Ở Phi Vụ Thế Kỷ, góc ngắn gần đường nối dành cho phục kích hoặc đánh cặp khi tiết kiệm. Người có súng trường có thêm đường lùi phía sau tường.
- Ở Ngôi Đền Cổ, mỗi cửa có người quan sát riêng. Đội công có thể chia hướng sau khi xông thẳng thất bại.
- Ở Phòng Thí Nghiệm, đội công thăm dò hai cánh trước khi tập trung lực lượng và có thể đánh nhanh nếu thăm dò thất bại. Bot Mid hỗ trợ khi nhận tín hiệu từ hai cửa.

### Hành vi theo bậc

| Bậc | Nhận diện (ms) | Chuỗi chiêu | Gọi đánh cặp | Đến hỗ trợ (s) | Hạ địch đổi mạng | Thắng retake | Thắng clutch |
|---|---:|---:|---:|---:|---:|---:|---:|
| Iron | 400,38 | 0 | 0 | 2,25 | 19,43% | 21,08% | 7,40% |
| Bronze | 346,56 | 0 | 0 | 2,21 | 18,86% | 24,15% | 6,22% |
| Silver | 300,29 | 93 | 0 | 2,28 | 17,55% | 23,28% | 10,10% |
| Gold | 262,61 | 108 | 0 | 2,33 | 15,57% | 24,95% | 10,58% |
| Platinum | 229,25 | 133 | 2409 | 2,51 | 14,89% | 23,75% | 10,75% |
| Diamond | 200,45 | 245 | 2444 | 2,59 | 14,78% | 23,88% | 10,08% |
| Emerald | 180,19 | 220 | 2360 | 2,42 | 14,55% | 20,53% | 10,43% |
| Amethyst | 161,29 | 180 | 2293 | 2,59 | 15,43% | 22,27% | 9,39% |
| Prismatic | 139,69 | 189 | 2390 | 2,76 | 14,68% | 30,65% | 12,04% |
| Challenger | 126,18 | 154 | 1815 | 2,8 | 14,87% | 28,36% | 11,55% |

- Một chuỗi cần ít nhất hai bot đã tung kỹ năng theo kế hoạch. Gọi đánh cặp đếm số lần giao hai góc cho hai bot, kể cả khi diễn biến sau đó buộc hủy phối hợp.
- Thời gian hỗ trợ tính từ lúc được điều từ làn khác đến khi tới gần vị trí, chỉ tính các lượt đã tới. Đổi mạng tính trên tổng mạng hạ được khi mục tiêu vừa có mạng trong vòng 3 giây.
- Retake tính trên các round đã đặt bom. Clutch tính từ lúc một người còn sống đối mặt ít nhất hai địch. Các bậc có số lượt và đối thủ khác nhau.
