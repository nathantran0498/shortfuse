# ECHO · Bản thử chiến dịch

Chạy từ thư mục gốc Shortfuse với Node.js, esbuild, Python 3, NumPy và OpenCV. Đường dẫn đầu vào chứa các thư mục Motion của những nhân vật ECHO. Script đọc trực tiếp GLB và tài nguyên trong dự án. Các tệp trung gian chỉ tồn tại trong lúc đóng gói.

```sh
python3 tools/echo/campaign/package.py ../shared/Shortfuse/ECHO ../shared/Shortfuse/ECHO/ECHO-Play.zip
node --test tests/echo-campaign*.mjs
```

Giải nén và mở ECHO/index.html trên Chrome hoặc Edge hỗ trợ WebGL 2. Giữ nguyên thư mục data bên cạnh index.html. Nếu trình duyệt chặn tệp cục bộ, mở terminal trong thư mục ECHO đã giải nén, chạy `python3 -m http.server 8080 --bind 127.0.0.1` và mở http://127.0.0.1:8080/.

Chọn đội, độ khó và một thẻ. Mỗi pha có một cửa hàng. Giữ F để tương tác hoặc cứu đồng đội. Dùng Q, C, E, X cho kỹ năng. Phím 4 trang bị lựu đạn, chuột trái ném và chuột phải cất. Phím 5 dùng túi cứu thương. Giữ Tab và rê chuột lên ô thẻ để xem chi tiết. Nhấn Esc để tạm dừng.

Bản thử lưu mốc đầu màn và đợt gần nhất trong cùng trình duyệt, cùng địa chỉ. Chọn Lưu mốc và rời để quay lại sau. Sau ba giờ không hoạt động, lần mở kế tiếp sẽ bỏ mốc cũ. Khi cả đội bị hạ, chọn chơi lại từ đầu màn hoặc kết thúc. Sát thương tích lũy, xu và XP khi kết thúc chỉ có giá trị xem trước. Bản thử không truy cập hồ sơ, hòm thưởng hay máy chủ chính thức.

ECHO dùng chung cấu hình độ khó, vật phẩm, nâng cấp, dữ liệu thẻ tương thích, drone, phần thưởng và bảng điểm với OUTBREAK. Kỹ năng dùng phiên bản dành cho giao tranh với HELIOS. Mỗi đội có bốn đặc vụ khác nhau. Dữ liệu chiến thuật và bốn bộ kỹ năng được chuyển tiếp cho Replica tại NEXUS.
