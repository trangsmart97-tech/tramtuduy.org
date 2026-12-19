-- Kiểm đề Tầng 3 mỗi ngày 17:00 trên máy chủ (QĐ-099 câu 2, cô Trang duyệt 14/12/2026, QĐ-104).
-- CHƯA ÁP. Chạy SAU 20261220100001 (đối chiếu: dùng chung pg_cron, pg_net và bí mật doi_chieu_khoa trong Vault).
-- Chỉ đọc de_thi, dap_an_de; không đụng dữ liệu học sinh. Chạy lại vẫn an toàn.
-- pg_cron gọi noi_bo.kiem_de_goi() → Edge Function kiem-de-tang3 → noi_bo.kiem_de_tang3(); có chỗ sai thì gửi thư cho cô.

create table if not exists noi_bo.kiem_de_lan (
  id bigint generated always as identity primary key,
  luc timestamptz not null default now(),
  so_cho int,                        -- số chỗ cần xem (0 = đề đủ)
  chi_tiet text,                     -- chỉ tên đề, tuần, lỗi; không có đáp án, không có dữ liệu học sinh
  da_gui_thu boolean not null default false,
  loi text                           -- lần chạy hỏng
);
alter table noi_bo.kiem_de_lan enable row level security;
revoke all on noi_bo.kiem_de_lan from public, anon, authenticated;

-- Mỗi dòng trả về là một chỗ cần xem. Kiểm: đề mở từ 0:00 hôm nay tới 7 ngày sau (có câu hỏi, đủ đáp án, giờ mở đóng đúng,
-- mở đúng tuần) và tuần học này / tuần sắp tới (còn ≤ 3 ngày) phải có đề. Tuần theo khung v2: từ tuần 8 muộn 14 ngày (nghỉ Tết).
create or replace function noi_bo.kiem_de_tang3(p_luc timestamptz default now()) returns setof text
language sql stable set search_path = '' as $$
with nay as (select (p_luc at time zone 'Asia/Ho_Chi_Minh')::date as ngay),
tuan as (
  select w, date '2026-12-14' + 7 * (w - 1) + case when w >= 8 then 14 else 0 end as thu_hai
  from generate_series(1, 26) w),
de as (
  select d.ma, d.tuan, coalesce(d.lop_mo, d.mo) as mo, d.lop_dong, d.mo as mo_kho, d.dong, a.ma_de is not null as co_da,
    -- Mục loại 'doan' là đoạn đọc, không phải câu hỏi.
    (select count(*) from jsonb_path_query(d.noi_dung, '$.phan[*].muc[*]') c where c ->> 'loai' is distinct from 'doan') as so_cau,
    (select count(*) from jsonb_path_query(d.noi_dung, '$.phan[*].muc[*]') c
      where c ->> 'loai' is distinct from 'doan' and not coalesce((a.noi_dung -> 'cau') ? (c ->> 'id'), false)) as thieu
  from public.de_thi d
  left join public.dap_an_de a on a.ma_de = d.ma
  cross join nay
  where d.loai = 'tang3' and d.tuan is not null
    and coalesce(d.lop_mo, d.mo) >= (nay.ngay::timestamp at time zone 'Asia/Ho_Chi_Minh')
    and coalesce(d.lop_mo, d.mo) < p_luc + interval '7 days'),
loi as (
  select d.mo, 1 as thu_tu, format('%s (mở %s): %s', d.ma, to_char(d.mo at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI'), v.loi) as dong
  from de d
  left join tuan t on t.w = d.tuan
  cross join lateral (values
    (case when d.so_cau = 0 then 'đề không có câu hỏi' end),
    (case when not d.co_da then 'chưa có đáp án' when d.thieu > 0 then format('%s câu chưa có đáp án', d.thieu) end),
    (case when d.dong <= d.mo_kho or d.lop_dong <= d.mo then 'giờ đóng không sau giờ mở' end),
    (case when (d.mo at time zone 'Asia/Ho_Chi_Minh')::date not between t.thu_hai and t.thu_hai + 6
          then format('mở lệch tuần %s', d.tuan) end)
  ) v(loi)
  where v.loi is not null
  union all
  select (t.thu_hai::timestamp at time zone 'Asia/Ho_Chi_Minh'), 0,
         format('Tuần %s (từ %s) chưa có đề Tầng 3 nào', t.w, to_char(t.thu_hai, 'DD/MM'))
  from tuan t cross join nay
  where t.thu_hai <= nay.ngay + 3 and t.thu_hai + 6 >= nay.ngay
    and not exists (select 1 from public.de_thi d where d.loai = 'tang3' and d.tuan = t.w)
)
select dong from loi order by thu_tu, mo, dong
$$;
revoke execute on function noi_bo.kiem_de_tang3(timestamptz) from public, anon, authenticated;

create or replace function noi_bo.kiem_de_goi(p_thu boolean default false) returns bigint
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  select s.decrypted_secret into k from vault.decrypted_secrets s where s.name = 'doi_chieu_khoa' limit 1;
  if k is null then
    raise warning 'kiem_de_goi: Vault chưa có bí mật doi_chieu_khoa, chưa gọi kiểm đề.';
    return null;
  end if;
  return net.http_post(
    url := 'https://pqildzyhzpudfkjinhyx.supabase.co/functions/v1/kiem-de-tang3',
    body := jsonb_build_object('thuThu', p_thu),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-doi-chieu-khoa', k),
    timeout_milliseconds := 60000);
end $$;
revoke execute on function noi_bo.kiem_de_goi(boolean) from public, anon, authenticated;

-- 10:00 UTC = 17:00 giờ Việt Nam.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension if not exists pg_cron with schema pg_catalog;
    exception when others then
      raise warning 'Chưa bật được pg_cron (%). Cô bật ở Supabase Dashboard → Database → Extensions → pg_cron, rồi chạy lại migration này.', sqlerrm;
      return;
    end;
    execute $q$select cron.schedule('kiem-de-tang3', '0 10 * * *', 'select noi_bo.kiem_de_goi()')$q$;
  else
    raise notice 'Không có pg_cron ở đây: bỏ qua hẹn giờ kiểm đề.';
  end if;
end $$;

-- Sau khi chạy và đẩy hàm, gửi thư thử một lần:  select noi_bo.kiem_de_goi(true);
-- Kiểm (chỉ đọc):  select luc, so_cho, da_gui_thu, loi from noi_bo.kiem_de_lan order by luc desc limit 3;
