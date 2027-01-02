# Shortfuse · ECHO

Mở **Chiến dịch → ECHO** trên trang `scenario.html`. Tổ đội đi qua BREACH, TRANSIT, MIRAGE và NEXUS. Lobby, chọn đặc vụ, thẻ, cửa hàng, bảng điểm và lưu phiên dùng chung với OUTBREAK.

## Kiểm tra bản phát hành

```sh
npm ci
node --test tests/echo-*.mjs
npm run build
```

Trang dùng cùng cấu hình tài khoản với các chế độ khác. Xem `src/modes/campaign/echo-live.js` để kiểm tra phiên và mốc lưu. Thư mục `src/modes/campaign/echo/` chứa vòng lặp trận, hiệu ứng, HUD và các module nạp theo màn. Bảng điều chỉnh giao diện nằm trong `echo-panels.js`. Không cần tạo gói chơi riêng.

## Cập nhật model HELIOS

Chỉ chạy khi thay model. Giữ các bản gốc trong thư mục ECHO ngoài kho mã. Chạy từ thư mục gốc với Python, OpenCV và NumPy. Kiểm tra trong thư mục riêng trước khi thay các tệp tương ứng ở `assets/models/echo/`.

```sh
python3 -B tools/echo/pack-enemies.py ../shared/Shortfuse/ECHO ../scratch/echo-models
```

Mỗi tệp `.bin` chứa một GLB nén gzip. Đặc vụ, tay, súng, giọng nói và hình ảnh dùng trực tiếp tài nguyên chung. Các công cụ từng màn phục vụ dựng, xuất và kiểm tra hình học bản đồ.
