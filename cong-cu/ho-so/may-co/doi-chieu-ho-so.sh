#!/bin/zsh
# Đối chiếu hồ sơ trên máy cô (G5, QĐ-099): launchd chạy lúc 21:45 (trước giờ tắt máy 22:30, QĐ-104 câu 3) và mỗi lần mở máy (RunAtLoad).
# Bản chính chạy trên máy chủ 23:00 mỗi đêm; ở đây --tu-dong kéo bản máy chủ vừa chạy về BẢNG SỰ THẬT,
# máy chủ chưa chạy hay đã cũ hơn 2 giờ thì tự đối chiếu trên máy cô.
# Cài: chép vào ~/.local/bin/doi-chieu-ho-so.sh; plist cùng thư mục vào ~/Library/LaunchAgents/.
export PATH="/Users/duongthithuytrang/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export HOME="/Users/duongthithuytrang"
GOC="/Users/duongthithuytrang/Desktop/DỰ ÁN TÀI LIỆU LUYỆN THI TRẦN ĐẠI NGHĨA"
TEP="$GOC/cong-tramtuduy/cong-cu/ho-so/doi-chieu.mjs"
echo "=== $(date '+%Y-%m-%d %H:%M') $TEP"
# Vừa mở máy thì mạng có thể chưa lên: chờ tối đa 5 phút.
for i in {1..10}; do curl -s -m 5 -o /dev/null https://luyende.tramtuduy.org/ && break; sleep 30; done
exec node "$TEP" --tu-dong
