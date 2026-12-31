# PiGau Desktop (Electron) — Tự xuất bộ cài `.dmg` (macOS) & `.exe` (Windows)

> Bộ dự án sạch đã tích hợp giao diện **PiGau v9**, kết nối **Supabase `pigau-hub`**, **AI thật `super-responder`**, phím tắt gọi nhanh **`Cmd + Shift + G`** (Mac) / **`Ctrl + Shift + G`** (Windows), và **quyền mở ứng dụng thật theo allowlist an toàn** (Excel, Word, PowerPoint, CapCut, Safari, Chrome, Notes, Calculator, Finder, Notepad, Explorer — luôn có hộp thoại xác nhận gốc của hệ điều hành trước khi mở).

## Cách đưa lên GitHub & tải file `.dmg` / `.exe` (không cần gõ lệnh)

1. **Tạo repo mới trên GitHub:**
   - Mở `https://github.com/new`
   - Đặt tên: **`pigau-desktop`** → chọn **Private** hoặc **Public** → bấm **`Create repository`**.
2. **Tải toàn bộ file trong thư mục đã giải nén lên repo:**
   - Bấm **`uploading an existing file`** trên trang repo mới.
   - Kéo thả **tất cả file & thư mục** bên trong `PiGau_Desktop_Electron_v1/` (gồm `package.json`, `main.js`, `preload.js`, `renderer/`, `assets/`, và thư mục ẩn **`.github/workflows/build.yml`**).
   - *(Mẹo macOS: nếu không thấy thư mục `.github`, nhấn **`Cmd + Shift + .`** trong Finder để hiện file ẩn! Hoặc dùng GitHub Desktop / `git push` sẽ tự mang theo `.github`.)*
   - Bấm **`Commit changes`**.
3. **Tải bộ cài `.dmg` & `.exe`:**
   - Mở tab **`Actions`** trên repo GitHub → chờ ~3–5 phút cho cả 2 dấu tích xanh (**`build-macos`** và **`build-windows`**).
   - Cuộn xuống mục **`Artifacts`** → tải **`PiGau-macOS-DMG`** (chứa `.dmg` cho cả Mac M1/M2/M3/M4 và Intel) hoặc **`PiGau-Windows-EXE`** (chứa bộ cài `.exe`).

> **Lưu ý macOS lần đầu mở bản chưa ký Apple Developer ($99/năm):** nếu macOS báo cảnh báo *unidentified developer*, chuột phải vào biểu tượng **PiGau Hub** → chọn **Open** → bấm **Open** là dùng bình thường.
