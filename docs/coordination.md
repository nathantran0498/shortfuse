# Shortfuse · Phối hợp và phản hồi chiến thuật

## Gọi đổi hướng

Khi nghe **Go A**, **Go B** hoặc **Go Mid**, bot xem thời gian còn lại, tình trạng bom và những mục tiêu đội mình đã nhìn thấy. Một người đại diện nói **Yes** khi cả đội có thể thực hiện. Nếu từ chối, chính người đó nói **No** rồi đề xuất phương án khác nếu vẫn hợp lý. Người chơi bấm **V → 7** để đồng ý hoặc **V → 8** để từ chối. Khi có lệnh mới, người gọi bị hạ hoặc ván kết thúc, bot bỏ câu trả lời đang chờ.

**Holding** yêu cầu dừng lại giữ vị trí trong vài giây. **Rushing** đẩy nhanh nhịp di chuyển. **Lurk** báo người nói muốn đi lẻ để đồng đội tập trung gây áp lực ở hướng chính. Nếu người muốn đi lẻ đang mang bom, đồng đội có thể đề xuất đi cùng nhóm. Khi bom đã đặt, thông tin vị trí bom được ưu tiên.

## Cùng một tình huống ở 10 bậc

Chạy `node tools/arena/coordination.mjs --json` với Node.js 24. Mỗi bậc thử 3 seed 432, 445 và 448 trên 4 bản đồ. Dùng điểm giữa mỗi bậc từ 150 đến 2.550 và 2.700 cho Challenger. Trong trận thật, quyết định dựa trên độ thành thạo trung bình của các bot còn sống, nên hai đội cùng huy hiệu vẫn có thể xử lý khác nhau.

| Bậc | Phản hồi trung bình | No rồi Go B / 36 | Thủ chủ động gọi B / 12 | Công chia người qua Mid / 12 |
|---|---:|---:|---:|---:|
| Iron | 1,93 giây | 12 | 0 | 0 |
| Bronze | 1,73 giây | 12 | 0 | 0 |
| Silver | 1,73 giây | 12 | 0 | 0 |
| Gold | 1,53 giây | 12 | 0 | 0 |
| Platinum | 1,33 giây | 24 | 12 | 0 |
| Diamond | 1,33 giây | 24 | 12 | 12 |
| Emerald | 1,13 giây | 24 | 12 | 12 |
| Amethyst | 0,93 giây | 24 | 12 | 12 |
| Prismatic | 0,93 giây | 24 | 12 | 12 |
| Challenger | 0,73 giây | 24 | 12 | 12 |

- **Phản hồi** đo thời gian trong game từ lúc gọi đổi site khi mua đồ đến khi nhận hướng mới. Bộ thử thay phát âm thanh bằng ghi sự kiện, nên thời gian thực tế có thể dài hơn khi bot đang nói hoặc giao tranh.
- **Phản biện** thử gọi Go A khi đội đã thấy lần lượt 1, 2, 3 đối thủ ở A và chưa thấy ai ở B. Với mẫu điểm này, Iron đến Gold đề xuất B khi thấy 3 người. Platinum trở lên đề xuất B từ 2 người. Đây là ngưỡng thiết kế trong tình huống kiểm soát.
- **Đề xuất bên thủ** đo khả năng tự gọi Go B khi có 2 địch lộ ở B. Cả 120 tình huống gọi tiếp viện đều giữ ít nhất một bot ở A. Khi không có lời gọi, AI phòng thủ vẫn tự đọc dấu hiệu theo cơ chế riêng.
- **Chia hướng** đo việc cử một người qua đường nối, vẫn cùng đánh site được gọi. Kết quả phụ thuộc quân số, vai trò, người cầm bom và thời gian còn lại.

## Giai đoạn mua đồ

Cả 120 lần gọi đổi site khi đường an toàn đều được chấp nhận. Cả 480 lượt bot công đều đến trong phạm vi 2 đơn vị bản đồ tính từ vị trí chờ, không vượt rào và đã cầm súng khi hết giai đoạn mua. Có 455 lượt rút dao, 257 lượt nhảy và 263 lượt chém rào. Một lượt có thể thực hiện nhiều hành động. Bài thử chạy ở 30 bước mỗi giây và ghi nhận lệnh động tác bằng bộ mô phỏng.

## Mốc đối chiếu trước đợt nâng cấp AI

Xem [bộ 760 trận mới](bot-balance.md) để kiểm tra cân bằng theo map. Bảng dưới ghi nhận phiên bản `489c68e` với tập seed riêng.

Chạy `node tools/arena/balance.mjs --pairs 4 --seed 731 --workers 4`. Mỗi cặp bậc được thử trên cả bốn bản đồ và đảo phe xuất phát. Mẫu 152 trận gồm 80 trận cùng bậc và 72 trận liền bậc. Đội bậc cao hơn thắng **50/72 trận** (69,44%, khoảng Wilson 95% từ 58,05% đến 78,87%). Với 8 trận mỗi cặp, chưa đủ dữ liệu để kết luận riêng cho từng cặp bậc.

| Bản đồ | Số ván | Công thắng | Thủ thắng |
|---|---:|---:|---:|
| Khu Cảng Bỏ Hoang | 557 | 49,91% | 50,09% |
| Phi Vụ Thế Kỷ | 534 | 60,11% | 39,89% |
| Ngôi Đền Cổ | 536 | 40,67% | 59,33% |
| Phòng Thí Nghiệm | 550 | 63,09% | 36,91% |
| **Tổng** | **2.177** | **53,47%** | **46,53%** |

Bài đấu 5v5 dùng AI tự điều phối, không có người bấm V. Đội công di chuyển trong lúc mua, đội thủ bắt đầu ở vị trí được giao. Bước mô phỏng khi giao tranh là 100 ms. Mô hình tầm nhìn và vùng trúng đạn đã giản lược. Kết quả chưa tách riêng tác động của comms lên tỷ lệ thắng.
