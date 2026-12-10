-- Luyện từ vựng (tramtuduy.org/tu-vung/), cô Trang duyệt kế hoạch 10/12/2026 (QĐ-075). Phiên xây trang Luyện từ vựng.
-- Kế hoạch: "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/17 LUYEN TU VUNG/02 KẾ HOẠCH THIẾT KẾ TRANG LUYỆN TỪ VỰNG.md", mục 4, 4b, 8.
--
-- Bốn bảng (tiền tố tv_), đều bật RLS; chỉ các cô (bảng nhan_su) đọc thẳng được. Học sinh chỉ đi qua các hàm tv_* có p_ma
-- (noi_bo.ld_hoc_sinh kiểm mã và giới hạn hai máy học). Cô đi qua các hàm tv_co_* (kiểm noi_bo.la_nhan_su()).
--   tv_luot   mọi lượt trả lời, chỉ thêm, không sửa (để tháng 1 chuyển sang FSRS tính lại được lịch cho mọi bạn).
--   tv_hs_tu  mỗi bạn, mỗi từ: bậc (1 Gặp, 2 Hiểu, 3 Chọn đúng, 4 Tự dùng), hẹn gặp lại, khoảng cách (ngày học), chi tiết.
--   tv_buoi   buổi học của một ngày: chỗ đang dừng, để học tiếp đúng chỗ trên máy tính hay iPad.
--   tv_cau    câu tự viết: câu, điều bạn đã tự kiểm tra, câu hỏi cho cô, lời cô Nguyên. Không gửi cho trí tuệ nhân tạo nào.
-- Lịch gặp lại tính ở trang (luật cố định mục 4, tệp tu-vung/lich.js); máy chủ lưu kết quả.

begin;

create table if not exists public.tv_luot (
  id uuid primary key,                                   -- trang tự sinh: gửi lại khi mất mạng không ghi đôi
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tu_id text not null check (tu_id ~ '^[a-z0-9-]{1,60}$'),
  bai_tap text check (length(bai_tap) <= 80),
  dang text not null check (dang in ('gap', 'y-nghia', 'dien', 'cum', 'dang-tu', 'nho-ra', 'dung-cau', 'chinh-ta')),
  buoc text check (buoc in ('on', 'moi', 'chinh-ta', 'cau', 'chot', 'thu')),
  dung boolean,
  gan_dung boolean not null default false,
  chac text check (chac in ('chac', 'hoi', 'doan')),
  tra_loi text check (length(tra_loi) <= 400),
  giay numeric check (giay between 0 and 3600),
  ngay date not null,                                    -- ngày học (giờ Việt Nam)
  luc timestamptz not null,                              -- lúc trả lời, theo máy của bạn
  nhan_luc timestamptz not null default now(),
  bac_truoc smallint check (bac_truoc between 1 and 4),
  bac_sau smallint check (bac_sau between 1 and 4),
  kc_sau smallint check (kc_sau between 0 and 400),
  hen_sau date
);
create index if not exists tv_luot_hs_tu on public.tv_luot (hoc_sinh_id, tu_id, luc);

create table if not exists public.tv_hs_tu (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tu_id text not null check (tu_id ~ '^[a-z0-9-]{1,60}$'),
  bac smallint not null check (bac between 1 and 4),
  hen date,
  kc smallint check (kc between 0 and 400),
  chi_tiet jsonb not null default '{}'::jsonb,
  cap_nhat timestamptz not null default now(),
  primary key (hoc_sinh_id, tu_id)
);

create table if not exists public.tv_buoi (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  ngay date not null,
  trang_thai jsonb not null default '{}'::jsonb,
  bat_dau timestamptz not null default now(),
  cap_nhat timestamptz not null default now(),
  xong_luc timestamptz,
  primary key (hoc_sinh_id, ngay)
);

create table if not exists public.tv_cau (
  id uuid primary key,
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tu_id text not null check (tu_id ~ '^[a-z0-9-]{1,60}$'),
  tuan int check (tuan between 0 and 60),
  loai text not null default 'tu-dung' check (loai in ('tu-dung', 'dung-cau', 'viet-lai')),
  goc_id uuid references public.tv_cau(id) on delete set null,   -- câu viết lại theo thư của cô
  de text check (length(de) <= 400),
  cau text not null check (length(cau) between 1 and 400),
  tu_kiem text[] not null default '{}',                  -- điều bạn đã tự kiểm tra (nghia, cum, chia)
  hoi text check (length(hoi) <= 300),                   -- câu hỏi cho cô
  can_xem boolean not null default false,                -- có chữ cần cô xem trước: nằm đầu khay
  gui_luc timestamptz not null default now(),
  danh_gia text check (danh_gia in ('dung', 'gan', 'chua')),
  ma_loi text check (length(ma_loi) <= 60),
  loi_nhan text check (length(loi_nhan) <= 800),
  vi_du text check (length(vi_du) <= 400),
  cau_hay boolean not null default false,
  nguoi_cham text,
  cham_luc timestamptz,
  doc_luc timestamptz                                    -- lúc bạn mở thư của cô
);
create index if not exists tv_cau_hs on public.tv_cau (hoc_sinh_id, gui_luc);
create index if not exists tv_cau_cho on public.tv_cau (gui_luc) where danh_gia is null;

alter table public.tv_luot enable row level security;
alter table public.tv_hs_tu enable row level security;
alter table public.tv_buoi enable row level security;
alter table public.tv_cau enable row level security;
drop policy if exists doc_tv_luot on public.tv_luot;
drop policy if exists doc_tv_hs_tu on public.tv_hs_tu;
drop policy if exists doc_tv_buoi on public.tv_buoi;
drop policy if exists doc_tv_cau on public.tv_cau;
create policy doc_tv_luot on public.tv_luot for select using (noi_bo.la_nhan_su());
create policy doc_tv_hs_tu on public.tv_hs_tu for select using (noi_bo.la_nhan_su());
create policy doc_tv_buoi on public.tv_buoi for select using (noi_bo.la_nhan_su());
create policy doc_tv_cau on public.tv_cau for select using (noi_bo.la_nhan_su());
revoke insert, update, delete on public.tv_luot, public.tv_hs_tu, public.tv_buoi, public.tv_cau from anon, authenticated;

-- Chữ cần cô xem trước (luật cố định, không phải trí tuệ nhân tạo). Câu vẫn gửi được; lời với bạn vẫn nhẹ nhàng.
create or replace function noi_bo.tv_can_xem(p_cau text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(coalesce(p_cau, '')) ~ '(\m(kill|killed|die|died|dead|hate|hit|hits|hitting|punch|kick|fight|stupid|idiot|ugly|fat|bully|bullied|bullies|hurt myself|suicide|knife|gun|blood|steal|stole|shut up)\M|[0-9]{6,}|@|\mstreet\M|\mphone number\M)'
$$;

-- Ngày học hôm nay theo giờ Việt Nam
create or replace function noi_bo.tv_hom_nay() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

-- ===== Học sinh =====
-- Mở trang: tên, mọi từ đã gặp, buổi của ngày p_ngay (để học tiếp đúng chỗ), thư của cô chưa đọc, số câu đang chờ cô.
create or replace function public.tv_vao(p_ma text, p_ngay date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; v_ngay date := coalesce(p_ngay, noi_bo.tv_hom_nay()); xt boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  xt := noi_bo.ld_xem_truoc(hs);
  if not xt then v_ngay := noi_bo.tv_hom_nay(); end if;   -- chỉ tài khoản xem trước của cô được chọn ngày khác
  return jsonb_build_object(
    'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'maHs', hs.ma_hs,
    'xemTruoc', xt,
    'homNay', noi_bo.tv_hom_nay(),
    'ngay', v_ngay,
    'tu', coalesce((select jsonb_agg(jsonb_build_object('id', t.tu_id, 'bac', t.bac, 'hen', t.hen, 'kc', t.kc, 'ct', t.chi_tiet, 'capNhat', t.cap_nhat))
                    from public.tv_hs_tu t where t.hoc_sinh_id = hs.id), '[]'::jsonb),
    'buoi', (select jsonb_build_object('trangThai', b.trang_thai, 'xong', b.xong_luc is not null, 'capNhat', b.cap_nhat)
             from public.tv_buoi b where b.hoc_sinh_id = hs.id and b.ngay = v_ngay),
    'thu', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'tuId', c.tu_id, 'loai', c.loai, 'de', c.de, 'cau', c.cau, 'hoi', c.hoi,
                      'guiLuc', c.gui_luc, 'danhGia', c.danh_gia, 'maLoi', c.ma_loi, 'loiNhan', c.loi_nhan, 'viDu', c.vi_du,
                      'cauHay', c.cau_hay, 'chamLuc', c.cham_luc) order by c.cham_luc)
                    from public.tv_cau c where c.hoc_sinh_id = hs.id and c.danh_gia is not null and c.doc_luc is null), '[]'::jsonb),
    'cauCho', (select count(*) from public.tv_cau c where c.hoc_sinh_id = hs.id and c.danh_gia is null),
    'ngayHoc', coalesce((select jsonb_agg(b.ngay order by b.ngay) from public.tv_buoi b
                    where b.hoc_sinh_id = hs.id and b.xong_luc is not null and b.ngay > v_ngay - 14), '[]'::jsonb),
    'tuCoDuyet', coalesce((select jsonb_agg(distinct c.tu_id) from public.tv_cau c
                    where c.hoc_sinh_id = hs.id and (c.danh_gia = 'dung' or (c.danh_gia = 'gan' and c.ma_loi is null))), '[]'::jsonb)
  );
end $$;

-- Ghi một loạt lượt trả lời, trạng thái từ và chỗ đang dừng của buổi. Gửi lại nhiều lần cũng không ghi đôi.
-- p_luot: [{id, tu, baiTap, dang, buoc, dung, ganDung, chac, traLoi, giay, ngay, luc, bacTruoc, bacSau, kcSau, henSau}]
-- p_tu:   [{id, bac, hen, kc, ct}]      p_buoi: {...} (trang tự quyết), kèm "xong": true khi về đích
create or replace function public.tv_ghi(p_ma text, p_luot jsonb default '[]'::jsonb, p_tu jsonb default '[]'::jsonb,
  p_buoi jsonb default null, p_ngay date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; r jsonb; so int := 0; v_ngay date;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if jsonb_typeof(coalesce(p_luot, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_tu, '[]'::jsonb)) <> 'array' then
    raise exception 'Dữ liệu chưa đúng dạng.'; end if;
  if jsonb_array_length(coalesce(p_luot, '[]'::jsonb)) > 300 or jsonb_array_length(coalesce(p_tu, '[]'::jsonb)) > 300
     or length(coalesce(p_buoi, '{}'::jsonb)::text) > 60000 then
    raise exception 'Một lần gửi nhiều quá. Bạn tải lại trang nhé.'; end if;
  v_ngay := case when noi_bo.ld_xem_truoc(hs) then coalesce(p_ngay, noi_bo.tv_hom_nay()) else noi_bo.tv_hom_nay() end;
  for r in select * from jsonb_array_elements(coalesce(p_luot, '[]'::jsonb)) loop
    insert into public.tv_luot (id, hoc_sinh_id, tu_id, bai_tap, dang, buoc, dung, gan_dung, chac, tra_loi, giay, ngay, luc,
      bac_truoc, bac_sau, kc_sau, hen_sau)
    values ((r->>'id')::uuid, hs.id, r->>'tu', left(r->>'baiTap', 80), r->>'dang', r->>'buoc',
      (r->>'dung')::boolean, coalesce((r->>'ganDung')::boolean, false),
      case when r->>'chac' in ('chac', 'hoi', 'doan') then r->>'chac' end, left(r->>'traLoi', 400),
      least(greatest(coalesce((r->>'giay')::numeric, 0), 0), 3600),
      coalesce((r->>'ngay')::date, v_ngay), coalesce((r->>'luc')::timestamptz, now()),
      (r->>'bacTruoc')::smallint, (r->>'bacSau')::smallint, least((r->>'kcSau')::int, 400)::smallint, (r->>'henSau')::date)
    on conflict (id) do nothing;
    so := so + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_tu, '[]'::jsonb)) loop
    insert into public.tv_hs_tu (hoc_sinh_id, tu_id, bac, hen, kc, chi_tiet, cap_nhat)
    values (hs.id, r->>'id', (r->>'bac')::smallint, (r->>'hen')::date, least((r->>'kc')::int, 400)::smallint,
      coalesce(r->'ct', '{}'::jsonb), now())
    on conflict (hoc_sinh_id, tu_id) do update set bac = excluded.bac, hen = excluded.hen, kc = excluded.kc,
      chi_tiet = excluded.chi_tiet, cap_nhat = now();
  end loop;
  if p_buoi is not null then
    insert into public.tv_buoi (hoc_sinh_id, ngay, trang_thai, cap_nhat, xong_luc)
    values (hs.id, v_ngay, p_buoi, now(), case when p_buoi->>'xong' = 'true' then now() end)
    on conflict (hoc_sinh_id, ngay) do update set trang_thai = excluded.trang_thai, cap_nhat = now(),
      xong_luc = coalesce(public.tv_buoi.xong_luc, excluded.xong_luc);
  end if;
  return jsonb_build_object('ok', true, 'soLuot', so);
end $$;

-- Gửi một câu tự viết cho cô Nguyên. p_cau: {id, tu, tuan, loai, gocId, de, cau, tuKiem:[...], hoi}
create or replace function public.tv_gui_cau(p_ma text, p_cau jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; c text := btrim(coalesce(p_cau->>'cau', '')); goc uuid;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if c = '' then raise exception 'Bạn viết câu trước rồi gửi nhé.'; end if;
  if length(c) > 400 then raise exception 'Câu dài quá. Bạn viết gọn trong một câu nhé.'; end if;
  if (select count(*) from public.tv_cau where hoc_sinh_id = hs.id and gui_luc > now() - interval '24 hours') >= 20 then
    raise exception 'Hôm nay bạn đã gửi cô 20 câu rồi. Ngày mai bạn gửi tiếp nhé.'; end if;
  goc := (select id from public.tv_cau where id = nullif(p_cau->>'gocId', '')::uuid and hoc_sinh_id = hs.id);
  insert into public.tv_cau (id, hoc_sinh_id, tu_id, tuan, loai, goc_id, de, cau, tu_kiem, hoi, can_xem)
  values ((p_cau->>'id')::uuid, hs.id, p_cau->>'tu', nullif(p_cau->>'tuan', '')::int,
    case when p_cau->>'loai' in ('tu-dung', 'dung-cau', 'viet-lai') then p_cau->>'loai' else 'tu-dung' end, goc,
    left(p_cau->>'de', 400), c,
    coalesce((select array_agg(left(x, 20)) from jsonb_array_elements_text(case when jsonb_typeof(p_cau->'tuKiem') = 'array' then p_cau->'tuKiem' else '[]'::jsonb end) x), '{}'),
    nullif(left(btrim(coalesce(p_cau->>'hoi', '')), 300), ''),
    noi_bo.tv_can_xem(c) or noi_bo.tv_can_xem(p_cau->>'hoi'))
  on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- Bạn đã mở thư của cô
create or replace function public.tv_doc_thu(p_ma text, p_ids jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  update public.tv_cau set doc_luc = now()
  where hoc_sinh_id = hs.id and doc_luc is null and danh_gia is not null
    and id::text in (select jsonb_array_elements_text(case when jsonb_typeof(p_ids) = 'array' then p_ids else '[]'::jsonb end));
  return jsonb_build_object('ok', true);
end $$;

-- ===== Các cô =====
-- Khay chấm: câu đang chờ (cần cô xem trước, có câu hỏi nằm đầu), câu đã chấm 14 ngày, từ cả lớp còn vướng.
create or replace function public.tv_co_khay()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not noi_bo.la_nhan_su() then raise exception 'permission denied: trang này dành cho các cô'; end if;
  return jsonb_build_object(
    'cho', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'tuId', c.tu_id, 'tuan', c.tuan, 'loai', c.loai, 'de', c.de, 'cau', c.cau,
              'tuKiem', c.tu_kiem, 'hoi', c.hoi, 'canXem', c.can_xem, 'guiLuc', c.gui_luc, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi, 'maHs', h.ma_hs,
              'goc', (select jsonb_build_object('cau', g.cau, 'danhGia', g.danh_gia, 'loiNhan', g.loi_nhan) from public.tv_cau g where g.id = c.goc_id))
              order by c.can_xem desc, (c.hoi is not null) desc, c.tu_id, c.gui_luc)
            from public.tv_cau c join public.hoc_sinh h on h.id = c.hoc_sinh_id where c.danh_gia is null), '[]'::jsonb),
    'daCham', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'tuId', c.tu_id, 'cau', c.cau, 'hoTen', h.ho_ten, 'maHs', h.ma_hs,
              'danhGia', c.danh_gia, 'maLoi', c.ma_loi, 'loiNhan', c.loi_nhan, 'cauHay', c.cau_hay, 'chamLuc', c.cham_luc,
              'nguoiCham', c.nguoi_cham, 'daDoc', c.doc_luc is not null) order by c.cham_luc desc)
            from public.tv_cau c join public.hoc_sinh h on h.id = c.hoc_sinh_id
            where c.danh_gia is not null and c.cham_luc > now() - interval '14 days'), '[]'::jsonb),
    'vuong', coalesce((select jsonb_agg(v order by (v->>'soBan')::int desc) from (
              select jsonb_build_object('tuId', c.tu_id, 'maLoi', coalesce(c.ma_loi, ''), 'soBan', count(distinct c.hoc_sinh_id)) v
              from public.tv_cau c where c.danh_gia in ('gan', 'chua') and c.cham_luc > now() - interval '28 days'
              group by c.tu_id, coalesce(c.ma_loi, '')) x), '[]'::jsonb),
    'tuanNay', jsonb_build_object(
      'daTraLoi', (select count(*) from public.tv_cau where cham_luc >= date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')),
      'conCho', (select count(*) from public.tv_cau where danh_gia is null))
  );
end $$;

-- Chấm một lượt nhiều câu. p_cac: [{id, danhGia: dung|gan|chua, maLoi?, loiNhan?, viDu?, cauHay?}]
create or replace function public.tv_co_cham(p_cac jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb; so int := 0; ai text := noi_bo.toi_email();
begin
  if not noi_bo.la_nhan_su() then raise exception 'permission denied: trang này dành cho các cô'; end if;
  if jsonb_typeof(p_cac) <> 'array' or jsonb_array_length(p_cac) > 300 then raise exception 'Dữ liệu chưa đúng dạng.'; end if;
  for r in select * from jsonb_array_elements(p_cac) loop
    if r->>'danhGia' not in ('dung', 'gan', 'chua') then continue; end if;
    update public.tv_cau set danh_gia = r->>'danhGia', ma_loi = nullif(left(r->>'maLoi', 60), ''),
      loi_nhan = nullif(left(btrim(coalesce(r->>'loiNhan', '')), 800), ''), vi_du = nullif(left(r->>'viDu', 400), ''),
      cau_hay = coalesce((r->>'cauHay')::boolean, false), nguoi_cham = ai, cham_luc = now(), doc_luc = null
    where id = (r->>'id')::uuid;
    if found then so := so + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'soCau', so);
end $$;

revoke execute on function noi_bo.tv_can_xem(text), noi_bo.tv_hom_nay() from public, anon, authenticated;
grant execute on function public.tv_vao(text, date), public.tv_ghi(text, jsonb, jsonb, jsonb, date), public.tv_gui_cau(text, jsonb),
  public.tv_doc_thu(text, jsonb) to anon, authenticated;
grant execute on function public.tv_co_khay(), public.tv_co_cham(jsonb) to authenticated;
revoke execute on function public.tv_co_khay(), public.tv_co_cham(jsonb) from public, anon;

commit;
