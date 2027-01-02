# MIRAGE · Bản thử ECHO 03

[Hướng dẫn chơi](PLAYTEST.md) · [Kịch bản](../../../docs/echo-mirage.md)

Từ thư mục gốc Shortfuse, chạy những lệnh sau trên Node 24 cùng các model của bản thử BREACH, TRANSIT và bản khảo sát MIRAGE. Dùng các file đã đóng gói để lấy lại chính xác rig đã được duyệt.

```sh
node tools/echo/mirage/pack.mjs
node tools/echo/mirage/play-build.mjs
node --test tests/echo-*.mjs tests/dock-hud.mjs
```

`pack.mjs` lấy rig Gemini từ `../shared/Shortfuse/ECHO/MIRAGE/MIRAGE-3D.html`, Myth và Juggernaut từ bản chơi thử TRANSIT. Có thể đặt `MIRAGE_PACK` cho các rig riêng và `ECHO_PACK` cho thư mục model chung của BREACH. Bản dựng ghi vào `../shared/Shortfuse/ECHO/MIRAGE/ECHO-03-Play.html` hoặc đường dẫn truyền qua đối số đầu tiên. Biến `PLAY_CHECK=1` chỉ dùng khi kiểm tra nội bộ.

Bốn phase có chung mô phỏng trong `src/modes/campaign/echo-mirage.js`. Va chạm, đồng đội và Gemini nằm trong `mirage-path.js`, `mirage-team.js` và `mirage-duo.js`. Đạo diễn hình ảnh, hiệu ứng và cảnh chuyển giao chạy trong `play-scene.js`. Tiếp viện kết thúc ở cầu dao, lõi cuối, đầu đọc thẻ và bàn kiểm định.

## Quy chuẩn HUD chiến dịch

Bản thử ECHO đóng gói trực tiếp HTML và CSS của OUTBREAK bằng `tools/echo/breach/hud-build.mjs`. Cả ba màn dùng `campaign-hud.js` để nối dữ liệu với `campaign-display.js`, `dock-hud.js`, `combat-panel.js`, biểu tượng kỹ năng và vật phẩm của game. Phần riêng từng màn chỉ bổ sung trạng thái nhiệm vụ, ngắm bộ phận, tín hiệu giả hoặc cảnh báo đòn đánh. Khi thay HUD chung, dựng lại cả ba file HTML.
