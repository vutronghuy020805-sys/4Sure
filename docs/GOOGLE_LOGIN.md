# Đăng nhập Google

## Cấu trúc đã rà soát

- React 19/Vite: `App.tsx` điều phối portal, Seller, Analyst và tài chính nội bộ.
- Dữ liệu Excel/CSV được chuẩn hóa trong Web Worker, tính toán ở `src/analytics` và lưu IndexedDB; adapter `firebaseService.ts` thực tế ghi cục bộ, không ghi Firestore.
- Express (`server.ts`) và Vercel (`api/index.ts`) cung cấp Cloud AI/Gemini. Google Sheets đang dùng liên kết và xuất file, không dùng quyền Drive.
- Trước thay đổi, App tự nhận tài khoản local và không render GoogleAuthScreen. Nút truy cập cũ tạo hồ sơ giả, không xác thực Google.

## Luồng mới

Firebase Authentication xác thực Google qua popup, chỉ yêu cầu thông tin hồ sơ cơ bản. App đợi `onAuthStateChanged` trước khi render workspace; không dùng localStorage để quyết định quyền vào ứng dụng. Firebase quản lý và khôi phục phiên. Đăng xuất gọi Firebase signOut; nếu thất bại, giao diện báo lỗi để thử lại.

UID của Firebase dùng cho hồ sơ, báo cáo, lịch sử chat. Workspace, giá vốn, kế hoạch, lựa chọn chế độ, cấu hình Sheets, khóa BYOK, đồng ý Cloud AI và trạng thái gói cục bộ được tách theo tài khoản. Đổi tài khoản tạo lại toàn bộ cây workspace. Demo dữ liệu vẫn có sau đăng nhập.

Dữ liệu cũ không có chủ sở hữu được giữ nguyên, không tự gán cho tài khoản Google đầu tiên. Người dùng cần nhập lại file/bản sao lưu để đưa dữ liệu vào vùng tài khoản mới. Đăng nhập không đồng bộ báo cáo giữa thiết bị.

## Bật trên Firebase Console

1. Mở project `lofty-client-sg02f`, hiện đã được cấu hình trong `firebase-applet-config.json` (hoặc project riêng nếu có cấu hình Vite thay thế). Google đã hiển thị trạng thái Activé trong ảnh Console được cung cấp; vẫn cần kiểm tra Authorized domains và đăng nhập thực tế.
2. Authentication → Sign-in method → Google → Enable. Chọn email hỗ trợ và Save.
3. Authentication → Settings → Authorized domains: thêm hostname website production và staging; thêm `localhost` khi phát triển. Không nhập giao thức hoặc đường dẫn.
4. Nếu dùng project riêng, điền đủ `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` trong `.env.local` và môi trường build. Lấy các giá trị từ cấu hình Web App của cùng một project. Build lại sau khi thay đổi.
5. Chạy `npm install`, `npm run dev` rồi thử tại `http://localhost:3000`.

Không cần OAuth client secret trong frontend. `GOOGLE_CLIENT_ID` cũ không điều khiển luồng Firebase mới. Nếu OAuth app đang ở chế độ Testing, thêm các tài khoản thử nghiệm trong Google Auth Platform hoặc hoàn tất cấu hình đối tượng người dùng phù hợp để mở cho người dùng thực tế.

Tài liệu chính thức: https://firebase.google.com/docs/auth/web/google-signin

## Kiểm tra thực tế trước triển khai

- Đăng nhập tài khoản A: thấy đúng tên/email/ảnh, tải lại trang vẫn có phiên.
- Đóng popup, chặn popup hoặc mất mạng: hiện thông báo, có thể thử lại.
- Đăng xuất từ portal hoặc menu tài khoản: trở về màn hình đăng nhập; tải lại không vào workspace.
- Đăng nhập B: không thấy workspace, giá vốn, khóa BYOK hoặc đồng ý Cloud AI của A. Đăng nhập lại A: dữ liệu A còn nguyên.
- Thử hai tab cùng trình duyệt: thay đổi phiên Firebase được phản ánh ở cả hai.

## Giới hạn của thay đổi

Đây là đăng nhập thật cho giao diện ứng dụng local-first, không phải cơ chế bảo vệ dữ liệu khỏi người có quyền truy cập trực tiếp hồ sơ trình duyệt. Nút xóa toàn bộ dữ liệu vẫn xóa dữ liệu EcomPulse của mọi tài khoản trên trình duyệt, đúng phạm vi hiện tại của chức năng đó.

API Cloud AI hiện chưa kiểm tra Firebase ID token; việc thêm đăng nhập giao diện không tự bảo vệ các endpoint backend. Nếu cần giới hạn API theo tài khoản/hạn mức trả phí, phải bổ sung xác minh token phía server và kiểm soát hạn mức. Trạng thái gói hiện vẫn là preview cục bộ, không phải bằng chứng thanh toán.

Cấu hình Console và đăng nhập Google thực tế cần được xác nhận trên tên miền triển khai; kiểm thử mock không thay thế bước này.

## Email thông báo đăng nhập thành công

### Thử nghiệm bằng Gmail, không cần tên miền riêng

Backend hỗ trợ `LOGIN_EMAIL_PROVIDER=gmail`. Trong chế độ này không dùng Resend, không dùng `LOGIN_EMAIL_FROM`; địa chỉ gửi luôn là Gmail đã xác thực SMTP.

Trong `.env` trên máy, hoặc Environment Variables của dự án Vercel:

```dotenv
LOGIN_EMAIL_PROVIDER="gmail"
GMAIL_USER="gmail_gui_thu_cua_ban@gmail.com"
GMAIL_APP_PASSWORD="mat_khau_ung_dung_16_ky_tu"
```

`GMAIL_USER` phải là tài khoản đã tạo mật khẩu ứng dụng. Dùng mật khẩu ứng dụng 16 ký tự, không dùng mật khẩu đăng nhập Google. Khoảng trắng giữa các nhóm ký tự được tự bỏ. Không đưa các biến này vào frontend hoặc đặt tiền tố `VITE_`. Gmail cá nhân được hỗ trợ bằng SMTP TLS tại `smtp.gmail.com:465`.

Sau khi lưu, khởi động lại backend trên máy. Trên Vercel cần khai báo cả ba biến ở môi trường phù hợp, push mã mới và redeploy; `.env` cục bộ không tự được tải lên Vercel. Đăng xuất rồi đăng nhập để phát sinh email, kiểm tra cả Spam. Log `Gmail accepted notification` chỉ xác nhận Gmail nhận yêu cầu gửi, không đảm bảo vào Inbox. `gmail_auth_failed` thường cần kiểm tra đúng tài khoản và mật khẩu ứng dụng.

SMTP không có idempotency như Resend. Bản thử nghiệm chống gửi lặp trong cùng tiến trình, gồm yêu cầu đồng thời và retry; không tự gửi lại khi trạng thái SMTP không rõ. Khi server khởi động lại hoặc Vercel dùng nhiều instance, vẫn có thể trùng thư. Message-ID cố định không đảm bảo chống trùng ở Gmail. Muốn bảo đảm trên nhiều instance cần kho lưu trạng thái gửi dùng chung; đây chưa phải hệ thống email production có queue bền vững. Gmail cũng có giới hạn gửi và có thể chặn đăng nhập SMTP từ môi trường hosting.

Tài liệu: [Nodemailer Gmail](https://nodemailer.com/guides/using-gmail), [Vercel SMTP](https://vercel.com/kb/guide/serverless-functions-and-smtp).

### Luồng xác thực và phương án Resend

Sau khi popup Google đăng nhập thành công, frontend gọi `POST /api/auth/login-notification` với Firebase ID token. Backend dùng Firebase Admin SDK kiểm tra chữ ký và project, chỉ nhận Google sign-in có email đã xác minh trong vòng 5 phút. Địa chỉ nhận lấy từ token, không lấy từ dữ liệu client gửi lên. Không yêu cầu quyền Gmail. Dữ liệu gửi cho Resend gồm email người nhận và thời gian đăng nhập, không gồm báo cáo hay ID token.

Thư có tiêu đề **EcomPulse AI — Đăng nhập thành công**, thời gian theo giờ Việt Nam, và đường dẫn kiểm tra bảo mật Google nếu người dùng không thực hiện đăng nhập đó. Có cả HTML và plain text.

### Cấu hình để gửi thật

1. Tạo tài khoản Resend tại https://resend.com. Thêm tên miền gửi thư mà bạn sở hữu, rồi xác minh DNS theo hướng dẫn trong Resend. Không dùng địa chỉ Gmail cá nhân làm địa chỉ From của tên miền đã xác minh.
2. Tạo API key có quyền gửi email. Không dán API key vào chat hoặc mã frontend.
3. Tạo/cập nhật `.env` ở thư mục gốc trên máy (file này đã được gitignore):

   ```dotenv
   RESEND_API_KEY=re_thay_bang_key_cua_ban
   LOGIN_EMAIL_FROM="EcomPulse AI <thongbao@ten-mien-cua-ban.vn>"
   ```

   Địa chỉ From phải thuộc tên miền đã xác minh. `.env.local` của Vite không được server tự nạp; dùng `.env` cho hai biến này. Khi triển khai Vercel, đặt chúng trong Environment Variables rồi redeploy. Không đặt tiền tố `VITE_` cho API key.
4. Backend mặc định xác minh project trong `firebase-applet-config.json`. Nếu đổi project frontend, đặt `FIREBASE_PROJECT_ID` tương ứng trên server. Không cần tải private key/service-account JSON chỉ để xác minh chữ ký ID token trong luồng này.
5. Khởi động lại server bằng `npm.cmd run dev`. Đăng xuất rồi đăng nhập lại bằng Google. Kiểm tra log gửi thư trong Resend, sau đó kiểm tra Inbox/Spam của người dùng.

Chưa có hai biến cấu hình thì endpoint trả `503 email_not_configured` và không gửi thư; người dùng vẫn đăng nhập được. Resend chấp nhận yêu cầu không đồng nghĩa thư chắc chắn đến Inbox. Kiểm tra trạng thái delivery/bounce trong Resend khi thử thực tế.

### Chống gửi lặp và giới hạn

- Không gọi gửi thư từ `onAuthStateChanged`, nên khôi phục phiên, refresh token và tải lại trang không tự gửi thông báo.
- Dùng idempotency key từ project + UID + `auth_time` để Resend chống gửi trùng kể cả khác instance. Thời hạn key của Resend là 24 giờ, dài hơn cửa sổ token 5 phút của endpoint. Hai lần xác thực của cùng người dùng trong cùng một giây được gộp thành một thông báo.
- Client thử lại một lần nếu lỗi mạng/provider, dùng cùng sự kiện. Đây là gửi best-effort, chưa có hàng đợi bền vững: đóng tab ngay sau đăng nhập hoặc mạng lỗi kéo dài có thể mất thông báo. Nếu yêu cầu đảm bảo mọi lần đăng nhập đều có thư, cần thêm queue/outbox và giám sát gửi lại.
- Endpoint mới xác minh token chỉ cho gửi thông báo đăng nhập; các API Cloud AI vẫn có giới hạn đã ghi ở trên.

Tham khảo: [Firebase verify ID tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email), [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys).
