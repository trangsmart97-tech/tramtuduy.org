-- Yêu cầu tài khoản (cô Trang 07/12/2026): trang tramtuduy.org/dang-ky/ kiểu đăng ký nền tảng web.
-- Phụ huynh đã ghi danh khoá học gửi họ tên, email, họ tên con (+ số điện thoại tuỳ chọn, ô đồng ý NĐ 13/2023)
-- qua hàm tk_gui. Khách không đọc được gì; chỉ các cô (nhân sự) đọc; cô giáo vụ đổi trạng thái.
-- Máy tự khớp với danh sách lớp (hoc_sinh) khi chỉ có đúng một học sinh trùng tên, hoặc khi email phụ huynh đã có trong gia_dinh.
-- Chưa làm ở đây (chờ cô): thư báo tới Gmail cô Trang và cô Ngọc, nút "Cấp mật khẩu" ở Bàn làm việc, đăng nhập bằng mật khẩu.

create table public.yeu_cau_tai_khoan (
  id uuid primary key default gen_random_uuid(),
  ten_phu_huynh text not null check (char_length(ten_phu_huynh) between 2 and 80),
  email text not null check (email = lower(email) and char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'),
  ten_con text not null check (char_length(ten_con) between 2 and 80),
  dien_thoai text check (dien_thoai ~ '^0[0-9]{9}$'),
  dong_y boolean not null check (dong_y),     -- đồng ý lưu thông tin (Nghị định 13/2023/NĐ-CP)
  tao_luc timestamptz not null default now(),
  trang_thai text not null default 'moi' check (trang_thai in ('moi','da_cap','cho','huy')),
  hoc_sinh_id uuid references public.hoc_sinh(id) on delete set null,   -- khớp danh sách lớp
  ghi_chu text check (char_length(ghi_chu) <= 1000),
  xu_ly_boi text,                              -- email cô đã xử lý
  xu_ly_luc timestamptz
);
create index on public.yeu_cau_tai_khoan (email);
create index on public.yeu_cau_tai_khoan (tao_luc desc);

alter table public.yeu_cau_tai_khoan enable row level security;
create policy doc_yeu_cau_tai_khoan on public.yeu_cau_tai_khoan for select using (noi_bo.la_nhan_su());
create policy sua_yeu_cau_tai_khoan on public.yeu_cau_tai_khoan for update using (noi_bo.co_vai('giao_vu')) with check (noi_bo.co_vai('giao_vu'));
create policy xoa_yeu_cau_tai_khoan on public.yeu_cau_tai_khoan for delete using (noi_bo.co_vai('giao_vu'));
-- Không có luật thêm (insert): khách chỉ gửi được qua tk_gui.
create trigger nhat_ky_yeu_cau_tai_khoan after insert or update or delete on public.yeu_cau_tai_khoan
  for each row execute function noi_bo.ghi_nhat_ky();

-- Chuẩn hoá tên để khớp: chữ thường, gộp khoảng trắng.
create function noi_bo.tk_chuan_ten(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(btrim(regexp_replace(coalesce(t, ''), '[[:space:]]+', ' ', 'g')))
$$;

-- Tìm học sinh khớp: ưu tiên con của email này trong gia_dinh; sau đó đúng một học sinh đang học trùng họ tên.
create function noi_bo.tk_khop(p_email text, p_ten_con text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare ten text := noi_bo.tk_chuan_ten(p_ten_con); hs uuid; so int;
begin
  select g.hoc_sinh_id into hs from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
    where g.email = p_email and not h.la_mau
    order by (noi_bo.tk_chuan_ten(h.ho_ten) = ten) desc limit 1;
  if hs is not null then return hs; end if;
  select count(*), min(id::text)::uuid into so, hs from public.hoc_sinh
    where dang_hoc and not la_mau and noi_bo.tk_chuan_ten(ho_ten) = ten;
  if so = 1 then return hs; end if;
  return null;
end $$;

-- Khách gửi yêu cầu. Cùng email trong 24 giờ thì cập nhật dòng cũ, không tạo dòng mới.
-- p_bay: ô bẫy ẩn trên trang; máy gửi bừa điền vào thì trả "ok" nhưng không ghi gì.
create function public.tk_gui(p_ten_phu_huynh text, p_email text, p_ten_con text, p_dien_thoai text default null,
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

  select * into cu from public.yeu_cau_tai_khoan where email = v_email and tao_luc > nay - interval '24 hours'
    order by tao_luc desc limit 1 for update;
  if found then
    v_cap_nhat := true;
    if cu.trang_thai = 'da_cap' then
      return jsonb_build_object('ok', true, 'email', v_email, 'capNhat', true, 'daCap', true);
    end if;
    update public.yeu_cau_tai_khoan set ten_phu_huynh = v_ten, ten_con = v_con,
      dien_thoai = coalesce(v_dt, dien_thoai), dong_y = true,
      trang_thai = case when trang_thai = 'huy' then 'moi' else trang_thai end,
      hoc_sinh_id = coalesce(noi_bo.tk_khop(v_email, v_con), hoc_sinh_id)
    where id = cu.id;
  else
    insert into public.yeu_cau_tai_khoan (ten_phu_huynh, email, ten_con, dien_thoai, dong_y, hoc_sinh_id)
    values (v_ten, v_email, v_con, v_dt, true, noi_bo.tk_khop(v_email, v_con));
  end if;
  return jsonb_build_object('ok', true, 'email', v_email, 'capNhat', v_cap_nhat, 'daCap', false);
end $$;

revoke execute on function noi_bo.tk_chuan_ten(text), noi_bo.tk_khop(text, text) from public, anon, authenticated;
revoke execute on function public.tk_gui(text, text, text, text, boolean, text) from public;
grant execute on function public.tk_gui(text, text, text, text, boolean, text) to anon, authenticated;
