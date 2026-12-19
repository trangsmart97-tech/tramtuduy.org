-- Bảng từ vựng từng bạn ở Bàn làm việc của cô (/nhan-su/tu-vung, cô Trang 19/12/2026). Chỉ đọc, không đổi dữ liệu nào.
-- Mỗi học sinh thật một hàng: mã các từ đã gặp (trang tự đếm theo tuần bằng mục lục từ đã đăng), ngày học gần nhất, số câu chờ cô.
-- Không tính học sinh mẫu, tài khoản thử THU-…, bạn đã nghỉ học.
begin;

create or replace function public.tv_co_bang()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.la_nhan_su() then raise exception 'permission denied: trang này dành cho các cô'; end if;
  return jsonb_build_object(
    'homNay', noi_bo.tv_hom_nay(),
    'ban', coalesce((select jsonb_agg(jsonb_build_object(
        'maHs', h.ma_hs, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi,
        'tu', coalesce((select jsonb_agg(t.tu_id order by t.tu_id) from public.tv_hs_tu t where t.hoc_sinh_id = h.id), '[]'::jsonb),
        'ngayGanNhat', (select max(l.ngay) from public.tv_luot l where l.hoc_sinh_id = h.id),
        'cauCho', (select count(*) from public.tv_cau c where c.hoc_sinh_id = h.id and c.danh_gia is null)
      ) order by h.ma_hs)
      from public.hoc_sinh h
      where h.dang_hoc and not h.la_mau and h.ma_hs not like 'THU-%'), '[]'::jsonb)
  );
end $$;

grant execute on function public.tv_co_bang() to authenticated;
revoke execute on function public.tv_co_bang() from public, anon;

commit;
