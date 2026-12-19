#!/bin/bash
# Đặt hoặc thay khoá DOI_CHIEU_KHOA dùng chung cho Edge Function doi-chieu-ho-so (và chup-tien-trinh của G11), G5, QĐ-099.
# Một giá trị vào hai nơi: Vault (tên doi_chieu_khoa, pg_cron đọc để gọi) và bí mật của Edge Function.
# Chạy lại lúc nào cũng được: Vault có rồi thì thay (update_secret), chưa có thì tạo; ghi Vault TRƯỚC rồi mới đặt bí mật hàm,
# nên nếu bước sau hỏng thì chạy lại lệnh này là hai nơi khớp lại.
# Khoá do máy sinh, không hiện ra màn hình, không nằm trên dòng lệnh; tệp tạm chỉ chủ máy đọc được và luôn bị xoá khi xong hay hỏng.
# Chạy: bash cong-cu/ho-so/may-chu/dat-khoa.sh   (cần Supabase CLI đã đăng nhập)
set -euo pipefail
DU_AN=pqildzyhzpudfkjinhyx
umask 077
F=$(mktemp); E=$(mktemp)
trap 'rm -f "$F" "$E"' EXIT
K=$(openssl rand -hex 32)
cat > "$F" <<SQL
do \$\$ declare v uuid; begin
  select id into v from vault.secrets where name = 'doi_chieu_khoa';
  if v is null then perform vault.create_secret('$K', 'doi_chieu_khoa');
  else perform vault.update_secret(v, '$K'); end if;
end \$\$;
SQL
printf 'DOI_CHIEU_KHOA=%s\n' "$K" > "$E"
unset K
supabase db query --remote="$DU_AN" --yes -f "$F" >/dev/null
supabase secrets set --remote="$DU_AN" --yes --env-file "$E" >/dev/null
echo "Đã đặt khoá đối chiếu (Vault và Edge Function cùng một giá trị)."
