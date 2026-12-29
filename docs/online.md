# Shortfuse ID · Kết nối Firebase, Cloudflare và GitHub Pages

Game chạy trên GitHub Pages. Firebase Authentication xác thực email hoặc tài khoản Google. Cloudflare Worker xác minh Firebase ID token rồi ghi dữ liệu vào D1. Không cần bật Firestore, Firebase Hosting hoặc Cloud Functions.

**Chuẩn bị** — Dùng gói Shortfuse-Cloud.zip hoặc chạy `npm ci --ignore-scripts` và `npm run cloud:package` với Node 24 trong mã nguồn để tạo thư mục `dist-cloud`. Mở `Ket-noi.html` trên máy để sao chép mã và tạo cấu hình. Trang này chạy cục bộ. Chỉ dùng cấu hình ứng dụng Web công khai. Giữ kín mật khẩu, tệp service account, API token Cloudflare và mã khôi phục.

## Cập nhật từ bản đã có Shortfuse ID

Mở Worker hiện có → **Edit code** → thay toàn bộ bằng `worker.js` mới → **Deploy**. Giữ nguyên binding `DB` và ba biến. Đặt `ALLOW_GUEST_IMPORT` bằng `true` để cho phép người chơi liên kết hồ sơ lúc đăng nhập lần đầu. Mở `/health` và kiểm tra `"careerVersion":1` trước khi phát hành web. Dữ liệu XP, mùa và thống kê nằm trong cột snapshot hiện có. Không cần chạy lại SQL hoặc tạo lại D1. Nên phát hành Worker và web trong cùng đợt vì bản cũ dùng mã mùa theo quý.

## 1. Firebase Authentication

1. Mở [Firebase Console](https://console.firebase.google.com/), tạo dự án riêng cho Shortfuse trên gói Spark. Có thể bỏ qua Analytics.
2. Vào **Project overview → Add app → Web** (biểu tượng </>). Đặt tên ứng dụng Shortfuse. Trong **Project settings → General → Your apps → SDK setup and configuration → Config**, sao chép phần `firebaseConfig` cho ứng dụng Web. Chỉ cần bốn giá trị `apiKey`, `authDomain`, `projectId`, `appId`.
3. Vào **Authentication → Get started → Sign-in method**, bật **Email/Password** (đăng nhập bằng mật khẩu) và **Google**. Chọn email hỗ trợ cho Google rồi lưu.
4. Trong **Authentication → Settings → Authorized domains**, thêm `nathantran0498.github.io`. Chỉ nhập tên miền, bỏ https và đường dẫn /shortfuse/. Giữ miền firebaseapp.com của dự án. Nếu thử trên máy cá nhân thì thêm localhost.
5. Xác nhận mẫu email xác minh và đặt lại mật khẩu trong **Templates**. Có thể chỉnh tên hiển thị thành Shortfuse. Đăng nhập bằng email cần xác minh trước lần lưu đầu tiên.

[Tài liệu tạo Web app](https://firebase.google.com/docs/web/setup) · [Email và mật khẩu](https://firebase.google.com/docs/auth/web/password-auth) · [Google](https://firebase.google.com/docs/auth/web/google-signin)

## 2. Tạo D1

1. Vào [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Storage & databases → D1 SQL database → Create database**. Đặt tên `shortfuse`. Nếu có tùy chọn vị trí, ưu tiên Asia Pacific.
2. Mở database vừa tạo → **Console**. Dán toàn bộ `schema.sql` rồi chạy. Có thể chạy lại để tạo bảng còn thiếu.
3. Kiểm tra với `SELECT COUNT(*) FROM players;`. Database mới sẽ trả về 0.

## 3. Tạo Worker

1. Trong cùng tài khoản Cloudflare vào **Workers & Pages → Create application**, tạo Worker mẫu Hello World tên `shortfuse-save`, chọn **Deploy**. Đăng ký tên miền phụ workers.dev nếu được hỏi.
2. Mở Worker → **Edit code**, thay toàn bộ mã mẫu bằng nội dung `worker.js` trong gói. Nhấn **Deploy**. Đây là tệp ES module đã đóng gói, dùng trực tiếp trong trình sửa mã.
3. Vào **Bindings → Add binding → D1 database**. Tên biến phải là `DB` viết hoa, cơ sở dữ liệu chọn `shortfuse`.
4. Vào **Settings → Variables and Secrets → Add**. Tạo ba biến kiểu **Text** dưới đây, sau đó lưu và triển khai lại.

| Tên | Giá trị |
|---|---|
| FIREBASE_PROJECT_ID | Giá trị projectId của Web app, ví dụ shortfuse-game-123 |
| ALLOWED_ORIGINS | https://nathantran0498.github.io |
| ALLOW_GUEST_IMPORT | true cho phép liên kết bản lưu từ trình duyệt hoặc tệp JSON cũ một lần khi tạo hồ sơ. false chỉ cho tạo mới |

5. Lấy URL chính thức của Worker ở **Settings → Domains & Routes**. Mở URL đó kèm `/health`. Kết quả phải có `"ok":true` và đúng projectId. Mở `/v1/save` trực tiếp sẽ báo lỗi 401 vì chưa đăng nhập. Khi điền workerURL chỉ dùng tên miền đầy đủ bắt đầu bằng https, bỏ /health và /v1/save.

Biến ALLOWED_ORIGINS chỉ chứa phần giao thức và tên miền, không có dấu / ở cuối. Nếu cần thêm môi trường thử, phân cách bằng dấu phẩy. Dùng dự án và D1 riêng cho dữ liệu thử nghiệm. CORS giới hạn trình duyệt, quyền đọc và ghi từng hồ sơ dựa trên UID đã xác thực.

[Tạo D1](https://developers.cloudflare.com/d1/get-started/) · [Tạo Worker](https://developers.cloudflare.com/workers/get-started/dashboard/) · [Biến môi trường](https://developers.cloudflare.com/workers/configuration/environment-variables/)

## 4. Kết nối GitHub Pages

Mã game cần có bản cập nhật Shortfuse ID trên nhánh main. Có thể chuẩn bị biến trước khi đẩy mã.

1. Mở [Settings → Secrets and variables → Actions → Variables](https://github.com/nathantran0498/shortfuse/settings/variables/actions) của kho Shortfuse, chọn **New repository variable**. Quyền quản trị kho có thể cần thiết.
2. Đặt tên `SHORTFUSE_CLOUD`. Dán JSON do Ket-noi.html tạo vào Value. Có thể tự điền theo mẫu `SHORTFUSE_CLOUD.example.json`. Dùng cả 5 trường trong cùng một đối tượng JSON, không có dòng const hay dấu chấm phẩy. Các trường này xuất hiện công khai trong bản web.
3. Đẩy mã Shortfuse ID lên main nếu chưa có. Nếu mã đã có sẵn, sau mỗi lần thay đổi biến hãy vào [Actions → Shortfuse Pages](https://github.com/nathantran0498/shortfuse/actions/workflows/pages.yml) → **Run workflow** → chọn **main**. Đổi biến không tự tạo bản build.
4. Khi build hiện `Online accounts enabled` và bước deploy thành công, mở [Shortfuse](https://nathantran0498.github.io/shortfuse/). GitHub Actions dừng trước bước phát hành nếu chưa có biến này.

[Biến trong GitHub Actions](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables)

## 5. Kiểm tra bằng hai trình duyệt

- Đăng ký bằng email → mở thư → quay lại game và bấm **Đã xác minh · Tiếp tục**. Cũng có thể đăng nhập bằng Google.
- Lần đầu, chọn **Kết nối bản lưu hiện có** để xem bản lưu trong trình duyệt hoặc chọn tệp JSON cũ. Kiểm tra tên, xu, skin và số trận rồi bấm **Xác nhận kết nối**. Chọn **Tạo hồ sơ mới** để bắt đầu từ cấp 1. Sau khi có hồ sơ, đăng nhập sẽ mở hồ sơ đó. Không thể nhập lại hoặc tải tệp save về máy.
- Đổi tên hoặc thay đổi crosshair. Bấm tên ở thanh trên để xem trạng thái **Đã lưu trực tuyến** và thời điểm lưu. Sau đó đăng nhập cùng tài khoản trên trình duyệt thứ hai để kiểm tra.
- Nếu có xung đột, bấm **Quay lại** để giữ nguyên dữ liệu hoặc chọn **Dùng bản trên máy chủ**. Lựa chọn này thay đổi bản trên máy và bỏ các thao tác chưa gửi. Không cộng dồn phần thưởng giữa hai bản. Khi mất mạng, giữ dữ liệu trình duyệt rồi kết nối lại. Đăng xuất xóa bộ nhớ đệm hồ sơ đã đồng bộ. Tránh để dữ liệu chờ trên máy dùng chung.
- Nếu không có email, kiểm tra thư rác, phương thức đăng nhập, mẫu email và giới hạn gửi. Nếu Google bị chặn, kiểm tra Authorized domains và quyền mở cửa sổ bật lên. Lỗi 403 thường liên quan đến Origin hoặc email chưa xác minh. Lỗi 503 ở /health thường do thiếu bảng hoặc binding DB.
- Tùy chọn kiểm tra D1 không lộ nội dung save bằng `SELECT COUNT(*), MAX(revision) FROM players;`.

## Giới hạn và vận hành

- Game đồng bộ tên, cài đặt, ví xu, skin, nhiệm vụ, rank, Elo, 10 bảng điểm gần nhất và thành tích OUTBREAK. OUTBREAK ghi đợt cao nhất cùng số lần hoàn thành theo độ khó. Mỗi lượt chơi mới vẫn bắt đầu từ DOCK 07.
- Sau lần đăng ký đầu tiên, Worker nhận thao tác, tính giá mua, xu, điểm rank và kiểm tra phiên bản. Kết quả giao tranh do trình duyệt mô phỏng nên hệ thống chưa thể xác minh độc lập mọi trận. Dữ liệu đầu vào cũ có thể đã được người dùng sửa. Worker kiểm tra định dạng, chỉ lấy dữ liệu hợp lệ, tính lại XP từ các trận còn lưu và bỏ qua các trường XP, quyền sở hữu avatar và khung tự khai. Nên đặt ALLOW_GUEST_IMPORT thành false sau giai đoạn chuyển dữ liệu hoặc ngay từ đầu nếu cần cạnh tranh công bằng. Nên cấu hình giới hạn tần suất và sao lưu D1 định kỳ khi mở công khai.
- Worker chỉ lưu UID, bản ghi game, phiên bản, mã đồng bộ gần nhất và thời điểm lưu. Firebase quản lý thông tin đăng nhập. Đăng xuất không xóa tài khoản hoặc hồ sơ D1. Khi xóa hẳn tài khoản cần xử lý cả hai dịch vụ.
- Gói miễn phí có hạn mức. Theo dõi [Firebase Auth](https://firebase.google.com/docs/auth/limits), [Workers](https://developers.cloudflare.com/workers/platform/pricing/) và [D1](https://developers.cloudflare.com/d1/platform/pricing/).
- Khi thay đổi quy tắc thưởng, rank, nhiệm vụ hoặc danh mục skin, đóng gói và cập nhật Worker cùng phiên bản game.

## Tùy chọn dòng lệnh cho người phát triển

Từ kho mã nguồn, chép `wrangler.example.jsonc` thành `wrangler.jsonc`, thay database_id, FIREBASE_PROJECT_ID và đặt chính sách nhập save. Tệp cục bộ này đã được gitignore. Dùng Node 24 rồi chạy các lệnh sau khi đã chọn đúng tài khoản.

```sh
npm ci --ignore-scripts
npx wrangler login
npx wrangler d1 migrations apply shortfuse --remote
npx wrangler deploy
```

Nếu tạo D1 lần đầu từ CLI thì chạy `npx wrangler d1 create shortfuse --location apac` để lấy database_id. Với cấu hình Web, đặt biến môi trường SHORTFUSE_CLOUD rồi chạy `npm run build`. Dùng thư mục dist để thử đăng nhập. Để chạy thử cục bộ, thêm origin máy thử vào ALLOWED_ORIGINS của Worker thử và thêm localhost vào danh sách miền Firebase. Trang chưa cấu hình không thể vào trận.
