#!/bin/bash
# Đợt 19/12/2026, lệnh 3: màn Chấm phiếu giấy đủ bốn phần (thêm Làm văn Tiếng Việt). Cô Trang chạy SAU khi phiên Review mã soát (QĐ-085).
# Chạy: bash cong-cu/dot-19-12/3-cham-du-bon-phan.sh <mã bản web đã soát>
# Chạy trước hay sau lệnh 2 đều được. Hỏng ở bước nào thì dừng ở bước đó; chạy lại từ đầu vẫn an toàn.
set -euo pipefail
cd "$(dirname "$0")/../.."
KHO=pqildzyhzpudfkjinhyx
WEB=${1:?Thiếu mã bản web đã soát}
trap 'echo; echo "DỪNG: bước trên chưa xong. Cô chụp màn hình gửi Claude, chưa cần làm gì thêm."' ERR
hoi() { supabase db query --remote=$KHO --read-only --output-format json "$1" | sed -nE 's/.*"kq": *"?([0-9]+)"?.*/\1/p'; }

echo "1. Kiểm đúng bản đã soát"
git diff --quiet HEAD
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "$WEB^{commit}")" ]]
git fetch -q origin; git merge-base --is-ancestor origin/main "$WEB"
echo "   đúng bản"
echo "2. Thêm khung chấm Làm văn vào kho"
supabase db query --remote=$KHO --yes -f supabase/migrations/20261223000003_cham_lam_van.sql >/dev/null
[[ "$(hoi "select count(*) as kq from public.cham_phieu_khung")" == 19 ]]
[[ "$(hoi "select sum(toi_da)::int as kq from public.cham_phieu_khung where loai = 'viet_van'")" == 12 ]]
echo "   đủ 19 mục chấm, Làm văn 12 điểm"
echo "3. Đưa trang tramtuduy.org lên mạng"
git push origin "$WEB:main"
echo; echo "XONG LỆNH 3. Khoảng 3 phút sau mở Bàn làm việc, Chấm phiếu giấy để xem bốn phần."
