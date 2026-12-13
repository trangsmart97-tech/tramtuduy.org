#!/bin/zsh
# Ảnh chụp tiến trình (G11, QĐ-097): launchd chạy 12:05, 15:05, 18:05, 21:05 và mỗi lần mở máy; công cụ tự xem lich-chup.json
# (chụp lần đã tới ngày, trễ tối đa 2 ngày nếu máy tắt đúng ngày; đã có tệp thì thôi).
# Cài (cô chạy một lần):
#   cp cong-cu/ho-so/launchd/chup-tien-trinh.sh ~/.local/bin/ && chmod +x ~/.local/bin/chup-tien-trinh.sh
#   cp cong-cu/ho-so/launchd/org.tramtuduy.chup-tien-trinh.plist ~/Library/LaunchAgents/
#   launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/org.tramtuduy.chup-tien-trinh.plist
export PATH="/Users/duongthithuytrang/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export HOME="/Users/duongthithuytrang"
GOC="/Users/duongthithuytrang/Desktop/DỰ ÁN TÀI LIỆU LUYỆN THI TRẦN ĐẠI NGHĨA"
TEP="$GOC/cong-tramtuduy/cong-cu/ho-so/chup-tien-trinh.mjs"
# Chưa vào main thì dùng bản ở nhánh nang-cap/g12-phong-thi.
[ -f "$TEP" ] || TEP="$GOC/cong-tramtuduy-nhanh/g12-phong-thi/cong-cu/ho-so/chup-tien-trinh.mjs"
echo "=== $(date '+%Y-%m-%d %H:%M') $TEP"
for i in {1..10}; do curl -s -m 5 -o /dev/null https://luyende.tramtuduy.org/ && break; sleep 30; done
exec node "$TEP" --theo-lich
