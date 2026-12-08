-- Thư báo yêu cầu tài khoản (cô Trang 08/12/2026): mỗi yêu cầu mới ở /dang-ky/ gửi một thư tới Gmail các cô.
-- Máy cơ sở dữ liệu gọi edge function thu-bao-yeu-cau (supabase/functions/) qua pg_net, chạy nền,
-- nên trang Đăng ký không phải chờ và tk_gui không bao giờ hỏng vì thư.
-- Hàm tự đọc dòng và giữ chỗ bằng thu_bao_luc: mỗi yêu cầu đúng một thư; gọi lại dòng đã báo thì không gửi.
-- Địa chỉ người gửi, mật khẩu ứng dụng, người nhận nằm trong bí mật Supabase, không nằm ở đây.

-- Máy thử cục bộ (PGlite) không có pg_net: bỏ qua; trigger vẫn chạy, lời gọi thư hỏng thì chỉ cảnh báo.
do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net chưa có (máy thử): bỏ qua thư báo';
end $$;

alter table public.yeu_cau_tai_khoan add column if not exists thu_bao_luc timestamptz;   -- lúc thư báo đã gửi

create or replace function noi_bo.tk_goi_thu_bao(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/thu-bao-yeu-cau',
    body := jsonb_build_object('id', p_id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then
  raise warning 'thu_bao_yeu_cau: %', sqlerrm;   -- thư hỏng không làm hỏng yêu cầu
end $$;

create or replace function noi_bo.tk_bao_moi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform noi_bo.tk_goi_thu_bao(new.id);
  return null;
end $$;

drop trigger if exists bao_yeu_cau_tai_khoan on public.yeu_cau_tai_khoan;
create trigger bao_yeu_cau_tai_khoan after insert on public.yeu_cau_tai_khoan
  for each row execute function noi_bo.tk_bao_moi();

revoke execute on function noi_bo.tk_goi_thu_bao(uuid), noi_bo.tk_bao_moi() from public, anon, authenticated;
