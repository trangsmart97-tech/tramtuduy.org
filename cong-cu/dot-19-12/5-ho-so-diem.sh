#!/bin/bash
# Đợt 19/12/2026, lệnh 5: điểm kiến thức từng phiếu, kỹ năng phòng thi, các lần làm bài trên hồ sơ (học sinh, ba mẹ, cô). Cô Trang chạy SAU khi phiên Review mã soát (QĐ-085).
# Chạy SAU lệnh 4 và lệnh 2: bash cong-cu/dot-19-12/5-ho-so-diem.sh <mã bản web đã soát>
# Hỏng ở bước nào thì dừng ở bước đó; chạy lại từ đầu vẫn an toàn. Không đổi điểm hay bài làm nào: phần kho chỉ thêm một hàm đọc.
# Dòng so sánh nào cũng có "|| false" hoặc "|| { …; false; }": bash 3.2 trên máy cô không tự dừng ở dòng [[ … ]] sai.
set -euo pipefail
cd "$(dirname "$0")/../.."
KHO=pqildzyhzpudfkjinhyx
WEB=${1:?Thiếu mã bản web đã soát}
MIG=supabase/migrations/20261224000001_ho_so_diem_trang_co.sql
trap 'echo; echo "DỪNG: bước trên chưa xong. Cô chụp màn hình gửi Claude, chưa cần làm gì thêm."' ERR
# Hỏi kho một con số (chỉ đọc). Không đọc được thì trả rỗng, phép so phía dưới sẽ dừng.
hoi() { supabase db query --remote=$KHO --read-only --output-format json "$1" | sed -nE 's/.*"kq": *"?([0-9]+)"?.*/\1/p'; }

echo "1. Kiểm đúng bản đã soát"
git diff --quiet HEAD || { echo "   Thư mục còn chỗ sửa chưa lưu."; false; }
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "$WEB^{commit}")" ]] || { echo "   Thư mục này không ở đúng bản $WEB."; false; }
[[ -f "$MIG" ]] || { echo "   Thiếu tệp $MIG."; false; }
git fetch -q origin
git merge-base --is-ancestor origin/main "$WEB" || { echo "   Trang đang chạy có phần mới mà bản này chưa có."; false; }
echo "   đúng bản"

echo "2. Kiểm kho đã chạy lệnh 2"
CO="$(hoi "select count(*) as kq from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'noi_bo' and p.proname = 'ld_cac_lan_hs'")" || CO=""
[[ -n "$CO" ]] || { echo "   Chưa đọc được kho (xem dòng lỗi phía trên)."; false; }
[[ "$CO" == 1 ]] || { echo "   Lệnh 2 chưa chạy xong: cô chạy lệnh 2 trước, rồi chạy lại lệnh 5."; false; }
echo "   đã có"

echo "3. Đưa trang tramtuduy.org lên mạng"
git push origin "$WEB:main"

echo "4. Thêm hàm đọc hồ sơ cho trang cô và ba mẹ"
supabase db query --remote=$KHO --yes -f "$MIG" >/dev/null
DUNG="$(hoi "select (to_regprocedure('public.cl_ho_so_diem(uuid)') is not null and has_function_privilege('authenticated', 'public.cl_ho_so_diem(uuid)', 'execute') and not has_function_privilege('anon', 'public.cl_ho_so_diem(uuid)', 'execute'))::int as kq")" || DUNG=""
[[ "$DUNG" == 1 ]] || { echo "   Hàm chưa có, hoặc quyền gọi hàm chưa đúng."; false; }
echo "   hàm đã có; người chưa đăng nhập không gọi được"
echo; echo "XONG LỆNH 5. Khoảng 3 phút sau mở Bàn làm việc, vào Hồ sơ một học sinh để xem khối Điểm kiến thức từng phiếu."
