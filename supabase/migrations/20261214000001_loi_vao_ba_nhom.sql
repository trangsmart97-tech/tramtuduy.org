-- Lối vào ba nhóm (cô Trang duyệt 09/12/2026, Đề xuất 3 của phiên Thử khách lần đầu).
-- Không còn trang đăng ký. Mỗi máy được nhận một lần là máy nào: máy khách, máy ba mẹ, máy học.
-- 1. Thư mời: cô "Thêm vào lớp" ở Bàn làm việc → Trạm gửi thư mời (edge function loi-vao). Link mời riêng, hạn 7 ngày,
--    dùng MỘT lần cho mỗi loại máy: một máy học ("Máy con dùng để học": nhận mã riêng của bạn) và một máy ba mẹ
--    ("Chỉ để ba mẹ xem": edge function tạo phiên đăng nhập). Tin Zalo cô duyệt 09/12 bảo ba mẹ bấm cùng nút trên cả hai máy.
--    Bảng chỉ giữ dấu băm của link, không giữ link. Cô bấm "Chép lời nhắn Zalo" thì Trạm làm link mới, link cũ thôi dùng.
-- 2. Mã ghép QR: trang ba mẹ tạo mã một lần, hạn 10 phút; máy của con quét → nhận mã riêng của con (giới hạn 2 máy học giữ nguyên,
--    tính khi máy mở bài ở luyende/luyennghe). Ba mẹ xem và gỡ máy học của chính con mình.
-- 3. Đăng nhập: chỉ email + "Gửi link vào email". Edge function hỏi tk_xin_link (chỉ khoá máy chủ gọi được):
--    email có trong lớp hay trong đội ngũ thì gửi, email lạ thì không gửi gì, không tạo tài khoản. Trang trả lời giống hệt nhau.
-- Thư mời KHÔNG tự gửi khi thêm dòng gia_dinh bằng SQL (không có trigger): chỉ gửi khi cô bấm ở Bàn làm việc.

-- ===== Bảng =====
create table if not exists public.thu_moi (
  id uuid primary key default gen_random_uuid(),
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  email text not null check (email = lower(email)),
  ma_bam text not null unique check (ma_bam ~ '^[0-9a-f]{64}$'),   -- sha256 của link mời; link thật chỉ nằm trong thư
  tao_luc timestamptz not null default now(),
  het_han timestamptz not null default now() + interval '7 days',
  tao_boi text,                                                    -- email cô đã tạo
  gui_luc timestamptz,                                             -- lúc thư mời đã gửi
  mo_luc timestamptz,                                              -- lần đầu ba mẹ mở link
  dung_hoc_luc timestamptz,                                        -- lúc dùng cho máy học (phần này hết dùng)
  dung_bame_luc timestamptz,                                       -- lúc dùng cho máy ba mẹ (phần này hết dùng)
  huy_luc timestamptz                                              -- có link mới thay
);
create index if not exists thu_moi_hs on public.thu_moi (hoc_sinh_id, email, tao_luc desc);

create table if not exists public.ma_ghep (
  ma_bam text primary key check (ma_bam ~ '^[0-9a-f]{64}$'),
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tao_boi text not null,                                           -- email ba mẹ
  tao_luc timestamptz not null default now(),
  het_han timestamptz not null default now() + interval '10 minutes',
  dung_luc timestamptz
);
create index if not exists ma_ghep_tao on public.ma_ghep (tao_boi, tao_luc desc);

create table if not exists public.thu_dang_nhap (               -- chỉ ghi email CÓ trong lớp, để chặn gửi dồn
  id uuid primary key default gen_random_uuid(),
  email text not null,
  gui_luc timestamptz not null default now(),
  gui boolean not null
);
create index if not exists thu_dang_nhap_email on public.thu_dang_nhap (email, gui_luc desc);

alter table public.thu_moi enable row level security;
alter table public.ma_ghep enable row level security;
alter table public.thu_dang_nhap enable row level security;
drop policy if exists xem_thu_moi on public.thu_moi;
create policy xem_thu_moi on public.thu_moi for select using (noi_bo.la_nhan_su());
revoke all on public.thu_moi, public.ma_ghep, public.thu_dang_nhap from anon;
revoke insert, update, delete on public.thu_moi from authenticated;
revoke all on public.ma_ghep, public.thu_dang_nhap from authenticated;

-- ===== Hàm phụ =====
create or replace function noi_bo.tk_bam(p text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p, ''), 'UTF8')), 'hex')
$$;

-- Link mới: 64 ký tự hex từ hai uuid ngẫu nhiên (244 bit ngẫu nhiên)
create or replace function noi_bo.tk_ma_ngau_nhien() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
$$;

create or replace function noi_bo.tk_ten_goi(hs public.hoc_sinh) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(hs.ten_goi), ''), regexp_replace(btrim(hs.ho_ten), '^.*[[:space:]]', ''))
$$;

-- Học sinh có mã riêng (ma_thi) chưa: chưa thì tạo
create or replace function noi_bo.tk_ma_cua(p_hs uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare v text;
begin
  insert into public.ma_thi (hoc_sinh_id) values (p_hs) on conflict (hoc_sinh_id) do nothing;
  select ma into v from public.ma_thi where hoc_sinh_id = p_hs;
  return v;
end $$;

-- Lời báo khi link mời không dùng được nữa (p_loai: hoc | bame | null = còn dùng được cho ít nhất một loại máy)
create or replace function noi_bo.tk_loi_moi(m public.thu_moi, p_loai text) returns text
language sql stable set search_path = '' as $$
  select case when m.id is null then 'khong_co'
              when p_loai = 'hoc' and m.dung_hoc_luc is not null then 'da_dung'
              when p_loai = 'bame' and m.dung_bame_luc is not null then 'da_dung'
              when p_loai is null and m.dung_hoc_luc is not null and m.dung_bame_luc is not null then 'da_dung'
              when m.huy_luc is not null then 'da_thay'
              when m.het_han <= now() then 'het_han'
              else null end
$$;

-- ===== Bàn làm việc: thêm gia đình, tạo link mời, xem tình trạng =====
create or replace function public.tk_co_them_vao_lop(p_ten_con text, p_email text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_ten text := left(btrim(regexp_replace(coalesce(p_ten_con, ''), '[[:space:]]+', ' ', 'g')), 80);
  v_so int; hs public.hoc_sinh; v_moi boolean := false; v_co_gd boolean; v_so_ma int;
begin
  if not noi_bo.co_vai('giao_vu') then raise exception 'Thêm gia đình dành cho cô Ngọc (giáo vụ) và cô Trang.'; end if;
  if char_length(v_ten) < 2 then raise exception 'Cô ghi họ tên của bạn nhỏ giúp Trạm.'; end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    raise exception 'Email chưa đúng dạng, ví dụ tenban@gmail.com.';
  end if;
  select count(*) into v_so from public.hoc_sinh
    where dang_hoc and not la_mau and noi_bo.tk_chuan_ten(ho_ten) = noi_bo.tk_chuan_ten(v_ten);
  if v_so > 1 then raise exception 'Lớp có hai bạn trùng họ tên này. Cô nhắn phiên Web để thêm giúp.'; end if;
  if v_so = 1 then
    select * into hs from public.hoc_sinh
      where dang_hoc and not la_mau and noi_bo.tk_chuan_ten(ho_ten) = noi_bo.tk_chuan_ten(v_ten);
  else
    select coalesce(max(substring(ma_hs from '^HS-([0-9]+)$')::int), 0) + 1 into v_so_ma from public.hoc_sinh;
    insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop)
      values ('HS-' || lpad(v_so_ma::text, 2, '0'), v_ten, regexp_replace(v_ten, '^.*[[:space:]]', ''), 'lop5')
      returning * into hs;
    v_moi := true;
  end if;
  v_co_gd := exists (select 1 from public.gia_dinh where email = v_email and hoc_sinh_id = hs.id);
  insert into public.gia_dinh (email, hoc_sinh_id, quan_he) values (v_email, hs.id, 'ba mẹ')
    on conflict (email, hoc_sinh_id) do nothing;
  perform noi_bo.tk_ma_cua(hs.id);
  return jsonb_build_object('hocSinhId', hs.id, 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs),
    'hocSinhMoi', v_moi, 'daCo', v_co_gd);
end $$;

-- Tạo link mời mới cho một gia đình (link cũ thôi dùng). Trả link MỘT lần, bảng chỉ giữ dấu băm.
-- Edge function loi-vao gọi bằng phiên của cô (để hàm này kiểm vai), rồi gửi thư.
create or replace function public.tk_co_tao_moi(p_hoc_sinh uuid, p_email text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); hs public.hoc_sinh; v_ma text; v_id uuid; v_het timestamptz;
begin
  if not noi_bo.co_vai('giao_vu') then raise exception 'Gửi thư mời dành cho cô Ngọc (giáo vụ) và cô Trang.'; end if;
  select h.* into hs from public.hoc_sinh h join public.gia_dinh g on g.hoc_sinh_id = h.id
    where h.id = p_hoc_sinh and g.email = v_email and h.dang_hoc and not h.la_mau;
  if not found then raise exception 'Email này chưa có trong lớp của bạn ấy. Cô bấm "Thêm vào lớp" trước.'; end if;
  if (select count(*) from public.thu_moi where hoc_sinh_id = hs.id and tao_luc > now() - interval '1 day') >= 20 then
    raise exception 'Hôm nay Trạm đã tạo nhiều link cho gia đình này. Cô thử lại ngày mai nhé.';
  end if;
  update public.thu_moi set huy_luc = now()
    where hoc_sinh_id = hs.id and email = v_email and huy_luc is null;
  v_ma := noi_bo.tk_ma_ngau_nhien();
  insert into public.thu_moi (hoc_sinh_id, email, ma_bam, tao_boi)
    values (hs.id, v_email, noi_bo.tk_bam(v_ma), noi_bo.toi_email()) returning id, het_han into v_id, v_het;
  return jsonb_build_object('id', v_id, 'moi', v_ma, 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs),
    'email', v_email, 'hetHan', v_het);
end $$;

create or replace function public.tk_co_da_gui_moi(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not noi_bo.co_vai('giao_vu') then raise exception 'Dành cho cô Ngọc (giáo vụ) và cô Trang.'; end if;
  update public.thu_moi set gui_luc = now() where id = p_id;
end $$;

-- Mọi gia đình của lớp và tình trạng thư mời: chua_gui | da_gui | chua_mo (2 ngày chưa mở) | da_mo | het_han | da_vao
create or replace function public.tk_co_gia_dinh() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'hocSinhId', h.id, 'maHs', h.ma_hs, 'hoTen', h.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(h), 'email', g.email,
      'guiLuc', m.gui_luc, 'moLuc', m.mo_luc, 'dungHoc', m.dung_hoc_luc, 'dungBaMe', m.dung_bame_luc, 'hetHan', m.het_han,
      'soMay', (select count(*) from public.may_hoc mh where mh.hoc_sinh_id = h.id),
      'trangThai', case
        when exists (select 1 from public.thu_moi x where x.hoc_sinh_id = h.id and x.email = g.email
                     and (x.dung_hoc_luc is not null or x.dung_bame_luc is not null)) then 'da_vao'
        when m.gui_luc is null then case when exists (select 1 from public.may_hoc mh where mh.hoc_sinh_id = h.id) then 'da_vao' else 'chua_gui' end
        when m.het_han <= now() then 'het_han'
        when m.mo_luc is not null then 'da_mo'
        when m.gui_luc < now() - interval '2 days' then 'chua_mo'
        else 'da_gui' end
    ) order by h.ma_hs, g.email)
    from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
    left join lateral (select * from public.thu_moi t where t.hoc_sinh_id = h.id and t.email = g.email and t.gui_luc is not null
                       order by t.tao_luc desc limit 1) m on true
    where h.dang_hoc and not h.la_mau
  ), '[]'::jsonb);
end $$;

-- ===== Ba mẹ mở link mời =====
create or replace function public.tk_moi_xem(p_moi text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.thu_moi; hs public.hoc_sinh; v_loi text;
begin
  select * into m from public.thu_moi where ma_bam = noi_bo.tk_bam(p_moi);
  v_loi := noi_bo.tk_loi_moi(m, null);
  if v_loi is not null then return jsonb_build_object('ok', false, 'loi', v_loi); end if;
  update public.thu_moi set mo_luc = coalesce(mo_luc, now()) where id = m.id;
  select * into hs from public.hoc_sinh where id = m.hoc_sinh_id;
  return jsonb_build_object('ok', true, 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs),
    'conHoc', m.dung_hoc_luc is null, 'conBaMe', m.dung_bame_luc is null);
end $$;

-- Chọn "Máy con dùng để học": phần máy học của link hết dùng, máy nhận mã riêng của bạn
create or replace function public.tk_moi_dung_hoc(p_moi text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.thu_moi; hs public.hoc_sinh; v_loi text;
begin
  select * into m from public.thu_moi where ma_bam = noi_bo.tk_bam(p_moi) for update;
  v_loi := noi_bo.tk_loi_moi(m, 'hoc');
  if v_loi is not null then return jsonb_build_object('ok', false, 'loi', v_loi); end if;
  update public.thu_moi set dung_hoc_luc = now(), mo_luc = coalesce(mo_luc, now()) where id = m.id;
  select * into hs from public.hoc_sinh where id = m.hoc_sinh_id;
  return jsonb_build_object('ok', true, 'ma', noi_bo.tk_ma_cua(hs.id), 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs));
end $$;

-- Chọn "Chỉ để ba mẹ xem": chỉ edge function (khoá máy chủ) gọi, để tạo phiên đăng nhập cho email trong thư
create or replace function public.tk_moi_dung_bame(p_moi text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m public.thu_moi; hs public.hoc_sinh; v_loi text;
begin
  select * into m from public.thu_moi where ma_bam = noi_bo.tk_bam(p_moi) for update;
  v_loi := noi_bo.tk_loi_moi(m, 'bame');
  if v_loi is not null then return jsonb_build_object('ok', false, 'loi', v_loi); end if;
  update public.thu_moi set dung_bame_luc = now(), mo_luc = coalesce(mo_luc, now()) where id = m.id;
  select * into hs from public.hoc_sinh where id = m.hoc_sinh_id;
  return jsonb_build_object('ok', true, 'email', m.email, 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs));
end $$;

-- ===== Trang ba mẹ: mã ghép QR, máy học của con =====
create or replace function public.tk_tao_ma_ghep(p_hoc_sinh uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := noi_bo.toi_email(); hs public.hoc_sinh; v_ma text; v_het timestamptz;
begin
  if v_email = '' then raise exception 'Ba mẹ đăng nhập trước nhé.'; end if;
  select h.* into hs from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
    where g.email = v_email and h.dang_hoc and not h.la_mau and (p_hoc_sinh is null or h.id = p_hoc_sinh)
    order by h.ho_ten limit 1;
  if not found then raise exception 'Email này chưa có trong lớp. Ba mẹ nhắn cô Trang giúp nhé.'; end if;
  if (select count(*) from public.ma_ghep where tao_boi = v_email and tao_luc > now() - interval '1 hour') >= 40 then
    raise exception 'Ba mẹ đã tạo nhiều mã trong giờ này. Ba mẹ thử lại sau ít phút nhé.';
  end if;
  delete from public.ma_ghep where tao_boi = v_email and hoc_sinh_id = hs.id and dung_luc is null;
  delete from public.ma_ghep where het_han < now() - interval '30 days';
  v_ma := noi_bo.tk_ma_ngau_nhien();
  insert into public.ma_ghep (ma_bam, hoc_sinh_id, tao_boi) values (noi_bo.tk_bam(v_ma), hs.id, v_email) returning het_han into v_het;
  return jsonb_build_object('ma', v_ma, 'hetHan', v_het, 'hocSinhId', hs.id, 'tenGoi', noi_bo.tk_ten_goi(hs));
end $$;

-- Máy của con quét mã: nhận mã riêng của con (mã ghép hết dùng)
create or replace function public.tk_ghep(p_ma text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare g public.ma_ghep; hs public.hoc_sinh;
begin
  select * into g from public.ma_ghep where ma_bam = noi_bo.tk_bam(p_ma) for update;
  if not found then return jsonb_build_object('ok', false, 'loi', 'khong_co'); end if;
  if g.dung_luc is not null then return jsonb_build_object('ok', false, 'loi', 'da_dung'); end if;
  if g.het_han <= now() then return jsonb_build_object('ok', false, 'loi', 'het_han'); end if;
  update public.ma_ghep set dung_luc = now() where ma_bam = g.ma_bam;
  select * into hs from public.hoc_sinh where id = g.hoc_sinh_id and dang_hoc;
  if not found then return jsonb_build_object('ok', false, 'loi', 'khong_co'); end if;
  return jsonb_build_object('ok', true, 'ma', noi_bo.tk_ma_cua(hs.id), 'hoTen', hs.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(hs));
end $$;

-- Trang ba mẹ hỏi: mã vừa hiện đã được quét chưa
create or replace function public.tk_ghep_da_dung(p_ma text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select dung_luc is not null from public.ma_ghep
                   where ma_bam = noi_bo.tk_bam(p_ma) and tao_boi = noi_bo.toi_email()), false)
$$;

create or replace function public.tk_may_con() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'hoTen', h.ho_ten, 'tenGoi', noi_bo.tk_ten_goi(h),
    'may', noi_bo.ld_ds_may(h.id)) order by h.ho_ten), '[]'::jsonb)
  from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
  where noi_bo.toi_email() <> '' and g.email = noi_bo.toi_email() and h.dang_hoc and not h.la_mau
$$;

create or replace function public.tk_go_may_con(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.may_hoc mh where mh.id = p_id and noi_bo.toi_email() <> '' and exists (
    select 1 from public.gia_dinh g where g.hoc_sinh_id = mh.hoc_sinh_id and g.email = noi_bo.toi_email());
  return public.tk_may_con();
end $$;

-- ===== Đăng nhập bằng link: chỉ edge function (khoá máy chủ) gọi =====
-- Trả gui = true khi email có trong lớp (gia đình bạn đang học) hoặc trong đội ngũ, và chưa gửi dồn.
create or replace function public.tk_xin_link(p_email text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_email text := lower(btrim(coalesce(p_email, ''))); v_co boolean; v_gui boolean;
begin
  if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    return jsonb_build_object('gui', false);
  end if;
  v_co := exists (select 1 from public.nhan_su where email = v_email)
       or exists (select 1 from public.gia_dinh g join public.hoc_sinh h on h.id = g.hoc_sinh_id
                  where g.email = v_email and h.dang_hoc and not h.la_mau);
  if not v_co then return jsonb_build_object('gui', false); end if;
  v_gui := not exists (select 1 from public.thu_dang_nhap where email = v_email and gui and gui_luc > now() - interval '60 seconds')
       and (select count(*) from public.thu_dang_nhap where email = v_email and gui and gui_luc > now() - interval '1 day') < 10;
  insert into public.thu_dang_nhap (email, gui) values (v_email, v_gui);
  delete from public.thu_dang_nhap where gui_luc < now() - interval '30 days';
  return jsonb_build_object('gui', v_gui);
end $$;

-- ===== Quyền gọi hàm =====
revoke execute on function noi_bo.tk_bam(text), noi_bo.tk_ma_ngau_nhien(), noi_bo.tk_ten_goi(public.hoc_sinh),
  noi_bo.tk_ma_cua(uuid), noi_bo.tk_loi_moi(public.thu_moi, text) from public, anon, authenticated;
revoke execute on function public.tk_co_them_vao_lop(text, text), public.tk_co_tao_moi(uuid, text), public.tk_co_da_gui_moi(uuid),
  public.tk_co_gia_dinh(), public.tk_moi_xem(text), public.tk_moi_dung_hoc(text), public.tk_moi_dung_bame(text),
  public.tk_tao_ma_ghep(uuid), public.tk_ghep(text), public.tk_ghep_da_dung(text), public.tk_may_con(), public.tk_go_may_con(uuid),
  public.tk_xin_link(text) from public, anon, authenticated;
grant execute on function public.tk_moi_xem(text), public.tk_moi_dung_hoc(text), public.tk_ghep(text) to anon, authenticated;
grant execute on function public.tk_co_them_vao_lop(text, text), public.tk_co_tao_moi(uuid, text), public.tk_co_da_gui_moi(uuid),
  public.tk_co_gia_dinh(), public.tk_tao_ma_ghep(uuid), public.tk_ghep_da_dung(text), public.tk_may_con(), public.tk_go_may_con(uuid)
  to authenticated;
-- Hai hàm chỉ khoá máy chủ (edge function loi-vao) gọi. Máy thử cục bộ không có vai service_role: bỏ qua.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.tk_moi_dung_bame(text), public.tk_xin_link(text) to service_role';
  end if;
end $$;
