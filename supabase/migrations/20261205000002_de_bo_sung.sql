-- Đề bổ sung (cô Trang 05/12): sau buổi thi chung, một đề mở xuyên suốt cho đợt tuyển sinh bổ sung.
-- Gốc tệp đề có "thayCho": "<mã đề gốc>". Bạn đã có lượt ở đề gốc thì không thấy, không vào được đề bổ sung.
-- Đề bổ sung chỉ hiện trong danh sách khi đã tới giờ mở; học sinh không xem đáp án từng câu (cô chấm),
-- tới khi đề đóng. Không có "batDauMuonNhat": mỗi bạn vào lúc nào cũng được, giờ riêng tính từ lúc bắt đầu (QĐ-018).

create or replace function noi_bo.ld_da_thi_de_goc(p_hs uuid, de public.de_thi) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(de.noi_dung->>'thayCho', '') <> ''
     and exists (select 1 from public.luot_thi l where l.hoc_sinh_id = p_hs and l.ma_de = de.noi_dung->>'thayCho')
$$;
revoke execute on function noi_bo.ld_da_thi_de_goc(uuid, public.de_thi) from public, anon, authenticated;

-- public.ld_vao, public.ld_bat_dau, public.ld_ket_qua, public.ld_danh_sach: bản trước ở 20261205000001_tang3_lam_lai.sql.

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
    'moChiTiet', case when de.noi_dung ? 'thayCho' then null else noi_bo.ld_ms(de.dong) end, 'coCham', de.noi_dung ? 'thayCho', 'khongBamGio', de.loai = 'tu_kiem',
    'lamLai', t3, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop),
    'cacLan', case when t3 then noi_bo.ld_cac_lan(hs.id, p_de) end,
    'moLoiGiai', case when t3 then mo_lg end,
    'moLoiGiaiLuc', case when t3 and not mo_lg then noi_bo.ld_ms(de.mo + interval '7 days') end,
    'chiTiet', case when mo then ct else null end,
    'de', case when mo then noi_bo.ld_de_khong_doan(de.noi_dung) else null end);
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
        'mo', noi_bo.ld_ms(d.mo), 'dong', noi_bo.ld_ms(d.dong), 'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(d.noi_dung)), 'tuLam', d.noi_dung ? 'thayCho',
        'daNop', exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null)) order by d.mo)
      from public.de_thi d
      where (d.loai in ('dau_vao','moc','thuc_chien') and d.dong > nay - interval '2 days' and d.ma not like '%-thu-co' and d.ma not like '%-mau'
              and (not d.noi_dung ? 'thayCho' or (nay >= d.mo and not noi_bo.ld_da_thi_de_goc(hs.id, d))))
         or (d.loai in ('tu_kiem','bai_viet') and d.mo <= nay + interval '7 days' and d.dong > nay)), '[]'::jsonb));
end $$;

revoke execute on function public.ld_danh_sach(text) from public;
grant execute on function public.ld_danh_sach(text) to anon, authenticated;
