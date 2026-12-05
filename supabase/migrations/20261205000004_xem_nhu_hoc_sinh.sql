-- Nút "Xem luyện đề như học sinh" trên bàn làm việc của cô (cô Trang 05/12/2026).
-- Cô đã đăng nhập (thư có trong bảng nhan_su) nhận mã riêng của học sinh xem trước THU-CO, rồi mở luyende bằng mã ấy.
-- THU-CO được noi_bo.ld_xem_truoc cho xem trước mọi tuần Tầng 3. Mã không ghi trong kho mã nguồn; khách và phụ huynh
-- gọi hàm này đều bị từ chối. Nếu THU-CO đã bị xoá (dọn học sinh thử trước khi nhập lớp thật), hàm tạo lại.

create or replace function public.ld_co_xem_nhu_hs() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare hs_id uuid; m text;
begin
  perform noi_bo.ld_can_nhan_su();
  insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, dich_diem, la_mau, dang_hoc)
  values ('THU-CO', 'Cô Trang (thử)', 'Cô Trang', 'lop5', 85, false, true)
  on conflict (ma_hs) do update set dang_hoc = true
  returning id into hs_id;
  insert into public.ma_thi (hoc_sinh_id) values (hs_id) on conflict (hoc_sinh_id) do nothing;
  select ma into m from public.ma_thi where hoc_sinh_id = hs_id;
  return m;
end $$;

revoke execute on function public.ld_co_xem_nhu_hs() from public, anon;
grant execute on function public.ld_co_xem_nhu_hs() to authenticated;
