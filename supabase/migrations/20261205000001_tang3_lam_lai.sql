-- Tầng 3 mở cả tuần, làm lại không giới hạn (cô Trang chốt 05/12/2026; kế hoạch web bản 2, Đợt 3).
--
-- 1. Bỏ giờ mở, giờ đóng riêng của từng đề Tầng 3. Tuần n mở lúc 00:00 thứ Hai của tuần ấy (tuần 1 = thứ Hai 14/12/2026)
--    và để mở tới hết khoá (31/07/2027). Tuần chưa tới thì chưa mở. Một trigger trên de_thi tự đặt mo, dong cho mọi đề
--    loại 'tang3' có số tuần, nên tệp SQL cũ của dang_de.mjs (ghi giờ buổi học) vẫn ra đúng luật mới.
-- 2. Mỗi bạn làm lại bao nhiêu lần cũng được. Mỗi lần là một dòng luot_thi (cột lan = 1, 2, 3…), ghi ngày giờ, điểm,
--    đúng hay sai từng câu (dung_sai). Các loại đề khác giữ luật một lượt.
-- 3. Hồ sơ: lần đầu ghi bai_lam và cau_tra_loi như cũ (điểm lần đầu là số đo trung thực, dùng cho thống kê kỹ năng).
--    Các lần sau không thêm bai_lam mới, chỉ cập nhật trên dòng bai_lam ấy: so_lan, diem_tot_nhat,
--    cac_lan = [{lan, luc, diem, toiDa, dungSai}]. Ba mẹ và các cô đọc ở hồ sơ trên tramtuduy.org.
-- 4. Lời giải (đáp án và giải thích từng câu) của Tầng 3: theo noi_bo.ld_t3_loi_giai().
--    'sau_lan_dau' (đề xuất, chờ cô xác nhận): mở ngay sau lần nộp đầu tiên.
--    'het_tuan': chỉ báo đúng/sai từng câu; đáp án và giải thích mở khi hết tuần (00:00 thứ Hai tuần sau).
--    Đổi luật: chạy lại một câu create or replace của hàm ấy. Đúng/sai từng câu luôn hiện ngay.
-- 5. ld_danh_sach(mã riêng): trang danh sách theo tuần trên luyende (mỗi tuần 8 phiếu, bấm là làm) và các đề thi sắp tới.
-- 6. Học sinh mẫu (la_mau) và THU-CO xem trước được mọi tuần đã đăng, để các cô làm thử.

-- ===== 1. Cột mới =====
alter table public.luot_thi add column if not exists lan int not null default 1 check (lan >= 1);
alter table public.luot_thi add column if not exists diem numeric;
alter table public.luot_thi add column if not exists diem_toi_da numeric;
alter table public.luot_thi add column if not exists dung_sai jsonb;
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.luot_thi'::regclass and contype = 'u'
           and pg_get_constraintdef(oid) ~ '^UNIQUE \(hoc_sinh_id, ma_de\)$' loop
    execute format('alter table public.luot_thi drop constraint %I', c);
  end loop;
end $$;
alter table public.luot_thi add constraint luot_thi_hs_de_lan_key unique (hoc_sinh_id, ma_de, lan);

alter table public.bai_lam add column if not exists so_lan int;
alter table public.bai_lam add column if not exists diem_tot_nhat numeric;
alter table public.bai_lam add column if not exists cac_lan jsonb;

-- Lượt đã nộp trước ngày đổi luật: ghi điểm của lượt từ bai_lam.
update public.luot_thi l set diem = b.diem, diem_toi_da = b.diem_toi_da
from public.bai_lam b where b.id = l.bai_lam_id and l.diem is null;
update public.bai_lam set so_lan = 1, diem_tot_nhat = diem,
  cac_lan = jsonb_build_array(jsonb_build_object('lan', 1, 'luc', (extract(epoch from tao_luc) * 1000)::bigint, 'diem', diem, 'toiDa', diem_toi_da, 'dungSai', '{}'::jsonb))
where loai = 'tang3' and so_lan is null;

-- ===== 2. Luật tuần =====
create or replace function noi_bo.ld_tuan_1() returns date
language sql immutable set search_path = '' as $$ select date '2026-12-14' $$;

-- Lời giải Tầng 3: 'sau_lan_dau' hoặc 'het_tuan' (xem đầu tệp).
create or replace function noi_bo.ld_t3_loi_giai() returns text
language sql immutable set search_path = '' as $$ select 'sau_lan_dau'::text $$;

create or replace function noi_bo.ld_mo_tuan(p_tuan int) returns timestamptz
language sql stable set search_path = '' as $$
  select ((noi_bo.ld_tuan_1() + 7 * (p_tuan - 1))::timestamp) at time zone 'Asia/Ho_Chi_Minh'
$$;

create or replace function noi_bo.ld_dat_gio_tang3() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.loai = 'tang3' and new.tuan is not null and new.tuan >= 1 then
    new.mo := noi_bo.ld_mo_tuan(new.tuan);
    new.dong := timestamptz '2027-07-31 23:59:00+07';
  end if;
  return new;
end $$;
drop trigger if exists dat_gio_tang3 on public.de_thi;
create trigger dat_gio_tang3 before insert or update on public.de_thi
  for each row execute function noi_bo.ld_dat_gio_tang3();
update public.de_thi set tuan = tuan where loai = 'tang3' and tuan is not null;

create or replace function noi_bo.ld_xem_truoc(hs public.hoc_sinh) returns boolean
language sql stable set search_path = '' as $$ select hs.la_mau or hs.ma_hs = 'THU-CO' $$;

-- ===== 3. Lượt thi: luôn lấy lần mới nhất =====
create or replace function noi_bo.ld_luot(p_ma text, p_de text) returns public.luot_thi
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1 for update;
  if not found then raise exception 'Không tìm thấy lượt thi. Bạn tải lại trang giúp cô.'; end if;
  return l;
end $$;

-- Các lần đã nộp của một bạn ở một đề, cũ trước mới sau.
create or replace function noi_bo.ld_cac_lan(p_hs uuid, p_de text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('lan', l.lan, 'luc', noi_bo.ld_ms(l.nop), 'diem', l.diem, 'toiDa', l.diem_toi_da,
                                               'dungSai', coalesce(l.dung_sai, '{}'::jsonb)) order by l.lan), '[]'::jsonb)
  from public.luot_thi l where l.hoc_sinh_id = p_hs and l.ma_de = p_de and l.nop is not null
$$;

-- public.ld_vao (bản trước ở 20261204000001_theo_doi_tuan.sql): luật tuần của Tầng 3, số lần đã làm.
create or replace function public.ld_vao(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; so int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1;
  select count(*) into so from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null;
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'hoTen', hs.ho_ten,
    'tieuDe', de.tieu_de, 'loai', de.loai, 'tuan', de.tuan,
    'mo', noi_bo.ld_ms(de.mo), 'dong', noi_bo.ld_ms(de.dong), 'nay', noi_bo.ld_ms(now()),
    'coMaPhong', coalesce(de.ma_phong, '') <> '',
    'khongBamGio', de.loai = 'tu_kiem', 'lamLai', de.loai = 'tang3', 'xemTruoc', noi_bo.ld_xem_truoc(hs) and now() < de.mo,
    'soLanDaNop', so,
    -- Tóm tắt các phần cho màn “trước giờ thi” (tên, số phút); không có câu hỏi, không có đáp án.
    'cacPhan', coalesce((select jsonb_agg(jsonb_build_object('ten', p->'ten', 'phut', p->'phut', 'phutNopAnh', p->'phutNopAnh',
                          'soCau', (select count(*) from jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan')) order by i)
                        from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(p, i)), '[]'::jsonb),
    'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung)), 'daBatDau', l.id is not null, 'daNop', l.nop is not null);
end $$;

-- public.ld_bat_dau (bản trước ở 20261123000002_loi_ban.sql): Tầng 3 đã nộp thì bấm bắt đầu là mở lần mới.
create or replace function public.ld_bat_dau(p_ma text, p_de text, p_ma_phong text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; nay timestamptz := now(); lan_moi int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  if coalesce(de.ma_phong, '') <> '' and trim(coalesce(p_ma_phong, '')) <> trim(de.ma_phong) then
    raise exception 'Mã phòng thi chưa đúng. Bạn nghe lại cô đọc mã nhé.';
  end if;
  if nay < de.mo and not (de.loai = 'tang3' and noi_bo.ld_xem_truoc(hs)) then
    if de.loai = 'tang3' then
      raise exception 'Tuần % chưa mở. Bài mở từ thứ Hai %.', de.tuan, to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY');
    end if;
    raise exception 'Chưa đến giờ thi. Đề mở lúc %.', to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI "ngày" DD/MM');
  end if;

  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1 for update;
  if found and l.nop is not null and de.loai <> 'tang3' then raise exception 'Bạn đã nộp bài của đề này rồi.'; end if;
  -- Quá giờ đóng 2 phút mà lượt chưa nộp: máy nộp bài với phần đã lưu, trả kết quả, không phát lại đề.
  if found and l.nop is null and nay > de.dong + interval '2 minutes' then
    return public.ld_nop(p_ma, p_de, l.tra_loi, l.su_kien) || jsonb_build_object('hetGio', true);
  end if;
  if not found or l.nop is not null then
    -- Lượt đã bắt đầu thì vẫn vào lại được trong 2 phút sau giờ đóng để trang tự nộp; lượt mới thì không.
    if nay > de.dong then raise exception 'Đã hết giờ thi của đề này.'; end if;
    -- Giờ riêng cho từng lượt (QĐ-018): mỗi bạn đủ giờ tính từ lúc bắt đầu, nên chỉ nhận lượt mới tới "batDauMuonNhat".
    if noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) is not null and nay > noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) then
      raise exception 'Đã quá giờ vào thi (%). Bạn báo cô ngay nhé.', to_char(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI');
    end if;
    lan_moi := coalesce(l.lan, 0) + 1;
    insert into public.luot_thi (hoc_sinh_id, ma_de, lan, bat_dau, bat_dau_phan) values (hs.id, p_de, lan_moi, nay, nay)
    on conflict (hoc_sinh_id, ma_de, lan) do nothing;
    select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1 for update;
    if l.nop is not null then raise exception 'Bạn vừa nộp bài ở một cửa sổ khác. Bạn tải lại trang nhé.'; end if;
  end if;

  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'de', de.noi_dung,
    'batDau', noi_bo.ld_ms(l.bat_dau), 'nay', noi_bo.ld_ms(nay), 'dong', noi_bo.ld_ms(de.dong),
    'phan', l.phan, 'batDauPhan', noi_bo.ld_ms(l.bat_dau_phan), 'traLoi', l.tra_loi, 'lan', l.lan,
    'anh', noi_bo.ld_anh_cua(l.id), 'tiepTuc', l.bat_dau < nay, 'khoaLuc', noi_bo.ld_ms(l.khoa_luc));
end $$;

-- public.ld_tep (bản trước ở 20261123000002_loi_ban.sql): không đổi luật; giữ nguyên vì exists vẫn đúng khi nhiều lần.

-- public.ld_ket_qua (bản trước ở 20261204000001_theo_doi_tuan.sql): lần nộp mới nhất; Tầng 3 kèm bảng các lần,
-- đúng/sai từng câu ngay, lời giải theo noi_bo.ld_t3_loi_giai().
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
  mo := now() >= de.dong or de.loai = 'tu_kiem' or t3;
  ct := kq->'chiTiet';
  if t3 and not mo_lg then
    select coalesce(jsonb_object_agg(key, value - 'dapAn' - 'giaiThich' - 'meo'), '{}'::jsonb) into ct from jsonb_each(ct);
  end if;
  return jsonb_build_object('daNop', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'diemMay', kq->'diemMay', 'toiDaMay', kq->'toiDaMay', 'toiDaCoCham', kq->'toiDaCoCham',
    'theoNhom', kq->'theoNhom', 'soCauChoCham', jsonb_array_length(kq->'choCham'),
    'moChiTiet', noi_bo.ld_ms(de.dong), 'khongBamGio', de.loai = 'tu_kiem',
    'lamLai', t3, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop),
    'cacLan', case when t3 then noi_bo.ld_cac_lan(hs.id, p_de) end,
    'moLoiGiai', case when t3 then mo_lg end,
    'moLoiGiaiLuc', case when t3 and not mo_lg then noi_bo.ld_ms(de.mo + interval '7 days') end,
    'chiTiet', case when mo then ct else null end,
    'de', case when mo then noi_bo.ld_de_khong_doan(de.noi_dung) else null end);
end $$;

-- public.ld_nop (bản trước ở 20261123000002_loi_ban.sql): ghi điểm và đúng/sai của lần này; lần đầu ghi bai_lam như cũ,
-- các lần sau cập nhật so_lan, diem_tot_nhat, cac_lan trên dòng bai_lam của lần đầu.
create or replace function public.ld_nop(p_ma text, p_de text, p_tra_loi jsonb, p_su_kien jsonb default '[]'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.luot_thi; de public.de_thi; da jsonb; kq jsonb; bai uuid; nay timestamptz := now();
  tong_phut numeric; muon boolean; r record; v_tra jsonb; ds jsonb; toi_da numeric;
begin
  l := noi_bo.ld_luot(p_ma, p_de);  -- khoá dòng: hai lần bấm nộp cùng lúc chỉ ghi một lần
  if l.nop is not null then return public.ld_ket_qua(p_ma, p_de); end if;
  select * into de from public.de_thi where ma = p_de;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  if da is null then raise exception 'Đề chưa có đáp án. Bạn báo cô ngay nhé.'; end if;

  select coalesce(sum((p->>'phut')::numeric + coalesce((p->>'phutNopAnh')::numeric, 0)), 0) into tong_phut from jsonb_array_elements(de.noi_dung->'phan') p;
  muon := nay > de.dong + interval '2 minutes'
       or (not jsonb_path_exists(de.noi_dung, '$.phan[*].moLuc')
           and nay > l.bat_dau + make_interval(secs => ((tong_phut + 2) * 60)::double precision));
  v_tra := case when l.khoa_luc is not null then l.tra_loi else coalesce(p_tra_loi, '{}'::jsonb) end;
  kq := noi_bo.ld_cham(da, v_tra);
  toi_da := (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric;
  select coalesce(jsonb_object_agg(key, value->'dung'), '{}'::jsonb) into ds from jsonb_each(kq->'chiTiet');

  -- Lần đã có bai_lam (Tầng 3 làm lại): dòng bai_lam của lần đầu.
  select x.bai_lam_id into bai from public.luot_thi x
  where x.hoc_sinh_id = l.hoc_sinh_id and x.ma_de = p_de and x.bai_lam_id is not null order by x.lan limit 1;

  if bai is null then
    insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da, thoi_gian_phut, ghi_chu,
                                so_lan, diem_tot_nhat, cac_lan)
    values (l.hoc_sinh_id, de.loai, de.ma, de.tieu_de, (nay at time zone 'Asia/Ho_Chi_Minh')::date, de.tuan, de.do_tin_cay,
      (kq->>'diemMay')::numeric, toi_da,
      round((extract(epoch from nay - l.bat_dau) / 60)::numeric, 1),
      concat_ws(' ',
        case when jsonb_array_length(kq->'choCham') > 0
             then 'Điểm mới gồm phần máy chấm; còn ' || jsonb_array_length(kq->'choCham') || ' câu cô chấm.' end,
        case when muon and de.loai <> 'tang3' then 'Nộp sau giờ quy định.' end),
      case when de.loai = 'tang3' then 1 end,
      case when de.loai = 'tang3' then (kq->>'diemMay')::numeric end,
      case when de.loai = 'tang3' then jsonb_build_array(jsonb_build_object('lan', l.lan, 'luc', noi_bo.ld_ms(nay),
        'diem', (kq->>'diemMay')::numeric, 'toiDa', toi_da, 'dungSai', ds)) end)
    returning id into bai;

    -- Mỗi câu một dòng, đủ bốn nhãn (chỉ lần đầu). Mã không có trong danh mục thì để trống thay vì làm hỏng lần nộp.
    for r in select key, value from jsonb_each(da->'cau') loop
      insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da)
      values (bai, r.key, coalesce(nullif(r.value->>'nhom', ''), 'Khác'),
        (select c.ma from public.chu_de c where c.ma = r.value->>'chuDe'),
        (select k.ma from public.ky_nang k where k.ma = r.value->>'kyNang'),
        case when r.value->>'bloom' in ('Nhớ','Hiểu','Vận dụng','Phân tích','Đánh giá','Sáng tạo') then r.value->>'bloom' end,
        (kq->'chiTiet'->r.key->>'dung')::boolean,
        (kq->'chiTiet'->r.key->>'diem')::numeric,
        coalesce((r.value->>'diem')::numeric, 0));
      if (kq->'chiTiet'->r.key->>'choCham')::boolean then
        insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem_toi_da)
        values (bai, r.key, 'Cả câu (chưa chấm)', coalesce((r.value->>'diem')::numeric, 0));
      end if;
    end loop;
  else
    update public.bai_lam set
      so_lan = coalesce(so_lan, 1) + 1,
      diem_tot_nhat = greatest(coalesce(diem_tot_nhat, diem), (kq->>'diemMay')::numeric),
      cac_lan = coalesce(cac_lan, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('lan', l.lan, 'luc', noi_bo.ld_ms(nay),
        'diem', (kq->>'diemMay')::numeric, 'toiDa', toi_da, 'dungSai', ds))
    where id = bai;
  end if;

  update public.luot_thi set nop = nay, nop_muon = muon, bai_lam_id = bai,
    tra_loi = v_tra, su_kien = coalesce(p_su_kien, su_kien),
    diem = (kq->>'diemMay')::numeric, diem_toi_da = toi_da, dung_sai = ds
  where id = l.id;
  return public.ld_ket_qua(p_ma, p_de);
end $$;

-- ===== 4. Danh sách theo tuần và các đề thi =====
-- Tên ngắn của phiếu từ mã: tang3-tuan-1-tieng-anh-2 → “Tiếng Anh · Phiếu 2”.
create or replace function noi_bo.ld_ten_phieu(p_ma text) returns text
language sql immutable set search_path = '' as $$
  select coalesce((select v.ten from (values ('toan','Toán'),('tieng-anh','Tiếng Anh'),('tieng-viet','Tiếng Việt'),
                     ('khoa-hoc','Khoa học'),('lich-su','Lịch sử'),('dia-ly','Địa lý')) v(ma, ten)
                   where v.ma = substring(p_ma from '^tang3-tuan-[0-9]+-(.+)-[0-9]+$')), 'Phiếu')
         || ' · Phiếu ' || coalesce(substring(p_ma from '-([0-9]+)$'), '1')
$$;

create or replace function public.ld_danh_sach(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; xt boolean; nay timestamptz := now();
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  xt := noi_bo.ld_xem_truoc(hs);
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'hoTen', hs.ho_ten,
    'nay', noi_bo.ld_ms(nay), 'xemTruoc', xt,
    'tuan', coalesce((select jsonb_agg(jsonb_build_object('tuan', t.tuan, 'mo', noi_bo.ld_ms(noi_bo.ld_mo_tuan(t.tuan)),
        'daMo', nay >= noi_bo.ld_mo_tuan(t.tuan), 'phieu', t.phieu) order by t.tuan)
      from (select d.tuan, jsonb_agg(jsonb_build_object(
              'ma', d.ma, 'ten', noi_bo.ld_ten_phieu(d.ma), 'tieuDe', d.tieu_de,
              'soLan', (select count(*) from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null),
              'dangLam', exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is null),
              'lanDau', (select l.diem from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null order by l.lan limit 1),
              'totNhat', (select max(l.diem) from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null),
              'toiDa', (select l.diem_toi_da from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null order by l.lan desc limit 1))
            order by array_position(array['toan','tieng-anh','tieng-viet','khoa-hoc','lich-su','dia-ly'],
                                    substring(d.ma from '^tang3-tuan-[0-9]+-(.+)-[0-9]+$')), d.ma) phieu
            from public.de_thi d where d.loai = 'tang3' and d.tuan is not null
              and (xt or nay >= noi_bo.ld_mo_tuan(d.tuan) or noi_bo.ld_mo_tuan(d.tuan) < nay + interval '35 days')
            group by d.tuan) t), '[]'::jsonb),
    -- Đề thi có giờ (đầu vào, Mốc, Thực chiến) chưa đóng quá 2 ngày; bài tự kiểm, bài viết đang mở.
    'deThi', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'loai', d.loai, 'tuan', d.tuan,
        'mo', noi_bo.ld_ms(d.mo), 'dong', noi_bo.ld_ms(d.dong), 'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(d.noi_dung)),
        'daNop', exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null)) order by d.mo)
      from public.de_thi d
      where (d.loai in ('dau_vao','moc','thuc_chien') and d.dong > nay - interval '2 days' and d.ma not like '%-thu-co' and d.ma not like '%-mau')
         or (d.loai in ('tu_kiem','bai_viet') and d.mo <= nay + interval '7 days' and d.dong > nay)), '[]'::jsonb));
end $$;

-- Trang danh sách khi bạn chưa có tuần nào: tuần chưa đăng không hiện; tuần đã đăng nhưng còn hơn 5 tuần nữa mới mở cũng không hiện.

revoke execute on function noi_bo.ld_tuan_1(), noi_bo.ld_t3_loi_giai(), noi_bo.ld_mo_tuan(int), noi_bo.ld_dat_gio_tang3(),
  noi_bo.ld_xem_truoc(public.hoc_sinh), noi_bo.ld_cac_lan(uuid, text), noi_bo.ld_ten_phieu(text) from public, anon, authenticated;
revoke execute on function public.ld_danh_sach(text) from public;
grant execute on function public.ld_danh_sach(text) to anon, authenticated;
