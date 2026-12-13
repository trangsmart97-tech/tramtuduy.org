-- CHƯA ÁP. Cô Trang chạy sau khi phiên Review mã soát (QĐ-085), sau 20261219210001.
-- Mốc làm lại tới 31/07/2027 (QĐ-102 G10, cô Trang duyệt 13/12): Mốc lấy lần thi trong giờ chính thức làm số đo,
-- làm lại ghi riêng "luyện thêm" (phiên Hồ sơ D đọc ở ld_moc, ld_ho_so_diem).
--   • de_thi của Mốc: lop_mo, lop_dong = giờ buổi thi chính thức; dong = 31/07/2027 (dang_de.mjs ghi). Giờ kết thúc chính thức
--     = coalesce(lop_dong, dong) (noi_bo.ld_ket_thuc). Mốc đăng kiểu cũ (lop_dong trống) vẫn như trước: thi một lần.
--   • Trong giờ chính thức: như cũ (mã phòng, giờ vào muộn nhất, một lượt). Lần thi chính thức luôn là luot_thi.lan = 1.
--   • Sau giờ chính thức: bạn làm lại được, mỗi lần một dòng luot_thi riêng (lan từ 2 trở đi, có nop, dung_sai), không mã phòng,
--     không giờ chung của cả phòng (moLuc, dongLuc), mỗi phần vẫn bấm giờ. bai_lam, cau_tra_loi và xét bậc chỉ của lần 1.
--   • Lời giải mở khi hết giờ chính thức (trước đây: khi đề đóng).
--   • ld_danh_sach: đề Mốc trả "dong" là giờ kết thúc chính thức và thêm "lamLaiDen".
--   • Phía cô (R3 trả lại 13/12): lượt luyện thêm có bai_lam_id trống, nên phiếu ba mẹ (ld_co_ket_qua), chấm tay, cộng điểm
--     chỉ thấy lần 1; ld_co_luot, ld_co_de_thi bỏ lượt luyện thêm; ld_co_nop_ho nộp giúp lượt chính thức khi hết giờ chính thức;
--     ld_tai_anh chặn gửi ảnh theo giờ hết của lượt (lượt chính thức: giờ kết thúc chính thức, lúc lời giải mở).
-- Bản trước: ld_vao, ld_bat_dau, ld_ket_qua, ld_nop ở 20261219210001; ld_danh_sach ở 20261207000001;
-- ld_co_nop_ho ở 20261120000003; ld_tai_anh ở 20261125000001; ld_co_luot, ld_co_de_thi ở 20261120000001.
-- Thử: node cong-cu/luyen-de/thu_moc_lam_lai.mjs (PGlite).

create or replace function noi_bo.ld_ket_thuc(de public.de_thi) returns timestamptz
language sql stable set search_path = '' as $$
  select case when de.loai = 'moc' then coalesce(de.lop_dong, de.dong) else de.dong end
$$;
-- Mốc đã qua giờ thi chính thức: mở cho luyện thêm.
create or replace function noi_bo.ld_luyen_them(de public.de_thi) returns boolean
language sql stable set search_path = '' as $$
  select de.loai = 'moc' and de.lop_dong is not null and now() >= de.lop_dong
$$;
-- Giờ hết của một lượt: lượt Mốc bắt đầu trong giờ chính thức hết lúc kết thúc chính thức; lượt luyện thêm và đề khác hết lúc đề đóng.
create or replace function noi_bo.ld_het_luot(de public.de_thi, p_bat_dau timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select case when de.loai = 'moc' and de.lop_dong is not null and p_bat_dau >= de.lop_dong then de.dong
              else noi_bo.ld_ket_thuc(de) end
$$;
-- Lượt luyện thêm của Mốc: bắt đầu sau giờ thi chính thức.
create or replace function noi_bo.ld_la_luyen_them(de public.de_thi, p_bat_dau timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select de.loai = 'moc' and de.lop_dong is not null and p_bat_dau >= de.lop_dong
$$;
create or replace function noi_bo.ld_bo_gio_chung(nd jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(nd->'phan') = 'array'
    then jsonb_set(nd - 'batDauMuonNhat', '{phan}', coalesce((select jsonb_agg(p - 'moLuc' - 'dongLuc' order by i)
           from jsonb_array_elements(nd->'phan') with ordinality t(p, i)), '[]'::jsonb))
    else nd - 'batDauMuonNhat' end
$$;
revoke execute on function noi_bo.ld_ket_thuc(public.de_thi), noi_bo.ld_luyen_them(public.de_thi),
  noi_bo.ld_het_luot(public.de_thi, timestamptz), noi_bo.ld_la_luyen_them(public.de_thi, timestamptz),
  noi_bo.ld_bo_gio_chung(jsonb) from public, anon, authenticated;

create or replace function public.ld_vao(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; so int; lt boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  lt := noi_bo.ld_luyen_them(de);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1;
  select count(*) into so from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null;
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten), 'hoTen', hs.ho_ten,
    'tieuDe', de.tieu_de, 'loai', de.loai, 'tuan', de.tuan,
    'mo', noi_bo.ld_ms(de.mo), 'dong', noi_bo.ld_ms(case when lt then de.dong else noi_bo.ld_ket_thuc(de) end), 'nay', noi_bo.ld_ms(now()),
    'coMaPhong', coalesce(de.ma_phong, '') <> '' and not lt,
    'khongBamGio', de.loai = 'tu_kiem', 'lamLai', noi_bo.ld_lam_lai(de.loai) or lt,
    'luyenThem', lt, 'ketThucChinhThuc', case when de.loai = 'moc' then noi_bo.ld_ms(noi_bo.ld_ket_thuc(de)) end, 'xemTruoc', noi_bo.ld_xem_truoc(hs) and now() < de.mo,
    'soLanDaNop', so, 'tuLam', de.noi_dung ? 'thayCho',
    -- Tóm tắt các phần cho màn “trước giờ thi” (tên, số phút); không có câu hỏi, không có đáp án.
    'cacPhan', coalesce((select jsonb_agg(jsonb_build_object('ten', p->'ten', 'phut', p->'phut', 'phutNopAnh', p->'phutNopAnh',
                          'soCau', (select count(*) from jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan')) order by i)
                        from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(p, i)), '[]'::jsonb),
    'batDauMuonNhat', case when not lt then noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung)) end, 'daBatDau', l.id is not null, 'daNop', l.nop is not null);
end $$;

create or replace function public.ld_bat_dau(p_ma text, p_de text, p_ma_phong text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; nay timestamptz := now(); lan_moi int; lt boolean; het timestamptz;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”. Bạn xin cô đường dẫn đúng nhé.', p_de; end if;
  lt := noi_bo.ld_luyen_them(de);
  -- Mốc sau giờ thi chính thức: luyện thêm, không cần mã phòng thi.
  if not lt and coalesce(de.ma_phong, '') <> '' and trim(coalesce(p_ma_phong, '')) <> trim(de.ma_phong) then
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
  if found and l.nop is not null and not (noi_bo.ld_lam_lai(de.loai) or lt) then raise exception 'Bạn đã nộp bài của đề này rồi.'; end if;
  -- Quá giờ đóng 2 phút mà lượt chưa nộp: máy nộp bài với phần đã lưu, trả kết quả, không phát lại đề.
  -- Lượt Mốc bắt đầu trong giờ thi chính thức thì đóng theo giờ kết thúc chính thức (noi_bo.ld_het_luot).
  if found and l.nop is null and nay > noi_bo.ld_het_luot(de, l.bat_dau) + interval '2 minutes' then
    return public.ld_nop(p_ma, p_de, l.tra_loi, l.su_kien) || jsonb_build_object('hetGio', true);
  end if;
  if not found or l.nop is not null then
    -- Lượt đã bắt đầu thì vẫn vào lại được trong 2 phút sau giờ đóng để trang tự nộp; lượt mới thì không.
    if nay > de.dong then raise exception 'Đã hết giờ thi của đề này.'; end if;
    -- Giờ riêng cho từng lượt (QĐ-018): mỗi bạn đủ giờ tính từ lúc bắt đầu, nên chỉ nhận lượt mới tới "batDauMuonNhat".
    if not lt and noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) is not null and nay > noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) then
      raise exception 'Đã quá giờ vào thi (%). Bạn báo cô ngay nhé.', to_char(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI');
    end if;
    lan_moi := coalesce(l.lan, 0) + 1;
    -- Mốc: lần 1 luôn là lần thi chính thức; luyện thêm bắt đầu từ lần 2, kể cả bạn chưa thi chính thức.
    if lt then lan_moi := greatest(lan_moi, 2); end if;
    insert into public.luot_thi (hoc_sinh_id, ma_de, lan, bat_dau, bat_dau_phan) values (hs.id, p_de, lan_moi, nay, nay)
    on conflict (hoc_sinh_id, ma_de, lan) do nothing;
    select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1 for update;
    if l.nop is not null then raise exception 'Bạn vừa nộp bài ở một cửa sổ khác. Bạn tải lại trang nhé.'; end if;
  end if;

  het := noi_bo.ld_het_luot(de, l.bat_dau);
  return jsonb_build_object('ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    -- Lượt luyện thêm của Mốc: bỏ giờ chung của cả phòng (moLuc, dongLuc, batDauMuonNhat), mỗi phần vẫn có đồng hồ riêng.
    'de', case when noi_bo.ld_la_luyen_them(de, l.bat_dau) then noi_bo.ld_bo_gio_chung(de.noi_dung) else de.noi_dung end,
    'batDau', noi_bo.ld_ms(l.bat_dau), 'nay', noi_bo.ld_ms(nay), 'dong', noi_bo.ld_ms(het),
    'phan', l.phan, 'batDauPhan', noi_bo.ld_ms(l.bat_dau_phan), 'traLoi', l.tra_loi, 'lan', l.lan,
    'anh', noi_bo.ld_anh_cua(l.id), 'tiepTuc', l.bat_dau < nay, 'khoaLuc', noi_bo.ld_ms(l.khoa_luc));
end $$;

create or replace function public.ld_ket_qua(p_ma text, p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; l public.luot_thi; de public.de_thi; kq jsonb; mo boolean; t3 boolean; lam_lai boolean; mo_lg boolean; ct jsonb; lt boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null order by lan desc limit 1;
  if not found then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into de from public.de_thi where ma = p_de;
  kq := noi_bo.ld_cham((select noi_dung from public.dap_an_de where ma_de = p_de), l.tra_loi);
  t3 := de.loai = 'tang3';
  lt := noi_bo.ld_luyen_them(de);
  lam_lai := noi_bo.ld_lam_lai(de.loai) or lt;
  mo_lg := case noi_bo.ld_t3_loi_giai() when 'het_tuan' then now() >= de.mo + interval '7 days' else true end;
  mo := now() >= noi_bo.ld_ket_thuc(de) or de.loai = 'tu_kiem' or (t3 and noi_bo.ld_t3_mo_soi(hs.id, p_de));
  ct := kq->'chiTiet';
  if t3 and not mo_lg then
    select coalesce(jsonb_object_agg(key, value - 'dapAn' - 'giaiThich' - 'meo'), '{}'::jsonb) into ct from jsonb_each(ct);
  end if;
  return jsonb_build_object('daNop', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'diemMay', kq->'diemMay', 'toiDaMay', kq->'toiDaMay', 'toiDaCoCham', kq->'toiDaCoCham',
    'theoNhom', kq->'theoNhom', 'soCauChoCham', jsonb_array_length(kq->'choCham'),
    'moChiTiet', case when de.noi_dung ? 'thayCho' then null when t3 then (noi_bo.ld_t3_lop(hs.id, p_de)->>'han')::bigint else noi_bo.ld_ms(noi_bo.ld_ket_thuc(de)) end,
    'coCham', de.noi_dung ? 'thayCho', 'khongBamGio', de.loai = 'tu_kiem',
    'lamLai', lam_lai, 'luyenThem', lt, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop),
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
  tong_phut numeric; muon boolean; r record; v_tra jsonb; ds jsonb; toi_da numeric; lam_lai boolean; luyen_moc boolean;
begin
  l := noi_bo.ld_luot(p_ma, p_de);  -- khoá dòng: hai lần bấm nộp cùng lúc chỉ ghi một lần
  if l.nop is not null then return public.ld_ket_qua(p_ma, p_de); end if;
  select * into de from public.de_thi where ma = p_de;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  if da is null then raise exception 'Đề chưa có đáp án. Bạn báo cô ngay nhé.'; end if;
  lam_lai := noi_bo.ld_lam_lai(de.loai);
  -- Lượt Mốc bắt đầu sau giờ thi chính thức (lần 2 trở đi): luyện thêm, chỉ ghi luot_thi; bai_lam và cau_tra_loi
  -- vẫn là số đo của lần thi chính thức (lần 1), không đổi.
  luyen_moc := noi_bo.ld_la_luyen_them(de, l.bat_dau);

  select coalesce(sum((p->>'phut')::numeric + coalesce((p->>'phutNopAnh')::numeric, 0)), 0) into tong_phut from jsonb_array_elements(de.noi_dung->'phan') p;
  muon := not luyen_moc and (nay > noi_bo.ld_het_luot(de, l.bat_dau) + interval '2 minutes'
       or (not jsonb_path_exists(de.noi_dung, '$.phan[*].moLuc')
           and nay > l.bat_dau + make_interval(secs => ((tong_phut + 2) * 60)::double precision)));
  v_tra := case when l.khoa_luc is not null then l.tra_loi else coalesce(p_tra_loi, '{}'::jsonb) end;
  kq := noi_bo.ld_cham(da, v_tra);
  toi_da := (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric;
  select coalesce(jsonb_object_agg(key, value->'dung'), '{}'::jsonb) into ds from jsonb_each(kq->'chiTiet');

  -- Lần đã có bai_lam (Tầng 3, Cốt lõi làm lại): dòng bai_lam của lần đầu.
  select x.bai_lam_id into bai from public.luot_thi x
  where x.hoc_sinh_id = l.hoc_sinh_id and x.ma_de = p_de and x.bai_lam_id is not null order by x.lan limit 1;

  if luyen_moc then
    bai := null;  -- chỉ ghi luot_thi ở dưới, bai_lam_id để trống: các hàm phía cô (phiếu ba mẹ, chấm tay) chỉ thấy lần 1
  elsif bai is null then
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
              'moPhieu', noi_bo.ld_ms(d.mo), 'lopDong', noi_bo.ld_ms(d.lop_dong), 'daMoPhieu', xt or nay >= d.mo,
              'soLan', coalesce(k.so_lan, 0), 'dangLam', coalesce(k.dang, false),
              'lanDau', k.lan_dau, 'totNhat', k.tot_nhat, 'toiDa', k.toi_da)
            order by d.mo, array_position(array['toan','tieng-anh','tieng-viet','khoa-hoc','lich-su','dia-ly'],
                                    substring(d.ma from '^tang3-tuan-[0-9]+-(.+)-[0-9]+$')), d.ma) phieu
            from public.de_thi d
            left join lateral (
              select count(*) filter (where l.nop is not null) so_lan,
                     bool_or(l.nop is null) dang,
                     (array_agg(l.diem order by l.lan) filter (where l.nop is not null))[1] lan_dau,
                     max(l.diem) filter (where l.nop is not null) tot_nhat,
                     (array_agg(l.diem_toi_da order by l.lan desc) filter (where l.nop is not null))[1] toi_da
              from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma) k on true
            where d.loai = 'tang3' and d.tuan is not null
              and (xt or nay >= noi_bo.ld_mo_tuan(d.tuan) or noi_bo.ld_mo_tuan(d.tuan) < nay + interval '35 days')
            group by d.tuan) t), '[]'::jsonb),
    -- Đề thi có giờ (đầu vào, Mốc, Thực chiến) chưa đóng quá 2 ngày; bài tự kiểm, bài viết đang mở. (Giữ như 20261205000002.)
    -- Mốc: "dong" là giờ kết thúc buổi thi chính thức; "lamLaiDen" là giờ đóng hẳn (31/07/2027), tới đó bạn làm lại để luyện thêm.
    'deThi', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'loai', d.loai, 'tuan', d.tuan,
        'mo', noi_bo.ld_ms(d.mo), 'dong', noi_bo.ld_ms(noi_bo.ld_ket_thuc(d)),
        'lamLaiDen', case when d.loai = 'moc' and d.lop_dong is not null then noi_bo.ld_ms(d.dong) end, 'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(d.noi_dung)), 'tuLam', d.noi_dung ? 'thayCho',
        'daNop', exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null)) order by d.mo)
      from public.de_thi d
      where (d.loai in ('dau_vao','moc','thuc_chien') and d.dong > nay - interval '2 days' and d.ma not like '%-thu-co' and d.ma not like '%-mau'
              and (not d.noi_dung ? 'thayCho' or (nay >= d.mo and not noi_bo.ld_da_thi_de_goc(hs.id, d))))
         or (d.loai in ('tu_kiem','bai_viet') and d.mo <= nay + interval '7 days' and d.dong > nay)), '[]'::jsonb));
end $$;


-- ===== Phía cô và gửi ảnh =====
-- Cô nộp giúp: Mốc chờ hết giờ thi chính thức 2 phút (không phải 31/07); chỉ nộp lượt đã hết giờ (lượt luyện thêm đang làm thì để yên).
create or replace function public.ld_co_nop_ho(p_de text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare r record; n int := 0; de public.de_thi;
begin
  if not noi_bo.co_vai('cham_bai') then raise exception 'Chỉ cô phụ trách chấm bài nộp giúp được.'; end if;
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”.', p_de; end if;
  if now() <= noi_bo.ld_ket_thuc(de) + interval '2 minutes' then raise exception 'Đề chưa đóng. Chờ quá giờ đóng 2 phút rồi cô nộp giúp.'; end if;
  for r in select l.tra_loi, l.su_kien, m.ma from public.luot_thi l join public.ma_thi m on m.hoc_sinh_id = l.hoc_sinh_id
           where l.ma_de = p_de and l.nop is null and now() > noi_bo.ld_het_luot(de, l.bat_dau) + interval '2 minutes' loop
    perform public.ld_nop(r.ma, p_de, r.tra_loi, r.su_kien);
    n := n + 1;
  end loop;
  return jsonb_build_object('daNopGiup', n);
end $$;

-- Gửi ảnh: chặn theo giờ hết của lượt (lượt Mốc chính thức: giờ kết thúc chính thức, lúc lời giải mở), thay cho giờ đóng đề.
create or replace function public.ld_tai_anh(p_ma text, p_de text, p_cau text, p_du_lieu text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare l public.luot_thi; b bytea; moi uuid; cau jsonb; toi_da int; de public.de_thi;
begin
  l := noi_bo.ld_luot(p_ma, p_de);
  if l.nop is not null then raise exception 'Bạn đã nộp bài, không gửi thêm ảnh được.'; end if;
  select * into de from public.de_thi where ma = p_de;
  if now() > noi_bo.ld_het_luot(de, l.bat_dau) + interval '2 minutes' then
    raise exception 'Đề đã đóng, không gửi thêm ảnh được.';
  end if;
  if l.khoa_luc is not null and now() > l.khoa_luc + make_interval(secs => ((coalesce(noi_bo.ld_phut_nop_anh(p_de), 0) + 1) * 60)::double precision) then
    raise exception 'Đã hết giờ gửi ảnh.';
  end if;
  select jsonb_path_query_first(de.noi_dung, '$.phan[*].muc[*] ? (@.id == $c)', jsonb_build_object('c', p_cau)) into cau;
  if cau is null or cau->>'loai' <> 'tuluan' then raise exception 'Câu này không nhận ảnh. Bạn tải lại trang giúp cô.'; end if;
  if (select count(*) from public.anh_nop where luot_thi_id = l.id) >= 40 then
    raise exception 'Bạn đã gửi đủ số ảnh cho phép. Bạn báo cô nhé.';
  end if;
  toi_da := case when cau->>'soAnhToiDa' ~ '^[0-9]+$' then (cau->>'soAnhToiDa')::int end;
  if toi_da is not null and (select count(*) from public.anh_nop where luot_thi_id = l.id and ma_cau = p_cau) >= toi_da then
    raise exception 'Câu này nhận tối đa % ảnh. Bạn xoá ảnh chưa rõ rồi gửi lại nhé.', toi_da;
  end if;
  b := decode(regexp_replace(coalesce(p_du_lieu, ''), '^data:image/[a-z]+;base64,', ''), 'base64');
  if length(b) = 0 or length(b) > 3000000 then raise exception 'Ảnh chưa đúng hoặc quá lớn. Bạn chụp lại nhé.'; end if;
  if (select coalesce(sum(length(du_lieu)), 0) from public.anh_nop where luot_thi_id = l.id) + length(b) > 25000000 then
    raise exception 'Ảnh của bài này đã quá 25 MB. Bạn xoá bớt ảnh rồi gửi lại nhé.';
  end if;
  insert into public.anh_nop (luot_thi_id, ma_cau, du_lieu) values (l.id, p_cau, b) returning id into moi;
  return jsonb_build_object('id', moi);
end $$;

-- Trang cô: bỏ lượt luyện thêm của Mốc khỏi danh sách lượt và số đếm (lượt chính thức như cũ).
create or replace function public.ld_co_luot(p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  perform noi_bo.ld_can_nhan_su();
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”.', p_de; end if;
  return jsonb_build_object(
    'de', jsonb_build_object('ma', de.ma, 'tieuDe', de.tieu_de, 'mo', de.mo, 'dong', noi_bo.ld_ket_thuc(de), 'noiDung', de.noi_dung),
    'luot', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l.id, 'hoTen', h.ho_ten, 'maHs', h.ma_hs, 'batDau', l.bat_dau, 'nop', l.nop, 'nopMuon', l.nop_muon,
        'phan', l.phan, 'soRoiTrang', jsonb_array_length(l.su_kien), 'suKien', l.su_kien,
        'diem', b.diem, 'diemToiDa', b.diem_toi_da,
        'diemMay', (select sum(c.diem) from public.cau_tra_loi c where c.bai_lam_id = b.id and c.dung is not null),
        'choCham', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.diem is null)) order by h.ma_hs)
      from public.luot_thi l join public.hoc_sinh h on h.id = l.hoc_sinh_id left join public.bai_lam b on b.id = l.bai_lam_id
      where l.ma_de = p_de and not noi_bo.ld_la_luyen_them(de, l.bat_dau)), '[]'::jsonb),
    'cham', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'luotId', l.id, 'hoTen', h.ho_ten, 'maHs', h.ma_hs, 'maCau', t.ma_cau, 'tieuChi', t.tieu_chi,
        'baiLam', l.tra_loi->>t.ma_cau, 'diem', t.diem, 'diemToiDa', t.diem_toi_da, 'nhanXet', t.nhan_xet, 'nguoiCham', t.nguoi_cham,
        'anh', coalesce((select jsonb_agg(a.id order by a.luc) from public.anh_nop a where a.luot_thi_id = l.id and a.ma_cau = t.ma_cau), '[]'::jsonb))
        order by t.ma_cau, h.ma_hs)
      from public.cham_tay t join public.luot_thi l on l.bai_lam_id = t.bai_lam_id join public.hoc_sinh h on h.id = l.hoc_sinh_id
      where l.ma_de = p_de), '[]'::jsonb));
end $$;

create or replace function public.ld_co_de_thi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'ma', d.ma, 'tieuDe', d.tieu_de, 'loai', d.loai, 'mo', d.mo, 'dong', noi_bo.ld_ket_thuc(d), 'maPhong', d.ma_phong,
      'soLuot', (select count(*) from public.luot_thi l where l.ma_de = d.ma and not noi_bo.ld_la_luyen_them(d, l.bat_dau)),
      'soNop', (select count(*) from public.luot_thi l where l.ma_de = d.ma and l.nop is not null and not noi_bo.ld_la_luyen_them(d, l.bat_dau)),
      'soChoCham', (select count(*) from public.cham_tay t join public.luot_thi l on l.bai_lam_id = t.bai_lam_id
                    where l.ma_de = d.ma and t.diem is null)) order by d.mo desc)
    from public.de_thi d), '[]'::jsonb);
end $$;

-- Cách kiểm sau khi chạy (chỉ đọc): chín dòng, cột co_moc đều true.
-- select p.proname, pg_get_functiondef(p.oid) ~ 'ld_ket_thuc|ld_het_luot|ld_la_luyen_them' co_moc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname = 'public' and p.proname in ('ld_vao','ld_bat_dau','ld_ket_qua','ld_nop','ld_danh_sach',
--    'ld_co_nop_ho','ld_tai_anh','ld_co_luot','ld_co_de_thi') order by 1;
