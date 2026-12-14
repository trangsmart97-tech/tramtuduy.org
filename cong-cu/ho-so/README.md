# Công cụ hồ sơ

Đối chiếu mọi số trên hồ sơ học tập với bảng bài làm thật (QĐ-082 điều 5). Chỉ đọc.

**Một bản mã, hai nơi chạy (G5, QĐ-099):** phần tính và so ở `supabase/functions/_shared/ho-so/doi-chieu-loi.mjs`
(cùng `tinh-viet.mjs`, `tinh-tu-vung.mjs`, `tinh-cot-loi.mjs`, `tinh-phong-thi.mjs`, `tinh-nghe.mjs` trong thư mục đó; `cong-cu/ho-so/tinh-*.mjs` chỉ là tệp chuyển tiếp).
- **Máy chủ, 23:00 mỗi đêm (QĐ-104):** pg_cron (16:00 UTC) → `noi_bo.doi_chieu_goi()` → Edge Function `doi-chieu-ho-so` → một dòng trong
  `noi_bo.doi_chieu_lan` (báo cáo + tóm tắt, không có mã học sinh, giữ 30 ngày). Máy cô tắt vẫn chạy.
  Hồ sơ học sinh thật (HS-…) có chỗ lệch, hoặc lần chạy hỏng: gửi thư từ Gmail của cô tới chính cô (bí mật Gmail dùng chung với
  thư báo yêu cầu; muốn đổi người nhận thì đặt `DOI_CHIEU_NHAN`). Thư chỉ ghi mã HS-xx, không ghi tên.
- **Máy cô:** `doi-chieu.mjs` (đọc bằng Supabase CLI, giao dịch chỉ đọc).

Phần so: bậc chủ đề, kỹ năng, từng chủ đề, bài Tầng 3 trong 7 ngày, chỗ cần gỡ, Đề đầu vào, bài gốc, bài viết và kỹ năng viết (G9),
Từ vựng (G3); G4: bậc năm việc nghe (so `ln_doi_tai`), thẻ Mốc và thi thử (so `ld_moc`). Cốt lõi (G2, `tinh-cot-loi.mjs`): khối `cotLoi` tính lại từ bài tu_kiem `cot-loi-tuan-<n>-<môn>` (lần đầu là số đo, lần mới nhất từ `bai_lam.cac_lan`); thử `node cong-cu/luyen-de/thu_ho_so_cot_loi.mjs .`
Phần "Cần cô để ý" (không tính là lệch): câu chờ cô chấm quá 2 ngày, bài viết chờ chấm hay duyệt kỹ năng quá 2 ngày,
lượt làm bài bắt đầu quá 3 giờ mà chưa nộp.

Khối nghe (câu 5–6, G8; `tinh-nghe.mjs` trong lõi chung): tính lại `sanSang`, `soDuHaiLuot`, `chac`, `tuiTu` của `ln_doi_tai` và bài đã nghe của `ln_vao`
từ `bai_lam`, `ln_lam`, `cau_tra_loi`, `ln_cau`, `dap_an_nghe` rồi so. Migration `20261219300001` chưa áp thì chỉ so bài đã nghe.
Thử trên PGlite: `node cong-cu/luyen-de/thu_nghe_san_sang.mjs .`

## Chạy trên máy cô
- `node cong-cu/ho-so/doi-chieu.mjs`: đối chiếu ngay trên máy cô.
- `node cong-cu/ho-so/doi-chieu.mjs --tu-dong`: lấy bản máy chủ nếu chạy trong 2 giờ qua; không thì tự đối chiếu.
- `node cong-cu/ho-so/doi-chieu.mjs --ban-moi`: chạy thử bản hàm trong migration mới nhất của hồ sơ trước khi áp.
- Thêm `--khong-ghi` để chỉ in ra màn hình.
- Kết quả: `00 ĐIỀU PHỐI/BẢNG SỰ THẬT/DOI CHIEU HO SO <yyyy-mm-dd>.md` và `DOI CHIEU GAN NHAT.md` (một dòng);
  Bảng sự thật (`cong-cu/bang-su-that/tao.mjs`) ghi ở dòng đầu "Đối chiếu gần nhất lúc…", quá 26 giờ thì điều phối báo cô.
- Hẹn giờ: `may-co/doi-chieu-ho-so.sh` (chép vào `~/.local/bin/`) và `may-co/org.tramtuduy.doi-chieu-ho-so.plist`
  (chép vào `~/Library/LaunchAgents/`): 21:45 mỗi tối (QĐ-104 câu 3) và mỗi lần mở máy. Nhật ký `~/Library/Logs/doi-chieu-ho-so.log`.
  Tắt: `launchctl bootout gui/$(id -u)/org.tramtuduy.doi-chieu-ho-so`.
- Thử trên PGlite: `cd cong-cu/luyen-de && node thu_doi_chieu_may_chu.mjs ../..` (G4, G5) và `node thu_ho_so_ky_nang_viet.mjs ../..` (G9).

## Máy chủ: việc cô làm một lần (sau khi phiên Review mã đẩy nhánh lên main)
Chạy trong thư mục `cong-tramtuduy`, lần lượt:
1. Đặt khoá (máy tự sinh, không hiện ra màn hình, cùng một giá trị vào Vault và Edge Function; chạy lại được, lần sau là thay khoá):
   `bash cong-cu/ho-so/may-chu/dat-khoa.sh`
2. Đẩy Edge Function: `supabase functions deploy doi-chieu-ho-so --project-ref pqildzyhzpudfkjinhyx --no-verify-jwt --use-api`
3. Áp migration (bật pg_cron, tạo bảng, hẹn giờ): `supabase db query --remote=pqildzyhzpudfkjinhyx --yes -f supabase/migrations/20261220100001_doi_chieu_may_chu.sql`
   Kho thật chưa bật pg_cron (kiểm 13/12): migration tự chạy `create extension if not exists pg_cron`. Nếu thấy cảnh báo
   "Chưa bật được pg_cron" (bảng và hàm vẫn tạo xong, chỉ thiếu hẹn giờ), cô bật tay: Supabase Dashboard → Database → Extensions → tìm `pg_cron` → bật, rồi chạy lại bước 3
   (chạy lại an toàn: hẹn giờ cùng tên được thay, không nhân đôi).
4. Gọi thử một lần, kèm một thư thử vào Gmail của cô: `printf "select noi_bo.doi_chieu_goi(true);" > /tmp/g.sql && supabase db query --remote=pqildzyhzpudfkjinhyx --yes -f /tmp/g.sql && rm /tmp/g.sql`

Cách kiểm (chỉ đọc), khoảng 1 phút sau bước 4:
`printf "select luc, so_hs, so_lech, so_de_y, loi from noi_bo.doi_chieu_lan order by luc desc limit 1; select jobname, schedule, active from cron.job;" > /tmp/x.sql && supabase db query --remote=pqildzyhzpudfkjinhyx --read-only -f /tmp/x.sql && rm /tmp/x.sql`
→ một dòng mới, `loi` trống, `so_hs` = 9; hẹn giờ `doi-chieu-ho-so` `0 16 * * *` (23:00 giờ Việt Nam) `true`;
   Gmail của cô có thư "[Thư thử] Đối chiếu hồ sơ …". Không thấy thư: xem `tom_tat->>'thu'` của dòng ấy (`chua_cau_hinh`: thiếu bí mật Gmail của hàm thư báo).

## Kỹ năng phòng thi, điểm kiến thức, các lần làm (G12, G10)
- Hàm `public.ld_ho_so_diem(p_ma)` (migration 20261221000001, 20261221000003): `phongThi` (KN03, KN06, KN07, KN08 dạng [đạt, quan sát]),
  `khongCan`, `diemKT` (mỗi phiếu Tầng 3: điểm Đã nắm / Đang nắm / Cần gỡ, dấu Đã gỡ), `cacLan` (số đo, lần gần nhất, số lần luyện thêm).
- `tinh-phong-thi.mjs` (lõi chung `supabase/functions/_shared/ho-so/`) tính lại cả bốn khối từ bảng gốc; đối chiếu (máy chủ và máy cô) tự bỏ qua khi kho chưa có hàm.
- Tuần đã đăng chưa có diemKT: `python3 cong-cu/ho-so/tao-diem-kt-tuan.py <tuan-n.json> <tệp .sql>` sinh migration chỉ thêm khoá.
- Thử: `node cong-cu/luyen-de/thu_g12.mjs` (PGlite).

## Ảnh chụp tiến trình (G11, QĐ-097)
- `node cong-cu/ho-so/chup-tien-trinh.mjs [--chi THU-CO]` ghi `00 ĐIỀU PHỐI/BẢNG SỰ THẬT/ANH TIEN TRINH <ngày>.md` và `.json`.
- Lịch: `lich-chup.json` (23/12 THU-CO, 30/12 thật). launchd: `launchd/` (cách cài ghi trong `launchd/chup-tien-trinh.sh`).
