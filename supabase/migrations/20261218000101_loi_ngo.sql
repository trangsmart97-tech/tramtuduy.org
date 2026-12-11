-- Lời ngỏ từ khách (Cửa trải nghiệm, QĐ-081, 12/12/2026). Hai mẫu đơn ngắn trên trang công khai:
--   danh_gia  : "Đăng ký đánh giá đầu vào" (tramtuduy.org/dang-ky-danh-gia/), ba mẹ để lại cách liên lạc, cô Ngọc gọi lại.
--   hop_tac   : "Hợp tác cùng Trạm Tư Duy" (tramtuduy.org/hop-tac/), nhà đầu tư, trung tâm khác, phụ huynh.
-- Khách chỉ GỬI được, qua hàm loi_ngo_gui. Khách không đọc, không sửa, không xoá được bảng: không có luật nào cho anon.
-- Các cô (nhân sự) đọc qua loi_ngo_co_ds; cô giáo vụ hoặc cô quản trị đổi trạng thái qua loi_ngo_co_sua.

create table public.loi_ngo (
  id uuid primary key default gen_random_uuid(),
  loai text not null check (loai in ('danh_gia', 'hop_tac')),
  ho_ten text not null check (char_length(ho_ten) between 2 and 80),
  vai text check (vai in ('nha_dau_tu', 'trung_tam', 'phu_huynh', 'khac')),
  huong text check (huong in ('gop_von', 'mo_hinh', 'chua_ro')),
  to_chuc text check (char_length(to_chuc) <= 120),
  dien_thoai text not null check (dien_thoai ~ '^0[0-9]{9}$'),
  email text check (email = lower(email) and char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'),
  ten_con text check (char_length(ten_con) <= 80),
  lop_truong text check (char_length(lop_truong) <= 120),
  loi_nhan text check (char_length(loi_nhan) <= 1000),
  dong_y boolean not null check (dong_y),     -- đồng ý lưu thông tin để Trạm liên hệ (Nghị định 13/2023/NĐ-CP)
  nguon text check (char_length(nguon) <= 60), -- trang gửi, ví dụ "trai-nghiem", "hop-tac"
  tao_luc timestamptz not null default now(),
  trang_thai text not null default 'moi' check (trang_thai in ('moi', 'da_lien_he', 'xong', 'huy')),
  ghi_chu text check (char_length(ghi_chu) <= 1000),
  xu_ly_boi text,
  xu_ly_luc timestamptz,
  check (loai <> 'hop_tac' or (vai is not null and huong is not null)),
  check (loai <> 'danh_gia' or ten_con is not null)
);
create index on public.loi_ngo (tao_luc desc);
create index on public.loi_ngo (dien_thoai, loai);

alter table public.loi_ngo enable row level security;
revoke all on public.loi_ngo from anon;
create policy doc_loi_ngo on public.loi_ngo for select using (noi_bo.la_nhan_su());
create policy sua_loi_ngo on public.loi_ngo for update using (noi_bo.co_vai('giao_vu')) with check (noi_bo.co_vai('giao_vu'));
-- Không có luật thêm, xoá: khách chỉ gửi được qua loi_ngo_gui.
create trigger nhat_ky_loi_ngo after insert or update or delete on public.loi_ngo
  for each row execute function noi_bo.ghi_nhat_ky();

-- Khách gửi lời ngỏ. Trả về {ok}, không trả mã bản ghi. p_bay là ô bẫy ẩn: có chữ thì coi như đã gửi mà không ghi gì.
create function public.loi_ngo_gui(p_loai text, p_ho_ten text, p_dien_thoai text, p_dong_y boolean default false,
  p_vai text default null, p_huong text default null, p_to_chuc text default null, p_email text default null,
  p_ten_con text default null, p_lop_truong text default null, p_loi_nhan text default null, p_nguon text default null,
  p_bay text default null)
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  gon constant text := '[[:space:]]+';
  v_ten text := left(btrim(regexp_replace(coalesce(p_ho_ten, ''), gon, ' ', 'g')), 80);
  v_dt text := regexp_replace(coalesce(p_dien_thoai, ''), '[^0-9]', '', 'g');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_con text := nullif(left(btrim(regexp_replace(coalesce(p_ten_con, ''), gon, ' ', 'g')), 80), '');
  v_lop text := nullif(left(btrim(regexp_replace(coalesce(p_lop_truong, ''), gon, ' ', 'g')), 120), '');
  v_tc text := nullif(left(btrim(regexp_replace(coalesce(p_to_chuc, ''), gon, ' ', 'g')), 120), '');
  v_nhan text := nullif(left(btrim(coalesce(p_loi_nhan, '')), 1000), '');
  v_nguon text := nullif(left(regexp_replace(coalesce(p_nguon, ''), '[^a-z0-9-]', '', 'g'), 60), '');
  nay timestamptz := now();
  cu_id uuid;
begin
  if nullif(btrim(coalesce(p_bay, '')), '') is not null then return jsonb_build_object('ok', true); end if;
  if p_loai is null or p_loai not in ('danh_gia', 'hop_tac') then raise exception 'Mẫu đơn chưa đúng loại.'; end if;
  if char_length(v_ten) < 2 then raise exception 'Anh chị ghi giúp họ và tên nhé.'; end if;
  if v_dt ~ '^84[0-9]{9}$' then v_dt := '0' || substr(v_dt, 3); end if;
  if v_dt !~ '^0[0-9]{9}$' then raise exception 'Số điện thoại (Zalo) cần đủ 10 chữ số, ví dụ 0901 234 567.'; end if;
  if v_email is not null and (char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$') then
    raise exception 'Email chưa đúng dạng, ví dụ tenban@gmail.com. Anh chị có thể bỏ trống ô này.';
  end if;
  if p_loai = 'hop_tac' then
    if p_vai is null or p_vai not in ('nha_dau_tu', 'trung_tam', 'phu_huynh', 'khac') then raise exception 'Anh chị chọn giúp ô “Anh chị là” nhé.'; end if;
    if p_huong is null or p_huong not in ('gop_von', 'mo_hinh', 'chua_ro') then raise exception 'Anh chị chọn giúp hướng hợp tác mình quan tâm nhé.'; end if;
  else
    if v_con is null or char_length(v_con) < 2 then raise exception 'Ba mẹ ghi giúp họ và tên của con nhé.'; end if;
  end if;
  if not coalesce(p_dong_y, false) then raise exception 'Anh chị đánh dấu ô đồng ý giúp Trạm nhé.'; end if;
  -- Chặn gửi dồn dập (công cụ tự gửi): quá 30 lời ngỏ trong 10 phút thì tạm ngừng.
  if (select count(*) from public.loi_ngo where tao_luc > nay - interval '10 minutes') >= 30 then
    raise exception 'Trạm đang nhận nhiều lời ngỏ cùng lúc. Anh chị thử lại sau ít phút nhé.';
  end if;

  -- Cùng số điện thoại, cùng loại, trong 24 giờ: cập nhật lời ngỏ cũ (khách bấm gửi hai lần, hay sửa lại).
  select id into cu_id from public.loi_ngo where dien_thoai = v_dt and loai = p_loai and tao_luc > nay - interval '24 hours'
    order by tao_luc desc limit 1 for update;
  if found then
    update public.loi_ngo set ho_ten = v_ten, vai = case when p_loai = 'hop_tac' then p_vai else vai end,
      huong = case when p_loai = 'hop_tac' then p_huong else huong end, to_chuc = coalesce(v_tc, to_chuc),
      email = coalesce(v_email, email), ten_con = coalesce(v_con, ten_con), lop_truong = coalesce(v_lop, lop_truong),
      loi_nhan = coalesce(v_nhan, loi_nhan), dong_y = true,
      trang_thai = case when trang_thai = 'huy' then 'moi' else trang_thai end
    where id = cu_id;
  else
    insert into public.loi_ngo (loai, ho_ten, vai, huong, to_chuc, dien_thoai, email, ten_con, lop_truong, loi_nhan, dong_y, nguon)
    values (p_loai, v_ten, case when p_loai = 'hop_tac' then p_vai end, case when p_loai = 'hop_tac' then p_huong end,
      v_tc, v_dt, v_email, v_con, v_lop, v_nhan, true, v_nguon);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Các cô xem danh sách (mới nhất trước).
create function public.loi_ngo_co_ds() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.la_nhan_su() then raise exception 'permission denied: trang này dành cho các cô'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'loai', loai, 'hoTen', ho_ten, 'vai', vai, 'huong', huong,
      'toChuc', to_chuc, 'dienThoai', dien_thoai, 'email', email, 'tenCon', ten_con, 'lopTruong', lop_truong,
      'loiNhan', loi_nhan, 'nguon', nguon, 'taoLuc', tao_luc, 'trangThai', trang_thai, 'ghiChu', ghi_chu,
      'xuLyBoi', xu_ly_boi, 'xuLyLuc', xu_ly_luc) order by tao_luc desc) from public.loi_ngo), '[]'::jsonb);
end $$;

-- Cô giáo vụ (hoặc cô quản trị) đổi trạng thái, ghi chú.
create function public.loi_ngo_co_sua(p_id uuid, p_trang_thai text, p_ghi_chu text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not noi_bo.co_vai('giao_vu') then raise exception 'permission denied: chỉ cô giáo vụ đổi được trạng thái'; end if;
  if p_trang_thai not in ('moi', 'da_lien_he', 'xong', 'huy') then raise exception 'Trạng thái chưa đúng.'; end if;
  update public.loi_ngo set trang_thai = p_trang_thai, ghi_chu = nullif(left(btrim(coalesce(p_ghi_chu, '')), 1000), ''),
    xu_ly_boi = noi_bo.toi_email(), xu_ly_luc = now() where id = p_id;
  if not found then raise exception 'Không tìm thấy lời ngỏ này.'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.loi_ngo_gui(text, text, text, boolean, text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.loi_ngo_gui(text, text, text, boolean, text, text, text, text, text, text, text, text, text) to anon, authenticated;
revoke execute on function public.loi_ngo_co_ds(), public.loi_ngo_co_sua(uuid, text, text) from public, anon;
grant execute on function public.loi_ngo_co_ds(), public.loi_ngo_co_sua(uuid, text, text) to authenticated;
