#!/bin/bash
# Đợt 19/12/2026, lệnh 2: việc tự chạy trên máy chủ mỗi ngày (đối chiếu hồ sơ 23:00, kiểm đề Tầng 3 17:00, ảnh chụp tiến trình 23/12 và 30/12).
# Chạy SAU lệnh 1, TRƯỚC 12:00 ngày 23/12/2026. Khoá do dat-khoa.sh tự sinh, không hiện ra màn hình. Chạy lại vẫn an toàn (khoá được thay mới).
set -euo pipefail
cd "$(dirname "$0")/../.."
KHO=pqildzyhzpudfkjinhyx
trap 'echo; echo "DỪNG: bước trên chưa xong. Cô chụp màn hình gửi Claude, chưa cần làm gì thêm."' ERR
chay() { supabase db query --remote=$KHO --yes -f "$1" >/dev/null; echo "   xong: $(basename "$1")"; }
dua() { supabase functions deploy "$1" --remote=$KHO --yes --no-verify-jwt --use-api; }

echo "1. Bật bộ hẹn giờ của máy chủ"
supabase db query --remote=$KHO --yes "create extension if not exists pg_cron;" >/dev/null
echo "2. Đặt khoá (không hiện ra màn hình)"
bash cong-cu/ho-so/may-chu/dat-khoa.sh
echo "3. Đối chiếu hồ sơ mỗi đêm"
dua doi-chieu-ho-so; chay supabase/migrations/20261220100001_doi_chieu_may_chu.sql
echo "4. Điểm kiến thức tuần 1, tuần 2 và các lần làm lại"
chay supabase/migrations/20261221000002_diem_kt_tuan_1.sql
chay supabase/migrations/20261221000003_g10_lam_lai_ho_so.sql
chay supabase/migrations/20261221000004_diem_kt_tuan_2.sql
echo "5. Ảnh chụp tiến trình"
dua chup-tien-trinh; chay supabase/migrations/20261221000005_g11_chup_may_chu.sql
echo "6. Kiểm đề Tầng 3 mỗi ngày"
dua kiem-de-tang3; chay supabase/migrations/20261222000001_kiem_de_tang3.sql
echo "7. Gọi thử một lần, kèm thư thử vào Gmail của cô"
supabase db query --remote=$KHO --yes "select noi_bo.doi_chieu_goi(true); select noi_bo.kiem_de_goi(true);" >/dev/null
sleep 60
supabase db query --remote=$KHO --read-only "select (select count(*) from cron.job where active and jobname in ('doi-chieu-ho-so','chup-tien-trinh','kiem-de-tang3')) as hen_gio_phai_la_3, (select so_hs from noi_bo.doi_chieu_lan order by luc desc limit 1) as so_hoc_sinh, (select coalesce(loi,'không có') from noi_bo.doi_chieu_lan order by luc desc limit 1) as loi_doi_chieu"
echo; echo "XONG LỆNH 2. Cô xem Gmail có hai thư thử là được."
