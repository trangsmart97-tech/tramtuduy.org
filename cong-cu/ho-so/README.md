# Công cụ hồ sơ

`doi-chieu.mjs`: đối chiếu mọi số trên hồ sơ học tập (hàm `ld_ho_so`, `ld_dau_vao`) với bảng bài làm thật
(`bai_lam`, `cau_tra_loi`, `cham_tay`, `dap_an_de`, `ld_bac_chu_de`). Chỉ đọc. QĐ-082 điều 5.

- `node cong-cu/ho-so/doi-chieu.mjs`: đối chiếu hồ sơ trên web thật (gọi hàm như trang web gọi).
- `node cong-cu/ho-so/doi-chieu.mjs --ban-moi`: chạy thử bản hàm trong migration mới nhất của hồ sơ (`20261220000001`) trước khi áp.
- Bài viết và kỹ năng viết (G9): `tinh-viet.mjs` tính lại `baiViet`, `kyNangViet` từ `viet_bai`, `viet_muc`, `cham_tay`, `luot_thi`
  (chỉ bài cô Trang đã duyệt) rồi so. Kho chưa có Sổ kỹ năng viết, hoặc hàm đang chạy chưa trả hai khối này, thì báo cáo ghi chú và bỏ qua phần này.
  Thử trên PGlite: `node cong-cu/luyen-de/thu_ho_so_ky_nang_viet.mjs .`
- Cốt lõi (G2): `tinh-cot-loi.mjs` tính lại khối `cotLoi` (bài tu_kiem mã `cot-loi-tuan-<n>-<môn>`, lần đầu là số đo, lần mới nhất từ
  `bai_lam.cac_lan`) rồi so. Hàm đang chạy chưa có khối này thì báo cáo ghi chú và bỏ qua. Thử trên PGlite: `node cong-cu/luyen-de/thu_ho_so_cot_loi.mjs .`
- Kết quả ghi vào `00 ĐIỀU PHỐI/BẢNG SỰ THẬT/DOI CHIEU HO SO <yyyy-mm-dd>.md`; lệch thì thoát mã 1.
- Cần: Supabase CLI đã đăng nhập trên máy cô (`supabase db query --read-only`), Node 18+.

Hẹn giờ 23:00 mỗi đêm trên máy cô (máy cần bật):
`~/Library/LaunchAgents/org.tramtuduy.doi-chieu-ho-so.plist` chạy `~/.local/bin/doi-chieu-ho-so.sh`, nhật ký ở
`~/Library/Logs/doi-chieu-ho-so.log`. Tắt: `launchctl bootout gui/$(id -u)/org.tramtuduy.doi-chieu-ho-so`.

## Kỹ năng phòng thi, điểm kiến thức, các lần làm (G12, G10)
- Hàm `public.ld_ho_so_diem(p_ma)` (migration 20261221000001, 20261221000003): `phongThi` (KN03, KN06, KN07, KN08 dạng [đạt, quan sát]),
  `khongCan`, `diemKT` (mỗi phiếu Tầng 3: điểm Đã nắm / Đang nắm / Cần gỡ, dấu Đã gỡ), `cacLan` (số đo, lần gần nhất, số lần luyện thêm).
- `tinh-phong-thi.mjs` tính lại cả bốn khối từ bảng gốc; `doi-chieu.mjs` tự bỏ qua khi kho chưa có hàm.
- Tuần đã đăng chưa có diemKT: `python3 cong-cu/ho-so/tao-diem-kt-tuan.py <tuan-n.json> <tệp .sql>` sinh migration chỉ thêm khoá.
- Thử: `node cong-cu/luyen-de/thu_g12.mjs` (PGlite).

## Ảnh chụp tiến trình (G11, QĐ-097)
- `node cong-cu/ho-so/chup-tien-trinh.mjs [--chi THU-CO]` ghi `00 ĐIỀU PHỐI/BẢNG SỰ THẬT/ANH TIEN TRINH <ngày>.md` và `.json`.
- Lịch: `lich-chup.json` (23/12 THU-CO, 30/12 thật). launchd: `launchd/` (cách cài ghi trong `launchd/chup-tien-trinh.sh`).
