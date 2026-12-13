-- Tầng 3 Tiếng Việt tuần 1 phiếu 1: câu t4, t5, t6 không hiện khung bài thơ (S7 lượt 9; điều phối giao S3 13/12).
-- Chỉ thêm cờ hiển thị "khongDoan": true vào ba câu; không đổi chữ nào của đề, không đụng đáp án, giờ mở/đóng, tiêu đề, lượt thi.
-- Khớp tệp "08 CHỜ ĐĂNG WEB/TUẦN 1/tang3-tuan-1-tieng-viet-1.json" (đã thêm đúng ba dòng cờ). Không chứa đáp án.
-- Cần trang luyende có commit 60d28ef (đọc cờ khongDoan); trang cũ bỏ qua cờ, không lỗi.
-- CHƯA ÁP. Chạy lại vẫn an toàn: đã có cờ thì bỏ qua.
begin;
do $$
declare cu text; n int;
begin
  select md5(noi_dung::text) into cu from public.de_thi where ma = 'tang3-tuan-1-tieng-viet-1';
  -- Kho trống (bản sao dựng từ migration, ví dụ dang_de.mjs, thu.mjs) thì bỏ qua.
  if cu is null then raise notice 'Không thấy đề tang3-tuan-1-tieng-viet-1, bỏ qua.'; return; end if;
  if exists (select 1 from public.de_thi d, jsonb_array_elements(d.noi_dung->'phan'->0->'muc') m
             where d.ma = 'tang3-tuan-1-tieng-viet-1' and m ? 'khongDoan') then
    raise notice 'Đề đã có cờ khongDoan, bỏ qua.'; return;
  end if;
  -- Nội dung đề phải đúng bản đã kiểm (md5 đọc 13/12/2026); khác thì dừng, không ghi đè.
  if cu <> '2b376558d83c297a0f7539f1bc8f4a89' then raise exception 'Nội dung đề đã khác bản 13/12 (md5 %). Dừng.', cu; end if;
  update public.de_thi d
     set noi_dung = jsonb_set(d.noi_dung, '{phan,0,muc}',
       (select jsonb_agg(case when m->>'id' in ('t4','t5','t6') then m || '{"khongDoan": true}'::jsonb else m end order by i)
          from jsonb_array_elements(d.noi_dung->'phan'->0->'muc') with ordinality x(m, i)))
   where d.ma = 'tang3-tuan-1-tieng-viet-1';
  select count(*) into n from noi_bo.ld_kiem_de((select noi_dung from public.de_thi where ma = 'tang3-tuan-1-tieng-viet-1'),
                                               (select noi_dung from public.dap_an_de where ma_de = 'tang3-tuan-1-tieng-viet-1'));
  if n > 0 then raise exception 'Máy chủ kiểm đề thấy % lỗi. Huỷ.', n; end if;
end $$;
commit;

-- Kiểm: phải ra 3.
-- select count(*) from public.de_thi d, jsonb_array_elements(d.noi_dung->'phan'->0->'muc') m where d.ma = 'tang3-tuan-1-tieng-viet-1' and (m->>'khongDoan')::boolean;
