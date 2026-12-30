# Shortfuse ID · Kết nối Firebase, Cloudflare và GitHub Pages

Game chạy trên GitHub Pages. Firebase Authentication xác thực email hoặc tài khoản Google. Cloudflare Worker xác minh Firebase ID token rồi ghi dữ liệu vào D1. Không cần bật Firestore, Firebase Hosting hoặc Cloud Functions.

**Chuẩn bị** — Dùng gói Shortfuse-Cloud.zip hoặc chạy `npm ci --ignore-scripts` và `npm run cloud:package` với Node 24 trong mã nguồn để tạo thư mục `dist-cloud`. Mở `Ket-noi.html` trên máy để sao chép mã và tạo cấu hình. Trang này chạy cục bộ. Chỉ dùng cấu hình ứng dụng Web công khai. Giữ kín mật khẩu, tệp service account, API token Cloudflare và mã khôi phục.

## Cập nhật từ bản đã có Shortfuse ID

1. Trên **D1 → shortfuse → Console**, chạy `schema.sql` trong gói mới. Nếu dùng migrations, áp dụng lần lượt `worker/migrations/0002_sessions.sql` và `worker/migrations/0003_gift_timer.sql`. Các lệnh chỉ thêm bảng và chỉ mục còn thiếu. Giữ nguyên dữ liệu trong `players`.
2. Giữ binding `DB` và ba biến hiện có. Phát hành `worker.js` cùng đợt với web. Worker mới yêu cầu mã phiên nên các tab chạy bản cũ cần tải lại. Kiểm tra `/health` trả về `"sessions":1` và `"autoGifts":1`.
3. Trong **Settings → Triggers → Cron Triggers**, đặt lịch duy nhất thành `* * * * *` để kiểm tra hạn mở hòm mỗi phút. Nếu triển khai bằng Wrangler, dùng mục `triggers` trong `wrangler.example.jsonc`. Không tạo lịch thứ hai.
4. Thử đăng nhập ở hai tab. Tab thứ hai phải báo tài khoản đang trực tuyến. Tải lại tab gốc, chọn **Kết nối lại** và kiểm tra tỉ số. Khi hoàn thành hoặc bỏ trận, tải lại để kiểm tra lời nhắc đã biến mất.

### Phiên đăng nhập và trận dở

Sau xác thực Firebase, trình duyệt gọi `POST /v1/session` để giữ chỗ cho UID. Web Locks chặn tab sao chép cùng mã. Worker kiểm tra quyền giữ chỗ cả khi đọc lẫn khi ghi. Trình duyệt gia hạn khoảng 45 giây một lần. Đăng xuất gọi `DELETE /v1/session`. Nếu đóng đột ngột, thiết bị khác có thể phải chờ tối đa 90 giây. Mã 423 báo tài khoản đang trực tuyến. Mã 428 thường do mở web cũ.

Mỗi UID giữ một lượt dở trong tối đa 3 giờ kể từ hoạt động chơi gần nhất. Mở sảnh hoặc gia hạn đăng nhập không gia hạn trận. Lượt hết hạn bị từ chối ngay, dọn khi truy cập hoặc khi Cron chạy. Lượt đóng khi trận kết thúc hoặc người chơi chủ động bỏ trận. Khi tổ đội OUTBREAK bị hạ, game chờ người chơi chọn cách tiếp tục. Thoát để quay lại sau không được tính là chiến thắng. Hết hạn hoặc bỏ trận không cộng kết quả, RR, XP trận, xu trận hay hòm. Các thành tích và nhiệm vụ đã ghi vẫn còn.

| Chế độ | Khi kết nối lại |
|---|---|
| OUTBREAK | Mở shop đầu đợt bị ngắt, chọn thẻ khi vừa qua màn hoặc trở lại bảng lựa chọn sau khi cả đội bị hạ. |
| Đặt bom, Xếp hạng | Vào đầu ván hiện tại. Giữ bản đồ, đội hình, phe, kinh tế, chiêu cuối và kết quả các ván đã xong. |
| TDM | Cả hai đội về nhà trong phase đã lưu. Giữ tổng điểm, điểm phase, thống kê và điểm chiêu cuối. Gộp các thay đổi trong khoảng 12 giây và cố ghi ngay khi ẩn trang hoặc chuyển phase. |

Các màn thử riêng, sân tập và lượt tập một mình không thay thế trận chính thức. Checkpoint chỉ lưu dữ liệu cần thiết để dựng lại trận. Không lưu từng khung hình, vị trí từng viên đạn, hiệu ứng hoặc trạng thái AI đang xử lý. Khi mất liên lạc quá thời hạn giữ chỗ đăng nhập, người chơi phải xác thực lại phiên để tiếp tục.

### Chơi lại hoặc kết thúc OUTBREAK

- **Chơi lại màn** đưa cả đội về cửa hàng đợt 1 của màn vừa thua. Game khôi phục trang bị, nâng cấp và điểm số ngay sau khi chọn thẻ đầu màn. Sát thương và chiến lợi phẩm của lượt thua bị loại bỏ. Thành tích đợt cao nhất vẫn được giữ.
- **Kết thúc và nhận thưởng** tính cả sát thương của lần thua cuối. Xu sát thương bằng 1% sát thương cá nhân. Mỗi màn đã vượt qua cộng 25% thưởng hạng và 25% XP gốc. Thưởng hạng đầy đủ từ hạng 1 đến 4 là 25, 15, 10 và 0 xu. XP gốc tương ứng là 500, 300, 100 và 50. Hai khoản xu được làm tròn riêng. XP cộng thêm 0,5% sát thương rồi làm tròn tổng lên, tối thiểu 1 XP.
- Hòm chỉ dành cho lượt thắng đủ 4 màn. **Bỏ trận này** trong hộp thoại kết nối lại vẫn hủy lượt và bỏ phần thưởng.
- Khi cập nhật, phát hành Worker trước web để máy chủ nhận được checkpoint chơi lại và tính xu khi kết thúc sớm. Dữ liệu nằm trong bản lưu hiện tại, không cần đổi cấu trúc D1.

### Hòm quà OUTBREAK khi mất mạng

- Game ghi xu và XP trên máy ngay khi vượt đợt 16, trước phim kết thúc. Khi chưa có mạng, giữ dữ liệu trình duyệt và đăng nhập lại bằng tài khoản cũ trên cùng trình duyệt để gửi kết quả.
- Mỗi chiến thắng có 3 giờ để tự chọn một trong năm hòm, tính từ khi thắng. Hết hạn, Worker tự chọn ngẫu nhiên một hòm theo bảng tỷ lệ của độ khó tương ứng. Tác vụ định kỳ xử lý tối đa 20 tài khoản mỗi phút. Khi có truy cập, Worker kiểm tra ngay cả khi lịch chưa chạy. Nếu máy chủ nhận kết quả lần đầu sau hạn, phần thưởng và quà tự mở được ghi cùng lần đồng bộ. Xem lại trong **Chiến dịch → Xem quà tự mở**.
- Phiên dở hết hạn vẫn bị xóa. Máy chủ giữ một bản ghi đối chiếu nhỏ cho lượt gần nhất gồm mã lượt, độ khó, số đợt đã xác nhận và hạn. Bản ghi này chỉ dùng để xử lý kết quả đã hoàn thành gửi muộn, không cho kết nối lại hay tự động cộng thưởng khi chưa có kết quả. Mỗi khi người chơi dùng đồ hoặc hồi máu trong 5 giây chờ, game cập nhật checkpoint khi rời trang hoặc sang shop nếu trạng thái đã thay đổi.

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

5. Cấu hình một Cron Trigger với lịch `* * * * *` để dọn phiên đã hết hạn và xử lý hòm đến hạn. Lấy URL chính thức của Worker ở **Settings → Domains & Routes**. Mở URL đó kèm `/health`. Kết quả phải có `"ok":true` và đúng projectId. Mở `/v1/save` trực tiếp sẽ báo lỗi 401 vì chưa đăng nhập. Khi điền workerURL chỉ dùng tên miền đầy đủ bắt đầu bằng https, bỏ /health và /v1/save.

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

- Game đồng bộ tên, cài đặt, ví xu, skin, nhiệm vụ, rank, Elo, 10 bảng điểm gần nhất và thành tích OUTBREAK. OUTBREAK ghi đợt cao nhất cùng số lần hoàn thành theo độ khó. Lượt mới bắt đầu từ DOCK 07, lượt đang dở có thể tiếp tục từ checkpoint.
- Sau lần đăng ký đầu tiên, Worker nhận thao tác, tính giá mua, xu, điểm rank và kiểm tra phiên bản. Kết quả giao tranh do trình duyệt mô phỏng nên hệ thống chưa thể xác minh độc lập mọi trận. Dữ liệu đầu vào cũ có thể đã được người dùng sửa. Worker kiểm tra định dạng, chỉ lấy dữ liệu hợp lệ, tính lại XP từ các trận còn lưu và bỏ qua các trường XP, quyền sở hữu avatar và khung tự khai. Nên đặt ALLOW_GUEST_IMPORT thành false sau giai đoạn chuyển dữ liệu hoặc ngay từ đầu nếu cần cạnh tranh công bằng. Nên cấu hình giới hạn tần suất và sao lưu D1 định kỳ khi mở công khai.
- Worker lưu thêm mã phiên tạm và thời điểm hết hạn theo UID bên cạnh hồ sơ, phiên bản và mã đồng bộ. Firebase quản lý thông tin đăng nhập. Đăng xuất không xóa tài khoản hoặc hồ sơ D1. Khi xóa hẳn tài khoản cần xử lý cả hai dịch vụ.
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
