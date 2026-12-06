-- Tầng 3 mới: phòng làm bài một câu một màn, Soi lại, sổ lỗi, bậc chủ đề (cô Trang duyệt thiết kế 06/12/2026).
-- Trang: luyende.tramtuduy.org/tang3.html?de=… (bản chạy thử: LUYEN DE HOC SINH/tang3/index.html).
--
-- 1. Từng câu được lưu sau mỗi thao tác (bảng ld_cau_lam): phương án chọn hoặc chữ điền, các phương án đã gạch,
--    đánh dấu xem lại, độ chắc (chac | hoi | doan), số giây làm câu đó. luot_thi.tra_loi vẫn giữ câu trả lời để
--    ld_nop chấm như cũ.
-- 2. Lần làm: luot_thi.lan. Lần 1 tính bậc; lần 2 trở đi là luyện thêm (không ghi cau_tra_loi, không nâng bậc).
--    luot_thi.tu_nop: máy tự nộp khi hết giờ.
-- 3. Chờ cả lớp (QĐ-016): nộp lần 1 xong chưa xem kết quả. Soi lại TỰ MỞ khi bạn cuối cùng trong lớp nộp lần 1,
--    chậm nhất khi hết giờ làm bài của lớp (de_thi.lop_dong = cuối buổi học có Tầng 3). Không ai phải bấm.
--    Lớp = các bạn đang học cùng nhom_lop, có mã riêng, không phải học sinh mẫu; bạn có ghi vắng (chuyen_can)
--    ngày hôm ấy không tính. Bạn thử THU-01… chỉ cùng lớp với bạn thử. Học sinh mẫu và THU-CO xem ngay.
--    Đề chưa có giờ lớp thì hạn là hết tuần (mở + 7 ngày). Lần 2 trở đi vào thẳng Soi lại.
-- 4. Sau khi nộp: lý do sai từng câu (Chưa hiểu | Đọc sót | Tính nhầm | Bị bẫy | Hết giờ) và câu đã chép vào sổ lỗi
--    (bảng ld_so_loi). Lý do của lần 1 ghi thêm vào cau_tra_loi.loai_loi để hồ sơ trên cổng đọc được.
-- 5. Bậc của từng chủ đề theo học sinh (bảng ld_bac_chu_de): Nhớ → Hiểu → Vận dụng → Vận dụng cao (cô sửa 06/12).
--    Nhớ = đã học, có phiếu (nộp lần 1 một bài có chủ đề ấy). Hiểu = Tầng 3 lần 1 đúng quá nửa số câu.
--    Vận dụng = đúng câu mức Vận dụng (bloom) ở bài ôn lặp từ 1 tuần sau ngày Nhớ.
--    Vận dụng cao = đúng câu mức Phân tích trở lên ở bài ôn 3–6 tuần sau ngày Nhớ hoặc bài Mốc, và chọn “Chắc”.
--    Bậc chỉ lên, không xuống; mỗi bậc cần bậc ngay dưới.
-- 6. ld_ket_qua (trang thi cũ) cũng chờ cả lớp với đề Tầng 3, để đáp án không lộ trước khi cả lớp nộp.

-- ===== 1. Cột và bảng =====
alter table public.de_thi add column if not exists lop_mo timestamptz;
alter table public.de_thi add column if not exists lop_dong timestamptz;
alter table public.luot_thi add column if not exists tu_nop boolean not null default false;
alter table public.cau_tra_loi add column if not exists chac text check (chac in ('chac','hoi','doan'));
alter table public.cau_tra_loi add column if not exists ly_do text check (ly_do in ('Chưa hiểu','Đọc sót','Tính nhầm','Bị bẫy','Hết giờ'));

create table if not exists public.ld_cau_lam (
  luot_thi_id uuid not null references public.luot_thi(id) on delete cascade,
  ma_cau text not null,
  chon int,
  dien text check (length(dien) <= 500),
  gach int[] not null default '{}',
  dau boolean not null default false,
  chac text check (chac in ('chac','hoi','doan')),
  giay int not null default 0 check (giay between 0 and 36000),
  luc timestamptz not null default now(),
  primary key (luot_thi_id, ma_cau)
);

create table if not exists public.ld_so_loi (
  luot_thi_id uuid not null references public.luot_thi(id) on delete cascade,
  ma_cau text not null,
  ly_do text check (ly_do in ('Chưa hiểu','Đọc sót','Tính nhầm','Bị bẫy','Hết giờ')),
  chep_luc timestamptz,
  luc timestamptz not null default now(),
  primary key (luot_thi_id, ma_cau)
);

create table if not exists public.ld_bac_chu_de (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  ma_chu_de text not null references public.chu_de(ma),
  bac smallint not null check (bac between 1 and 4),
  nho_luc timestamptz not null default now(),
  hieu_luc timestamptz,
  van_dung_luc timestamptz,
  van_dung_cao_luc timestamptz,
  primary key (hoc_sinh_id, ma_chu_de)
);

-- Quyền: các cô đọc mọi dòng; phụ huynh đọc của con mình. Ghi chỉ qua các hàm ld_t3_* (security definer).
alter table public.ld_cau_lam enable row level security;
alter table public.ld_so_loi enable row level security;
alter table public.ld_bac_chu_de enable row level security;
drop policy if exists doc_ld_cau_lam on public.ld_cau_lam;
drop policy if exists doc_ld_so_loi on public.ld_so_loi;
drop policy if exists doc_ld_bac_chu_de on public.ld_bac_chu_de;
create policy doc_ld_cau_lam on public.ld_cau_lam for select using (noi_bo.la_nhan_su());
create policy doc_ld_so_loi on public.ld_so_loi for select
  using (noi_bo.xem_duoc_hs((select l.hoc_sinh_id from public.luot_thi l where l.id = luot_thi_id)));
create policy doc_ld_bac_chu_de on public.ld_bac_chu_de for select using (noi_bo.xem_duoc_hs(hoc_sinh_id));

-- ===== 2. Giờ làm bài của lớp =====
-- dang_de.mjs ghi giờ buổi học vào mo, dong; trigger tuần (ld_dat_gio_tang3) đè lên bằng giờ mở cả tuần.
-- Trước khi đè, giữ giờ buổi học vào lop_mo, lop_dong.
create or replace function noi_bo.ld_dat_gio_tang3() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.loai = 'tang3' and new.tuan is not null and new.tuan >= 1 then
    if new.dong is distinct from timestamptz '2027-07-31 23:59:00+07' and new.dong < timestamptz '2027-07-31 23:59:00+07'
       and new.mo is distinct from noi_bo.ld_mo_tuan(new.tuan) then
      new.lop_mo := new.mo; new.lop_dong := new.dong;
    end if;
    new.mo := noi_bo.ld_mo_tuan(new.tuan);
    new.dong := timestamptz '2027-07-31 23:59:00+07';
  end if;
  return new;
end $$;

-- Tuần 1–3 đã đăng trước khi có cột: giờ buổi học lấy từ TRANG THAI/web-tang3.md (khung v2).
update public.de_thi d set lop_mo = (v.ngay || ' ' || v.tu || '+07')::timestamptz, lop_dong = (v.ngay || ' ' || v.den || '+07')::timestamptz
from (values
  ('tang3-tuan-1-tieng-anh-1','2026-12-14','19:45','21:30'), ('tang3-tuan-1-tieng-viet-1','2026-12-15','18:00','19:30'),
  ('tang3-tuan-1-tieng-anh-2','2026-12-16','19:45','21:30'), ('tang3-tuan-1-lich-su-1','2026-12-16','21:30','22:00'),
  ('tang3-tuan-1-tieng-viet-2','2026-12-17','18:00','19:30'), ('tang3-tuan-1-toan-1','2026-12-19','14:30','16:30'),
  ('tang3-tuan-1-khoa-hoc-1','2026-12-19','16:30','17:30'), ('tang3-tuan-1-toan-2','2026-12-20','14:30','16:30'),
  ('tang3-tuan-2-tieng-anh-1','2026-12-21','19:45','21:30'), ('tang3-tuan-2-tieng-viet-1','2026-12-22','18:00','19:30'),
  ('tang3-tuan-2-tieng-anh-2','2026-12-23','19:45','21:30'), ('tang3-tuan-2-dia-ly-1','2026-12-23','21:30','22:00'),
  ('tang3-tuan-2-tieng-viet-2','2026-12-24','18:00','19:30'), ('tang3-tuan-2-toan-1','2026-12-26','14:30','16:30'),
  ('tang3-tuan-2-khoa-hoc-1','2026-12-26','16:30','17:30'), ('tang3-tuan-2-toan-2','2026-12-27','14:30','16:30'),
  ('tang3-tuan-3-tieng-anh-1','2026-12-28','19:45','21:30'), ('tang3-tuan-3-tieng-viet-1','2026-12-29','18:00','19:30'),
  ('tang3-tuan-3-tieng-anh-2','2026-12-30','19:45','21:30'), ('tang3-tuan-3-lich-su-1','2026-12-30','21:30','22:00'),
  ('tang3-tuan-3-tieng-viet-2','2026-12-31','18:00','19:30'), ('tang3-tuan-3-toan-1','2027-01-02','14:30','16:30'),
  ('tang3-tuan-3-khoa-hoc-1','2027-01-02','16:30','17:30'), ('tang3-tuan-3-toan-2','2027-01-03','14:30','16:30')
) v(ma, ngay, tu, den)
where d.ma = v.ma and d.lop_dong is null;

-- ===== 3. Chờ cả lớp =====
-- Trả { tong, daNop, han, moSoi } cho bạn p_hs ở đề p_de.
create or replace function noi_bo.ld_t3_lop(p_hs uuid, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; han timestamptz; tong int; da int; thu boolean; v_ngay date;
begin
  select * into hs from public.hoc_sinh where id = p_hs;
  select * into de from public.de_thi where ma = p_de;
  han := coalesce(de.lop_dong, de.mo + interval '7 days');
  v_ngay := (coalesce(de.lop_mo, de.lop_dong) at time zone 'Asia/Ho_Chi_Minh')::date;
  thu := hs.ma_hs like 'THU-%';
  select count(*), count(*) filter (where exists (select 1 from public.luot_thi l
           where l.hoc_sinh_id = h.id and l.ma_de = p_de and l.lan = 1 and l.nop is not null))
    into tong, da
  from public.hoc_sinh h
  where h.nhom_lop = hs.nhom_lop and h.dang_hoc and not h.la_mau and h.ma_hs <> 'THU-CO'
    and (h.ma_hs like 'THU-%') = thu
    and exists (select 1 from public.ma_thi m where m.hoc_sinh_id = h.id)
    and not exists (select 1 from public.chuyen_can c where c.hoc_sinh_id = h.id and c.ngay = v_ngay and not c.co_mat);
  return jsonb_build_object('tong', tong, 'daNop', da, 'han', noi_bo.ld_ms(han),
    'moSoi', noi_bo.ld_xem_truoc(hs) or now() >= han or (tong > 0 and da >= tong));
end $$;

create or replace function noi_bo.ld_t3_mo_soi(p_hs uuid, p_de text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.luot_thi l where l.hoc_sinh_id = p_hs and l.ma_de = p_de and l.lan = 1 and l.nop is not null)
     and (noi_bo.ld_t3_lop(p_hs, p_de)->>'moSoi')::boolean
$$;

-- ===== 4. Bậc chủ đề =====
-- Xét lại bậc theo một bài đã ghi vào hồ sơ (bai_lam + cau_tra_loi). Gọi được nhiều lần; bậc chỉ lên.
create or replace function noi_bo.ld_xet_bac(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare b public.bai_lam; r record; qua_nua boolean; cd public.ld_bac_chu_de; nay timestamptz := now(); so_ngay int;
begin
  select * into b from public.bai_lam where id = p_bai;
  if not found then return; end if;
  select 2 * count(*) filter (where dung) > count(*) into qua_nua from public.cau_tra_loi where bai_lam_id = p_bai;
  for r in select ma_chu_de,
      bool_or(dung and bloom = 'Vận dụng') vd,
      bool_or(dung and bloom in ('Phân tích','Đánh giá','Sáng tạo') and chac = 'chac') vdc
    from public.cau_tra_loi where bai_lam_id = p_bai and ma_chu_de is not null group by ma_chu_de
  loop
    insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac, nho_luc) values (b.hoc_sinh_id, r.ma_chu_de, 1, nay)
    on conflict do nothing;
    select * into cd from public.ld_bac_chu_de where hoc_sinh_id = b.hoc_sinh_id and ma_chu_de = r.ma_chu_de for update;
    so_ngay := b.ngay - (cd.nho_luc at time zone 'Asia/Ho_Chi_Minh')::date;
    if b.loai = 'tang3' and qua_nua and cd.bac < 2 then
      cd.bac := 2; cd.hieu_luc := nay;
    end if;
    if r.vd and cd.bac = 2 and so_ngay >= 7 then
      cd.bac := 3; cd.van_dung_luc := nay;
    end if;
    if r.vdc and cd.bac = 3 and (b.loai = 'moc' or so_ngay between 21 and 42) then
      cd.bac := 4; cd.van_dung_cao_luc := nay;
    end if;
    update public.ld_bac_chu_de set bac = cd.bac, hieu_luc = cd.hieu_luc, van_dung_luc = cd.van_dung_luc, van_dung_cao_luc = cd.van_dung_cao_luc
    where hoc_sinh_id = cd.hoc_sinh_id and ma_chu_de = cd.ma_chu_de;
  end loop;
end $$;

-- Mọi bài nộp lần 1 qua ld_nop (Tầng 3, Mốc, ôn lặp…) đều xét bậc.
create or replace function noi_bo.ld_xet_bac_khi_nop() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.lan = 1 and old.nop is null and new.nop is not null and new.bai_lam_id is not null then
    perform noi_bo.ld_xet_bac(new.bai_lam_id);
  end if;
  return new;
end $$;
drop trigger if exists xet_bac_khi_nop on public.luot_thi;
create trigger xet_bac_khi_nop after update of nop on public.luot_thi
  for each row execute function noi_bo.ld_xet_bac_khi_nop();

-- ===== 5. Các hàm trang Tầng 3 gọi =====
-- Đề Tầng 3 của mã này, không thì báo lỗi.
create or replace function noi_bo.ld_t3_de(p_de text) returns public.de_thi
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  if de.loai <> 'tang3' then raise exception 'Đề này không phải Tầng 3.'; end if;
  return de;
end $$;

-- Trạng thái từng câu của một lượt: { id: {chon, dien, gach, dau, chac, giay} }.
create or replace function noi_bo.ld_t3_cau_cua(p_luot uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(ma_cau, jsonb_build_object('chon', chon, 'dien', coalesce(dien, ''), 'gach', to_jsonb(gach),
           'dau', dau, 'chac', chac, 'giay', giay)), '{}'::jsonb)
  from public.ld_cau_lam where luot_thi_id = p_luot
$$;

-- Vào trang: đủ để chọn màn (Ngưỡng cửa, làm tiếp, chờ cả lớp, Soi lại). Không có câu hỏi, không có đáp án.
create or replace function public.ld_t3_vao(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; dang public.luot_thi; so int; lop jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  de := noi_bo.ld_t3_de(p_de);
  select * into dang from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is null order by lan desc limit 1;
  select count(*) into so from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null;
  lop := noi_bo.ld_t3_lop(hs.id, p_de);
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'hoTen', hs.ho_ten,
    'tieuDe', de.tieu_de, 'tuan', de.tuan, 'mo', noi_bo.ld_ms(de.mo), 'nay', noi_bo.ld_ms(now()),
    'daMo', now() >= de.mo or noi_bo.ld_xem_truoc(hs),
    'phut', (select coalesce(sum((p->>'phut')::numeric), 0) from jsonb_array_elements(de.noi_dung->'phan') p),
    'soCau', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan'),
    'soDien', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' = 'dien'),
    'soViet', (select count(*) from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' = 'viet'),
    'soLanDaNop', so, 'dangLam', case when dang.id is not null then dang.lan end,
    'lop', lop, 'moSoi', so > 0 and (lop->>'moSoi')::boolean);
end $$;

-- Bắt đầu hoặc làm tiếp. Nộp lần 1 rồi thì chỉ làm lần mới khi Soi lại đã mở.
create or replace function public.ld_t3_bat_dau(p_ma text, p_de text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; kq jsonb; l public.luot_thi;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  de := noi_bo.ld_t3_de(p_de);
  if not exists (select 1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is null)
     and exists (select 1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null)
     and not noi_bo.ld_t3_mo_soi(hs.id, p_de) then
    raise exception 'Cả lớp chưa nộp xong. Soi lại mở rồi bạn mới làm lại được nhé.';
  end if;
  kq := public.ld_bat_dau(p_ma, p_de, null);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1;
  return kq || jsonb_build_object('cau', noi_bo.ld_t3_cau_cua(l.id),
    'het', noi_bo.ld_ms(l.bat_dau + make_interval(secs => 60 * (select coalesce(sum((p->>'phut')::numeric), 0)
                                                                    from jsonb_array_elements(de.noi_dung->'phan') p)::double precision)));
end $$;

-- Lưu các câu vừa đổi: p_cac = { id: {chon, dien, gach, dau, chac, giay} }. Trang gửi sau mỗi thao tác.
create or replace function public.ld_t3_luu(p_ma text, p_de text, p_cac jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi; de public.de_thi; r record; v jsonb; ids text[]; tra jsonb;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is not null then return jsonb_build_object('daNop', true); end if;
  de := noi_bo.ld_t3_de(p_de);
  if jsonb_typeof(p_cac) <> 'object' or pg_column_size(p_cac) > 100000 then raise exception 'Dữ liệu lưu chưa đúng. Bạn tải lại trang nhé.'; end if;
  select array_agg(m->>'id') into ids from jsonb_array_elements(de.noi_dung->'phan') p, jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan';
  tra := l.tra_loi;
  for r in select key, value from jsonb_each(p_cac) loop
    if not (r.key = any(ids)) then continue; end if;
    v := r.value;
    insert into public.ld_cau_lam as c (luot_thi_id, ma_cau, chon, dien, gach, dau, chac, giay, luc)
    values (l.id, r.key,
      case when jsonb_typeof(v->'chon') = 'number' then (v->>'chon')::int end,
      left(nullif(v->>'dien', ''), 500),
      coalesce((select array_agg(x::int) from jsonb_array_elements_text(case when jsonb_typeof(v->'gach') = 'array' then v->'gach' else '[]' end) x
                where x ~ '^[0-9]$'), '{}'),
      coalesce((v->>'dau')::boolean, false),
      case when v->>'chac' in ('chac','hoi','doan') then v->>'chac' end,
      least(greatest(coalesce((v->>'giay')::numeric, 0), 0), 36000)::int,
      now())
    on conflict (luot_thi_id, ma_cau) do update set chon = excluded.chon, dien = excluded.dien, gach = excluded.gach,
      dau = excluded.dau, chac = excluded.chac, giay = greatest(c.giay, excluded.giay), luc = now();
    tra := case when jsonb_typeof(v->'chon') = 'number' then tra || jsonb_build_object(r.key, (v->>'chon')::int)
                when nullif(btrim(v->>'dien'), '') is not null then tra || jsonb_build_object(r.key, left(v->>'dien', 500))
                else tra - r.key end;
  end loop;
  update public.luot_thi set tra_loi = tra where id = l.id;
  return jsonb_build_object('ok', true, 'nay', noi_bo.ld_ms(now()));
end $$;

-- Kết quả để Soi lại. Chưa mở (lần 1, lớp chưa nộp xong) thì chỉ trả trạng thái chờ.
-- p_lan: lần muốn xem (mặc định lần nộp gần nhất).
create or replace function public.ld_t3_ket_qua(p_ma text, p_de text, p_lan int default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; l1 public.luot_thi; da jsonb; kq jsonb; lop jsonb; ma_cd text[]; ma_kn text[];
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  de := noi_bo.ld_t3_de(p_de);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null
    and (p_lan is null or lan = p_lan) order by lan desc limit 1;
  if not found then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into l1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and lan = 1;
  lop := noi_bo.ld_t3_lop(hs.id, p_de);
  if not (lop->>'moSoi')::boolean then
    return jsonb_build_object('daNop', true, 'moSoi', false, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop), 'tuNop', l.tu_nop, 'lop', lop);
  end if;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  kq := noi_bo.ld_cham(da, l.tra_loi);
  select array_agg(distinct v->>'chuDe'), array_agg(distinct v->>'kyNang') into ma_cd, ma_kn from jsonb_each(da->'cau') t(k, v);
  return jsonb_build_object('daNop', true, 'moSoi', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop), 'tuNop', l.tu_nop, 'lop', lop,
    'diem', kq->'diemMay', 'toiDa', (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric,
    -- Đề kèm bài đọc (bạn vừa đọc khi làm); khối đánh dấu anSauThi thì bỏ.
    'de', jsonb_set(de.noi_dung, '{phan}', coalesce((select jsonb_agg(jsonb_set(ph, '{muc}', coalesce((select jsonb_agg(m order by j)
              from jsonb_array_elements(ph->'muc') with ordinality u(m, j) where not coalesce((m->>'anSauThi')::boolean, false)), '[]'::jsonb)) order by i)
            from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(ph, i)), '[]'::jsonb)),
    -- Câu viết chưa khớp câu mẫu thì cô chấm (choCham): không tính đúng, không hỏi lý do sai.
    'chiTiet', (select coalesce(jsonb_object_agg(t.k, jsonb_build_object('dung', coalesce((kq->'chiTiet'->t.k->>'dung')::boolean, false),
                  'choCham', coalesce((kq->'chiTiet'->t.k->>'choCham')::boolean, false),
                  'dapAn', case when t.v->>'loai' = 'chon' then t.v->'dung' else noi_bo.ld_mang(coalesce(t.v->'dapAn', t.v->'chapNhan')) end,
                  'goiMo', coalesce(t.v->>'goiMo', ''), 'giaiThich', coalesce(t.v->>'giaiThich', ''), 'meo', coalesce(t.v->>'meo', ''),
                  'chuDe', t.v->>'chuDe', 'kyNang', t.v->>'kyNang', 'bloom', t.v->>'bloom')), '{}'::jsonb)
                from jsonb_each(da->'cau') t(k, v)),
    'cau', noi_bo.ld_t3_cau_cua(l.id),
    'soLoi', coalesce((select jsonb_object_agg(s.ma_cau, jsonb_build_object('lyDo', s.ly_do, 'daChep', s.chep_luc is not null))
                       from public.ld_so_loi s where s.luot_thi_id = l.id), '{}'::jsonb),
    'chuDe', coalesce((select jsonb_object_agg(c.ma, jsonb_build_object('ten', c.ten_tre, 'bac', coalesce(b.bac, 0),
                         'vuaLenHieu', b.hieu_luc is not null and l1.nop is not null and b.hieu_luc >= l1.nop - interval '1 minute')
                       ) from public.chu_de c left join public.ld_bac_chu_de b on b.ma_chu_de = c.ma and b.hoc_sinh_id = hs.id
                       where c.ma = any(ma_cd)), '{}'::jsonb),
    'kyNang', coalesce((select jsonb_object_agg(k.ma, k.ten) from public.ky_nang k where k.ma = any(ma_kn)), '{}'::jsonb),
    'cacLan', coalesce((select jsonb_agg(jsonb_build_object('lan', x.lan, 'luc', noi_bo.ld_ms(x.nop), 'diem', x.diem, 'toiDa', x.diem_toi_da,
                          'dung', (select count(*) from jsonb_each(coalesce(x.dung_sai, '{}')) e where e.value = 'true'::jsonb),
                          'tong', (select count(*) from jsonb_each(coalesce(x.dung_sai, '{}')))) order by x.lan)
                        from public.luot_thi x where x.hoc_sinh_id = hs.id and x.ma_de = p_de and x.nop is not null), '[]'::jsonb));
end $$;

-- Nộp: lưu lần cuối các câu (nếu trang gửi kèm), ghi cờ tự nộp, chấm bằng ld_nop; lần 1 ghi độ chắc, số giây vào
-- cau_tra_loi rồi xét bậc. Trả ld_t3_ket_qua (chờ cả lớp nếu chưa mở).
create or replace function public.ld_t3_nop(p_ma text, p_de text, p_cac jsonb default '{}'::jsonb, p_tu_nop boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is null then
    if p_cac is not null and p_cac <> '{}'::jsonb then perform public.ld_t3_luu(p_ma, p_de, p_cac); end if;
    update public.luot_thi set tu_nop = coalesce(p_tu_nop, false) where id = l.id;
    select * into l from public.luot_thi where id = l.id;
    perform public.ld_nop(p_ma, p_de, l.tra_loi, l.su_kien);
    select * into l from public.luot_thi where id = l.id;
    if l.lan = 1 and l.bai_lam_id is not null then
      update public.cau_tra_loi c set chac = x.chac, giay = x.giay
      from public.ld_cau_lam x where x.luot_thi_id = l.id and x.ma_cau = c.ma_cau and c.bai_lam_id = l.bai_lam_id;
      perform noi_bo.ld_xet_bac(l.bai_lam_id);
    end if;
  end if;
  return public.ld_t3_ket_qua(p_ma, p_de, l.lan);
end $$;

-- Trạng thái lớp cho màn chờ (trang hỏi lại mỗi 15 giây).
create or replace function public.ld_t3_lop(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  perform noi_bo.ld_t3_de(p_de);
  return noi_bo.ld_t3_lop(hs.id, p_de) || jsonb_build_object('nay', noi_bo.ld_ms(now()));
end $$;

-- Lý do sai và sổ lỗi của một câu ở một lần đã nộp. p_ly_do null = bỏ chọn; p_chep true = chép vào sổ lỗi.
create or replace function public.ld_t3_ly_do(p_ma text, p_de text, p_lan int, p_cau text, p_ly_do text, p_chep boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi; dung boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  perform noi_bo.ld_t3_de(p_de);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and lan = p_lan and nop is not null;
  if not found then raise exception 'Bạn chưa nộp lần này.'; end if;
  if not noi_bo.ld_t3_mo_soi(hs.id, p_de) then raise exception 'Soi lại chưa mở.'; end if;
  if p_ly_do is not null and p_ly_do not in ('Chưa hiểu','Đọc sót','Tính nhầm','Bị bẫy','Hết giờ') then raise exception 'Lý do chưa đúng.'; end if;
  dung := (coalesce(l.dung_sai, '{}')->>p_cau)::boolean;
  if dung is null then raise exception 'Không có câu này.'; end if;
  if dung then raise exception 'Câu này bạn đã làm đúng.'; end if;
  if p_chep and p_ly_do is null then raise exception 'Bạn chọn lý do trước khi chép vào sổ lỗi nhé.'; end if;
  insert into public.ld_so_loi as s (luot_thi_id, ma_cau, ly_do, chep_luc) values (l.id, p_cau, p_ly_do, case when p_chep then now() end)
  on conflict (luot_thi_id, ma_cau) do update set ly_do = excluded.ly_do,
    chep_luc = case when p_chep then coalesce(s.chep_luc, now()) when excluded.ly_do is null then null else s.chep_luc end, luc = now();
  if l.lan = 1 and l.bai_lam_id is not null then
    update public.cau_tra_loi set ly_do = p_ly_do,
      loai_loi = case p_ly_do when 'Chưa hiểu' then 'kien_thuc' when 'Đọc sót' then 'hieu_sai_de' when 'Bị bẫy' then 'hieu_sai_de'
                              when 'Tính nhầm' then 'tinh_sai' when 'Hết giờ' then 'het_gio' end
    where bai_lam_id = l.bai_lam_id and ma_cau = p_cau;
  end if;
  return jsonb_build_object('ok', true, 'lyDo', p_ly_do, 'daChep',
    (select chep_luc is not null from public.ld_so_loi where luot_thi_id = l.id and ma_cau = p_cau));
end $$;

-- ===== 6. ld_ket_qua (bản trước ở 20261205000002_de_bo_sung.sql): Tầng 3 chờ cả lớp như trang mới =====
create or replace function public.ld_ket_qua(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi; de public.de_thi; kq jsonb; mo boolean; t3 boolean; mo_lg boolean; ct jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null order by lan desc limit 1;
  if not found then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into de from public.de_thi where ma = p_de;
  kq := noi_bo.ld_cham((select noi_dung from public.dap_an_de where ma_de = p_de), l.tra_loi);
  t3 := de.loai = 'tang3';
  mo_lg := case noi_bo.ld_t3_loi_giai() when 'het_tuan' then now() >= de.mo + interval '7 days' else true end;
  mo := now() >= de.dong or de.loai = 'tu_kiem' or (t3 and noi_bo.ld_t3_mo_soi(hs.id, p_de));
  ct := kq->'chiTiet';
  if t3 and not mo_lg then
    select coalesce(jsonb_object_agg(key, value - 'dapAn' - 'giaiThich' - 'meo'), '{}'::jsonb) into ct from jsonb_each(ct);
  end if;
  return jsonb_build_object('daNop', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'diemMay', kq->'diemMay', 'toiDaMay', kq->'toiDaMay', 'toiDaCoCham', kq->'toiDaCoCham',
    'theoNhom', kq->'theoNhom', 'soCauChoCham', jsonb_array_length(kq->'choCham'),
    'moChiTiet', case when de.noi_dung ? 'thayCho' then null when t3 then (noi_bo.ld_t3_lop(hs.id, p_de)->>'han')::bigint else noi_bo.ld_ms(de.dong) end,
    'coCham', de.noi_dung ? 'thayCho', 'khongBamGio', de.loai = 'tu_kiem',
    'lamLai', t3, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop),
    'cacLan', case when t3 then noi_bo.ld_cac_lan(hs.id, p_de) end,
    'moLoiGiai', case when t3 then mo_lg and mo end,
    'moLoiGiaiLuc', case when t3 and not mo_lg then noi_bo.ld_ms(de.mo + interval '7 days') end,
    'chiTiet', case when mo then ct else null end,
    'de', case when mo then noi_bo.ld_de_khong_doan(de.noi_dung) else null end);
end $$;

-- ===== 6b. Lời giải Tầng 3 theo lớp (cô Trang duyệt 06/12): không dùng 'sau_lan_dau' hay 'het_tuan' nữa.
-- Lần 1 nộp xong chưa xem; Soi lại mở khi bạn cuối cùng trong lớp nộp, chậm nhất hết giờ buổi học (ld_t3_mo_soi).
create or replace function noi_bo.ld_t3_loi_giai() returns text
language sql immutable set search_path = '' as $$ select 'theo_lop'::text $$;

-- ===== 6c. Nút "Bắt đầu" ở Phòng học (cô đồng ý 06/12 khuya): đề Tầng 3 đang trong giờ buổi học của bạn.
-- Ưu tiên đề bạn chưa nộp lần nào; không có thì null (trang về "Bài của bạn").
create or replace function public.ld_hom_nay(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; m text;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select d.ma into m from public.de_thi d
  where d.loai = 'tang3' and d.lop_mo is not null and now() >= d.lop_mo and now() < d.lop_dong
    and (d.ma not like 'tang3-thu-%' or hs.ma_hs like 'THU-%')
  order by exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null), d.lop_mo, d.ma
  limit 1;
  return jsonb_build_object('de', m);
end $$;

-- ===== 7. Quyền =====
revoke execute on function noi_bo.ld_t3_lop(uuid, text), noi_bo.ld_t3_mo_soi(uuid, text), noi_bo.ld_xet_bac(uuid),
  noi_bo.ld_xet_bac_khi_nop(), noi_bo.ld_t3_de(text), noi_bo.ld_t3_cau_cua(uuid) from public, anon, authenticated;
revoke execute on function public.ld_t3_vao(text, text), public.ld_t3_bat_dau(text, text), public.ld_t3_luu(text, text, jsonb),
  public.ld_t3_ket_qua(text, text, int), public.ld_t3_nop(text, text, jsonb, boolean), public.ld_t3_lop(text, text),
  public.ld_t3_ly_do(text, text, int, text, text, boolean) from public;
grant execute on function public.ld_t3_vao(text, text), public.ld_t3_bat_dau(text, text), public.ld_t3_luu(text, text, jsonb),
  public.ld_t3_ket_qua(text, text, int), public.ld_t3_nop(text, text, jsonb, boolean), public.ld_t3_lop(text, text),
  public.ld_t3_ly_do(text, text, int, text, text, boolean) to anon, authenticated;
revoke execute on function public.ld_hom_nay(text) from public;
grant execute on function public.ld_hom_nay(text) to anon, authenticated;
