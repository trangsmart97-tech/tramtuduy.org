-- Thư báo lời ngỏ (cô Trang 12/12/2026): mỗi lần ba mẹ gửi "Đăng ký đánh giá đầu vào" (bảng loi_ngo),
-- một thư về Gmail của cô Trang để cô biết sớm nhất và hẹn tư vấn. Cô Trang làm việc trực tiếp trước, xong mới chuyển cô Ngọc.
-- Làm giống thư báo yêu cầu tài khoản (20261210000001): máy cơ sở dữ liệu gọi edge function thu-bao-loi-ngo qua pg_net, chạy nền,
-- nên trang Đăng ký không phải chờ và loi_ngo_gui không bao giờ hỏng vì thư. Mỗi lời ngỏ đúng một thư (giữ chỗ bằng thu_bao_luc).
-- Cần chạy sau 20261218000101_loi_ngo.sql. Địa chỉ, mật khẩu ứng dụng Gmail nằm trong bí mật Supabase (đã có), không nằm ở đây.

do $$ begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net chưa có (máy thử): bỏ qua thư báo';
end $$;

alter table public.loi_ngo add column if not exists thu_bao_luc timestamptz;   -- lúc thư báo đã gửi
-- Trần thư (review-ma 12/12): Gmail cô Trang dùng chung với thư đăng nhập (loi-vao) và các thư báo khác, hạn khoảng 500 thư/ngày.
-- Kẻ phá đổi số gửi dồn thì chỉ 20 thư/giờ và 60 thư/24 giờ được gửi; phần vượt đánh dấu bỏ qua, không thử lại, vẫn nằm ở Bàn làm việc.
alter table public.loi_ngo add column if not exists thu_bao_bo_qua boolean not null default false;

create or replace function noi_bo.ln_goi_thu_bao(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/thu-bao-loi-ngo',
    body := jsonb_build_object('id', p_id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 20000);
exception when others then
  raise warning 'thu_bao_loi_ngo: %', sqlerrm;   -- thư hỏng không làm hỏng lời ngỏ
end $$;

create or replace function noi_bo.ln_bao_moi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  gio int; ngay int;
begin
  select count(*) filter (where tao_luc > now() - interval '1 hour'), count(*)
    into gio, ngay
    from public.loi_ngo
   where id <> new.id and not thu_bao_bo_qua and tao_luc > now() - interval '24 hours';
  if gio >= 20 or ngay >= 60 then
    update public.loi_ngo set thu_bao_bo_qua = true, thu_bao_luc = now() where id = new.id;
    return null;
  end if;
  perform noi_bo.ln_goi_thu_bao(new.id);
  return null;
end $$;

drop trigger if exists bao_loi_ngo on public.loi_ngo;
create trigger bao_loi_ngo after insert on public.loi_ngo
  for each row execute function noi_bo.ln_bao_moi();

revoke execute on function noi_bo.ln_goi_thu_bao(uuid), noi_bo.ln_bao_moi() from public, anon, authenticated;
