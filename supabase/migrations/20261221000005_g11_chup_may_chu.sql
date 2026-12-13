-- Ảnh chụp tiến trình chạy trên máy chủ (G11, QĐ-097; cô Trang duyệt G2–G12 tối 13/12/2026, QĐ-102; QĐ-099: việc đo
-- tự động phải chạy được khi máy cô ngủ hay tắt). CHƯA ÁP: cô Trang chạy một lệnh sau khi phiên Review mã soát.
-- Chạy SAU 20261220100001_doi_chieu_may_chu.sql (dùng chung bí mật doi_chieu_khoa trong Vault và pg_cron, pg_net;
-- khoá đặt bằng cong-cu/ho-so/may-chu/dat-khoa.sh của đối chiếu, G11 không đặt khoá riêng).
-- Chạy lại vẫn an toàn.
--
-- 1. noi_bo.lich_chup: các lần chụp (ngày, giờ từ, chỉ một em hay cả lớp). Lần đầu: 23/12 bản thử THU-CO, 30/12 thật (giữa tuần 3).
-- 2. noi_bo.anh_tien_trinh: mỗi lần chụp một dòng (số liệu .json và bản đọc .md; không có mã riêng của em). Chỉ máy chủ ghi.
--    Máy cô kéo về BẢNG SỰ THẬT: node cong-cu/ho-so/chup-tien-trinh.mjs --keo.
-- 3. noi_bo.chup_can(p_luc): lần nào tới giờ mà chưa có bản chụp (trễ tối đa 2 ngày). noi_bo.chup_goi(p_lich): gọi Edge Function
--    chup-tien-trinh bằng pg_net, kèm bí mật doi_chieu_khoa. noi_bo.chup_theo_lich(): gọi mọi lần tới giờ.
-- 4. pg_cron 'chup-tien-trinh' phút 10 mỗi giờ. Lần gọi hỏng thì giờ sau gọi lại; đã có bản chụp thì thôi.

-- ===== 1. Lịch =====
create table if not exists noi_bo.lich_chup (
  id bigint generated always as identity primary key,
  ngay date not null,
  tu_gio time not null default '12:00',            -- giờ Việt Nam
  chi text check (chi is null or chi ~ '^[A-Za-z0-9_-]+$'),   -- một em (bản thử); trống = cả lớp
  ghi_chu text,
  goi_luc timestamptz                              -- lần gọi gần nhất
);
create unique index if not exists lich_chup_mot on noi_bo.lich_chup (ngay, coalesce(chi, ''));
alter table noi_bo.lich_chup enable row level security;
revoke all on noi_bo.lich_chup from public, anon, authenticated;
insert into noi_bo.lich_chup (ngay, tu_gio, chi, ghi_chu) values
  ('2026-12-23', '12:00', 'THU-CO', 'Bản thử G11 (QĐ-102)'),
  ('2026-12-30', '12:00', null, 'Giữa tuần 3, chặng 1: tuần tổng ôn soạn từ bản này (QĐ-097)')
on conflict do nothing;

-- ===== 2. Bản chụp =====
create table if not exists noi_bo.anh_tien_trinh (
  id bigint generated always as identity primary key,
  luc timestamptz not null default now(),
  lich_id bigint references noi_bo.lich_chup(id) on delete set null,
  ngay date,                                       -- ngày chụp (giờ Việt Nam)
  chi text,
  so_em int,
  noi_dung jsonb,                                  -- đủ số liệu (như tệp .json); không có mã riêng của em
  bao_cao text,                                    -- bản đọc (như tệp .md)
  loi text                                         -- lần chạy hỏng: lời báo lỗi
);
create index if not exists anh_tien_trinh_luc on noi_bo.anh_tien_trinh (luc desc);
alter table noi_bo.anh_tien_trinh enable row level security;
revoke all on noi_bo.anh_tien_trinh from public, anon, authenticated;

-- ===== 3. Hàm =====
create or replace function noi_bo.chup_can(p_luc timestamptz default now()) returns setof noi_bo.lich_chup
language sql stable security definer set search_path = '' as $$
  select l.* from noi_bo.lich_chup l
  where (p_luc at time zone 'Asia/Ho_Chi_Minh') >= l.ngay + l.tu_gio
    and (p_luc at time zone 'Asia/Ho_Chi_Minh')::date <= l.ngay + 2
    and not exists (select 1 from noi_bo.anh_tien_trinh a where a.lich_id = l.id and a.loi is null)
    and (l.goi_luc is null or l.goi_luc < p_luc - interval '45 minutes')
  order by l.ngay, l.id
$$;

create or replace function noi_bo.chup_goi(p_lich bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select s.decrypted_secret into k from vault.decrypted_secrets s where s.name = 'doi_chieu_khoa' limit 1;
  if k is null then
    raise warning 'chup_goi: Vault chưa có bí mật doi_chieu_khoa, chưa gọi ảnh chụp.';
    return null;
  end if;
  update noi_bo.lich_chup set goi_luc = now() where id = p_lich;
  return net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/chup-tien-trinh',
    body := jsonb_build_object('lich', p_lich),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-doi-chieu-khoa', k),
    timeout_milliseconds := 300000);
end $$;

create or replace function noi_bo.chup_theo_lich() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from noi_bo.chup_can() loop
    if noi_bo.chup_goi(r.id) is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke execute on function noi_bo.chup_can(timestamptz), noi_bo.chup_goi(bigint), noi_bo.chup_theo_lich() from public, anon, authenticated;

-- ===== 4. Hẹn giờ =====
-- Kho thật (kiểm 13/12 20:31): pg_cron có sẵn nhưng CHƯA bật. Dòng create extension dưới đây tự bật; nếu báo không đủ quyền thì
-- cô bật tay ở Dashboard → Database → Extensions → pg_cron, rồi chạy lại migration này (chạy lại an toàn, hẹn giờ không nhân đôi).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron with schema pg_catalog;
    exception when others then
      raise warning 'Chưa bật được pg_cron (%): bật ở Dashboard → Database → Extensions → pg_cron rồi chạy lại migration này.', sqlerrm;
      return;
    end;
    execute $q$select cron.schedule('chup-tien-trinh', '10 * * * *', 'select noi_bo.chup_theo_lich()')$q$;
  else
    raise notice 'Không có pg_cron ở đây: bỏ qua hẹn giờ ảnh chụp.';
  end if;
end $$;

-- Kiểm sau khi chạy (chỉ đọc):
--   select jobname, schedule, active from cron.job where jobname = 'chup-tien-trinh';      -- 1 dòng, 10 * * * *, true
--   select ngay, tu_gio, chi, goi_luc from noi_bo.lich_chup order by ngay;                  -- 23/12 THU-CO, 30/12 cả lớp
--   select luc, ngay, chi, so_em, loi from noi_bo.anh_tien_trinh order by luc desc limit 3; -- sau 12:10 ngày 23/12
