-- CHƯA ÁP. Cô Trang chạy, sau khi phiên Review mã 2 soát (QĐ-085). Hạn: trước 22:00 thứ Năm 17/12/2026.
-- Bài Cốt lõi trên web (QĐ-094, QĐ-103, cô Trang duyệt Q1–Q4 tối 13/12): dùng lại loại 'tu_kiem', mã cot-loi-tuan-n-<môn>,
-- mở từ 08:00 thứ Sáu tới 31/07/2027, LÀM LẠI NHIỀU LẦN như Tầng 3.
--   • Lần đầu là số đo: dòng bai_lam và cau_tra_loi (bốn nhãn từng câu) chỉ ghi ở lần đầu, như Tầng 3.
--   • Mọi lần đều ghi: luot_thi (mỗi lần một dòng, kèm đúng/sai từng câu) và bai_lam.so_lan, diem_tot_nhat, cac_lan.
--   • Nộp xong thấy ngay đúng sai và lời giải (tu_kiem vốn đã mở chi tiết ngay).
-- Chỉ đổi điều kiện 'tang3' thành 'tang3' hoặc 'tu_kiem' ở bốn hàm phòng làm bài; phần riêng Tầng 3 (Soi lại theo lớp,
-- giờ mở theo tuần, lời giải chờ cả lớp) giữ nguyên chỉ cho 'tang3'. Hồ sơ (ld_xet_bac, ld_ho_so) do phiên Hồ sơ sửa, không ở đây.
-- ld_ket_qua thêm "xaoCau" để trang thi xếp câu đúng thứ tự đã đảo ở màn kết quả (đảo câu khi làm lại, cong-cu/luyen-de/dang_de.mjs).
-- Bản trước: ld_vao, ld_bat_dau ở 20261205000002_de_bo_sung.sql; ld_ket_qua ở 20261206000001_tang3_phong_lam_bai.sql;
-- ld_nop ở 20261205000001_tang3_lam_lai.sql. Thử: node cong-cu/luyen-de/thu_cot_loi.mjs (PGlite).

create or replace function noi_bo.ld_lam_lai(p_loai text) returns boolean
language sql immutable set search_path = '' as $$ select p_loai in ('tang3', 'tu_kiem') $$;
revoke execute on function noi_bo.ld_lam_lai(text) from public, anon, authenticated;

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
    'khongBamGio', de.loai = 'tu_kiem', 'lamLai', noi_bo.ld_lam_lai(de.loai), 'xemTruoc', noi_bo.ld_xem_truoc(hs) and now() < de.mo,
    'soLanDaNop', so, 'tuLam', de.noi_dung ? 'thayCho',
    -- Tóm tắt các phần cho màn “trước giờ thi” (tên, số phút); không có câu hỏi, không có đáp án.
    'cacPhan', coalesce((select jsonb_agg(jsonb_build_object('ten', p->'ten', 'phut', p->'phut', 'phutNopAnh', p->'phutNopAnh',
                          'soCau', (select count(*) from jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan')) order by i)
                        from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(p, i)), '[]'::jsonb),
    'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung)), 'daBatDau', l.id is not null, 'daNop', l.nop is not null);
end $$;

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
  if noi_bo.ld_da_thi_de_goc(hs.id, de) then
    raise exception 'Bạn đã làm đề này trong buổi thi chính thức rồi, không cần làm lại.';
  end if;
  if nay < de.mo and not (de.loai = 'tang3' and noi_bo.ld_xem_truoc(hs)) then
    if de.loai = 'tang3' then
      raise exception 'Tuần % chưa mở. Bài mở từ thứ Hai %.', de.tuan, to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY');
    end if;
    raise exception 'Chưa đến giờ thi. Đề mở lúc %.', to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI "ngày" DD/MM');
  end if;

  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1 for update;
  if found and l.nop is not null and not noi_bo.ld_lam_lai(de.loai) then raise exception 'Bạn đã nộp bài của đề này rồi.'; end if;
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

create or replace function public.ld_ket_qua(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi; de public.de_thi; kq jsonb; mo boolean; t3 boolean; lam_lai boolean; mo_lg boolean; ct jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null order by lan desc limit 1;
  if not found then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into de from public.de_thi where ma = p_de;
  kq := noi_bo.ld_cham((select noi_dung from public.dap_an_de where ma_de = p_de), l.tra_loi);
  t3 := de.loai = 'tang3';
  lam_lai := noi_bo.ld_lam_lai(de.loai);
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
    'lamLai', lam_lai, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop),
    'xaoCau', coalesce(de.noi_dung->'xaoCau', 'false'::jsonb),
    'cacLan', case when lam_lai then noi_bo.ld_cac_lan(hs.id, p_de) end,
    'moLoiGiai', case when t3 then mo_lg and mo end,
    'moLoiGiaiLuc', case when t3 and not mo_lg then noi_bo.ld_ms(de.mo + interval '7 days') end,
    'chiTiet', case when mo then ct else null end,
    'de', case when mo then noi_bo.ld_de_khong_doan(de.noi_dung) else null end);
end $$;

create or replace function public.ld_nop(p_ma text, p_de text, p_tra_loi jsonb, p_su_kien jsonb default '[]'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  l public.luot_thi; de public.de_thi; da jsonb; kq jsonb; bai uuid; nay timestamptz := now();
  tong_phut numeric; muon boolean; r record; v_tra jsonb; ds jsonb; toi_da numeric; lam_lai boolean;
begin
  l := noi_bo.ld_luot(p_ma, p_de);  -- khoá dòng: hai lần bấm nộp cùng lúc chỉ ghi một lần
  if l.nop is not null then return public.ld_ket_qua(p_ma, p_de); end if;
  select * into de from public.de_thi where ma = p_de;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  if da is null then raise exception 'Đề chưa có đáp án. Bạn báo cô ngay nhé.'; end if;
  lam_lai := noi_bo.ld_lam_lai(de.loai);

  select coalesce(sum((p->>'phut')::numeric + coalesce((p->>'phutNopAnh')::numeric, 0)), 0) into tong_phut from jsonb_array_elements(de.noi_dung->'phan') p;
  muon := nay > de.dong + interval '2 minutes'
       or (not jsonb_path_exists(de.noi_dung, '$.phan[*].moLuc')
           and nay > l.bat_dau + make_interval(secs => ((tong_phut + 2) * 60)::double precision));
  v_tra := case when l.khoa_luc is not null then l.tra_loi else coalesce(p_tra_loi, '{}'::jsonb) end;
  kq := noi_bo.ld_cham(da, v_tra);
  toi_da := (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric;
  select coalesce(jsonb_object_agg(key, value->'dung'), '{}'::jsonb) into ds from jsonb_each(kq->'chiTiet');

  -- Lần đã có bai_lam (Tầng 3, Cốt lõi làm lại): dòng bai_lam của lần đầu.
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
        case when muon and not lam_lai then 'Nộp sau giờ quy định.' end),
      case when lam_lai then 1 end,
      case when lam_lai then (kq->>'diemMay')::numeric end,
      case when lam_lai then jsonb_build_array(jsonb_build_object('lan', l.lan, 'luc', noi_bo.ld_ms(nay),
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

-- Cách kiểm sau khi chạy (chỉ đọc): bốn dòng, cột co_tu_kiem đều true.
-- select p.proname, pg_get_functiondef(p.oid) like '%ld_lam_lai%' co_tu_kiem from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname in ('ld_vao','ld_bat_dau','ld_ket_qua','ld_nop') order by 1;
