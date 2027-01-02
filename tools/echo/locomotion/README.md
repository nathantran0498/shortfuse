# Dựng lại chuyển động ECHO

Thư mục này xử lý năm rig HELIOS đã dựng, theo quy ước của các file nguồn Shortfuse. Dùng Python với NumPy và SciPy, cùng Bob trong PATH. Đặt ECHO_ROOT vào thư mục chứa các bản gốc. Đổi ECHO_OUT sang một thư mục riêng cho mỗi lần thử.

```sh
export ECHO_ROOT=/workspace/shared/Shortfuse/ECHO
export ECHO_OUT="$ECHO_ROOT/Movement-test"
export OPENBLAS_NUM_THREADS=1
python3 -B tools/echo/locomotion/build.py
python3 -B tools/echo/locomotion/motion_test.py
```

Có thể thêm một hoặc nhiều tên sau lệnh như `Engineer Bulwark`. Mỗi thư mục `<tên>/Motion/` cần file `<tên>-Motion.glb`, riêng Trooper dùng `Trooper-STV380.glb`. Nếu đã thu gọn phòng xem, dùng `python3 "$ECHO_ROOT/Sources/model-viewers.py" Engineer/Motion/Engineer-Motion.html` để khôi phục riêng phòng Engineer. Để dựng lại phòng xem, đặt thêm `<tên>-Motion.html` gốc chứa đúng GLB đó. Chạy lại sẽ ghi đè các bản xuất tương ứng trong ECHO_OUT. Chỉ dùng các file nguồn nội bộ có thứ tự xương, kênh hoạt ảnh, thuộc tính và đơn vị như bản gốc.

- `retarget.py` dựng chu kỳ bước, giải tay và chân, giữ vật cầm theo bàn tay và chuyển động khi đổi trạng thái. Các clip di chuyển tại chỗ có độ dài mỗi chu kỳ tại `extras.<tên viết thường>.strides` theo mét. Trò chơi cần dịch chuyển nhân vật đúng độ dài này mỗi vòng, hoặc chỉnh tốc độ phát tương ứng.
- `stv380-grip.json` là kết quả khớp hai bàn tay trong hệ tọa độ súng STV-380 của Trooper. Cần tính lại nếu đổi súng hay rig tay. OpenCV khép các lỗ nhỏ trên lát cắt bề mặt, sau đó bộ tối ưu lấy mẫu cả tam giác và giải riêng từng đốt ngón. Chạy kiểm tra giao cắt trên lưới thật sau khi giải.
- `soft.py` phân phối lại trọng số giữa hai khớp sẵn có ở vùng vải. Các đỉnh gắn cứng được giữ nguyên. Biên độ thay đổi mỗi trọng số được giới hạn ở 0,185, kèm ràng buộc theo khoảng dịch chuyển trên các tư thế mẫu.
- `motion_test.py` đối chiếu hình học, vật liệu, thời điểm từng khung, trọng số, độ khép vòng và trượt đế giày. Với cặp khung có đế cách sàn tối đa 3 mm, chọn cùng một đỉnh thấp nhất theo tổng độ cao rồi đo dịch chuyển ngang sau bù quãng đường. Trong clip chạy, đo mỗi cạnh dài từ 1 mm của lưới tay và chân qua mọi khung. Báo cáo theo từng phần trong `motion_report.json`. Tỉ lệ 1 tương ứng chiều dài ban đầu. Chỉ số đo theo mẫu của rig, không thay thế thử nghiệm điều khiển trong trận.

Khi thêm nhân vật, đối chiếu đặc điểm bàn tay và trục xương, đặt thông số riêng, kiểm tra tất cả chỗ tiếp xúc với trang bị rồi mới bổ sung tên vào danh sách. Xem thêm quy trình trong `docs/model-cv.md`.
