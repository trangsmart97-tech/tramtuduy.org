-- Hồ sơ học tập hiện kết quả Đề đầu vào (cô Trang 09/12/2026): trước đây hồ sơ trống ghi "bắt đầu 14/12"
-- dù bài Đề đầu vào tối 09/12 đã về kho. public.ld_dau_vao(p_ma) trả bài Đề đầu vào gần nhất của bạn:
--   null nếu chưa nộp; ngược lại {ten, ngay, choCham (số câu cô còn chấm), mon [{mon, dung, tong}] (câu đã chấm)}.
-- Không trả điểm phần trăm (hồ sơ ít áp lực); chỉ số câu đúng theo môn.
create or replace function public.ld_dau_vao(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; b public.bai_lam;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into b from public.bai_lam x where x.hoc_sinh_id = hs.id and x.loai = 'dau_vao' order by x.tao_luc desc limit 1;
  if b.id is null then return null; end if;
  return jsonb_build_object(
    'ten', noi_bo.ld_ten_gon(b.ten_bai), 'ngay', b.ngay,
    'choCham', (select count(*) from public.cau_tra_loi c where c.bai_lam_id = b.id and c.dung is null),
    'mon', coalesce((select jsonb_agg(jsonb_build_object('mon', y.mon, 'dung', y.dung, 'tong', y.tong) order by y.mon)
       from (select c.nhom_mon mon, count(*) filter (where c.dung) dung, count(*) tong
             from public.cau_tra_loi c where c.bai_lam_id = b.id and c.dung is not null group by 1) y), '[]'::jsonb));
end $$;
revoke execute on function public.ld_dau_vao(text) from public;
grant execute on function public.ld_dau_vao(text) to anon, authenticated;
