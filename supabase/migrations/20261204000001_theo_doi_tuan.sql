-- Theo dõi tuần và bài tự kiểm CỐT LÕI (QĐ-063, QĐ-065, QĐ-067; cô Trang chốt 04/12/2026).
--
-- 1. Ô theo dõi tuần: tối Chủ nhật, bạn học sinh (qua mã riêng) hoặc phụ huynh (đăng nhập) điền ba ô:
--    giờ ngủ trung bình mỗi đêm, số phút học ở nhà trung bình mỗi ngày, năng lượng 1–5.
--    Chỉ các cô đọc được (bảng tn_co_bang). Trang không tự làm gì với học sinh (QĐ-064, QĐ-067).
--    Tuần tính theo Chủ nhật cuối tuần: điền thứ Bảy hoặc Chủ nhật là tuần đang kết thúc; điền thứ Hai đến thứ Sáu
--    là tuần vừa qua (điền muộn). Mỗi bạn một dòng mỗi tuần; điền lại thì bản mới thay bản cũ. Mở từ tuần kết thúc 20/12/2026.
-- 2. Bài tự kiểm Phần B của CỐT LÕI TUẦN n: đề loại 'tu_kiem' trên luyende (mã cot-loi-tuan-n, "khongBamGio": true).
--    Không bấm giờ, bạn xem đáp án ngay khi nộp; điểm vào hồ sơ (bai_lam loại 'tu_kiem', độ tin cậy 2) làm chỉ số “nhớ lâu”.

-- ===== 1. Ô theo dõi tuần =====
create table public.theo_doi_tuan (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tuan_ngay date not null check (extract(isodow from tuan_ngay) = 7),
  gio_ngu numeric(3,1) not null check (gio_ngu between 5 and 12 and gio_ngu * 2 = round(gio_ngu * 2)),
  phut_hoc int not null check (phut_hoc between 0 and 600),
  nang_luong smallint not null check (nang_luong between 1 and 5),
  nguoi_dien text not null check (nguoi_dien in ('hoc_sinh', 'phu_huynh')),
  luc timestamptz not null default now(),
  primary key (hoc_sinh_id, tuan_ngay)
);
alter table public.theo_doi_tuan enable row level security;
-- Chỉ các cô đọc thẳng; ghi chỉ qua hàm tn_* bên dưới.
create policy doc_theo_doi_tuan on public.theo_doi_tuan for select using (noi_bo.la_nhan_su());
create trigger nhat_ky_theo_doi_tuan after insert or update or delete on public.theo_doi_tuan
  for each row execute function noi_bo.ghi_nhat_ky();

-- Chủ nhật cuối tuần của một thời điểm (giờ Việt Nam).
create or replace function noi_bo.tn_tuan(p_luc timestamptz) returns date
language sql immutable set search_path = '' as $$
  select case when extract(isodow from d) >= 6 then d + (7 - extract(isodow from d))::int
              else d - extract(isodow from d)::int end
  from (select (p_luc at time zone 'Asia/Ho_Chi_Minh')::date d) x
$$;

create or replace function noi_bo.tn_ghi(p_hs uuid, p_luc timestamptz, p_gio_ngu numeric, p_phut_hoc int, p_nang_luong int, p_nguoi text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare t date := noi_bo.tn_tuan(p_luc);
begin
  if t < date '2026-12-20' then raise exception 'Ô theo dõi tuần mở từ thứ Bảy 19/12/2026. Bạn quay lại hôm ấy nhé.'; end if;
  if p_gio_ngu is null or p_gio_ngu < 5 or p_gio_ngu > 12 or p_gio_ngu * 2 <> round(p_gio_ngu * 2) then
    raise exception 'Giờ ngủ chọn trong khoảng 5 đến 12 giờ.';
  end if;
  if p_phut_hoc is null or p_phut_hoc < 0 or p_phut_hoc > 600 then raise exception 'Số phút học chọn trong khoảng 0 đến 600 phút.'; end if;
  if p_nang_luong is null or p_nang_luong < 1 or p_nang_luong > 5 then raise exception 'Năng lượng chọn từ 1 đến 5.'; end if;
  insert into public.theo_doi_tuan (hoc_sinh_id, tuan_ngay, gio_ngu, phut_hoc, nang_luong, nguoi_dien, luc)
  values (p_hs, t, p_gio_ngu, p_phut_hoc, p_nang_luong, p_nguoi, p_luc)
  on conflict (hoc_sinh_id, tuan_ngay) do update
    set gio_ngu = excluded.gio_ngu, phut_hoc = excluded.phut_hoc, nang_luong = excluded.nang_luong,
        nguoi_dien = excluded.nguoi_dien, luc = excluded.luc;
  return jsonb_build_object('ok', true, 'tuanNgay', t);
end $$;

-- Trạng thái tuần này cho một bạn: đã điền chưa (không trả lại số đã điền) và các bài tự kiểm đang mở.
create or replace function noi_bo.tn_trang_thai(p_hs uuid, p_luc timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tuanNgay', noi_bo.tn_tuan(p_luc),
    'moTu', date '2026-12-19',
    'daDienLuc', (select noi_bo.ld_ms(t.luc) from public.theo_doi_tuan t where t.hoc_sinh_id = p_hs and t.tuan_ngay = noi_bo.tn_tuan(p_luc)),
    'tuKiem', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'dong', noi_bo.ld_ms(d.dong),
                                     'daNop', exists (select 1 from public.luot_thi l where l.ma_de = d.ma and l.hoc_sinh_id = p_hs and l.nop is not null))
                                   order by d.mo)
                        from public.de_thi d where d.loai = 'tu_kiem' and d.mo <= p_luc and p_luc < d.dong), '[]'::jsonb))
$$;

-- Bạn học sinh, qua mã riêng (như luyende, luyennghe).
create or replace function public.tn_vao(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return noi_bo.tn_trang_thai(hs.id, now()) || jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten));
end $$;

create or replace function public.tn_ghi(p_ma text, p_gio_ngu numeric, p_phut_hoc int, p_nang_luong int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return noi_bo.tn_ghi(hs.id, now(), p_gio_ngu, p_phut_hoc, p_nang_luong, 'hoc_sinh');
end $$;

-- Phụ huynh đã đăng nhập, chỉ cho con của mình.
create or replace function public.tn_ph_vao(p_hoc_sinh uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.la_phu_huynh_cua(p_hoc_sinh) then raise exception 'Chỉ ba mẹ của bạn điền được ô này.'; end if;
  return noi_bo.tn_trang_thai(p_hoc_sinh, now());
end $$;

create or replace function public.tn_ph_ghi(p_hoc_sinh uuid, p_gio_ngu numeric, p_phut_hoc int, p_nang_luong int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not noi_bo.la_phu_huynh_cua(p_hoc_sinh) then raise exception 'Chỉ ba mẹ của bạn điền được ô này.'; end if;
  return noi_bo.tn_ghi(p_hoc_sinh, now(), p_gio_ngu, p_phut_hoc, p_nang_luong, 'phu_huynh');
end $$;

-- Bảng cho cô: mỗi lớp, mỗi bạn đang học (trừ học sinh mẫu), p_so_tuan tuần gần nhất tính đến p_luc.
-- Đánh dấu: năng lượng ≤ 2 ở hai tuần liền (hai lần điền gần nhất, cách nhau đúng 7 ngày); ngủ dưới 8 giờ 30 ở lần điền gần nhất.
create or replace function noi_bo.tn_bang(p_luc timestamptz, p_so_tuan int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with tuan as (
    select (noi_bo.tn_tuan(p_luc) - 7 * g)::date t from generate_series(0, greatest(1, least(p_so_tuan, 26)) - 1) g
  ), hs as (
    select h.id, h.ma_hs, h.ho_ten, h.nhom_lop from public.hoc_sinh h where h.dang_hoc and not h.la_mau
  ), dong as (
    select hs.*,
      (select jsonb_agg(jsonb_build_object('tuanNgay', x.tuan_ngay, 'gioNgu', x.gio_ngu, 'phutHoc', x.phut_hoc,
                                           'nangLuong', x.nang_luong, 'nguoi', x.nguoi_dien) order by x.tuan_ngay desc)
       from public.theo_doi_tuan x where x.hoc_sinh_id = hs.id and x.tuan_ngay in (select t from tuan)) cac_tuan,
      h.nl, h.ng, h.gn
    from hs left join lateral (
      select array_agg(z.nang_luong order by z.tuan_ngay desc) nl, array_agg(z.tuan_ngay order by z.tuan_ngay desc) ng,
             array_agg(z.gio_ngu order by z.tuan_ngay desc) gn
      from (select * from public.theo_doi_tuan y where y.hoc_sinh_id = hs.id and y.tuan_ngay <= noi_bo.tn_tuan(p_luc)
            order by y.tuan_ngay desc limit 2) z) h on true
  )
  select jsonb_build_object(
    'tuan', (select jsonb_agg(t order by t desc) from tuan),
    'lop', coalesce((select jsonb_agg(jsonb_build_object('ma', l.ma, 'ten', l.ten, 'hocSinh', l.ds) order by l.ma) from (
      select n.ma, n.ten, jsonb_agg(jsonb_build_object(
        'id', d.id, 'maHs', d.ma_hs, 'hoTen', d.ho_ten, 'tuan', coalesce(d.cac_tuan, '[]'::jsonb),
        'nangLuongThap', coalesce(array_length(d.ng, 1) = 2 and d.ng[1] - d.ng[2] = 7 and d.nl[1] <= 2 and d.nl[2] <= 2, false),
        'nguIt', coalesce(d.gn[1] < 8.5, false)) order by d.ho_ten) ds
      from dong d join public.nhom_lop n on n.ma = d.nhom_lop group by n.ma, n.ten) l), '[]'::jsonb))
$$;

create or replace function public.tn_co_bang(p_so_tuan int default 6) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.la_nhan_su() then raise exception 'Chỉ các cô xem được bảng này.'; end if;
  return noi_bo.tn_bang(now(), p_so_tuan);
end $$;

revoke execute on function noi_bo.tn_tuan(timestamptz), noi_bo.tn_ghi(uuid, timestamptz, numeric, int, int, text),
  noi_bo.tn_trang_thai(uuid, timestamptz), noi_bo.tn_bang(timestamptz, int) from public, anon, authenticated;
revoke execute on function public.tn_vao(text), public.tn_ghi(text, numeric, int, int) from public;
grant execute on function public.tn_vao(text), public.tn_ghi(text, numeric, int, int) to anon, authenticated;
revoke execute on function public.tn_ph_vao(uuid), public.tn_ph_ghi(uuid, numeric, int, int), public.tn_co_bang(int) from public, anon;
grant execute on function public.tn_ph_vao(uuid), public.tn_ph_ghi(uuid, numeric, int, int), public.tn_co_bang(int) to authenticated;

-- ===== 2. Bài tự kiểm CỐT LÕI (loại 'tu_kiem') =====
-- Gỡ mọi ràng buộc kiểm cột loai cũ (theo nội dung, không theo tên) rồi đặt lại, để chắc chắn nhận 'tu_kiem'.
do $$ declare b text; c text; begin
  foreach b in array array['de_thi', 'bai_lam'] loop
    for c in select conname from pg_constraint where conrelid = ('public.' || b)::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ~ '\mloai\M' loop
      execute format('alter table public.%I drop constraint %I', b, c);
    end loop;
  end loop;
end $$;
alter table public.de_thi add constraint de_thi_loai_check
  check (loai in ('dau_vao','moc','thuc_chien','de','tang3','bai_viet','tu_kiem'));
alter table public.bai_lam add constraint bai_lam_loai_check
  check (loai in ('dau_vao','moc','thuc_chien','de','tang3','nghe','lab','bai_viet','loi_giai','de_giay','tu_kiem'));

-- public.ld_vao (bản trước ở 20261123000002_loi_ban.sql): thêm "khongBamGio" để trang thi không bật toàn màn hình, không hiện đồng hồ.
create or replace function public.ld_vao(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de;
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'hoTen', hs.ho_ten,
    'tieuDe', de.tieu_de, 'mo', noi_bo.ld_ms(de.mo), 'dong', noi_bo.ld_ms(de.dong), 'nay', noi_bo.ld_ms(now()),
    'coMaPhong', coalesce(de.ma_phong, '') <> '',
    'khongBamGio', de.loai = 'tu_kiem',
    'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung)), 'daBatDau', l.id is not null, 'daNop', l.nop is not null);
end $$;

-- public.ld_ket_qua (bản trước ở 20261123000002_loi_ban.sql): bài tự kiểm mở đáp án từng câu ngay khi bạn nộp.
create or replace function public.ld_ket_qua(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi; de public.de_thi; kq jsonb; mo boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de;
  if not found or l.nop is null then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into de from public.de_thi where ma = p_de;
  kq := noi_bo.ld_cham((select noi_dung from public.dap_an_de where ma_de = p_de), l.tra_loi);
  mo := now() >= de.dong or de.loai = 'tu_kiem';
  return jsonb_build_object('daNop', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'diemMay', kq->'diemMay', 'toiDaMay', kq->'toiDaMay', 'toiDaCoCham', kq->'toiDaCoCham',
    'theoNhom', kq->'theoNhom', 'soCauChoCham', jsonb_array_length(kq->'choCham'),
    'moChiTiet', noi_bo.ld_ms(de.dong), 'khongBamGio', de.loai = 'tu_kiem',
    'chiTiet', case when mo then kq->'chiTiet' else null end,
    'de', case when mo then noi_bo.ld_de_khong_doan(de.noi_dung) else null end);
end $$;
