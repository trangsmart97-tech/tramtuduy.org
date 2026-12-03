-- Giờ mở bài nghe (QĐ-060): bài có "moLuc" (giờ Việt Nam, dạng 2026-12-28T05:15:00+07:00) chỉ được chấm từ giờ đó.
-- Trang luyennghe cũng khoá bài tới giờ mở; máy chủ chặn thêm để không ai nộp sớm bằng cách gọi thẳng.

create or replace function noi_bo.ln_dap_an(p_bai text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare da jsonb;
begin
  select noi_dung into da from public.dap_an_nghe where ma_bai = p_bai;
  if da is null then raise exception 'Chưa có bài nghe “%”. Bạn báo cô giúp nhé.', p_bai; end if;
  if coalesce(da->>'moLuc', '') <> '' and now() < (da->>'moLuc')::timestamptz then
    raise exception 'Bài này mở lúc % ngày %. Bạn quay lại đúng giờ nhé.',
      to_char((da->>'moLuc')::timestamptz at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'),
      to_char((da->>'moLuc')::timestamptz at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY');
  end if;
  return da;
end $$;

create or replace function noi_bo.ln_kiem_bai_gio_mo(p_da jsonb) returns setof text
language sql immutable set search_path = '' as $$
  select 'Giờ mở "moLuc" phải có dạng 2026-12-28T05:15:00+07:00.'
  where coalesce(p_da->>'moLuc', '') <> ''
    and p_da->>'moLuc' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$'
$$;

revoke execute on function noi_bo.ln_dap_an(text), noi_bo.ln_kiem_bai_gio_mo(jsonb) from public, anon, authenticated;
