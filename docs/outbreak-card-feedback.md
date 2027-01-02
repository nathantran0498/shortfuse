# OUTBREAK · Hiệu ứng và âm thanh cho 66 thẻ

Đối chiếu 66 mã thẻ trên 12 đặc vụ qua danh sách thẻ, mô tả, logic kích hoạt, HUD, hiệu ứng chiến đấu và âm thanh. Các biến thể theo kỹ năng dùng chung một dòng. Đã kiểm tra bằng mô phỏng và cảnh dựng trong DOCK 07. Cần chơi thử trong trận có đủ tổ đội để đánh giá âm lượng và độ sáng khi nhiều thẻ cùng kích hoạt.

## Đã triển khai cho 17 thẻ ưu tiên cao

- **Vùng tác dụng.** Bẫy nhiệt và Trạm tiếp sức có viền mờ dần theo thời gian. Hầm trú và Điểm tựa dùng chung một đường biên nhưng hết hạn riêng. Tuyến lửa lóe lên khi dựng tường. Rào thứ hai hiện lưới sau khi tường mất.
- **Thời điểm kích hoạt.** Sức hút có vệt hướng tâm. Dội âm báo trước một giây trên mục tiêu đầu tiên. Chốt nổ và Mồi nổ phát xung tại tâm nổ. Đứt đội hình đánh dấu mục tiêu chậm. Kích sóng chớp điện trên tối đa bốn mục tiêu mất máu.
- **Nhắm bắn và hỗ trợ.** Phản công, Rạn giáp và Bắn tập trung dùng một nhãn cho mỗi mục tiêu, ưu tiên hiệu ứng sắp hết hạn. Cấp cứu hiện thời gian cứu nhanh. Sát cánh đánh dấu đồng đội gần và nối hai người khi nhận khiên.
- **Khi nhiều thẻ cùng kích hoạt.** Các vụ nổ cách nhau dưới 0,85 m và 0,2 giây dùng chung vòng lớn nhất. Khi có từ bốn vùng hoặc xung trong 18 m, viền giảm sáng, số hạt giảm và lớp họa tiết phủ sàn được lược bớt. Xoáy của Sức hút vẫn giữ hướng kéo. Mỗi khung hình hiện tối đa sáu vùng, bốn xung, tám hiệu ứng ngắn trên mục tiêu và bốn nhãn thẻ gần tâm ngắm. Âm thanh thẻ cách nhau ít nhất 160 ms, cùng âm cách nhau ít nhất 380 ms. Âm bị bỏ qua không phát bù.

## Hiện trạng và điểm cần kiểm tra

- **Đã sửa trong bản này.** Sóng đáp phát vòng xung xanh và tiếng va trầm ở đích. Mọi lần gây sát thương riêng qua thẻ có tia trúng đòn trên mục tiêu và phản ứng cơ thể có giới hạn tần suất. Người sở hữu thấy chữ THẺ bên số sát thương. Sát thương cộng vào viên đạn vẫn dùng phản hồi của súng.
- **Đã có sẵn.** Nổ Phụ có hiệu ứng nổ ngắn. HUD có số lá chắn, trạng thái drone và hồi máu của drone. Các thẻ đánh dấu dùng chung cơ chế lộ diện. Phần lớn thẻ thay đổi chỉ số chưa có dấu riêng cho biết lúc bắt đầu, kết thúc hoặc số lần còn lại.
- **Cọc mốc và Bám dấu.** Mô tả hứa hiện vị trí ngay cả khi ngụy trang. Hiện HUD và radar đều loại Stalker và Alpha khi chưa có UV. Đề xuất thống nhất mô tả với luật UV, hoặc chỉ hiện vị trí bằng biểu tượng kèm chữ “Miễn sát thương” nếu muốn giữ khả năng trinh sát.
- **Dội âm.** Chỉ zombie thường nhận hiệu ứng làm chậm từ xung này. Trùm vẫn nhận sát thương.

## Chi tiết từng thẻ

Mã theo thư viện trong game, bắt đầu từ 0. **Cao** là hiệu ứng có thể thay đổi ngay quyết định di chuyển, nhắm bắn hoặc hỗ trợ đội. **Vừa** là dấu hiệu giúp tận dụng hiệu ứng có thời hạn. **Thấp** là điều chỉnh nhỏ hoặc đã có phản hồi đủ dùng. Các dòng **Cao** và **Đã sửa** mô tả bản đã triển khai. Các dòng còn lại ghi nhận hiện trạng và đề xuất bổ sung.

| Mã | Thẻ | Ưu tiên | Hình ảnh hoặc HUD | Âm thanh |
|---:|---|---|---|---|
| 0 | Nổ Phụ | Vừa | Thêm vòng thứ hai 3,75 m để phân biệt với vụ nổ gốc | Một tiếng trầm ngắn nối đuôi tiếng nổ |
| 1 | Bẫy nhiệt | Cao | Giữ viền than hồng 2,5 m suốt 3 giây, sáng lên theo từng lần gây sát thương | Lửa bén một lần, tiếng cháy nhỏ dần |
| 2 | Sức hút | Cao | Vệt hút hướng tâm trong 0,35 giây chờ, chớp khi kéo trong 4 m | Tiếng hút khép lại lúc kéo |
| 3 | Ném chuẩn | Thấp | Chớp −5 giây trên chiêu vừa dùng nếu đủ 3 mục tiêu | Không cần |
| 4 | Vững tay | Vừa | Dấu ổn định sát tâm ngắm trong 4 giây sau khi đến nơi | Không cần |
| 5 | Tiếp đạn | Vừa | Hiện số viên thực nhận cạnh băng đạn | Tiếng gài nhẹ nếu có thêm đạn |
| 6 | Sóng đáp | Đã sửa | Vòng xanh 3 m, vệt sáng nhô lên và tia trúng trên từng zombie chịu đòn | Một tiếng xung tại đích dù không trúng ai |
| 7 | Rút lui an toàn | Vừa | Thêm vòng 4 giây quanh số lá chắn 30 hoặc 45 HP của người được di chuyển | Một tiếng bật khiên ở người nhận |
| 8 | Đòn bồi | Vừa | Một chấm trên mục tiêu trong 3 giây, tắt khi dùng viên được cộng sát thương | Không cần |
| 9 | Hụt đà | Vừa | Dấu chậm ở chân khi khống chế hết, giữ 2,5 giây | Không cần |
| 10 | Phản công | Cao | Biểu tượng đòn bị ngắt và +12% cho cả đội trong 4 giây | Một tiếng ngắt đòn thành công |
| 11 | Cắt nhịp | Vừa | Biểu tượng móng vuốt gãy trong 4 giây | Không cần |
| 12 | Trọng lực | Vừa | Vệt siết trên thân theo mỗi nhịp mất máu, dừng ngay khi hết giữ chân | Không lặp theo nhịp |
| 13 | Đứt đội hình | Cao | Vòng 3 m từ nạn nhân đầu tiên, dấu chậm trên các mục tiêu lân cận | Một tiếng xung thấp |
| 14 | Bắn tập trung | Cao | Bộ đếm 5/5 cạnh máu mục tiêu, giảm theo số phát trúng của đội trong 3 giây | Tiếng khóa mục tiêu một lần |
| 15 | Cọc mốc | Vừa | Ghim 4 giây trên mục tiêu rời vùng, xử lý ngoại lệ UV như trên | Không cần |
| 16 | Khói ăn mòn | Vừa | Vệt ăn mòn bám mục tiêu 4 giây kể cả khi ra khỏi khói | Tiếng xèo nhẹ khi kích hoạt, giới hạn theo vùng |
| 17 | Dấu xuyên màn | Thấp | Giữ viền lộ diện 3 giây, báo vật cản khi bão chặn đạn | Không cần |
| 18 | Cửa thoát | Vừa | Mũi tên tăng tốc 3 giây cho người vừa đi qua | Tiếng lướt nhỏ phía người nhận |
| 19 | Đón đầu | Vừa | Dấu chậm ở chân trong 2 giây sau khi ra khỏi màn | Không cần |
| 20 | Điểm yếu | Vừa | Ba vạch cạnh dấu đầu hoặc lõi, giảm khi bắn trúng đúng vùng | Giữ âm trúng đòn hiện có |
| 21 | Lan tín hiệu | Vừa | Nối nhanh từ mục tiêu đầu đến tối đa 3 vị trí mới lộ | Một tiếng quét |
| 22 | Thưởng săn | Thấp | Hiện −2 giây trên chiêu được giảm hồi | Không cần |
| 23 | Bám dấu | Vừa | Dấu theo dõi xuyên vật cản, làm rõ miễn sát thương khi thiếu UV | Không cần |
| 24 | Chốt nổ | Cao | Xung 3,5 m từ điểm kích hoạt đầu tiên và tia trên mục tiêu trúng đòn | Tiếng chốt bật rồi nổ gọn |
| 25 | Đèn báo | Vừa | Quét 6 m từ điểm kích hoạt và giữ dấu lộ diện 4 giây | Một tiếng quét ngắn |
| 26 | Kíp dự phòng | Thấp | Dấu −5 giây ở chiêu, hiển thị chờ nếu thiết bị đang khóa | Không cần |
| 27 | Trạm tiếp sức | Cao | Vòng 4 m có dấu cộng và thời gian 6 giây. Đổi dấu riêng sau khi từng người nhận hồi máu | Một tiếng mở trạm, tiếng nhận hồi máu cho người được hồi |
| 28 | Bền bỉ | Vừa | Xóa dấu chậm khi giải thành công, hiện kháng chậm 5 giây | Tiếng tháo khóa nếu thực sự giải chậm |
| 29 | Dư lực | Vừa | Sáu vạch trên băng đạn trong 5 giây, chỉ trừ khi trúng | Không cần |
| 30 | San sẻ | Vừa | Đường truyền ngắn đến đồng đội được chọn, hiện khiên bên cạnh HP | Tiếng bật khiên tại người nhận |
| 31 | Hồi phục | Vừa | Dấu cộng 4 giây, hiện HP thực hồi. Myth X bắt đầu ngay khi dùng | Một tiếng hồi lúc bắt đầu |
| 32 | Hầm trú | Cao | Dải 3 m dọc tường trong 8 giây, tên thẻ trên HUD và vệt khiên khi chặn sát thương cận chiến | Tiếng khiên ngắn lúc dựng |
| 33 | Tuyến lửa | Cao | Chớp dọc toàn tuyến khi dựng, lan 2,5 m hai bên rồi tắt | Chuỗi va kim loại ngắn ở tường |
| 34 | Điểm tựa | Cao | Dùng chung biên 3 m với Hầm trú, tên thẻ trên HUD khi đứng trong vùng trong 10 giây đầu | Tiếng kim loại ngắn, dùng chung âm khi có Hầm trú |
| 35 | Rào thứ hai | Cao | Khi tường mất, giữ vệt lưới rộng 2 m đúng 4 giây, thêm dấu chậm ở chân | Tiếng bung lưới khi tường vỡ |
| 36 | Xuyên phá | Vừa | Tia trúng mạnh hơn từ mục tiêu thứ tư để phân biệt +65 với +35 | Không phát theo mục tiêu |
| 37 | Chớp thời cơ | Vừa | Dấu tăng tốc bắn 5 giây khi đủ 3 mục tiêu hoặc trúng trùm | Một tiếng lên nòng nhẹ |
| 38 | Dội âm | Cao | Vòng co trên mục tiêu đầu tiên trong 1 giây rồi bung xung 3,5 m từ vị trí đó | Tiếng tích năng và một nhịp dội |
| 39 | Rạn giáp | Cao | Dấu +8% cạnh thanh máu trong 5 giây, lóe khi bắn trúng | Tiếng nứt ngắn khi đánh dấu |
| 40 | Mồi nổ | Cao | Mồi sáng khi đã dụ thành công, nổ 3,5 m ở vị trí cuối khi biến mất | Tiếng nổ tại mồi, chỉ khi đã dụ được zombie |
| 41 | Âm vang | Vừa | Giữ bóng mờ mồi 2 giây tại nơi zombie thường còn tìm kiếm | Tiếng vọng nhỏ, tránh âm giống bước chân thật |
| 42 | Săn theo đàn | Thấp | Hiện một nhịp quét từ mồi, dùng lại dấu lộ diện trên tối đa 6 mục tiêu | Dùng chung âm quét, chỉ phát một lần |
| 43 | Đánh úp | Vừa | Năm vạch đạn thưởng trong 6 giây sau khi mồi thu hút zombie | Không cần |
| 44 | Canh lưng | Vừa | Thêm dấu khiên vào góc nhìn thiết bị sau 0,5 giây, tắt khi thoát | Tiếng bật khiên nhỏ |
| 45 | Quay lại | Vừa | Biểu tượng chạy và ổn định súng 4 giây nếu đã phát hiện mục tiêu | Tránh chồng âm thoát thiết bị |
| 46 | Chi viện | Vừa | Làm sáng chân dung đồng đội được hồi và hiện HP thực nhận | Tiếng hồi cho người nhận |
| 47 | Kích sóng | Cao | Chớp điện trên tối đa 4 mục tiêu thực sự bị trúng khi thoát điều khiển, giữ quy tắc che khuất | Một tiếng phóng điện khi có mục tiêu |
| 48 | Luân phiên | Thấp | Nháy −3 giây trên kỹ năng được giảm hồi | Không cần |
| 49 | Cấp cứu | Cao | Hiện thời gian còn để bắt đầu cứu và thời lượng 1,25 giây ngay trên lời nhắc cứu | Nhịp xác nhận ngắn khi bắt đầu cứu nhanh |
| 50 | Đạn dự phòng | Vừa | Dấu thay băng nhanh trong 6 giây, tắt sau lần nạp đầu | Dùng âm sẵn có theo tốc độ thay băng |
| 51 | Sát cánh | Cao | Dấu liên kết 3 giây trên đồng đội trong 5 m, sáng lên khi cả hai nhận khiên | Một tiếng nối khiên thành công |
| 52 | Tái vũ trang | Thấp | Nháy đồng thời trên các chiêu thật sự được giảm hồi | Không chồng lên âm chiêu cuối |
| 53 | Hào khí | Vừa | Viền khiên trên chân dung những người nhận trong 10 m, giữ 6 giây hoặc đến khi vỡ | Tiếng khiên nhẹ ở người nhận |
| 54 | Diệt trùm | Vừa | Dấu tăng sát thương 8 giây, phân biệt mức trùm và zombie thường khi ngắm | Không cần |
| 55 | Dồn hỏa lực | Vừa | Dấu tốc độ bắn và thay đạn trên HUD từng thành viên trong 6 giây | Không chồng lên âm chiêu cuối |
| 56 | Tiếp tế | Thấp | Nháy +$2.500 ở số tiền sau khi chọn | Dùng âm xác nhận chọn thẻ |
| 57 | Nâng cấp kép | Thấp | Hiện ngay tên hai nâng cấp đã nhận lấy từ kết quả chọn | Dùng âm xác nhận chọn thẻ |
| 58 | Hồi phục toàn diện | Thấp | Làm sáng thanh máu và giáp khi nhận | Dùng âm xác nhận chọn thẻ |
| 59 | Drone Khai Hoả | Thấp | Đã có đường đạn, tia trúng và trạng thái bắn | Tránh tiếng bắn lặp mỗi 0,33 giây |
| 60 | Drone Trợ Thủ | Thấp | Đã có vùng hồi, dấu cộng, số HP và đồng hồ | Có thể thêm một tiếng lúc mở vùng |
| 61 | Nâng Cấp Lựu Đạn | Thấp | Đã có viền bán kính và vụ nổ, thêm dấu nổ khi chạm đất ở ô lựu đạn | Giữ âm nổ hiện có |
| 62 | Bản Năng Sát Thủ | Vừa | Hiện HP thực hồi khi hạ bằng cận chiến | Tiếng hồi nhỏ khi có tăng HP |
| 63 | Băng Đạn Ma | Vừa | Nháy số viên thực nhận khi xác suất hồi đạn kích hoạt | Một tiếng gài nhẹ nếu có thêm đạn |
| 64 | Xả Đạn Điên Cuồng | Thấp | Hiện ký hiệu vô hạn và nhắc giảm 40% sát thương ở thông tin súng lục | Không cần |
| 65 | Ma Lực Linh Động | Vừa | Nháy −0,5 giây trên chiêu được chọn và sáng các chiêu đã hồi khi dùng chiêu cuối | Chỉ một tiếng khi có chiêu sẵn sàng trở lại |

## Dựng lại hiệu ứng

Bob 1.4 dựng năm biểu tượng từ [card-glyphs.pipe](../tools/outbreak/card-glyphs.pipe). Vết nứt gồm hai mảnh tách rời có chủ ý. OpenCV chiếu cạnh vát và tạo các họa tiết động cho lửa, xung, xoáy và tia điện. Khi có lệnh `bob` trong PATH và đã cài [các gói Python](../tools/requirements-models.txt), chạy từ thư mục gốc của dự án.

```sh
python3 tools/outbreak/card_atlas.py
node --test tests/scenario-card-feedback.mjs
```

Bản game dùng trực tiếp [ảnh ghép 20 họa tiết](../assets/textures/outbreak/card-fx.png). [Bộ vẽ](../src/modes/campaign/card-sprites.js) dùng một lần vẽ cho cả nhóm. Mỗi lần gây sát thương riêng qua thẻ tạo chớp trong 0,22 giây trên thân mục tiêu. Nếu có tia điện của Kích sóng cùng lúc, ưu tiên tia điện. Khi thêm họa tiết, giữ thứ tự trong biến `tile` khớp với thứ tự các ô trong ảnh.

## Cách kiểm tra trong trận

- Thử trượt, trúng một con và trúng cả nhóm. Hiệu ứng vùng phải xuất hiện kể cả khi đánh hụt. Tia trúng và số sát thương chỉ xuất hiện khi có sát thương thật.
- Thử ở hai phía tường, tại mép vùng và khi bot là người kích hoạt. Giữ cảnh báo đỏ hoặc cam của địch rõ hơn hiệu ứng của đồng đội.
- Đặt hai vùng cùng chỗ và kết thúc đợt giữa hiệu ứng. Kiểm tra đồng hồ tắt đúng lúc, không còn tia hoặc âm lặp sang đợt kế tiếp.

Nguồn đối chiếu chính gồm [hiệu ứng và giới hạn âm thanh](../src/modes/campaign/scenario-card-effects.js), [nhãn thẻ](../src/modes/campaign/scenario-card-status.js), [danh sách thẻ](../src/modes/campaign/scenario-cards.js), [mô tả](../src/modes/campaign/scenario-card-copy.js), [logic thẻ](../src/modes/campaign/scenario-perks.js), [HUD](../src/modes/campaign/scenario-hud.js) và [luật giao tranh](../src/modes/campaign/scenario-rules.js).
