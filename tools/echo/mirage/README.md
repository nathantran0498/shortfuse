# Shortfuse · MIRAGE

[Kịch bản](../../../docs/echo-mirage.md) · [Chạy và kiểm tra chiến dịch ECHO](../campaign/README.md)

Mô phỏng bốn đợt và Gemini nằm trong `src/modes/campaign/echo-mirage.js`. Module `src/modes/campaign/echo/mirage.js` nạp cảnh, hiển thị chỉ dẫn và đưa tổ đội sang NEXUS.

Dùng `prepare.sh` để dựng lại vật liệu, xuất mô hình và kiểm tra bản đồ. Các bước này dùng nguồn GLB của Gemini và Engineer. Chạy `node --test tests/echo-mirage*.mjs` để kiểm tra logic.
