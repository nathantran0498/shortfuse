# Kiểm tra độ khó bot Xếp hạng 5v5

## Bot quyết định thế nào?

- **Giao tranh.** Khi chạm địch bất ngờ, bot Iron cần 500–650 ms để nhận ra mục tiêu, Challenger cần 150–210 ms. Nếu đã có dấu hiệu ở gần vị trí đó, thời gian nhận diện giảm 34%. Bot vẫn cần thấy mục tiêu để bắn. Thời gian tới phát súng đầu còn phụ thuộc hướng nhìn, di chuyển, thao tác tay và vũ khí.
- **Kỹ năng cá nhân.** Điểm trong bậc ảnh hưởng đến cách đặt tâm, dừng trước khi bắn, bù giật và chọn độ dài loạt đạn. Bot có thể nhấp góc để kiểm tra vị trí từng thấy, lùi về vật che sau khi hạ địch hoặc tách giao tranh khi bị kẹp. Súng vẫn dùng chung sát thương, độ giật và cơ số đạn với người chơi.
- **Tính cách.** Mỗi bot giữ một trong bảy thiên hướng suốt trận, gồm xông xáo, kiên nhẫn, thiên về kỹ năng bắn, chiến thuật, hỗ trợ, khó đoán hoặc bình tĩnh khi còn một mình. Vai trò đặc vụ ảnh hưởng đến xác suất chọn.
- **Gọi bài.** Đội trưởng bot bàn giao cho bot còn sống khi bị hạ. Mỗi đội ghi lại tối đa sáu ván cho mỗi phe, gồm góc đối phương hay giữ, đẩy sớm, đổi site, kỹ năng đã quan sát, vị trí đặt bom và kết quả. Đổi phe dùng bộ nhớ riêng. Kết thúc trận sẽ xóa bộ nhớ này.
- **Công và thủ.** Đội công có thể đánh nhanh, đi chậm, thăm dò, chia hướng, vòng sau, đi im đến khi gặp địch, đánh nghi binh hoặc chờ cuối ván. Đội thủ có thể giữ 2–1–2, kê chéo, thủ lệch site, đẩy sớm, phục kích hoặc chờ tái chiếm. Một số quyết định phụ thuộc trang bị và thông tin của đội.
- **Phối hợp.** Bot có thể dò trước, che đường tiếp viện, gây choáng hoặc làm mù rồi mới vào site. Khi đủ thành thạo, bot kiểm tra nguy cơ trúng đồng đội và tránh dùng trùng nhóm hiệu ứng gần cùng vị trí. Khi đồng đội bị hạ gần đó, bot cân nhắc đổi mạng.
- **Sau khi đặt bom.** Đội công giữ góc về bom, phản ứng với tiếng gỡ và có thể dùng kỹ năng ngăn gỡ. Đội thủ có thể tập hợp, chạm gỡ giả, nhả ở mốc nửa thanh hoặc gỡ liên tục khi sát giờ. Khi cơ hội gỡ thấp, bot có thể giữ súng cho lượt mua tiếp theo.

## Chạy lại

Từ thư mục gốc, dùng Node.js 24 và các tệp bản đồ có sẵn trong dự án.

```sh
node tools/arena/balance.mjs --pairs 12 --seed 2077 --workers 4 --out /tmp/shortfuse.json
node --test tests/bot-simulation.mjs tests/playbook.mjs tests/ranked.mjs
```

Mỗi lần lặp chạy 10 cặp cùng bậc và 9 cặp liền bậc. Mỗi cặp đấu hai trận trên cùng bản đồ, đảo bậc giữa hai phe xuất phát và dùng hai seed khác nhau. Mỗi trận dùng hai đội hình giống nhau, gồm một đặc vụ mỗi vai trò và một đặc vụ bổ sung. Mốc thử nghiệm là 150, 450, …, 2550 và 2700 điểm. Khoảng cách với Challenger chỉ là 150 điểm. Trong game, từng bot được bốc trình độ quanh Elo của sảnh.

Mặc định `--pairs 10` chạy 380 trận. Chọn số lặp chia hết cho 4 để mỗi cặp được thử đều trên cả bốn sân. Tham số `--dt` nhận từ 0,02 đến 0,1 giây. Mỗi worker chạy từng trận tuần tự và trả lại bộ sinh số ngẫu nhiên sau trận. Kết quả được sắp theo thứ tự seed.

Công cụ dùng chung logic di chuyển, gọi bài, chiến đấu, kỹ năng, kinh tế, đặt gỡ bom và luật thắng của game. Thắng trận cần ít nhất 9 ván và cách biệt 2. Mỗi ván overtime đảo phe, cấp 5.000$ và 5 điểm chiêu cuối. Công cụ ghi kết quả riêng, không sửa save, Elo hay RR người chơi.

**Giới hạn.** Mô phỏng dùng bước 100 ms ở cấu hình trên, tầm nhìn gần đúng và ba vùng trúng đạn trên mặt phẳng của mục tiêu thay cho cơ thể đang chuyển động. Bot thủ bắt đầu tại vị trí được giao. Công cụ bỏ qua nhặt súng rơi, sát thương dao và thao tác chủ động bắn phá thiết bị. Tỷ lệ thắng giúp so sánh các cấu hình AI, chưa thể dự báo chính xác trải nghiệm của người chơi.

## Kết quả kiểm chứng

Lượt cuối có **456 trận, 6.822 ván** trên 4 sân. Hai lượt thử trước đó gồm 76 và 304 trận đã được dùng để chỉnh cách giữ góc, kê chéo, điểm ngắm và độ lệch của phát bắn. Bảng dưới chỉ tính lượt cuối với seed khởi đầu 2077.

- Cùng bậc, đội xuất phát phe thủ thắng 132/240 (55%, khoảng tin cậy 95% từ 48.68% đến 61.17%). Mục tiêu xấp xỉ 50%.
- Liền bậc, đội bậc cao hơn thắng 137/216 (63.43%, khoảng tin cậy 95% từ 56.82% đến 69.56%). Mục tiêu từ 60% đến 65%.

Đã chạy lại 38 trận đầu với một worker và đối chiếu từng ván với kết quả chạy bốn worker. Cả 38 trận đều trùng khớp.

Mỗi hàng dưới đây chỉ có 24 trận mỗi kiểu đối đầu. Một trận làm tỷ lệ thay đổi khoảng 4,17 điểm phần trăm. Cần thêm nhiều trận trước khi chỉnh riêng từng cặp. Khoảng tin cậy dùng phương pháp Wilson.

| Bậc | Thắng khi khởi đầu thủ, cùng bậc | Thắng bậc dưới liền kề | HS | Nhận diện (ms) | Phát đầu (ms) | Đổi mạng | Sát thương mỗi lần dùng kỹ năng |
|---|---:|---:|---:|---:|---:|---:|---:|
| Iron | 13/24 (54.17%) | — | 11.86% | 406.3 | 538.52 | 19.28% | 2.94 |
| Bronze | 12/24 (50%) | 19/24 (79.17%) | 13.71% | 350.26 | 492.3 | 17.94% | 3.05 |
| Silver | 14/24 (58.33%) | 15/24 (62.5%) | 14.78% | 303.22 | 423.91 | 17.19% | 2.94 |
| Gold | 14/24 (58.33%) | 19/24 (79.17%) | 16.91% | 265.21 | 398.42 | 14.37% | 2.59 |
| Platinum | 14/24 (58.33%) | 14/24 (58.33%) | 18.21% | 231.25 | 378.72 | 14.84% | 2.87 |
| Diamond | 11/24 (45.83%) | 15/24 (62.5%) | 21.01% | 202.37 | 319.64 | 14.11% | 2.52 |
| Emerald | 14/24 (58.33%) | 12/24 (50%) | 24.56% | 181.87 | 304.83 | 14.91% | 2.42 |
| Amethyst | 12/24 (50%) | 14/24 (58.33%) | 28.49% | 162.5 | 313.43 | 15.01% | 2.24 |
| Prismatic | 14/24 (58.33%) | 16/24 (66.67%) | 34.2% | 141.02 | 319.9 | 15.16% | 2.6 |
| Challenger | 14/24 (58.33%) | 13/24 (54.17%) | 36.28% | 127.76 | 333.62 | 14.79% | 2.91 |

HS tính trên số viên trúng địch. Thời gian nhận diện tính cả tình huống có thông tin sớm. Thời gian phát đầu chỉ tính những lần thực sự bóp cò. Đổi mạng là tỷ lệ hạ đối thủ trong vòng 3 giây sau khi đối thủ hạ đồng đội. Sát thương kỹ năng tính cả lần dùng khói, trinh sát hoặc hỗ trợ nên chỉ phản ánh một phần hiệu quả.

| Bản đồ | Số trận | Số ván | Phe công thắng ván |
|---|---:|---:|---:|
| quay | 114 | 1694 | 60.63% |
| bank | 114 | 1693 | 61.37% |
| temple | 114 | 1680 | 59.4% |
| lab | 114 | 1755 | 57.61% |

Phe công thắng 59,73% số ván trên cả bốn sân. Đội xuất phát thủ chuyển sang công từ ván 7 và có thể chơi tới 10 ván công trước overtime. Vì vậy, tỷ lệ thắng **trận** của đội xuất phát thủ và tỷ lệ thắng từng **ván** của phe công có thể cùng vượt 50%. Cần theo dõi riêng lợi thế phe trên Bank và Quay.

[Xem bản tổng hợp JSON](bot-balance.json). Tệp xuất bằng `--out` còn có thống kê gốc theo bậc và kết quả từng ván. Trường `enemyStatusPerCast` đếm số lần đối phương chuyển từ trạng thái bình thường sang chịu hiệu ứng, chia cho số lần dùng kỹ năng. Chỉ số này không xác định kỹ năng nào gây ra hiệu ứng.
