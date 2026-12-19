#!/bin/bash
# Đợt 19/12/2026, lệnh 4: đang học từ vựng mà bấm quay lại thì về phòng từ vựng. Cô Trang chạy SAU khi phiên Review mã soát (QĐ-085).
# Chạy: bash cong-cu/dot-19-12/4-quay-lai-tu-vung.sh <mã bản web đã soát>
# Chỉ đưa trang lên mạng, không đổi kho dữ liệu. Chạy lại vẫn an toàn.
set -euo pipefail
cd "$(dirname "$0")/../.."
WEB=${1:?Thiếu mã bản web đã soát}
trap 'echo; echo "DỪNG: bước trên chưa xong. Cô chụp màn hình gửi Claude, chưa cần làm gì thêm."' ERR

echo "1. Kiểm đúng bản đã soát"
git diff --quiet HEAD
[[ "$(git rev-parse HEAD)" == "$(git rev-parse "$WEB^{commit}")" ]]
git fetch -q origin; git merge-base --is-ancestor origin/main "$WEB"
echo "   đúng bản"
echo "2. Đưa trang tramtuduy.org lên mạng"
git push origin "$WEB:main"
echo; echo "XONG LỆNH 4. Khoảng 3 phút sau mở Từ vựng, vào một bài rồi bấm quay lại để xem."
