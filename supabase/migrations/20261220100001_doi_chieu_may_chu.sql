-- Đối chiếu hồ sơ chạy trên máy chủ 23:00 mỗi đêm, lệch thì gửi thư cho cô (G5, QĐ-099 câu 1, QĐ-102; cô Trang duyệt 14/12, QĐ-104).
-- CHƯA ÁP: cô Trang chạy một lệnh sau khi Review mã 2 soát. Chạy lại vẫn an toàn.
--
-- Trước đây đối chiếu chỉ chạy trên máy cô lúc 23:00 (launchd); máy tắt là bỏ lỡ (11/12–13/12 lỡ hai đêm).
-- Nay: pg_cron gọi Edge Function doi-chieu-ho-so lúc 23:00 giờ Việt Nam mỗi đêm. Hàm tính lại hồ sơ từ bảng gốc, so với gói số trang web nhận
-- (cùng mã với công cụ trên máy cô: supabase/functions/_shared/ho-so/doi-chieu-loi.mjs), rồi ghi một dòng vào bảng dưới đây.
-- Máy cô mở lên thì kéo báo cáo mới nhất về BẢNG SỰ THẬT (cong-cu/ho-so/doi-chieu.mjs --tu-dong); máy chủ chưa chạy thì máy cô tự chạy.
--
-- 1. noi_bo.doi_chieu_lan: mỗi lần đối chiếu một dòng (giữ 30 ngày). Không có mã học sinh. Chỉ máy chủ đọc, ghi
--    (bật RLS, không chính sách nào; vai chỉ đọc của Supabase CLI đọc được để máy cô kéo về).
-- 2. noi_bo.doi_chieu_goi(p_thu): gọi Edge Function bằng pg_net, kèm bí mật lấy từ Vault (tên doi_chieu_khoa). Chưa có bí mật thì
--    chỉ cảnh báo, không gọi.
-- 3. Hẹn giờ pg_cron 'doi-chieu-ho-so' lúc 23:00 giờ Việt Nam (16:00 UTC) mỗi đêm. Kho chưa có pg_cron thì bật luôn (Supabase cho phép);
--    nơi không có pg_cron (bản thử PGlite) thì bỏ qua phần này.
-- Cô làm thêm hai việc ngoài migration (lệnh soạn sẵn trong cong-cu/ho-so/README.md, mục "Máy chủ"):
--    đặt bí mật DOI_CHIEU_KHOA (cùng giá trị vào Vault), và đẩy Edge Function doi-chieu-ho-so.

-- ===== 1. Bảng kết quả =====
create table if not exists noi_bo.doi_chieu_lan (
  id bigint generated always as identity primary key,
  luc timestamptz not null default now(),
  nguon text not null default 'may_chu' check (nguon in ('may_chu', 'may_co')),
  so_hs int,
  so_lech int,
  so_de_y int,                      -- số dòng "Cần cô để ý": bài chờ chấm quá 2 ngày, lượt bỏ dở
  tom_tat jsonb not null default '{}'::jsonb,
  bao_cao text,                     -- báo cáo đầy đủ (markdown), như tệp DOI CHIEU HO SO <ngày>.md
  loi text                          -- lần chạy hỏng: lời báo lỗi (không có mã học sinh)
);
create index if not exists doi_chieu_lan_luc on noi_bo.doi_chieu_lan (luc desc);
alter table noi_bo.doi_chieu_lan enable row level security;
revoke all on noi_bo.doi_chieu_lan from public, anon, authenticated;

-- ===== 2. Gọi Edge Function =====
drop function if exists noi_bo.doi_chieu_goi();
-- p_thu = true: gửi một thư thử cho cô dù khớp hay lệch (kiểm đường thư sau khi cài).
create or replace function noi_bo.doi_chieu_goi(p_thu boolean default false) returns bigint
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select s.decrypted_secret into k from vault.decrypted_secrets s where s.name = 'doi_chieu_khoa' limit 1;
  if k is null then
    raise warning 'doi_chieu_goi: Vault chưa có bí mật doi_chieu_khoa, chưa gọi đối chiếu.';
    return null;
  end if;
  return net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/doi-chieu-ho-so',
    body := jsonb_build_object('thu', coalesce(p_thu, false)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-doi-chieu-khoa', k),
    timeout_milliseconds := 120000);
end $$;
revoke execute on function noi_bo.doi_chieu_goi(boolean) from public, anon, authenticated;

-- ===== 3. Hẹn giờ 23:00 mỗi đêm =====
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    -- Thiếu quyền bật pg_cron thì không làm hỏng cả migration (bảng, hàm ở trên vẫn tạo): báo cảnh báo, cô bật tay rồi chạy lại.
    begin
      create extension if not exists pg_cron with schema pg_catalog;
    exception when others then
      raise warning 'Chưa bật được pg_cron (%). Cô bật ở Supabase Dashboard → Database → Extensions → pg_cron, rồi chạy lại migration này.', sqlerrm;
      return;
    end;
    execute $q$select cron.schedule('doi-chieu-ho-so', '0 16 * * *', 'select noi_bo.doi_chieu_goi()')$q$;
  else
    raise notice 'Không có pg_cron ở đây: bỏ qua hẹn giờ đối chiếu.';
  end if;
end $$;

-- Kiểm sau khi chạy (chỉ đọc):
--   select jobname, schedule, active from cron.job where jobname = 'doi-chieu-ho-so';             -- 1 dòng, 0 16 * * * (23:00 VN), true
--   select luc, so_hs, so_lech, so_de_y, loi from noi_bo.doi_chieu_lan order by luc desc limit 3;  -- sau 23:00
