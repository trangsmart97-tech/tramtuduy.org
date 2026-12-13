# Chuyên cần (G7, QĐ-102)

- Cô Ngọc (giáo vụ) hoặc cô Trang ghi ở Bàn làm việc → Giáo vụ: mỗi ô một chạm, Chưa ghi → Có mặt → Vắng → Chưa ghi.
  Nút "Cả lớp có mặt" ghi cả lớp cho một buổi. Ngày chưa tới hiện "—". Bảng `public.chuyen_can`, một dòng mỗi em mỗi ngày.
- Migration `supabase/migrations/20261220100002_diem_danh.sql`: khoá duy nhất (em, ngày) để bấm lại không thêm dòng; `nguoi_ghi` tự điền vai người ghi.
  Thử: `node cong-cu/luyen-de/thu_diem_danh.mjs .`
- Kế hoạch tuần (S8) đọc em vắng buổi nào: `node cong-cu/ho-so/chuyen-can.mjs [--tuan n | --tu yyyy-mm-dd --den yyyy-mm-dd] [--json]` (chỉ đọc).
- Ngày học lấy từ `web/src/lib/lichBuoi.ts`, sinh bằng `node cong-cu/ho-so/tao-lich-buoi.mjs` từ `web/public/phong-hoc/lich-khung-v2.js`; đổi lịch khung thì chạy lại.
