-- Điểm kiến thức, kỹ năng phòng thi và các lần làm bài trên trang hồ sơ của cô và ba mẹ (tramtuduy.org).
-- Cùng số với ld_ho_so_diem (hồ sơ mở bằng mã): hai hàm gọi chung các hàm trong noi_bo, không tính lại ở đây.
-- Chỉ đọc. Cần 20261221000003 chạy trước. Ai không được xem học sinh thì nhận null.
create or replace function public.cl_ho_so_diem(p_hs uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare kn jsonb;
begin
  if not noi_bo.xem_duoc_hs(p_hs) then return null; end if;
  kn := noi_bo.ld_kn_phong_thi(p_hs);
  return jsonb_build_object(
    'phongThi', coalesce(kn->'phongThi', '{}'::jsonb),
    'khongCan', coalesce((kn->>'khongCan')::int, 0),
    'diemKT', noi_bo.ld_diem_kt(p_hs),
    'cacLan', noi_bo.ld_cac_lan_hs(p_hs),
    'capNhat', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'));
end $$;
revoke execute on function public.cl_ho_so_diem(uuid) from public, anon;
grant execute on function public.cl_ho_so_diem(uuid) to authenticated;
