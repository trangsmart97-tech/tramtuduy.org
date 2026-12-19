#!/bin/bash
# Đợt 19/12/2026, lệnh 1: mở Cốt lõi trên web, bàn các cô, chấm phiếu giấy, điểm danh. Cô Trang chạy SAU khi phiên Review mã soát (QĐ-085).
# Chạy: bash cong-cu/dot-19-12/1-cot-loi-va-web.sh <mã bản web đã soát> <mã bản luyende đã soát>
# Hỏng ở bước nào thì dừng ngay ở bước đó. Chạy lại từ đầu vẫn an toàn: cập nhật kho chạy lại được, bài kho đã có thì bỏ qua. Không chạy lại sau khi đã chạy lệnh 2.
set -euo pipefail
cd "$(dirname "$0")/../.."
KHO=pqildzyhzpudfkjinhyx
WEB=${1:?Thiếu mã bản web đã soát}; LD=${2:?Thiếu mã bản luyende đã soát}
LUYENDE="$(cd ../luyende-cot-loi-web && pwd)"
trap 'echo; echo "DỪNG: bước trên chưa xong. Cô chụp màn hình gửi Claude, chưa cần làm gì thêm."' ERR
chay() { supabase db query --remote=$KHO --yes -f "$1" >/dev/null; echo "   xong: $(basename "$1")"; }

# Hỏi kho một con số (chỉ đọc). Không đọc được số thì trả rỗng, mọi phép so phía dưới sẽ dừng hoặc báo thiếu.
hoi() { supabase db query --remote=$KHO --read-only --output-format json "$1" | sed -nE 's/.*"kq": *"?([0-9]+)"?.*/\1/p'; }

echo "0. Kiểm đúng bản đã soát, đủ tệp"
[[ "$(hoi "select (to_regprocedure('noi_bo.kiem_de_goi(boolean)') is not null)::int as kq")" == 0 ]] || { echo "   Lệnh 2 đã chạy rồi: không chạy lại lệnh 1."; false; }
git diff --quiet HEAD
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "$WEB^{commit}")" ]]
git fetch -q origin; git merge-base --is-ancestor origin/main "$WEB"
git -C "$LUYENDE" fetch -q origin; git -C "$LUYENDE" merge-base --is-ancestor origin/main "$LD"
echo "   đúng bản"

echo "1. Cập nhật kho dữ liệu (8 phần)"
for m in 20261220000001_ho_so_cot_loi 20261219210001_cot_loi_lam_lai 20261219210003_moc_lam_lai 20261219210004_tn_cot_loi_dung_tuan \
         20261220100002_diem_danh 20261221000001_g12_phong_thi_diem_kt 20261223000001_tv_co_bang 20261223000002_cham_phieu_giay; do
  # Phần chấm phiếu giấy tạo bảng mới, chỉ chạy được một lần: kho đã có thì bỏ qua.
  if [[ $m == 20261223000002* && "$(hoi "select (to_regclass('public.cham_phieu_khung') is not null)::int as kq")" == 1 ]]; then echo "   kho đã có, bỏ qua: $m"; continue; fi
  chay "supabase/migrations/$m.sql"
done

echo "2. Đăng 10 bài Cốt lõi (tuần 1 và tuần 2)"
for t in 1 2; do for m in toan tieng-anh tieng-viet khoa-hoc ls-dl; do
  ma="cot-loi-tuan-$t-$m"; f="supabase/.temp/dang-de-$ma.sql"
  if [[ "$(hoi "select count(*) as kq from public.de_thi where ma = '$ma'")" == 1 ]]; then echo "   kho đã có, bỏ qua: $ma"
  elif [[ -f "$f" ]]; then chay "$f"; rm "$f"
  else echo "   THIẾU tệp đăng của $ma"; false; fi
done; done
[[ "$(hoi "select count(*) as kq from public.de_thi where ma ~ '^cot-loi-tuan-[12]-' and dong > now()")" == 10 ]]

echo "3. Đóng ba bài Cốt lõi cũ (giữ nguyên điểm các bạn đã làm)"
chay supabase/migrations/20261219210002_dong_cot_loi_cu.sql

echo "4. Đưa trang làm bài luyende và trang tramtuduy.org lên mạng"
git -C "$LUYENDE" push origin "$LD:main"
git push origin "$WEB:main"

echo "5. Đối chiếu (chỉ đọc)"
supabase db query --remote=$KHO --read-only "select (select count(*) from public.de_thi where ma ~ '^cot-loi-tuan-[12]-' and dong > now()) as bai_moi_phai_la_10, (select count(*) from public.de_thi where ma in ('cot-loi-tuan-1','cot-loi-tuan-2','cot-loi-tuan-3') and dong > now()) as bai_cu_con_mo_phai_la_0, (select count(*) from public.cham_phieu_khung) as khung_cham_phai_la_14"
echo; echo "XONG LỆNH 1. Khoảng 3 phút sau mở tramtuduy.org để xem."
