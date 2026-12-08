-- Tài khoản tự động (cô Trang 08/12/2026).
-- 1. Phụ huynh có email trong danh sách lớp (gia_dinh) gửi yêu cầu ở /dang-ky/: máy ghi "đã cấp" (xu_ly_boi = 'may'),
--    trang báo ba mẹ đăng nhập ngay bằng email ấy (thư đăng nhập, không mật khẩu). Email lạ: giữ "mới", các cô gọi lại.
-- 2. tk_ma_con: phụ huynh đã đăng nhập lấy mã riêng của con mình để mở Phòng học trên máy của con,
--    nhờ vậy mọi bài Tầng 3, thi thử, Mốc, luyện nghe ghi đúng vào hồ sơ của con.

create or replace function public.tk_gui(p_ten_phu_huynh text, p_email text, p_ten_con text, p_dien_thoai text default null,
  p_dong_y boolean default false, p_bay text default null)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_dt text := regexp_replace(coalesce(p_dien_thoai, ''), '[^0-9]', '', 'g');
  v_ten text := left(btrim(regexp_replace(coalesce(p_ten_phu_huynh, ''), '[[:space:]]+', ' ', 'g')), 80);
  v_con text := left(btrim(regexp_replace(coalesce(p_ten_con, ''), '[[:space:]]+', ' ', 'g')), 80);
  nay timestamptz := now();
  cu public.yeu_cau_tai_khoan;
  v_cap_nhat boolean := false;
  v_co_lop boolean;
begin
  if nullif(btrim(coalesce(p_bay, '')), '') is not null then
    return jsonb_build_object('ok', true, 'email', v_email, 'capNhat', false);
  end if;
  if char_length(v_ten) < 2 then raise exception 'Ba mẹ ghi giúp họ và tên nhé.'; end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    raise exception 'Email chưa đúng dạng, ví dụ tenban@gmail.com.';
  end if;
  if char_length(v_con) < 2 then raise exception 'Ba mẹ ghi giúp họ và tên của con nhé.'; end if;
  if v_dt = '' then v_dt := null;
  else
    if v_dt ~ '^84[0-9]{9}$' then v_dt := '0' || substr(v_dt, 3); end if;
    if v_dt !~ '^0[0-9]{9}$' then raise exception 'Số điện thoại cần đủ 10 chữ số, ví dụ 0901 234 567. Ba mẹ có thể bỏ trống ô này.'; end if;
  end if;
  if not coalesce(p_dong_y, false) then raise exception 'Ba mẹ đánh dấu ô đồng ý giúp Trạm nhé.'; end if;
  -- Chặn gửi dồn dập (máy tự gửi): quá 40 yêu cầu trong 10 phút thì tạm ngừng.
  if (select count(*) from public.yeu_cau_tai_khoan where tao_luc > nay - interval '10 minutes') >= 40 then
    raise exception 'Trạm đang nhận nhiều yêu cầu cùng lúc. Ba mẹ thử lại sau ít phút nhé.';
  end if;

  -- Email đã có trong danh sách lớp (gia_dinh): tài khoản đã sẵn, phụ huynh tự đăng nhập bằng thư, các cô không phải cấp.
  v_co_lop := exists (select 1 from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
    where g.email = v_email and h.dang_hoc and not h.la_mau);

  select * into cu from public.yeu_cau_tai_khoan where email = v_email and tao_luc > nay - interval '24 hours'
    order by tao_luc desc limit 1 for update;
  if found then
    v_cap_nhat := true;
    if cu.trang_thai = 'da_cap' then
      return jsonb_build_object('ok', true, 'email', v_email, 'capNhat', true, 'daCap', true, 'coTaiKhoan', v_co_lop);
    end if;
    update public.yeu_cau_tai_khoan set ten_phu_huynh = v_ten, ten_con = v_con,
      dien_thoai = coalesce(v_dt, dien_thoai), dong_y = true,
      trang_thai = case when v_co_lop then 'da_cap' when trang_thai = 'huy' then 'moi' else trang_thai end,
      xu_ly_boi = case when v_co_lop then 'may' else xu_ly_boi end, xu_ly_luc = case when v_co_lop then nay else xu_ly_luc end,
      hoc_sinh_id = coalesce(noi_bo.tk_khop(v_email, v_con), hoc_sinh_id)
    where id = cu.id;
  else
    insert into public.yeu_cau_tai_khoan (ten_phu_huynh, email, ten_con, dien_thoai, dong_y, hoc_sinh_id, trang_thai, xu_ly_boi, xu_ly_luc)
    values (v_ten, v_email, v_con, v_dt, true, noi_bo.tk_khop(v_email, v_con),
      case when v_co_lop then 'da_cap' else 'moi' end, case when v_co_lop then 'may' end, case when v_co_lop then nay end);
  end if;
  return jsonb_build_object('ok', true, 'email', v_email, 'capNhat', v_cap_nhat, 'daCap', v_co_lop, 'coTaiKhoan', v_co_lop);
end $$;

create or replace function public.tk_ma_con() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi, 'ma', m.ma) order by h.ho_ten), '[]'::jsonb)
  from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
  left join public.ma_thi m on m.hoc_sinh_id = h.id
  where noi_bo.toi_email() <> '' and g.email = noi_bo.toi_email() and h.dang_hoc and not h.la_mau
$$;
revoke execute on function public.tk_ma_con() from public, anon;
grant execute on function public.tk_ma_con() to authenticated;
