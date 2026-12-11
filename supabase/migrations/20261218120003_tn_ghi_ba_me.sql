-- Ô theo dõi tuần trên trang hồ sơ của ba mẹ (review mã 12/12, góp ý 1): trang tĩnh gửi bằng mã của bạn (tn_ghi),
-- nên bảng của cô ghi nhầm người điền là 'hoc_sinh'. Thêm một dạng tn_ghi có p_nguoi ('hoc_sinh' | 'phu_huynh').
-- Dạng cũ 4 tham số giữ nguyên (Phòng học, trang tự kiểm vẫn gọi). Không đổi bảng. CHƯA ÁP: cô tự chạy.
create or replace function public.tn_ghi(p_ma text, p_gio_ngu numeric, p_phut_hoc int, p_nang_luong int, p_nguoi text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  if p_nguoi is null or p_nguoi not in ('hoc_sinh', 'phu_huynh') then raise exception 'Người điền chưa đúng.'; end if;
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return noi_bo.tn_ghi(hs.id, now(), p_gio_ngu, p_phut_hoc, p_nang_luong, p_nguoi);
end $$;
revoke execute on function public.tn_ghi(text, numeric, int, int, text) from public;
grant execute on function public.tn_ghi(text, numeric, int, int, text) to anon, authenticated;
