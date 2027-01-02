# Shortfuse

Bản web có [Trường tập bắn](./range.html), TDM, Đặt Bom, Xếp hạng và [Chiến dịch](./scenario.html). Chọn chế độ trong sảnh. Riêng Xếp hạng sẽ tự bốc bản đồ. TDM 3v3 có 5 bot và Đặt Bom 5v5 có 9 bot chạy trên máy của bạn.

## Chiến dịch · ECHO

Chuyển giữa **OUTBREAK** và **ECHO** bằng nút, phím mũi tên hoặc vuốt. Chọn Thường, Khó hoặc Ác Mộng rồi vào sảnh bốn người. Đội hình đi qua BREACH, TRANSIT, MIRAGE và NEXUS. Mỗi màn có bốn đợt. Phiên ECHO lưu mốc tối đa ba giờ, tính xu và XP riêng, không mở hòm The Hive.

Dùng `npm run build` và phục vụ thư mục `dist` để chạy bản tích hợp. Các tệp `assets/models/echo/*.bin` là GLB nén gzip cho 14 kẻ địch và thiết bị. Đặc vụ và vũ khí dùng chung tài nguyên của game.

## Chiến dịch · OUTBREAK

Từ sảnh, chọn **Chiến dịch → OUTBREAK → độ khó**. Chọn một trong 12 đặc vụ để cùng ba bot bắt đầu tại **DOCK 07**. Các liên kết chơi thử [02 STATION](./scenario.html?stage=2), [03 GREENHOUSE](./scenario.html?stage=3) và [04 HIVEMIND](./scenario.html?stage=4) không thưởng xu, kể cả khi hạ The Hive.

Các cảnh rời DOCK 07, STATION và GREENHOUSE có nhạc nền riêng. Vào **Cài đặt → Âm thanh → Nhạc nền** để chỉnh âm lượng hoặc tắt nhạc mà vẫn nghe tiếng hành động. Nhấn Esc để tạm dừng cả hình và tiếng.

Độ khó áp dụng cho cả 16 đợt, bao gồm các trận đấu trùm. Có thể bấm **Đổi độ khó** khi chọn đặc vụ. Giá mua đồ, tiền thưởng mỗi mạng, cách tính xu và thời gian cảnh báo trước đòn đánh đều giữ nguyên.

Chọn **Thường**, **Khó** hoặc **Ác Mộng**. Mức cao hơn có bầy đông hơn, các nhóm xuất hiện sát nhau hơn và đặc vụ cần thêm thời gian hồi kỹ năng cơ bản. Các con số về đội hình và máu trùm dưới đây áp dụng cho mức Thường.

### Lộ trình chiến dịch

Trong OUTBREAK và ECHO, chừng nào mục tiêu tương tác còn dang dở, địch vẫn đến theo nhóm. Đội hoàn thành mục tiêu sẽ chặn các nhóm tiếp theo và chỉ cần dọn địch đã xuất hiện cùng boss bắt buộc của đợt. Khi thiết bị hỏng, địch mới tạm ngừng xuất hiện. Lần sửa thành công đầu tiên sẽ khởi động lại các đợt tấn công.

Sau mỗi đợt thắng thông thường, **Wave [x] completed!** hiện cùng đồng hồ đếm ngược 5 giây. Số đợt tính từ 1 đến 4 trên mỗi bản đồ. Trong 5 giây này bạn vẫn có thể di chuyển, ngắm bắn, nạp đạn, dùng kỹ năng, vật phẩm và cứu đồng đội. Hết giờ, cửa hàng mở cho đợt kế tiếp. Ở DOCK 07 và STATION, đợt 4 kết thúc bằng cảnh rút lui, sau đó hiện thẻ chọn cho màn tiếp theo. Đoạn phim không cộng vào thời gian chơi, sát thương hay phần thưởng. Các bản thử một màn dừng ở bảng tổng kết. Khi cả đội bị hạ, bảng kết quả hiện ngay.

- **Stage 01 · DOCK 07** có bốn đợt. Ở đợt 2, mang hai can xăng đến đúng bình A và B. Giữ F để nạp mỗi bình trong 4 giây. Nhả phím vẫn giữ tiến độ. Khi cả hai bình đầy, máy phát tự chạy và đợt kết thúc ngay. Ở đợt cuối, giữ đèn hiệu sáng đủ 60 giây. Mỗi nhóm tiếp viện có 4 zombie ở Thường, 5 ở Khó hoặc 6 ở Ác Mộng. Brute đi cùng nhóm tiếp viện đầu tiên. Đèn hỏng sẽ tạm dừng cả đồng hồ lẫn tiếp viện. Bầy đã xuất hiện vẫn có thể tấn công. Khi thuyền cập bến, dọn sạch bầy còn lại rồi giữ F trong 1 giây tại điểm tập kết cuối cầu tàu. Những người còn sống bắn yểm trợ nhau, rút lên thuyền và rời DOCK 07 đi STATION.
- Chọn một trong hai thẻ sau cảnh rời bến để đến **STATION**. Giữ nguyên đội, vũ khí, giáp, tiền, đồ dùng, nâng cấp, điểm X và thống kê. Mỗi người nhận 2 điểm X và $1.500 khi vào STATION. Chọn chơi riêng Stage 02 sẽ bắt đầu với $5.000, Máu cấp 1 và Sát thương cấp 1.
- **Stage 02 · STATION** có bốn đợt. Dọn sạch từng đợt và hoàn thành nhiệm vụ để mở khu tiếp theo.
  1. **Thẻ điều độ** — Giữ F để lấy thẻ ở quầy phía Tây rồi quét tại quầy phía Đông. Cả đội giữ quyền truy cập nếu người nhặt bị hạ.
  2. **Hai nguồn điện** — Đóng cầu dao A và B, mỗi bên mất 6 giây. Bot sang cánh đối diện. Nhả F để chiến đấu mà vẫn giữ tiến độ. Một người sống sót có thể xử lý lần lượt cả hai bên.
  3. **Hộ tống pin nguồn** — Khởi động drone rồi giữ ít nhất một thành viên trong bán kính 4 m. Diệt zombie lọt vào vòng đỏ 2 m để drone tiếp tục hành trình 45 m tới trạm phía Bắc.
  4. **Chuyến tàu cuối** — Gọi tàu từ bàn điều độ. Tản ra giữ sân ga trong 37 giây, hạ Butcher và dọn sạch bầy còn lại rồi đi lên bậc vàng ở cửa giữa. Bot tự lên tàu. Khi tất cả người còn sống đã vào toa, cửa đóng và tàu rời ga đi GREENHOUSE. Trong chiến dịch, chọn thẻ sau đoạn phim để tới Stage 3.
- Ra khỏi vòng độc của Bloater, nấp sau cột để tránh tiếng rít làm chậm và giảm thính giác của Screamer. Tiếng rít còn khiến zombie gần đó chạy nhanh hơn. Né sang bên khi Butcher giơ đao. Khi còn nửa máu, hắn gầm lên và vung đao thường xuyên hơn.
- Từ đợt thứ hai ở STATION, ray nháy vàng trong 2,4 giây trước khi có điện trong 2 giây. Rời đường ray hoặc nhảy đúng lúc. Dụ zombie vào vùng điện để hạ chúng. Đội vẫn nhận tiền cho các mạng do ray điện hạ, nhưng không ai nhận thêm điểm X.
- **Stage 03 · GREENHOUSE** có bốn đợt. Hoàn thành nhiệm vụ và dọn sạch từng đợt để đi tiếp.
  1. **Bóng vô hình** — Đi theo mũi tên tím và bước lên máy phát UV A trong 0,85 giây. Khi chưa được UV soi, Stalker và Alpha ở trạng thái vô định hình, miễn mọi sát thương kể cả khi bị kỹ năng trinh sát đánh dấu. Xung UV làm chúng hiện hình trong 8 giây, kể cả quái vừa xuất hiện. Sau khi UV tắt, chờ 3,5 giây để hệ thống chọn ngẫu nhiên máy A hoặc B cho lần quét tiếp theo. Một máy có thể được chọn liên tiếp. Bot hỗ trợ bật máy sau lượt hướng dẫn.
  2. **Hoa đêm** — Ba lõi vàng chỉ mở và nhận sát thương khi UV đang bật. Mỗi lõi có 800 HP ở mức Thường, 920 HP ở mức Khó và 1.160 HP ở mức Ác Mộng. Lõi giữ nguyên máu còn lại khi hoa khép cánh. Lõi hoa không cho điểm sát thương hoặc tiền thưởng.
  3. **Quang dẫn** — Chia nhau đi theo hai vòng sáng đang di chuyển. Khi một tia mất kết nối, tiến độ tạm dừng. UV tăng tốc dẫn sáng thêm 50%. Nếu chỉ còn một người sống, đi theo một trong hai vòng.
  4. **Lõi đầu đàn** — Dùng UV để hạ Alpha. Né ngang vệt tím, chú ý cú lao thứ hai khi nó còn nửa máu. Chạy qua lõi để nhặt và mang tới thang nâng. Nếu người mang bị hạ, đồng đội có thể nhặt lại. Dọn sạch nhà kính và đưa toàn bộ người sống lên thang.
- Chọn thẻ nâng cấp sau cảnh tàu rời STATION để mang theo tiến trình như lần chuyển màn trước. Chơi thử GREENHOUSE sẽ có $7.000, Máu và Sát thương cấp 2.

**Stage 04 · HIVEMIND**

- Khi toàn bộ người sống đã lên thang, cả đội hạ xuống hầm. Đặc vụ của bạn kéo cần mở cổng, hoặc một đồng đội còn sống sẽ thay bạn. Sau cảnh giới thiệu tổ The Hive, chọn một trong hai thẻ nâng cấp để vào cửa hàng HIVEMIND cùng toàn bộ tiến trình. Chơi riêng màn cuối bắt đầu với $9.000, 190 HP, Máu và Sát thương cấp 3.
- **Khóa đường viện binh** · Giữ F trong 2,5 giây hoặc bấm G tại bảng điện để giao cho bot. Nhả F vẫn giữ tiến độ. Khóa hai trong ba cửa, cửa còn lại trên đường vàng ở minimap sẽ là lối duy nhất cho hộ vệ của The Hive.
- **Cắt dây nuôi** · Khi Butcher nhắm bạn, đi tới dấu chân xanh bên kia dây. Để dây nằm giữa bạn và Butcher. Quạt đỏ hiện ra là lúc né theo mũi tên. Nếu Butcher gục trước, đi qua đao để nhặt và giữ F 3 giây cạnh từng dây. Khi người cầm đao ngã, người khác có thể nhặt tiếp.
- **Đảo chiều UV** · Như ở GREENHOUSE, UV bật 8 giây rồi hồi 3,5 giây trước khi chọn máy ngẫu nhiên. Bước lên máy đang sáng để bắn hai khóa đỏ của trụ cùng phía và tấn công Stalker, Alpha. Khi chỉ còn một trụ chưa nạp, máy phía trụ đó sẽ sáng. Cả hai trụ phải sáng tím và Alpha phải gục. Dọn sạch từng đợt để vào shop sau 5 giây.
- **The Hive** · Boss có 22.000 / 27.500 / 38.500 HP theo độ khó. Ở mức Thường, boss lần lượt gọi 5, 6, 7 hộ vệ tại 100%, 65%, 30% HP. Sau cảnh báo, ngắt tiếng gọi bằng choáng, áp chế hoặc gây sát thương vào lõi bằng 2% máu tối đa trong khoảng 1,2 giây vận sức.
- Bắn lõi ngực gây sát thương ×1,65, tăng lên ×2,5 trong 2,35 giây sau cú lao hoặc 2,65 giây sau cú dậm. Theo dấu chân xanh để đứng giữa boss và trụ tím. Lúc đường lao chuyển đỏ, né ngang theo mũi tên. Va trụ gây choáng 3 giây, mở lõi 4 giây và ngắt chuỗi lao. Mỗi trụ hồi 25 giây. Khi chỉ còn một người, trụ bị đâm hồi sau 18 giây và số hộ vệ gọi ra giảm một nửa, làm tròn lên.
- Nhảy, nấp sau cột hoặc rời vòng dậm 9 m. Từ 65% HP, rời dải tổ ong trong 1,8 giây. Từ 30%, né riêng từng cú lao liên tiếp. Khi The Hive gục, hộ vệ gục theo và không cộng thêm mạng. Phim kết 8 giây có nhạc riêng và chỉ quay những người còn sống trước cổng 04.
- Để dựng bản thử độc lập, chạy `node tools/dock-trial/build.mjs ../HIVEMIND --hivemind`. Mở `index.html` hoặc dùng `index.html?difficulty=normal&wave=4` để thử thẳng boss. Khi bỏ qua đợt đầu, mặc định cửa trái còn mở. Bản thử không đăng nhập và không ghi thưởng vào tài khoản.

Khi mở shop, kể cả khi chuyển màn, người còn sống giữ nguyên máu. Đồng đội đang gục đứng dậy với 50% máu tối đa. Khi một người ngã trong đợt, đến gần và giữ **F** trong 2 giây để cứu. Nếu cả đội cùng ngã, màn chơi kết thúc.

- Mỗi người bắt đầu chiến dịch với $900. Trong từng màn, cả đội nhận tiền sau đợt 1, 2 và 3. Khi đổi màn, mỗi người chỉ nhận thưởng vào màn mới. Tổng cộng mỗi người nhận $11.150 qua 15 lần chuyển đợt.

  | Màn | Mỗi lần chuyển đợt trong màn | Khi vào từ màn trước |
  | --- | ---: | ---: |
  | DOCK 07 | $150 | — |
  | STATION | $200 | $1.500 |
  | GREENHOUSE | $300 | $2.500 |
  | HIVEMIND | $400 | $4.000 |

- Khi một zombie bị hạ, cả bốn người đều nhận đủ tiền thưởng vào ví riêng. Walker cho $10, Runner $25, Spitter $35, Leap $40, Bloater $50, Stalker $55, Screamer $60, Brute $80, Butcher $90 và Stalker Alpha $100. The Hive cùng hộ vệ tự gục khi boss chết không cho tiền mua đồ. Xu thưởng khi hoàn thành chiến dịch được tính riêng.
- Trong cửa hàng giữa các đợt, mua súng, giáp, nâng cấp và vật phẩm. Nhấn **B** để vào đợt. Đạn dự trữ vô hạn, bấm **R** để thay băng sớm.
- Trên thanh vũ khí có sáu biểu tượng nâng cấp theo thứ tự bên dưới. Giữ **Tab** để xem cấp của cả đội. Cấp đã mua giữ đến hết chiến dịch. Bot ưu tiên túi cứu thương khi yếu máu, để dành tiền lên cấp và mua lựu đạn khi sắp gặp bầy đông. Mỗi bot tự hồi máu khi cần, ném đón đường bầy zombie và đổi vị trí khi bắn nếu có đường an toàn.
  - **Sát thương** tăng 20% sát thương trực tiếp mỗi cấp. Giá lần lượt $650, $1.000, $1.800, $3.000 và $5.250.
  - **Máu** tăng 30 HP tối đa và hồi 30 HP mỗi cấp. Giá $500, $750, $1.250, $2.000 và $3.750.
  - **Tốc độ bắn** tăng 10% mỗi cấp với giá $500, $1.250 và $3.000. Thời gian nạp đạn giữ nguyên.
  - **Đạn Dự Trữ** tăng sức chứa mỗi băng của cả hai súng thêm 10% theo từng cấp, tối đa 50%. Số viên làm tròn theo sức chứa gốc. Giá lần lượt $500, $750, $1.250, $2.000 và $3.750.
  - **Đạn lửa** gây 3, 6 hoặc 9 sát thương mỗi 0,5 giây trong 2 giây. Giá $1.250, $3.000 và $6.000. Bắn tiếp làm mới thời gian cháy của người bắn. Các nguồn lửa từ nhiều đồng đội được tính riêng.
  - **Đạn nổ** gây thêm 5, 10 hoặc 15 sát thương lên mục tiêu và zombie trong bán kính 1,6 m. Giá $1.250, $3.000 và $6.000. Có thể dùng cùng Đạn lửa. Sát thương phụ không kích hoạt thêm vụ nổ.
- Cả đội giữ số túi cứu thương và lựu đạn chưa dùng qua mọi đợt và lần chuyển màn trong cùng chiến dịch. Ô vật phẩm hiển thị số lượng đang mang. Chỉ có thể hoàn món vừa mua trong đợt hiện tại.
- **4 · Lựu đạn bộc phá** giá $400. Mỗi người mang tối đa 1 quả. Nếu còn lựu đạn từ đợt trước, cửa hàng sẽ khóa mua cho đến khi bạn dùng hết. Chuột trái để ném, chuột phải để cất. Sau khi chạm đất 1,25 giây, lựu đạn gây 150 sát thương cố định lên zombie trong vòng 3,5 m. Vật chắn chặn sát thương. Người ném và đồng đội luôn an toàn.
- **5 · Túi cứu thương** giá $300, hồi 60 HP và mang tối đa 3 túi.
- Mỗi đặc vụ giữ đủ **Q, C, E, X**. Q, C, E đầy ở đầu mỗi đợt, từng lượt dùng hồi theo độ khó. Riêng Cổng Từ bắt đầu hồi khi bị phá. X khởi đầu với 3 điểm và nhận thêm 2 khi chuyển đợt. Mỗi người được 1 điểm X khi tự hạ đủ 5 zombie thường hoặc hạ 1 boss. Mạng lẻ được giữ qua các đợt và màn. Hạ boss không làm mất số mạng lẻ.
- Khi bạn hoặc đồng đội tung kỹ năng, đặc vụ phát câu thoại tương ứng. Chiêu cuối dùng bản thu dành cho phe mình. Thoại dừng khi đặc vụ gục.
- Trong X của Amoré, cả đội chỉ bị Cận Thị khi còn trong vùng hương. Chỉ kẻ địch bị Hoang Tưởng.
- Dùng chuột trái để tung hoặc đặt thiết bị. Với bản đồ chiến thuật, chọn điểm bằng chuột trái và xác nhận bằng chuột phải. Dùng lại phím kỹ năng để thoát drone hoặc camera. Bấm F để kéo dây neo của Suture khi không đứng gần người cần cứu.
- Warden Q chặn axit của Spitter, X khóa đòn tấn công của zombie. Coda C ngắt đòn đặc biệt. Đĩa bước chân của Coda có thể dụ cả bầy đi chỗ khác. Kén Không Gian của Suture giam một zombie trong tối đa 7 giây. Khói cản tầm nhìn, drone và camera đánh dấu zombie.
- Vượt đủ 16 đợt từ DOCK 07 đến khi hạ The Hive để nhận **1% tổng sát thương cá nhân** vào ví xu. Chỉ tính máu thực sự lấy đi của zombie và làm tròn một lần đến số xu gần nhất. Thua hoặc dừng giữa chừng không nhận xu.
- Hạng 1 nhận thêm **25 xu**, hạng 2 thêm **15 xu**, hạng 3 thêm **10 xu**. Hạng 4 nhận phần sát thương. Nhấn Tab để xem thứ hạng của cả đội theo tổng sát thương. Nếu bằng nhau, ưu tiên số mạng hạ gục, rồi số lần cứu đồng đội, sau đó giữ thứ tự đội hình.
- Tiền mua đồ ($), vật phẩm và nâng cấp chỉ dùng trong chiến dịch. Nhiệm vụ, lịch sử PvP và RR giữ nguyên.

### Thẻ nâng cấp chiến dịch

Trước shop đầu trận và mỗi lần chuyển sang màn tiếp theo, mỗi người chọn **1 trong 2 thẻ**, tối đa 4 thẻ trong chiến dịch. Ba bot tự chọn riêng. Thẻ kỹ năng ghi rõ phím và tên chiêu được nâng cấp theo đặc vụ. Chẳng hạn Nổ Phụ của Myth thêm 75 sát thương trong bán kính 3,75 m khi **C – Bom Choáng** phát nổ. Thẻ kỹ năng được giữ đến hết chiến dịch, các hiệu ứng tạm kết thúc khi hết đợt.

- Mỗi lượt có 25% cơ hội ô thứ hai là thẻ tiện ích dùng ngay. Có thể nhận $2.500, tăng một cấp cho hai chỉ số ngẫu nhiên khác nhau chưa đạt trần hoặc hồi đầy máu và 50 giáp.
- Mỗi người chỉ thấy từng loại thẻ một lần trong một chiến dịch, tối đa hai thẻ cho cùng một phím.
- Giữ **Tab** khi mua đồ hoặc chiến đấu để xem điểm chiêu cuối và bốn ô thẻ của từng thành viên. Di chuột lên ô tròn để đọc thẻ. Thả Tab để quay lại điều khiển.

## Gọi bài và chuẩn bị giao tranh

Bấm **V** rồi bấm **1** Holding, **2** Rushing, **3** Go A, **4** Go B, **5** Go Mid hoặc **6** Lurk. Bấm **7** Yes để nhận đề xuất, **8** No để từ chối và **9** để đóng menu.

Bot cân nhắc thông tin đồng đội đã thấy, thời gian còn lại và tình trạng bom. Một người đại diện trả lời. Nếu từ chối, bot có thể gọi hướng khác ngay sau đó. Ví dụ khi đã thấy nhiều địch ở A, bot có thể trả lời **No → Go B**. Bấm **V → 7** để đổi hướng nếu phương án vẫn khả thi. Bot tiếp tục ưu tiên nhặt bom, đặt gỡ và tránh vùng nguy hiểm.

Khi đang mua, đội công đến gần rào theo hướng đã chọn. Nếu đổi bài, bot tìm lối qua phần sân còn mở. Bot có thể đổi dao, nhảy, bước ngang hay chém rào khi chờ rồi rút súng trước khi rào hạ. Đội thủ chuẩn bị thiết bị và quan sát ở góc được giao. Trong TDM trên DOCK, A, B và Mid là các hướng di chuyển.

Chạy `node tools/arena/coordination.mjs` để kiểm tra phản hồi, hướng đi và vị trí chờ của 10 bậc trên cả năm bản đồ đặt bom. [Xem cách đo và kết quả](docs/coordination.md).

## Shortfuse ID và trang cá nhân

Đăng nhập bằng Google hoặc email đã xác minh để chơi. Lần đầu, chọn **Kết nối bản lưu hiện có** để xem trước dữ liệu của trình duyệt hoặc tệp JSON v1/v2 cũ, rồi bấm **Xác nhận kết nối**. Chọn **Tạo hồ sơ mới** nếu bạn muốn bắt đầu lại. Mỗi tài khoản chỉ khởi tạo hồ sơ một lần. Dữ liệu trong trình duyệt vẫn nguyên vẹn. Tiến trình tiếp theo đồng bộ tự động.

Bấm tên nhân vật → **Trang cá nhân** để xem cấp, XP, hạng, RR, tỉ lệ thắng và headshot. Bấm logo để đổi avatar hoặc bấm **Chọn khung** để xem khung đã sở hữu. Ban đầu chỉ có logo Shortfuse và chưa có khung.

- **Lịch sử đấu** giữ 10 bảng điểm gần nhất. Các trận cũ hơn vẫn tính vào tổng số trận và thống kê đặc vụ từ khi bật trang cá nhân.
- **Lịch sử rank** lưu hạng hiện tại hoặc cuối mùa, đỉnh hạng đã ghi nhận, số trận từng mùa và 50 lần cập nhật gần nhất.
- **Thông thạo đặc vụ** tính Đặt Bom, Xếp hạng và TDM. Tỉ lệ thắng bằng số trận thắng chia tổng số trận. Headshot tính trên tổng số phát đạn trúng địch. KDA bằng tổng mạng hạ gục và hỗ trợ chia số lần bị hạ, mẫu số tối thiểu là 1.
- Với hồ sơ cũ, chỉ có thể dựng lại thống kê và XP đối kháng từ các bảng điểm còn lưu. Không suy đoán các nhiệm vụ và lượt chiến dịch trước đây.

### Tiến trình XP

| Chế độ | Thắng | Hòa | Thua |
|---|---:|---:|---:|
| Đặt Bom và Xếp hạng | 150 | 100 | 50 |
| TDM | 200 | 125 | 75 |

MVP đội thắng nhận thêm 50 XP, MVP đội thua nhận thêm 20 XP. Mỗi nhiệm vụ hoàn thành nhận thêm 25 XP. Từ cấp 1 lên 2 cần 2.000 XP, mỗi cấp tiếp theo cần thêm 200 XP so với cấp trước.

Trong OUTBREAK, hạng 1 đến hạng 4 lần lượt có mức thưởng 500, 300, 100 và 50 XP. Mỗi màn hoàn thành đóng góp 25% mức thưởng đó. Khi thắng hoặc cả đội bị hạ, cộng thêm 0,5% sát thương cá nhân của cả lượt rồi làm tròn tổng lên, tối thiểu 1 XP. Các màn chơi thử riêng và lượt tự thoát không thưởng XP.

Mục **Lịch sử** giữ 10 trận hoàn thành gần nhất của cả ba chế độ. Trận mới nhất nằm trên cùng. Bấm vào một trận để xem lại bảng điểm cả hai đội. Khi bạn đứng đầu đội mình, thẻ trận có ribbon vàng **MVP** hoặc ribbon bạc **MVP đội thua** nếu đội bạn thua. Các buổi tập và trận rời giữa chừng không được ghi lại.

## Tổng kết trận đấu

Khi khóa, bạn nghe câu thoại riêng của đặc vụ mình chọn. Sau khi cả hai đội khóa xong, mỗi giây trong 5 giây đếm ngược có một âm báo.

Kết thúc trận, màn hình kết quả chuyển sang MVP đội bạn sau 3,1 giây. Nhấn **Next** để xem bảng xếp hạng cả hai đội. **Chơi tiếp** đưa bạn về chọn đặc vụ cho trận mới trên cùng bản đồ.

- ACS (Average Combat Score) là tổng điểm chia cho số ván đã chơi, tính cả trước và sau khi đổi phe. Trong TDM, mỗi phase tính là một ván.
- Mỗi điểm máu hoặc giáp thực sự lấy đi của đối thủ được 1 điểm. Hạ gục được 5 điểm, hỗ trợ 3 điểm, đặt hoặc gỡ bom thành công 10 điểm mỗi lần.
- Hạ 2, 3, 4 hoặc từ 5 địch trở lên trong một ván được thưởng tương ứng 10, 20, 35 hoặc 50 điểm. Chỉ lấy mốc cao nhất của ván đó.
- MVP là người đứng đầu đội theo ACS. Khi bằng điểm, ưu tiên số mạng hạ gục cao hơn, rồi số hỗ trợ cao hơn, rồi số lần chết ít hơn.
- HS% là số viên trúng đầu chia cho số viên trúng người địch. Không tính đạn trượt, dao hoặc kỹ năng. Di chuột lên ô HS% để xem hai số này. Dấu gạch ngang nghĩa là chưa có viên nào trúng địch.

## Chất lượng game

Mọi chế độ áp dụng [quy chuẩn nạp tài nguyên theo trận, stage và phase](docs/game-quality.md). Chỉ nạp dữ liệu cần dùng, chuẩn bị hiệu ứng trước giao tranh và thu hồi tài nguyên khi chuyển đợt. Chạy `npm run test:quality` khi thêm bản đồ, đặc vụ, quái, skin hoặc hiệu ứng mới.

## Cấu trúc và phát hành

- `src/core` quản lý tài nguyên, điều khiển và dữ liệu người chơi. `src/modes` chứa logic đối kháng, trường tập và chiến dịch.
- `src/agents`, `src/weapons`, `src/bots`, `src/maps`, `src/effects`, `src/audio` và `src/ui` chứa phần dùng chung. CSS nằm trong `styles/`.
- Giữ từng GLB ở `assets/models/`, ảnh WebP ở `assets/textures/`, thoại ở `assets/voices/` và âm thanh chung ở `assets/sounds/`. Thay file gốc khi cập nhật nội dung. Đăng nhập yêu cầu bản build có cấu hình Shortfuse ID.
- Dùng Node.js 24, chạy `npm ci --ignore-scripts`, `npm test`, đặt biến `SHORTFUSE_CLOUD` theo [hướng dẫn](docs/online.md) rồi chạy `npm run build`. Mở bản phát hành bằng `python3 -m http.server 3000 --directory dist`. Thư mục `dist/` được tạo lại mỗi lần build nên chỉ lưu mã nguồn và tài nguyên gốc trong Git.
- Bản build dùng chung các module JavaScript giữa các trang, ghép CSS theo thứ tự trên từng trang và gắn mã nội dung vào tên file. Cập nhật thẻ stylesheet hoặc module trong HTML khi thêm trang.
- `tools/pack-voices.mjs` gom thoại kỹ năng và chiêu cuối đồng minh vào một gói mỗi đặc vụ. Gói cá nhân chứa lời thoại giao tranh, radio và báo đặt sai. Game tải riêng thoại khóa đặc vụ, tương tác, mở màn và chiêu cuối địch. Chỉ mục trong JavaScript trỏ đến đúng các byte MP3 gốc. Khi kết thúc trận, game hủy tải còn chờ và giải phóng URL tạm.

Mỗi lần đẩy lên `main`, workflow **Shortfuse Pages** chạy kiểm thử, đóng gói, chờ lượt phát hành trực tiếp từ nhánh nếu có, rồi đưa `dist/` lên Pages và đối chiếu trang chủ với bản build. Khi đặt **Settings → Pages → Build and deployment → Source** thành **GitHub Actions**, GitHub chỉ chạy quy trình đóng gói này. Nếu nguồn vẫn là nhánh `main`, trang có thể tạm phục vụ bản mã nguồn trong lúc kiểm thử.

## Chơi trên trình duyệt

Sau khi build, chạy `python3 -m http.server 3000 --directory dist`, mở http://localhost:3000 và đăng nhập. Bản web dùng Three.js và tải mô hình trực tiếp từ thư mục `assets/models/`.

Tên trong game dài tối đa 16 ký tự. Bấm tên trong sảnh để đổi tên hoặc xem trang cá nhân. Tên bot được rút từ danh sách 25 tên. Các bot giữ tên đến hết trận. Bảng hạ gục ở góc trên phải hiển thị vũ khí hướng từ người bắn sang người bị hạ. Biểu tượng đầu trong tâm ngắm màu vàng cạnh súng đánh dấu phát kết liễu trúng đầu.

Dùng WASD để chạy, nhấn Space để nhảy, giữ Shift để đi êm, giữ Ctrl để ngồi, di chuột để ngắm, nhấn chuột trái để bắn và R để nạp đạn. Esc tạm dừng trò chơi.

Người chơi và bot dùng chung tốc độ chạy tính theo đơn vị trong cảnh mỗi giây. Dao và bom chạy 6,6. Súng lục, MP5 và M700 chạy 6,45. AK-47 và M1A chạy 6,35. ACR chạy 6,4. Đi bộ là 2,5 và ngồi di chuyển là 1,95. Bot có thể chủ động đi êm khi áp sát hoặc dừng lại để ngắm.

Bảng **Sát thương** bên phải hiện khi bạn bị hạ hoặc khi ván kết thúc. Bên trái là sát thương bạn nhận vào và chân dung của bạn. Bên phải là chân dung người kia và sát thương bạn gây ra. Biểu tượng trắng ở giữa cho biết súng, dao hoặc kỹ năng kết liễu. **KILLED** nghĩa là bạn hạ người đó. **KILLED YOU** đánh dấu người hạ bạn ở hàng đầu. Nếu chưa ai bị hạ, biểu tượng chỉ đòn trúng gần nhất. Khi xem đồng đội, bảng vẫn ghi số liệu của bạn.

Khi khóa nòng đóng, bạn có thể bắn ngay cả khi tay đang trở về tư thế ngắm. Từ lúc bắt đầu nạp đến khi bắn lại được, AK-47, M1A và ACR mất 2,5 giây, MP5 mất 2,4 giây. Ở cả hai góc nhìn, đặc vụ dùng băng dự trữ gạt băng cũ khỏi AK-47, lắp băng mới rồi kéo khóa nòng. Ở góc nhìn thứ ba, tay trái lấy băng từ thắt lưng rồi chuyển lên đỡ ốp tay khi tay phải kéo khóa nòng.

Trong Đặt Bom, bảng của ván trước vẫn hiện khi mua đồ và biến mất lúc rào mở. Trong TDM, bảng tính theo từng mạng và xóa khi hồi sinh.

Trong Đặt Bom, sau khi bị hạ, bạn có thể xem từ góc nhìn thứ nhất của đồng đội còn sống. Nhấp chuột trái để xem đồng đội tiếp theo, chuột phải để quay lại. Khi người đang xem bị hạ, góc nhìn tự chuyển sang đồng đội còn sống. Camera theo hướng ngắm và độ giật của người đó. Tay, vũ khí, thao tác nạp đạn và số đạn trên HUD cùng theo nhân vật đang xem.

Khi đội công đã đặt bom và không còn ai sống, người chơi bên công sẽ thấy camera tự xoay quanh quả bom. Rê chuột để đổi góc nhìn và độ cao. Sau 2 giây không rê chuột, camera tiếp tục tự xoay cho đến khi bom nổ hoặc được gỡ.

Ở góc trên trái, mũi tên trắng chỉ vị trí và hướng nhìn của bạn. Các chấm màu đánh dấu đồng đội còn sống. Dấu **×** ở nơi đồng đội bị hạ sẽ biến mất khi họ hồi sinh hoặc sang ván mới.

**Hình thoi đỏ** đánh dấu địch mà bạn hoặc một đồng đội còn sống đang nhìn thấy. Khi cả đội mất dấu, **?** màu vàng giữ nguyên ở vị trí nhìn thấy cuối cùng trong 2 giây. Nếu ai đó nhìn thấy địch trở lại, hình thoi cập nhật ngay. Tiếng động sau vật cản không làm lộ địch trên bản đồ.

Khi bạn gây tiếng động, vòng xanh ngọc và số mét dưới bản đồ cho biết đối thủ ở xa đến đâu có thể nghe thấy. Nếu vừa chạy vừa bắn, bản đồ hiển thị âm thanh có tầm nghe xa nhất. Khi bạn đi êm và tiếng động cũ đã tắt, vòng biến mất.

Mỗi đặc vụ có một thẻ chân dung riêng khi chọn. Ảnh tách nền xuất hiện trong đội hình, bảng điểm và hai đầu thông báo hạ gục. Người hạ ở bên trái, người bị hạ ở bên phải. Chính giữa là hình vũ khí hoặc biểu tượng của kỹ năng gây đòn kết liễu. Khi cùng một người hạ đối thủ thứ 3, 4 hoặc 5 trong ván, huy hiệu tương ứng hiện ở mép trái thông báo.

Trong TDM và Đặt Bom 5v5, chân dung hai đội quay về phía tỉ số ở giữa. Chân dung người bị hạ mờ đi và sáng lại khi hồi sinh hoặc bắt đầu ván mới.

Trên thanh đặc vụ hai đội, biểu tượng **C4** nằm dưới người đang giữ bom. Nền vàng trong báo chiêu cuối đã sẵn sàng. Nền xanh ngọc báo đang vận sức hoặc chiêu còn hiệu lực. Riêng Myth giữ nền xanh ngọc từ lúc kích hoạt đến hết ván.

Giữ **Tab** trong TDM, Đặt Bom hoặc Xếp hạng để xem tỉ số, số mạng hạ (K), số lần bị hạ (D), số hỗ trợ (A) và điểm chiêu cuối của cả hai đội. Chế độ đặt bom có thêm cột tiền. Mỗi đội được xếp theo ACS hiện tại từ cao xuống thấp, tính cả ván đang chơi. Chỉ bảng cuối trận hiển thị số ACS. Thả phím để đóng bảng. Trong Đặt Bom, tiền đội mình cập nhật trực tiếp. Tiền đối thủ được ghi nhận trước khi mua đồ đầu ván và giữ nguyên đến ván sau.

K/D/A cộng dồn trong trận. Nếu bạn gây sát thương rồi đồng đội hạ mục tiêu trước khi mục tiêu hồi sinh, bạn nhận một hỗ trợ. Trong Đặt Bom, tiền nằm ngay trên thanh đạn ở góc dưới bên phải.

## Chọn nhân vật và kỹ năng

Khi thêm đặc vụ, hãy áp dụng [quy chuẩn thiết kế của Shortfuse](docs/agent-design.md) cho chân dung, mô tả kỹ năng, icon, thanh kỹ năng và bong bóng thao tác. Khi dựng mới hoặc chỉnh sửa model 3D, thực hiện các bước kiểm tra mỹ thuật ở mục 5 của quy chuẩn này. Khi quay chuyển động và kỹ năng, dùng [quy cách video 1P và 3P theo mẫu Scout](docs/agent-demo.md).

Sau khi chọn bản đồ, bạn có 60 giây để chọn và khoá nhân vật. Màn chọn luôn mở với ô của bạn để trống, kể cả khi chơi lại. Khi hết giờ, game khoá lựa chọn hiện tại hoặc chọn ngẫu nhiên một đặc vụ còn trống nếu bạn chưa chọn ai. Mỗi đội chỉ có một người chơi mỗi nhân vật. Bạn chỉ thấy trạng thái khoá của đối thủ. Sau khi mọi người đã khoá và đếm ngược hết 5 giây, game chia phe ngẫu nhiên và hiện đội hình hai bên trên màn hình tải sân. Đội mình luôn ở bên trái bảng điểm.

Giá mua và cách hồi chiêu theo mạng hạ gục hoặc sau 45 giây dưới đây áp dụng cho Đặt Bom. Ở TDM trên DOCK, **Q**, **C**, **E** miễn phí và từng lượt hồi sau 20 giây.

| Nhân vật | Q | C | E đặc trưng | X chiêu cuối |
| --- | --- | --- | --- | --- |
| Scout · Initiator | Túi Mù · 250$ | Drone Do Thám · 300$ | Bẫy Ảnh | Laser Bộc Phá · 8 điểm |
| Bastion · Controller | Giáp Hợp Kim · 300$ | Kiên Cố · 300$ | Hạ Khói · 250$ cho lượt thứ hai | Vùng Chiến Tranh · 8 điểm |
| Myth · Vanguard | Hành Cước · 300$ | Bom Choáng · 250$ | Phi Bộ | Găng Tay Tăng Lực · 7 điểm |
| [Warden · Defender](docs/warden.md) | Thiết Bị Đánh Chặn · 300$ | Bom Từ Trường · 250$ | Cổng Từ | Tước Khí Giới · 8 điểm |
| Miro · Defender | Robot Báo Động · 250$ | Lựu Đạn Nổ · 200$ mỗi quả, tối đa 2 | Máy Quay Trộm | Thiết Bị Khoá Chân · 8 điểm |
| Suture · Defender | Bẻ Cong Không Gian · 250$ | Bức Tường Vô Định · 300$ | Sợi Dây Thực Tại | Kén Không Gian · 8 điểm |
| Dune · Controller | Tường Cát · 300$ | Cát Lún · 200$ mỗi bọc, tối đa 2 | Bão Cát · 250$ cho lượt thứ hai | Cát Càn Quét · 8 điểm |
| Speare · Vanguard | Cầu Choáng · 300$ | Nhiễu Loạn · 250$ | Tụ Hành | Năng Lượng Tích Tụ · 8 điểm |

[Speare trong phòng xem nhân vật](scout.html?hero=Speare) có găng da, đồng hồ vàng và áo ghile.

- **Q · Cầu Choáng** nảy khi chạm vật cản. Sau lần va chạm đầu tiên 0,4 giây, cầu làm choáng mọi người trong 4,25 m suốt 2,25 giây.
- **C · Nhiễu Loạn** nảy khỏi tường và bắt đầu đếm 0,45 giây khi chạm sàn. Vùng hình trụ bán kính 3,75 m, cao 2,75 m che tầm nhìn trong 4,5 giây. Chỉ đối phương bên trong nghe tiếng nhiễu.
- **E · Tụ Hành** cất vũ khí và lướt 7 m theo WASD, có thể lướt chéo. Khi đứng yên hoặc giữ hai hướng đối nhau, Speare lướt về phía nhìn. Kỹ năng hồi sau hai mạng hạ gục.
- **X · Năng Lượng Tích Tụ** khoá hướng khi nhấp trái. Sau 2 giây, mọi người trong vùng dài 20 m, rộng 9 m phía trước bị choáng và giảm thính giác trong 4,25 giây.

[Dune trong phòng xem nhân vật](scout.html?hero=Dune) mang khăn quấn mặt, áo choàng thêu vàng và mặt dây ngọc lam. Có thể chọn Dune ở cả Đặt Bom và TDM.

Khi Dune nâng tay, cát tụ thành hình riêng cho từng kỹ năng. C và E bay ngay khi bấm ném. Q và X vẫn chờ động tác chuẩn bị hoàn tất. Nhấn lại phím kỹ năng để hạ tay trước khi ném. Nếu bị áp chế trước khi tung chiêu, Dune giữ nguyên lượt dùng.

- **Q · Tường Cát** di chuyển theo hướng ngắm với tốc độ 4,5 m/s. Nhấn Q lần nữa để dừng tường. Màn cát rộng 8 m, cao 3 m, che tầm nhìn trong 10 giây tính từ lúc dùng. Người và đạn đi xuyên được.
- **C · Cát Lún** tạo vùng bán kính 4,75 m tại điểm bọc cát rơi xuống trong 6 giây. Người trong vùng chỉ còn 35% tốc độ di chuyển, tốc độ kéo về neo và độ cao bật nhảy. Tốc độ bắn giữ nguyên.
- **E · Bão Cát** bám vào bề mặt đầu tiên và bung khói sau 0,45 giây. Khói có bán kính 3,15 m, tồn tại 14,5 giây, báo trước 2 giây rồi mờ trong 0,35 giây cuối. Lượt miễn phí hồi sau 45 giây.
- **X · Cát Càn Quét** dựng màn cát hình trụ bán kính 10,5 m quanh điểm kích hoạt trong 20 giây. Mọi người đi vào hoặc đi ra qua màn cát đều bị Cận Thị trong 2,5 giây, tầm nhìn tối đa 7 m.

- Mua kỹ năng bằng **B**. Mỗi ván có sẵn một lượt **E**. Dùng phím kỹ năng để kích hoạt hoặc chuẩn bị thiết bị, nhấp trái để dùng. Trong 30 giây chuẩn bị của Đặt Bom, ngắm thiết bị của mình trong vòng 8 m rồi bấm **F** để lấy lại lượt dùng.
- **X của Scout** trang bị súng Laser Bộc Phá trong 10 giây. Khi nhấp bắn, Scout đứng cố định và giữ súng bằng hai tay trong lúc tích năng. Đường bắn rộng 1,45 m, dài 18 m theo hướng tâm ngắm. Địch trong vùng thấy cảnh báo thu nhỏ cho đến khi rời vùng hoặc tia được bắn. Sau 1,5 giây, địch trong vùng nhận 100 sát thương và lộ diện 2 giây. Đồng minh nhận 65 sát thương.
- **Q của Suture** bắn tia rộng 2,25 m đi thẳng theo tâm ngắm, xuyên tường tối đa 10 m trong 0,28 giây. Người trúng tia bị áp chế 4 giây, kể cả đồng đội. Địch trúng tia còn bị lộ trong 1 giây.
- **C của Suture** gắn một vết rách dọc lên tường. Khi địch đi ngang, cả đội nhận cảnh báo. Tường trong suốt dài tối đa 7 m chặn đường đi và đạn trong 6 giây. Cả tường và vết rách đều không thể bị phá.
- **E của Suture** tạo neo dưới chân. Nhấp trái vào đồng đội trong 5 m hoặc nhấp phải để tự nối dây. Trong 10 giây, Suture hoặc người được nối có thể bấm **F** để kéo người được nối về neo. Kỹ năng hồi sau 45 giây.
- **X của Suture · Kén Không Gian** bắn tia từ lõi trên tay theo tâm ngắm, tối đa 25 m. Trúng trực tiếp sẽ giam đúng một địch. Nếu chạm tường hoặc sàn, tia phát nổ và chọn một địch gần tâm nhất trong bán kính 2,5 m, kể cả sau tường. Nạn nhân không thể di chuyển, tấn công, dùng kỹ năng, đặt hay gỡ bom. Kén tự vỡ sau 7 giây hoặc khi đồng đội của nạn nhân phá hết 200 HP. Suture và đồng đội nghe “You are out of the equation!”, còn đối thủ nghe “One of you, stay with me!”
- Bẫy Ảnh và Laser Bộc Phá của Scout, Q của Suture đều cho cả đội thấy bóng nhiệt của địch xuyên tường khi địch bị lộ. Âm báo phát một lần từ vị trí mục tiêu lúc bắt đầu bị quét, nghe được trong 23 m.
- Khi Miro kích hoạt Thiết Bị Khoá Chân, lưới hologram hình cầu có bán kính 24 m tính cả chênh lệch độ cao. Trong 10 giây đếm ngược, đối thủ trong vùng có cảnh báo trên đầu và trên HUD. Ra khỏi vùng sẽ tắt cảnh báo.
- Drone Scout có nhiễu hạt và sọc quét nhẹ. Máy quay Miro hiển thị góc xoay từ −45° đến +45°.
- Scout bấm **Q** lần nữa để nổ sớm sau khi túi bám 0,5 giây. Lái drone bằng **WASD** và chuột, thoát bằng **C**. Miro nhấn **E** để vào và thoát máy quay sau khi gắn. Bẫy và máy quay hồi sau 45 giây kể từ khi bị phá.
- Khi chủ sở hữu bị hạ, các thiết bị có thể đặt trong giai đoạn mua đồ ngừng hoạt động và hiện biểu tượng ngắt mạch màu cam trên sân và bản đồ nhỏ. Bẫy hoặc cảm biến đang bay sẽ lộ khi chạm đất hoặc gắn vào bề mặt. Trong TDM, thiết bị cũ được dọn khi chủ sở hữu hồi sinh.
- Khi cầm **X** để ngắm, đường viền xanh ngọc trên sân và nét đứt trên bản đồ nhỏ cho biết tầm dự kiến. Laser của Scout dài 18 m, rộng 1,45 m và nghiêng theo góc ngắm. Speare tạo vùng dài 20 m, rộng 9 m theo hướng nhìn. Vitra có bán kính 12,5 m và Dune có bán kính 10,5 m. Sương của Amoré lan tối đa 15 m và dừng ở vật cản. Hướng dẫn biến mất khi dùng hoặc cất chiêu.
- **Bản đồ nhỏ** hiển thị phạm vi kỹ năng đã dùng của bạn và đồng đội. Vùng chữ nhật của Speare giữ hướng lúc tung chiêu. Nét đứt đánh dấu vật đang bay hoặc chờ kích hoạt. Khói đối phương có ánh đỏ nhẹ ở viền.
- **Túi Mù** của Scout và **Cầu Choáng** của Speare nổ thành hình cầu, bán kính lần lượt là 4,5 m và 4,25 m. Khi bị mù, đặc vụ có quầng sáng trắng vàng phủ mặt.
- **Bước Chân Giả** của Coda lăn tối đa 18 m trên đường trống. **Ngắt Mạch** phát xung hình cầu từ điểm nổ, lan đến 7,5 m trong 0,6 giây. Tường chắn xung. Bẫy Ảnh, Robot Báo Động, Máy Quay Trộm, Máy Xịt Tinh Dầu và Dò Âm của địch bị lộ và ngừng hoạt động 4 giây từ lúc xung chạm đến. Sau đó thiết bị khởi động lại theo thời gian riêng. Dò Âm khởi động lại tại chỗ trong 1,25 giây rồi tiếp tục nghe.
- **Ném kỹ năng** bằng chuột trái để ném xa hoặc chuột phải để ném gần với 50% vận tốc ban đầu. Vật bay theo tâm ngắm ngay lúc bấm, kể cả khi tay đang rút đồ. Tay tiếp tục vươn theo hướng ném rồi hạ xuống. Quỹ đạo cong theo trọng lực. Khi đứng ngắm ngang trên nền phẳng, Túi Mù, Bom Choáng, Lựu Đạn Nổ, Cầu Choáng, Nhiễu Loạn, Cát Lún, Bão Cát và Ngắt Mạch đi tối đa 21 m khi ném xa hoặc 10,5 m khi ném gần. Tầm ném tính đến lần chạm đầu tiên. Vật ném có thể nảy tiếp. Bẫy Ảnh vẫn có tầm ném 6,5 m hoặc 3,25 m. Robot Báo Động có tầm đặt 6,5 m. Bom Choáng của Myth và hai khối năng lượng của Speare nảy mất lực sau va chạm. Lựu Đạn Nổ, Bẫy Ảnh và Cát Lún trượt xuống khi chạm tường. Túi Mù hiện biểu tượng Q sau khi ném, cho phép kích nổ sau khi bám 0,5 giây và tự nổ sau 5 giây tính từ lúc bám.
- **Giáp Hợp Kim của Bastion** giảm ngay 50% sát thương trong 6 giây. Bastion tạm cất vũ khí trong 0,34 giây để giơ tay, siết nắm đấm và kích giáp. Lớp giáp ánh kim phủ từ dưới cổ trở xuống và vỡ khi hết hiệu lực hoặc khi Bastion bị hạ. Khi xác nhận **Vùng Chiến Tranh**, Bastion đập cạnh nắm tay phải xuống bộ điều khiển bên trái.
- **Kiên Cố của Bastion** mở sau khi rào hạ. Nhấn **C**, giữ chuột phải và rê ngang để xoay tường quanh tâm. Thả chuột phải để giữ góc, nhấp trái để dựng hoặc bấm **C** lần nữa để hủy. Dải sáng ngắn dần và các tấm giáp nứt khi mất máu. Tường vỡ khi mất hết 600 máu hoặc sau 45 giây.
- Trên bản đồ cổ tay của Bastion, nhấp trái để chọn hoặc bỏ điểm, nhấp phải để xác nhận. Hologram di chuyển theo Bastion, luôn lấy anh làm tâm. Điểm nào xa hơn 16 m tự bị xoá, các điểm còn lại giữ nguyên trên sân. Mỗi đám khói bung kèm tiếng xả khí và phủ bán kính 3,15 m trong 16 giây. Khi còn 2 giây, hai nốt báo hiệu vang lên cùng vệt sáng lướt lên trên đám khói. Khói giữ nguyên độ đục đến giây 15,65 rồi giảm đều từ 100% xuống 0% trong 0,35 giây cuối. Bot và hệ thống phát hiện địch trên bản đồ nhỏ lấy mốc 50% độ đục để tính tầm nhìn. Pháo kích bán kính 5,25 m, bắt đầu sau 2 giây và kéo dài 4 giây.
- Các đặc vụ còn sống ở cùng độ cao có thể chặn đường nhau. Di chuyển chéo để lách qua vai đồng đội hoặc đối thủ.
- Khi cầm kỹ năng, bong bóng phía trên biểu tượng cho biết nút chuột cần bấm. Nửa chuột tô trắng là nút tương ứng. Dấu × để huỷ, dấu ✓ để xác nhận và mũi tên vòng lại để dùng lên bản thân. Với kỹ năng có giới hạn thời gian kích hoạt lại, thanh trong bong bóng ngắn dần và chuyển sang màu cam khi còn 20%. Kỹ năng có thời hạn hiệu lực như Giáp Hợp Kim và Phản Quang hiện đồng hồ và số giây còn lại trên phím tương ứng. Nếu có nhiều vùng cùng phím, đồng hồ báo vùng sắp hết trước.
- Khi trúng Túi Mù của Scout, bạn vẫn có thể di chuyển và bắn súng. Trong 2,25 giây, tốc độ di chuyển và tốc độ bắn đều giảm 50%, cảnh vật chuyển sang thang xám và tách thành ba ảnh. Bom Choáng của Myth chỉ làm chói mắt, kéo dài 2,25 giây nếu nhìn trực diện hoặc 0,65 giây nếu quay đi.
- **E** của Myth bật cao 3 m sau 0,33 giây và hồi sau hai mạng hạ gục. Nếu bị hạ trên không, Myth rơi xuống mặt sàn hoặc bệ bên dưới. **X** kéo dài đến hết ván. Sau khi trúng đạn, Myth phải tránh sát thương trong 2 giây để hồi máu tiếp.
- Qua tai nghe, bạn có thể xác định hướng giọng nói theo góc nhìn, cả khi nghe qua bộ đàm. Ngay trên cụm máu và trạng thái, chân dung và phổ âm hiển thị tối đa 5 người đang nói, ưu tiên bạn và đồng đội. Khi một đặc vụ bị hạ, lời thoại dừng ngay và chân dung biến mất.
- Trong Đặt Bom và TDM, mỗi đặc vụ luân phiên hai câu thoại riêng cho từng phím **Q**, **C**, **E** khi kích hoạt thành công. Trong phạm vi 8 m, bạn nghe giọng đồng đội trực tiếp. Xa hơn 8 m, giọng chuyển sang bộ đàm, kể cả khi đang nói. Khoảng cách tính cả chênh lệch độ cao và lấy vị trí đặc vụ đang xem khi theo dõi đồng đội. Trang bị, huỷ, thu hồi, chuyển sang góc nhìn camera và thử khi chưa hồi chiêu đều không phát thoại. Bastion xác nhận hai điểm khói cùng lúc chỉ nói một câu.
- Khi Bẫy Ảnh của Scout làm lộ ít nhất một đối thủ, Scout luân phiên [câu phát hiện thứ nhất](assets/voices/abilities/scout-e-detect-a.mp3) và [câu thứ hai](assets/voices/abilities/scout-e-detect-b.mp3). Mỗi lần quét chỉ phát một câu, độc lập với thoại đặt bẫy.
- Amoré lên tiếng khi tia từ Máy Xịt Tinh Dầu trúng địch. Nhiều tia trúng cùng loạt chỉ phát một câu. Coda lên tiếng khi mỗi cảm biến Dò Âm ghi nhận tiếng địch đầu tiên. Hai đặc vụ đều có hai câu phát hiện luân phiên độc lập với thoại đặt thiết bị.
- Suture báo khi địch kích hoạt Bức Tường Vô Định và khi cô hoặc đồng đội dùng F để kéo về neo. Mỗi tình huống có hai câu luân phiên. Khi X bắt được mục tiêu, Suture và đồng đội nghe “Enemy captured!”, còn đối thủ nghe “I’ve got you now!” Câu này chờ thoại tung chiêu kết thúc. Nếu tia trượt hoặc bị chặn bởi khiên Vitra, không có thoại bắt trúng.
- Trong Đặt Bom, sau thông báo đầu ván, đội mình nghe một câu ngẫu nhiên. Ván đầu ưu tiên câu về bản đồ hiện tại. Nếu không ai trong đội có câu về bản đồ đó, game chọn một câu tương tác phù hợp với đội hình và không lặp lại ở các ván sau. Từ ván hai, người nói nhắc tới một đồng đội hoặc đối thủ thực sự có mặt. Mỗi bản thu chỉ phát một lần trong trận, kể cả sau đổi phe và ở ván quyết định. Nếu hết câu phù hợp, đội sẽ im lặng. Cả 10 đặc vụ có tổng cộng 24 câu về bản đồ, 42 câu về đồng đội và 50 câu về đối phương.
- Trong Đặt Bom và TDM, mỗi đặc vụ có hai câu riêng khi hạ đối phương cùng đặc vụ, riêng Dune có ba câu. Mỗi câu phát tối đa một lần trong trận và được ưu tiên hơn thoại headshot hoặc hạ bằng kỹ năng. Sau đó đặc vụ trở lại thoại giao tranh thông thường. Nếu mạng đó hoàn tất ACE, đặc vụ vẫn chờ hệ thống công bố ACE rồi mới đáp lời.
- [84 câu thoại giao tranh thông thường](docs/combat-voices.md) gồm 3 câu hạ địch thông thường cho mỗi đặc vụ (Scout có 4), 3 câu headshot (Vitra có 4) và 1–2 câu ACE. Miro có 2 câu riêng khi hạ địch bằng C. Khi hạ địch bằng X, Bastion có 2 câu riêng và Scout có 1 câu. Dune có hai câu riêng khi hạ đối thủ đang bị Cận Thị do chính Cát Càn Quét của mình. Chỉ đội mình nghe được, với cùng quy tắc bộ đàm 8 m. Headshot thay thế câu hạ địch thông thường. Khi hạ cả đội địch trong Đặt Bom, đặc vụ chờ đến hết ván và đáp lời sau tiếng “ACE!” của hệ thống. TDM có hồi sinh nên không tính ACE.
- Khi chọn vị trí không hợp lệ, chỉ người thao tác nghe câu báo lỗi. Amoré, Bastion, Myth, Speare, Suture và Vitra dùng một câu báo lỗi riêng. Dune không có thoại đặt sai trong bộ giọng mới. Các đặc vụ còn lại luân phiên hai câu. Các lần báo lỗi cách nhau ít nhất 1,6 giây.
- Trong cả hai chế độ, người dùng chiêu cuối và đồng đội nghe câu thoại đồng minh, còn đội kia nghe câu đối phương. Thoại chiêu cuối có tiếng vang riêng, bỏ qua bộ đàm và phát toàn bản đồ. Thoại V2 phát một lần khi Scout bắn laser, Bastion xác nhận pháo kích, Myth kích hoạt găng tay, Miro đặt thiết bị thành công, Suture phóng tia hoặc Dune dựng màn bão cát.
- Khi Dune dùng **X**, Dune và đồng đội nghe [“No one is getting past!”](assets/voices/ultimate-v2/dune-ally.mp3). Đối thủ nghe [“Come find me, I dare you!”](assets/voices/ultimate-v2/dune-enemy.mp3). Nhấn **Q** lần nữa để dừng Tường Cát không phát lại thoại.
- Mỗi lần hạ địch, bị hạ, đặt hoặc gỡ bom thành công được 1 điểm chiêu cuối. TDM khởi đầu với 0 điểm và giữ số điểm chưa dùng qua các lần hồi sinh và chuyển phase. Đặt Bom thường khởi đầu với 3 điểm và giữ lại lượt kỹ năng đã mua chưa dùng. Khi đổi phe ở ván 5, điểm trở về 3 và các lượt đã mua bị xoá.

## Thiết kế bản đồ

Khi tạo hoặc sửa bản đồ, áp dụng [quy chuẩn thiết kế bản đồ Shortfuse](docs/map-design.md). Hai bên có thể bất đối xứng, đường biên được tạo hình tự do và mỗi bản đồ cần có vị trí boosting. Với chế độ Đặt Bom, phải chặn tầm nhìn trực tiếp giữa A và B, kể cả từ các điểm cao trong site.

## Xếp hạng 5v5

[Vào trận xếp hạng](./defuse.html?mode=ranked) để chơi Đặt Bom với 9 bot. Mỗi trận, kể cả khi chọn Chơi tiếp, hệ thống bốc ngẫu nhiên một trong năm bản đồ Đặt Bom.

- Đội thắng cần ít nhất 9 ván và dẫn trước 2 ván. Ván 6 là ván cuối trước khi đổi phe ở ván 7. Trong Xếp hạng, cả hai đội bắt đầu ván 1 và ván 7 với 0 điểm chiêu cuối. Khi hòa 8–8, bắt đầu **OVERTIME**. Từ ván 17, đổi phe mỗi ván và bắt đầu lượt mua mới với USP, 5.000$ và 5 điểm chiêu cuối. Ví dụ, 9–8 vẫn đấu tiếp, 10–8 hoặc 11–9 sẽ kết thúc trận.
- Mùa 1 kết thúc lúc 23:59 ngày 14/01/2027 theo giờ Việt Nam (GMT+7). Từ 00:00 ngày 15/01/2027 bắt đầu Mùa 2. Ba trận đầu gặp đối thủ có trình độ ngẫu nhiên. Trình độ đối thủ, cách biệt tỉ số và ACS cá nhân quyết định Elo ban đầu. Trận thứ ba công bố bậc đầu tiên. Từ trận tiếp theo, thắng nhận tối đa 30 RR, thua mất tối đa 20 RR. Mức thay đổi còn phụ thuộc chênh lệch giữa Elo, bậc hiện tại và trình độ đội địch.
- Mỗi tier có 100 RR, từ I đến III rồi lên bậc mới. Phần RR dư hoặc thiếu được chuyển qua tier kế tiếp hoặc trước đó. Iron I thấp nhất là 0 RR. Challenger không chia tier. Trong sảnh, mở **Xem các bậc xếp hạng** để xem đủ 10 huy hiệu.
- Lịch sử giữ huy hiệu tại thời điểm kết thúc từng trận và mức thay đổi RR của bạn. Tiến độ xếp hạng đồng bộ theo tài khoản. Đổi mùa sẽ phân hạng lại và vẫn giữ lịch sử.
- Bot bậc cao phản ứng nhanh hơn trước thông tin đã thu được, kiểm soát loạt bắn, ngắm đón khi ném kỹ năng, phối hợp vào site từ hai hướng, giữ người canh site còn lại và điều chỉnh thời điểm đảo hướng.

Mỗi đội bot có một người gọi bài. Các bot nhớ tối đa 6 ván gần nhất cho từng phe trong trận để thay đổi hướng đánh, phối hợp kỹ năng và chọn lúc giữ súng. Xem [cách bot ra quyết định và kết quả mô phỏng 5v5](docs/bot-balance.md). Cá tính, độ tự tin, phân công và ký ức về đối thủ được xóa sau mỗi trận. Chạy nhanh 38 trận bằng `node tools/arena/balance.mjs --pairs 1`.

## Đặt Bom 5v5

Tiếng bắt đầu gỡ bom và tiếng gỡ tiếp từ nửa thanh có cao độ riêng. Âm lượng tiếng súng giảm nhẹ trong 0,26 giây khi nghe tiếng gỡ ở gần.

Mỗi người có một mạng mỗi ván. Đội công có thể đánh nhanh, đi bộ thăm dò, cử người vòng sau hoặc chia 2–1–2 qua A, Mid và B. Khi có dấu hiệu đối thủ tập trung phòng ngự, đội có thể đổi hướng cùng người cầm bom. Đội thủ thay đổi vị trí kê và góc đặt thiết bị mỗi ván, điều người hỗ trợ khi đồng đội bị hạ hoặc có tín hiệu địch áp sát.

Bot dựa vào tầm nhìn, tiếng động trong tầm nghe, thông tin từ kỹ năng và dấu trên bản đồ của đội. Khi khuất tầm mắt, bot dự đoán hướng đi dựa vào lần quan sát cuối. Bot cần nhìn thấy thiết bị đủ lâu trước khi phản ứng. Đi chậm giúp phát hiện bẫy sớm hơn để phá, lùi lại hoặc đi vòng. Khi chạy nhanh, bot dễ lọt vào bẫy.

[QUARTERS](./defuse.html?map=quarters) nằm giữa phố cổ Hà Nội. Từ Đầu Phố, đội công theo Phố Vải vào Sân Lụa (A), qua Ngõ Chảo tới Chợ Thiếc (B) hoặc rẽ dưới Vòm Cầu ở Mid để đổi hướng. Chữ A đỏ và B xanh sơn trên tường chỉ đường đến hai điểm đặt bom.

[LAB](./defuse.html?map=lab) là bunker rộng tối đa 56,5 m và dài 89 m. Từ hành lang xuất phát, đội công chọn Long A qua kho lạnh hoặc Short A qua phòng sạch để vào khu cách ly. Long B men theo bến hàng, còn Short B đi qua buồng khử nhiễm vào phòng nghiên cứu. Vạch liền chỉ đường Long, vạch đứt chỉ đường Short. Vạch xanh lam chạy dọc Mid rồi tách thành hai lối riêng vào A và B. Từ đây có thể đi vòng ra cửa bunker nơi đội thủ xuất phát. Hai site khuất tầm nhìn của nhau. Myth có thể dùng Phi Bộ để lên tám vị trí cao.

[HEIST](./defuse.html?map=bank) rộng 64 × 78 m. Phe công nhặt bom dưới đèn chùm trong sảnh ngân hàng Aurelia. Từ đây, đi bên trái lên văn phòng giám đốc tầng hai (A) hoặc bên phải xuống kho vàng dưới hầm (B). Thảm đỏ đánh dấu sân A, cửa két bật khỏi bản lề nằm cạnh lối vào B. Mỗi điểm có một đường Main, một cửa vào từ Mid và một lối dành cho nhân viên dẫn về phía đội thủ. Tại Mid, tấm thép sau tủ hồ sơ chắn đạn qua khe giữa các ngăn. Myth có thể dùng Phi Bộ đáp lên bảy vị trí cao 2,55–2,68 m trên vách ngăn, trụ gãy và tủ hồ sơ.

[TEMPLE](./defuse.html?map=temple) có ranh giới uốn theo các bậc đá. Main A xuyên qua các cổng sơn son dẫn vào sân chuông đồng, còn Main B men theo kênh nước và rẽ qua cửa cống vào sân thác. Biển màu hổ phách chỉ đường đến A, biển màu ngọc chỉ đường đến B. Ở Mid, bạn có thể đi trên cầu lợp ngói hoặc luồn qua ba vách đá so le trong hầm đèn lồng. Cả hai đường đều có lối rẽ vào A, B và lối vòng ra sân sau đội thủ. Tường dọc hai bên cầu và hầm che tầm nhìn từ Main sang Mid. Tháp giữa đền chắn tầm nhìn trực tiếp giữa hai site.

Myth có thể dùng Phi Bộ để lên 10 bệ đá cao 2,52–2,70 m, trong đó mỗi site có hai bệ. Đặt bom trên sàn trong vạch site. Bom và súng rơi từ bệ sẽ nằm cạnh chân bệ để mọi đặc vụ có thể nhặt.

[DOCK](./defuse.html) có đường biên bất đối xứng trong khung 58 × 80 m. Main A luồn qua bãi container đến cầu trục vàng. Main B đi dưới mái thép khu hải quan, vòng qua kho hàng để vào B. Vách kho đường ray và dãy hải quan ngăn góc nhìn từ mỗi đường Main sang Mid và site đối diện. Từ Mid, rẽ trước trạm điều hành để sang một trong hai site. Đội thủ có đường xoay phía sau trạm. Mười kiện hàng màu vàng trên minimap cao 2,55–2,70 m, có thể nhảy lên bằng Phi Bộ của Myth.

Dựng lại `assets/models/Quay.glb` bằng `python3 tools/build_quay.py` với NumPy, Pillow, OpenCV và Bob CLI 1.4 trong PATH. Bob dựng các phụ kiện từ `tools/quay.pipe`. OpenCV tạo vật liệu và bản đồ pháp tuyến trong lúc xuất GLB. Trình duyệt chỉ cần tải file GLB đã có sẵn. Hình học sân, đường biên, vật cản và các điểm cao dùng chung dữ liệu trong file này. Chạy `node --test tests/quay.mjs tests/defuse.mjs` sau khi đổi bố cục để kiểm tra các đường nhìn, va chạm và lối di chuyển.

- Thắng 5 ván trước để thắng trận. Trong 5 giây giữa các ván, người còn sống vẫn có thể di chuyển, nhảy, bắn, nạp, đổi hoặc nhặt súng. Kết quả đã chốt và đòn đánh không gây sát thương. Súng mang sang ván mới được nạp đầy băng và đạn dự trữ.
- Mỗi ván có 30 giây chuẩn bị. Bảng dưới đồng hồ hiển thị số ván và phe của bạn đến khi rào mở. Các ván đặc biệt có tiêu đề **LAST ROUND BEFORE SWITCH**, **MATCH POINT** hoặc **SUDDEN DEATH**. Bạn sẽ nghe ba tiếng báo khi còn 3, 2 và 1 giây trước lúc rào mở. Nhấn **B** để mua đồ, đồng hồ vẫn chạy khi mở cửa hàng. Đội công có thể nhặt bom tại khu xuất phát. Rào đội thủ nằm trước mép site A và B khoảng 2 m về phía đường dài. Khi rào còn đóng, bạn có thể đặt Bẫy Ảnh của Scout, Robot Báo Động và Máy Quay Trộm của Miro, Bức Tường Vô Định của Suture, hai máy xịt của Amoré và Dò Âm (E) của Coda trong phần sân đội mình. Cảm biến Dò Âm cần 1,25 giây để khởi động sau khi bám vào bề mặt. Các thiết bị đã đặt không tự hết hạn khi chờ kích hoạt. Dò Âm chỉ bắt đầu nghe sau khi rào mở và tiếp tục cho đến khi bị phá, Coda bị hạ hoặc ván đấu kết thúc. Ngắm vào thiết bị trong 8 m và nhấn **F** để thu hồi. Rào chặn lối ra, ẩn đối phương và tự biến mất khi hết giờ mua.
- Trong Đặt Bom thường, ván 1 và 5 là ván súng lục. Mỗi người bắt đầu với 800$ và 3 điểm chiêu cuối. Vào ván 2 và 6, mỗi người đội thắng ván trước nhận thêm 3.000$, đội thua nhận thêm 2.400$. Vào ván 3, 4, 7 và 8, mỗi người ở cả hai đội nhận thêm 4.250$. Các khoản cộng thêm được giữ cùng tiền dư và thưởng hạ địch.
- Đặt bom thành công, mỗi người bên công nhận thêm 300$ đầu ván sau. Gỡ bom thành công, mỗi người bên thủ cũng nhận thêm 300$. Thưởng tính cả người đã bị hạ. Không cộng thưởng vào ván đổi phe hoặc Sudden Death.
- Đầu ván 4, cả hai đội nghe “Last round before the switch!”. Đầu ván 5, “Switching side!” báo hiệu hai đội đổi vai trò tấn công và phòng thủ. Hai đội giữ tỉ số và K/D/A. Mọi người bỏ súng cũ và bắt đầu lượt mua đồ với 800$, 0 giáp, USP-Silencer đầy đạn và dao. Nếu tỉ số là 4–0, thông báo “Match point!” phát sau thông báo đổi phe.
- Khi một đội có 4 điểm, ván kế tiếp bắt đầu với thông báo “Match point!”. Khi hai đội hòa 4–4, bạn sẽ nghe “Sudden Death!”. Mỗi người bắt đầu ván quyết định với đúng 5.000$ và 5 điểm chiêu cuối trước khi mua đồ, bất kể tiền dư và thưởng của ván trước.
- Đội đỏ có 1 phút 30 giây sau khi rào mở để đặt bom. Người đầu tiên bên đỏ chạy qua bom ở khu xuất phát sẽ nhặt vào ô **4**. Nhấn **4** để cầm, **G** để thả về phía trước cho đồng đội. Khi đang đặt bom, **G** sẽ hủy đặt và thả bom. Bom cũng rơi khi người cầm bị hạ. Giữ **4** trong ô A hoặc B đủ 4 giây để đặt. Nhân vật tự ngồi xuống và bấm phím kích hoạt. Thả phím sớm sẽ hủy thao tác. Sau đó bảo vệ bom trong 40 giây.
- Khi bom được đặt, hai đội nghe “Bomb has been planted!”. Ban đầu bom kêu mỗi giây. Từ mốc 20, 10 và 5 giây còn lại, khoảng cách giữa các tiếng tít lần lượt là 0,5 giây, 0,25 giây và 0,125 giây.
- Cả hai đội thấy và nghe [“Bomb Defused”](assets/sounds/bomb-defused.mp3) khi gỡ bom thành công hoặc [“Bomb Detonated”](assets/sounds/bomb-detonated.mp3) khi bom nổ.
- Đội xanh xuất phát gần hai điểm hơn. Đứng cách bom tối đa 1,7 m và giữ **4** trong 7 giây. Nhân vật tự ngồi khi gỡ. Khi bắt đầu gỡ, bom phát một tiếng báo. Nếu ngắt giữa chừng sau mốc 3,5 giây, bạn hoặc đồng đội có thể gỡ tiếp từ mốc đó và nghe tiếng báo cao hơn hai bán âm.
- Hạ hết đội kia để thắng. Nếu đã đặt bom, đội xanh vẫn cần gỡ trước khi bom nổ.
- Trong [chế độ tập một mình](./defuse.html#solo), bạn tự chuyển sang đội xanh sau khi đặt bom. Thả rồi giữ **4** lần nữa để tập gỡ.

### Thông báo trong ván

Trong Đặt Bom 5v5, khi đội mình chỉ còn một người, hệ thống hiện và đọc **LAST PLAYER STANDING!**. Khi đội địch chỉ còn một người, bạn sẽ thấy và nghe **LAST ENEMY STANDING!**. Mỗi thông báo phát tối đa một lần mỗi ván, kể cả khi bạn đang xem đồng đội. Nếu người cuối cùng bị hạ hoặc ván đấu đã kết thúc, hệ thống bỏ qua thông báo đang chờ.

Mỗi lần người đang cầm bom bị hạ, cả hai đội thấy và nghe **BOMB CARRIER KILLED!**. Thông báo có thể phát lại nếu người nhặt bom tiếp theo cũng bị hạ. Tự thả bom hoặc bị hạ sau khi đã đặt bom không kích hoạt thông báo này.

### Thông báo thành tích

Trong Đặt Bom 5v5, tên thành tích và giọng đọc chỉ xuất hiện khi ván đấu đã có kết quả. Nếu đội thủ hạ hết đội công sau khi bom đã đặt, thông báo sẽ chờ đến khi gỡ xong hoặc bom nổ. Người hạ cả năm đối thủ nhận **ACE!**. Ví dụ, nếu một người phòng thủ hạ cả năm địch khi bom đang chạy, gỡ thành công sẽ kết thúc ván. Hệ thống đọc “ACE!” xong thì đồng đội mới nghe câu đáp của đặc vụ đó. Đội thắng với đủ năm người còn sống nhận **FLAWLESS!** nếu chưa có ACE. Khi mỗi thành viên hạ đúng một đối thủ, **TEAM ACE!** sẽ phát trừ khi đội đã đạt FLAWLESS.

**CLUTCH!** dành cho người cuối cùng của đội thắng nếu lúc chỉ còn một mình họ phải đối đầu với ít nhất hai đối thủ. Thắng bằng cách gỡ bom, để bom nổ hoặc phòng thủ đến hết giờ cũng được tính. Nếu người đó đạt ACE, hệ thống chỉ công bố ACE thay cho Clutch.

**THRIFTY!** không áp dụng ở hai ván súng lục (ván 1 và ván 5 ngay sau khi đổi phe). Ở các ván khác, thông báo phát sau thành tích chính nếu đội thắng không mang súng slot 1 từ ván trước, không mua súng slot 1 trong ván và đội thua có ít nhất một người mua súng slot 1. Vứt hay mất súng không xoá điều kiện này. Nhặt súng trong ván và tổng tiền đã tiêu không ảnh hưởng đến THRIFTY.

## Độ giật và tản đạn

Trên mọi bản đồ, mỗi viên đạn đi theo một tia từ camera. Khi đứng yên và tâm đã hồi, viên đầu đi đúng tâm, trừ M700 không bật ống ngắm. Bắn liên tiếp làm camera ngẩng lên, lệch ngang và tăng độ tản. AK-47 giật mạnh nhất, tiếp đến MP5 và B.M93R rồi ACR. B.M93R có độ tỏa đạn ngang MP5. ACR có giảm thanh và tiếng bắn riêng. M1A ổn định khi nhấn từng phát. Desert Eagle cần 0,54 giây để hồi hẳn. M700 bắn không ngắm có góc tản tối đa 4,5° ngay cả khi đứng yên.

Trong TDM và Đặt Bom, đạn chạm trực tiếp vào hình thể của từng đặc vụ theo tư thế hiện tại. Đầu, thân và chân nhận sát thương riêng. Vai, tay và bàn tay tính vào thân. Đạn có thể đi qua khe giữa hai chân hoặc sát mép vai mà không gây sát thương. Súng đang cầm không thuộc vùng trúng đạn.

Các thông số trong `src/weapons/recoil.js` dùng độ và giây. Độ tản là góc lệch tối đa của tia đạn khỏi tâm ngắm. Khi di chuyển, góc này tăng theo tốc độ thực tế sau khi tính va chạm. Giữ Shift để đi chậm sẽ ít tản hơn chạy. Bot vẫn dùng xác suất trúng theo khoảng cách.

## Âm thanh và cách bot phản ứng

- Tiếng súng thường, chạy, bật nhảy, tiếp đất, tiếng bom và âm thanh từ đám khói có bán kính **23 m**. USP-Silencer và Remington ACR có giảm thanh nên chỉ nghe được trong **20 m**. Âm nhỏ dần theo khoảng cách và nghe nhỏ hơn sau vật cản. Giọng thông báo trận đấu phát toàn bản đồ.
- Giữ **Shift** để đi bộ hoặc **Ctrl** để ngồi và di chuyển không gây tiếng bước chân. Nếu nhảy, bạn vẫn phát ra tiếng lúc bật lên và tiếp đất.
- Bot nghe theo cùng bán kính dù bạn tắt loa. Chúng ước lượng hướng di chuyển từ các tiếng động liên tiếp, đi chậm khi áp sát và chỉ bắn khi nhìn thấy đối thủ. Sau vài giây mất dấu, bot quay về nhiệm vụ.
- Bot ưu tiên súng chính ngay cả khi áp sát. Nếu bắn hết băng giữa giao tranh và súng phụ còn đạn, bot chuyển ngay sang súng phụ. Bot chỉ dùng dao khi không còn viên nào ở cả hai súng, kể cả đạn dự trữ.
- Bot tìm chỗ nấp gần nhất có đường lùi thông thoáng, che được đầu và hai vai trước hướng địch vừa lộ diện. Khi khuất tầm bắn, bot nạp súng chính và quay lại chiến đấu. Nếu chỉ có một khẩu và hết đạn trong băng, bot vừa rút lui vừa nạp. Bot đang chạy đua với thời gian để đặt hoặc gỡ bom sẽ ưu tiên nhiệm vụ.
- Bot bắn loạt ngắn khi ở xa và cân nhắc tiền của cả đội trước khi mua. Chúng ưu tiên giữ tiền cho ván sau khi thiếu trang bị, trừ ván chót trước khi đổi bên hoặc khi một đội chỉ còn cách chiến thắng một điểm.

## Vết đạn, vết dao và âm thanh

AK-47 để lại lỗ lớn có mép sứt, USP có vết nhỏ hơn. Khi đứng sát tường hoặc cúi nhìn sàn, chém nhẹ tạo vết xước theo đường mũi dao, đâm mạnh tạo vết ngắn. Mỗi sân giữ tối đa 96 vết gần nhất và xóa khi bắt đầu lượt mới.

Nhấn **Esc** để chỉnh âm lượng. Các chế độ dùng chung mức âm lượng. Hiệu ứng được tổng hợp trong trình duyệt. Giọng thông báo dùng bản thu tổng hợp bằng Piper (en_US-lessac-medium) trong `assets/sounds/planted.mp3`. Tiếng tháo băng, lắp băng và kéo khóa nòng đi theo hoạt ảnh. Tiếng bot thay đổi theo hướng và khoảng cách. Trong Đặt Bom, vứt súng về phía tường để nghe hai tiếng va vào tường rồi chạm đất.

## Sinh tử đội trên web

Vào [DOCK](./deathmatch.html) để đấu 3v3 với năm bot. Mỗi phase kết thúc ngay khi một đội hạ đủ **20 mạng**. Sau **5 giây**, hai đội về nhà, đổi trang bị và bắt đầu phase kế tiếp từ 0–0. Đội có **tổng số mạng cao hơn sau ba phase** thắng trận. Nếu tổng bằng nhau thì hòa.

| Phase | Chọn một súng | Giáp miễn phí |
| --- | --- | --- |
| 1 | USP-Silencer, P228, Desert Eagle, B.M93R | Không giáp |
| 2 | MP5, M1A, M700 | Nhẹ, 25 điểm |
| 3 | AK-47, Remington ACR | Nặng, 50 điểm |

Hai nhà kho ở hai đầu cảng đều có ba cửa. Rào chắn đạn cả hai chiều. Rời nhà rồi, bạn chỉ trở lại khi hồi sinh hoặc bắt đầu phase mới. Bạn hồi sinh sau 2,5 giây với 100 máu, giáp của phase và đầy lượt Q, C, E. Ra khỏi nhà để dùng kỹ năng. Mỗi lượt đã dùng hồi độc lập sau **20 giây**. Điểm **X** tích lũy xuyên suốt trận đến khi dùng chiêu cuối.

TDM trên DOCK không dùng tiền. Tất cả súng có đạn dự trữ vô hạn và cần nạp lại khi hết băng. Khi hồi sinh, nhấp vào thẻ súng hoặc nhấn phím số tương ứng. Nhấn **B** để chọn lại khi ở trong nhà. Mỗi người mang một súng và dao.

- **1** chọn súng chính (SMG, Rifle, Sniper Rifle), **2** chọn Pistol, **3** rút dao. **R** thay băng ở cả ba sân. Nạp đạn chỉ lấy đủ số viên còn thiếu từ đạn dự trữ. Khi băng rỗng, nhân vật tự nạp nếu còn đạn.
- Nhấn chuột trái từng phát với USP-Silencer, P228, Desert Eagle, M1A và M700. M700 tự kéo khóa nòng sau mỗi phát. Giữ chuột phải để ngắm. B.M93R, MP5, Remington ACR và AK-47 bắn liên thanh khi giữ chuột trái.
- Trong **Trường Tập Bắn**, nhấn **B** để dùng thử miễn phí cả tám khẩu. Chọn lại súng đang dùng để nạp đầy.
- Trong **Đặt Bom**, nhấn **B** ở giai đoạn mua đồ để mở cửa hàng. Nhấp một lần vào thẻ để xem chỉ số rồi nhấn Mua, hoặc nhấp đúp để mua nhanh.
- Trong **Đặt Bom**, **G** vứt súng đang cầm. Ngắm vào súng dưới đất trong phạm vi 3,25 m rồi nhấn **F** để nhặt và đổi khẩu cùng ô. Chạy qua súng tự nhặt khi ô đó trống. Súng rơi giữ số viên trong băng và đạn dự trữ, kể cả khi băng rỗng.
- **Esc** tạm dừng và chỉnh độ nhạy chuột hoặc âm lượng. Trình duyệt lưu mức đã chọn cho cả hai chế độ.
- Với dao, nhấn chuột trái để chém nhẹ, chuột phải để đâm mạnh. Mỗi lần nhấn thực hiện một đòn. Phải hướng về mục tiêu khi đòn chạm.
- TDM và Đặt Bom dùng góc nhìn thứ nhất. Khi bị hạ trong Đặt Bom, nhấn chuột trái hoặc phải để chuyển giữa các đồng đội còn sống.
- Phần cơ thể đồng đội khuất sau tường hiện bóng xanh. Thiết bị địch đã phát hiện có viền và sắc đỏ trên phần nhìn thấy được.
- Có thể dùng các phím mũi tên để ngắm nếu trình duyệt chặn khóa chuột.

| Đòn dao | Sát thương | Thời điểm chạm | Thời gian giữa hai đòn | Tầm tối đa |
| --- | ---: | ---: | ---: | ---: |
| Chém nhẹ | 35 | 0,14 s | 0,45 s | 1,78 m |
| Đâm mạnh | 80 | 0,30 s | 0,90 s | 2,03 m |

## Cửa hàng và thưởng ván đấu trong Đặt Bom

Bạn bắt đầu với 800$, USP miễn phí và dao. Khi bị hạ, người chơi mất giáp và đánh rơi các súng đang có. Giáp mới thay giáp cũ và hấp thụ 66% sát thương cho tới khi hết điểm giáp. Giáp nhẹ giá 450$ có 25 điểm, giáp nặng giá 1.000$ có 50 điểm.

Nếu sống sót, bạn giữ đúng số điểm giáp còn lại qua ván sau, trừ khi đổi phe. Giáp nhẹ còn đủ 25/25 nâng lên giáp nặng chỉ cần bù 550$. Đổi giáp nặng vừa mua về giáp nhẹ trong cùng ván được hoàn 550$. Giáp đã mất dù chỉ một điểm vẫn dùng được, nhưng mua lại hoặc đổi sang loại khác sẽ tính đủ giá. Giáp nặng còn 25/50 vẫn là giáp đã mất điểm.

| Nhóm | Súng | Giá | Băng / Dự trữ | Đầu | Thân | Chân | Phát/giây |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pistol | USP-Silencer | 0$ | 12 / 36 | 67 | 26 | 22 | 6,75 |
| Pistol | P228 | 400$ | 8 / 24 | 87 | 32 | 25 | 5,25 |
| Pistol | B.M93R (dưới 15 m / từ 15 m) | 450$ | 15 / 30 | 62 / 52 | 24 / 18 | 19 / 15 | 11,75 |
| Pistol | Desert Eagle | 600$ | 7 / 21 | 126 | 45 | 34 | 4 |
| SMG | MP5 | 1.600$ | 30 / 60 | 67 | 22 | 18 | 13 |
| Rifle | M1A | 2.200$ | 12 / 24 | 195 | 55 | 37 | 6,5 |
| Rifle | Remington ACR | 2.900$ | 30 / 60 | 140 | 35 | 28 | 11 |
| Rifle | AK-47 | 2.900$ | 25 / 50 | 160 | 40 | 33 | 9,25 |
| Sniper Rifle | M700 | 900$ | 5 / 10 | 185 | 101 | 48 | 1,5 |

Mỗi người nhận 200$ cho mạng đầu tiên trong round và 50$ cho từng mạng tiếp theo. Trong Xếp hạng, thắng nhận 2.900$ và xóa chuỗi thua. Thua lần đầu nhận 1.900$, lần hai liên tiếp nhận 2.500$, từ lần ba nhận 2.900$. Hòa giữ chuỗi và không có thưởng kết quả. Ván tiếp theo tự bắt đầu. Chơi trận mới sẽ đưa hai đội về 0–0 và mỗi người về 800$. Tải lại trang bắt đầu phiên mới.

## Hiệu ứng skin theo góc nhìn

Tia lửa đầu nòng, vệt đạn, VFX và âm thanh riêng của skin chỉ hoạt động khi nhìn qua tay nhân vật ở góc thứ nhất. Phím **Y** để Inspect cũng chỉ dùng ở góc này. Ở góc thứ ba, người xem thấy ngoại hình skin và động tác cầm vũ khí, với hiệu ứng và âm thanh mặc định của từng vũ khí.

Khi thêm skin, chỉ gắn hiệu ứng động vào mẫu tay có `SupportHand`. Kiểm tra cả phòng xem, bot, súng rơi và lúc đổi súng. Giữ nguyên tầm nghe, đường đạn và thời gian thao tác của vũ khí gốc.

Trong Cửa hàng → Collection, Featured Bundle Gilded Spring gồm ACR | Firecracker, USP.S | Cherry Blossom và War Fan | Festival Dance. Giá lẻ mỗi món là 5.500 xu. Từ 18:35:58 ngày 30/12/2026 đến hết 23:59 ngày 31/01/2027 (GMT+7), giá bộ là 11.000 xu hoặc 5.500 xu nếu đã sở hữu một món. Mua trọn bộ sẽ trang bị cả ba món. Mua lẻ hai món bất kỳ sẽ tự nhận món còn lại vào kho. Worker tính giá và cấp quà trong cùng giao dịch. Hết hạn, bộ trở về ô Collection thường và cả ba món chỉ bán lẻ.

Ở bộ Gilded Spring, cánh hoa của Cherry Blossom và dải năng lượng đỏ vàng của Firecracker chạy dọc thân súng về phía đầu nòng khi rút súng, thay băng và Inspect. Gắn hiệu ứng vào `uspBody` hoặc `acrBody` để đường đi xoay theo súng. Khi Inspect, dùng thời gian của tư thế xem súng trong `rewindInspect` và tắt hiệu ứng khi khôi phục tư thế. Tia lửa đầu nòng của Firecracker chỉ phát khi bắn.

## Dùng lại bản đồ và mẫu Scout

Mở [Phòng trưng bày](./scout.html) từ **Đặc vụ → Xem mô hình 3D**. Chọn chân dung để đổi đặc vụ, bấm vào tranh lớn để xem trọn ảnh. Trong **Động tác**, chọn kỹ năng bằng Q, C, E hoặc X và chuyển giữa **Cầm** và **Sử dụng**. Kỹ năng tức thì phát ngay khi chọn. Có thể xem toàn thân hoặc góc nhìn thứ nhất, đổi vũ khí bằng 1, 2, 3, xem di chuyển và phản ứng trúng đạn, tạm dừng hoặc phát chậm. Khi xem toàn thân, kéo để xoay, cuộn để thu phóng, bật viền đối thủ và khung xương. Nút **Tải rig** lưu GLB gốc theo góc nhìn. Trang phục và phụ kiện được ghép vào rig khi hiển thị.

Trong [Thoại](./scout.html?hero=Suture#voices), chọn số cạnh mỗi tình huống để nghe từng bản thu hoặc bật **Phát liên tiếp**. Danh sách lấy từ cùng nguồn với trận đấu, có cả lời khóa đặc vụ, hai phiên bản chiêu cuối, lời mở bản đồ, tương tác theo đội hình và thoại hạ đối thủ cùng đặc vụ. Chuyển đặc vụ hoặc quay lại Động tác sẽ dừng âm thanh.

- Đặc vụ giữ trang phục gốc ở cả hai phe. Đối thủ đang sống có viền đỏ với ánh sáng nhẹ ở phần nhìn thấy được. Khi xem đồng đội, góc nhìn của đồng đội quyết định ai là đối thủ.
- `assets/models/Miro.glb` có 78 xương gốc và 6 xương điều khiển áo choàng trong 46 hoạt ảnh. Váy đi theo hông và đùi. Hai vạt áo có chuyển động riêng, tách khỏi xương bàn tay và các ngón. Trong lúc xem camera E, Miro áp ngón trỏ và ngón giữa tay trái lên tai, tay phải cầm điện thoại.
- `assets/models/Dune.glb` giữ 78 xương gốc, thêm 6 xương cho hai bên áo choàng và chứa 46 hoạt ảnh. Xem [quy trình kiểm tra trang phục](docs/agent-design.md#kiểm-tra-trang-phục-khi-đổi-khung-xương).
- `assets/models/Bastion.glb` dùng 78 xương riêng và 46 hoạt ảnh. Giáp Hợp Kim giữ vũ khí trên tay. Kiên Cố dùng hộp dựng tường. Hạ Khói và Vùng Chiến Tranh có động tác chạm đồng hồ trái bằng ngón trỏ phải.
- `assets/models/Suture.glb` dùng 78 xương riêng và 46 hoạt ảnh. Khi dùng Sợi Dây Thực Tại, tay trái giữ cuộn dây còn tay phải kéo sợi. Kén Không Gian dùng tư thế hai tay ôm lõi với vị trí riêng cho góc nhìn thứ nhất.
- `assets/models/Myth.glb` dùng 78 xương riêng và 47 hoạt ảnh. Phi Bộ có bản đầy đủ `E_SkyStep` để xem trong GLB và bản `E_InPlace` để game tính độ cao và thời điểm chạm đất. Myth cất súng khi búng tay phải với Q (0,45 giây), quạt hai tay úp xuống với E (0,5 giây) và vươn tay phải để găng tay ghép dần với X (0,75 giây). Phi Bộ vẫn bật lên sau 0,33 giây.
- `assets/models/Speare.glb` dùng 78 xương riêng và 46 hoạt ảnh. Cầu Choáng, Nhiễu Loạn và chiêu cuối có chuyển động cầm riêng. Tụ Hành dùng cùng thời gian lướt ở hai góc nhìn và cất vũ khí cho tới khi dừng.
- `assets/models/Amore.glb` giữ 79 xương gốc, thêm 6 xương điều khiển hai tà áo và 46 hoạt ảnh. Q kích hoạt tức thì. Động tác xịt nước hoa nhường ưu tiên cho súng và bom.
- `assets/models/Coda.glb` có 78 xương và 46 hoạt ảnh, gồm 39 chuyển động chính và 7 chuyển động bổ sung cho MP5, ACR, M700 và bom. `src/agents/native-rig.js` đồng bộ rig này với vũ khí và thiết bị của trận đấu. Góc nhìn thứ nhất dùng tay chuyên dụng với chuyển động theo bước chân Coda.
- Mỗi đặc vụ dùng model riêng với trang phục và khung xương tích hợp. Khi vào trận, game chỉ tải model của những đặc vụ đã chọn. `src/agents/uniforms.js` gắn găng và phụ kiện vào tay.
- `assets/models/Arsenal.glb` chứa sáu mẫu súng bổ sung. `src/weapons/bm93r.js` dựng B.M93R trên khung tay cầm P228. `src/weapons/armory-models.js` gắn các chi tiết vào cụm vũ khí, băng đạn và thanh trượt trên rig có sẵn ở cả hai góc nhìn. Các mẫu dùng chung hoạt ảnh cơ bản theo ô trang bị.
- `assets/models/Scout.glb` là model Scout trong trận và phòng xem nhân vật. 78 xương điều khiển 46 hoạt ảnh, gồm Túi Mù, Drone Do Thám, Bẫy Ảnh và súng Laser Bộc Phá.
- `assets/models/WeaponDriver.glb` là bộ điều khiển vũ khí dùng chung (`WeaponDriver`), có 61 xương, gồm thân, đầu, vai, cánh tay, cổ tay, ngón tay, hông, chân, bàn chân và mũi chân. Trục Y hướng lên, nhân vật nhìn về −Z. Xương gốc là `Root`. Cụm vũ khí gắn vào `Chest` qua `WeaponMount`.
- Mở [Trúng đạn](./scout.html#impact) để xem ở tốc độ thường hoặc chậm 4 lần. Các đoạn `HitHead`, `HitBody`, `HitLegL`, `HitLegR` tác động lên tư thế hiện tại trong 0,42 giây. Hiệu ứng tia trắng được dựng trong `src/core/reactions.js`.
- `DeathFront`, `DeathBack`, `DeathLeft`, `DeathRight` đặt tên theo hướng đạn đến so với hướng nhìn của Scout. Ví dụ, `DeathFront` là trúng đạn từ phía trước và ngã ngửa. Mỗi đoạn dài 1,23 giây, giữ tư thế cuối cho đến khi hồi sinh.
- `Hold` tạo chuyển động thở, `Walk` điều khiển hông và chân. Có thể phát hai lớp này cùng chuyển động tay. Tư thế mặc định cầm USP. Phát `KnifeHold` lặp lại khi cầm dao.
- Hai góc nhìn dùng chung tên và thời lượng hoạt ảnh vũ khí. AK-47 có `AKHold`, `AKDraw`, `AKFire`, `AKReload`. USP có `Draw`, `Fire`, `Reload`. Dao có `KnifeDraw`, `KnifeHold`, `Slash`, `Stab`. Giữ cả cây đối tượng khi nhập để chuyển động tay, vũ khí và băng đạn khớp nhau.
- `assets/models/Port.glb` có dữ liệu va chạm trên nút `Port`. Trong `extras`, mỗi phần tử `walls` gồm tọa độ tâm X, Z, chiều rộng, chiều sâu và chiều cao tính bằng mét. `bounds` chứa nửa kích thước sân. `spawns` chứa ba điểm xuất phát. Xoay 180° quanh tâm để có vị trí đội đối diện. `baseLine` là khoảng cách từ tâm sân đến rào hai nhà. `patrol` chứa các điểm tuần tra của bot. Dựng lại sân bằng `python tools/build_port.py` với NumPy và Pillow.
- Chạy `node --test tests/*.mjs` với Node.js 24 để kiểm tra các sân, luật ván đấu, âm thanh, độ giật, khung xương và hoạt ảnh.
- Phông chữ Be Vietnam được lưu cùng giấy phép SIL OFL trong `vendor/be-vietnam/`.

## Dự án Godot

Bản Godot hiện chỉ có Trường Tập Bắn. Mở `godot/project.godot` bằng Godot 4.7 rồi nhấn F5 để chạy bản mẫu Godot. Nhấn R trong lúc chơi để nạp đạn hoặc sau khi kết thúc để chơi lại.

## Mẫu tay và chuyển động

Mọi lần dựng, sửa và rig model đều dùng [quy trình Bob, OpenCV và Blender](docs/model-cv.md). Giữ mã nguồn để có thể dựng lại và kiểm tra chính tệp xuất trước khi bàn giao.

Mở [trang xem tay](./hands.html) qua máy chủ web để thử từng ngón, cổ tay và khung xương. Chọn **Xem tay cầm USP** để phát từng động tác ở tốc độ thực hoặc chậm 4 lần.

- `assets/models/Hands-Base.glb` chứa hai tay mở, mỗi bên có 21 xương đã gắn trọng số. Dùng mẫu này để thiết kế tay mới.
- `assets/models/Hands.glb` chứa rig góc nhìn thứ nhất với USP, dao và các hoạt ảnh tương ứng.
- Hai mẫu dùng cùng tên xương và có tư thế gốc khác nhau. Khi đổi mẫu, căn lại tư thế cầm trước khi chuyển hoạt ảnh.

## Shortfuse ID

Đăng nhập email hoặc Google, đồng bộ hồ sơ bằng Firebase Authentication và Cloudflare Workers + D1. Game yêu cầu đăng nhập trước khi vào sảnh hoặc mở bản đồ. Xem [hướng dẫn kết nối và kiểm tra](docs/online.md). Chạy `npm run cloud:package` để tạo gói cài đặt trong `dist-cloud/`.
