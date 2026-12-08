-- Giờ mở bài nghe theo khung chương trình v2 (cô Trang chốt 08/12/2026 tối):
--   Khách (chưa có mã, gọi ln_cham): tuần 1 và tuần 2 mở sẵn, miễn phí để xem.
--   Học sinh có mã (gọi ln_nop): tuần 1 mở sẵn; từ tuần 2 chỉ chấm từ giờ mở "moLuc".
-- Trang luyennghe khoá cùng luật (gio-mo.js): bài 1 mở 05:15 thứ Hai, bài 2 mở 05:15 thứ Năm của tuần.
-- Đi sau 20261211000001_ln_doi_tai.sql (không phụ thuộc nhau: tệp này không đụng ln_nop).

begin;

-- 1. Bản cho khách: tuần ≤ 2 bỏ qua giờ mở; tuần sau vẫn theo giờ mở như học sinh.
--    noi_bo.ln_dap_an(p_bai) một tham số giữ nguyên (ln_nop dùng): luôn chặn trước giờ mở.
create or replace function noi_bo.ln_dap_an(p_bai text, p_khach boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare da jsonb;
begin
  if not coalesce(p_khach, false) then return noi_bo.ln_dap_an(p_bai); end if;
  select noi_dung into da from public.dap_an_nghe where ma_bai = p_bai;
  if da is null then raise exception 'Chưa có bài nghe “%”. Bạn báo cô giúp nhé.', p_bai; end if;
  if coalesce(nullif(da->>'tuan', '')::int, 99) <= 2 then return da; end if;
  return noi_bo.ln_dap_an(p_bai);
end $$;

revoke execute on function noi_bo.ln_dap_an(text, boolean) from public, anon, authenticated;

-- 2. ln_cham (khách) dùng bản cho khách. Thân hàm giữ nguyên như 20261123000001, chỉ đổi dòng lấy đáp án.
create or replace function public.ln_cham(p_bai text, p_tra_loi jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare da jsonb;
begin
  if length(coalesce(p_tra_loi, '{}'::jsonb)::text) > 5000 then raise exception 'Bài làm dài quá mức cho phép.'; end if;
  da := noi_bo.ln_dap_an(p_bai, true);
  return noi_bo.ln_tra_ve(da, noi_bo.ld_cham(da, coalesce(p_tra_loi, '{}'::jsonb))) || jsonb_build_object('vaoHoSo', false);
end $$;

-- 3. Giờ mở tuần 2 theo khung v2 (thứ Hai 21/12 và thứ Năm 24/12, 05:15). Chỉ thêm khi bài chưa có moLuc.
update public.dap_an_nghe set noi_dung = noi_dung || jsonb_build_object('moLuc', '2026-12-21T05:15:00+07:00')
  where ma_bai = 'tuan-02-bai-1' and coalesce(noi_dung->>'moLuc', '') = '';
update public.dap_an_nghe set noi_dung = noi_dung || jsonb_build_object('moLuc', '2026-12-24T05:15:00+07:00')
  where ma_bai = 'tuan-02-bai-2' and coalesce(noi_dung->>'moLuc', '') = '';

commit;
