# EcomPulse - Hệ Thống Phân Tích Dữ Liệu TMĐT & Ra Quyết Định Đa Kênh

Source code dự thi của đội **4Sure**. Website: https://ecompulse.vercel.app

> 🛡️ **Local-first**
> File Excel được đọc trong bộ nhớ trình duyệt; dữ liệu đơn hàng và báo cáo được lưu trong IndexedDB trên máy bạn và **không tự động tải lên** máy chủ EcomPulse. **Cloud AI được bật mặc định**: số liệu tổng hợp phục vụ câu hỏi được gửi tới máy chủ EcomPulse và nhà cung cấp AI được cấu hình (Groq hoặc Gemini). Có thể tắt trong Cài đặt → Quyền riêng tư AI.

---

## 🔒 Quyền riêng tư

1. **Đọc file trong trình duyệt**: File .xlsx / .xls / .csv của Shopee, TikTok Shop, Lazada được phân tích trong Web Worker, không tải file lên máy chủ.
2. **Lưu trữ cục bộ**: Dữ liệu chuẩn hóa, giá vốn, cài đặt lưu trong IndexedDB / localStorage của trình duyệt. Có nút xóa sạch dữ liệu.
3. **Không đọc thông tin cá nhân**: Cột tên, số điện thoại, địa chỉ người mua không được đọc; mã người mua được băm một chiều (pseudonymize) trước khi lưu.
4. **Ba chế độ AI** (Cài đặt → Quyền riêng tư AI; mặc định Cloud AI):
   - **Local Only**: không gọi mô hình AI nào. Dolphin trả lời bằng số liệu tính trên máy (Evidence Mode). Không dữ liệu nào rời trình duyệt.
   - **Privacy AI**: gọi mô hình chạy trên máy / mạng nội bộ của bạn (Ollama, LM Studio, llama.cpp — API OpenAI-compatible) trực tiếp từ trình duyệt. Không qua máy chủ EcomPulse.
   - **Cloud AI**: gửi số liệu tổng hợp qua máy chủ EcomPulse tới Groq hoặc Gemini theo cấu hình. Có thể chuyển sang Local Only bất cứ lúc nào. Không đưa API key bí mật vào mã frontend.
5. **AI không phải nguồn số liệu**: Mọi KPI, lợi nhuận, so sánh được tính bằng engine phân tích cục bộ; AI chỉ diễn đạt lại câu trả lời đã tính và không được thêm số mới.

---

## 🚀 Khởi Chạy Ứng Dụng (Chạy Cục Bộ / On-Premise)

### 1. Cài đặt & Khởi động
```bash
# Cài đặt thư viện phụ thuộc
npm install

# Sao chép .env.example thành .env và cấu hình theo docs/GOOGLE_LOGIN.md.
# Điền GROQ_API_KEY hoặc GEMINI_API_KEY để dùng Cloud AI.
# Không commit .env hay mật khẩu ứng dụng Gmail vào Git.

# Khởi chạy server phát triển
npm run dev
```

Truy cập ứng dụng tại: `http://localhost:3000`

### 2. Đóng gói Production Bundle
```bash
npm run build
npm start
```
