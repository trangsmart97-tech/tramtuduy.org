-- Trang chờ vào thi nhắc tai nghe và số lượt nghe (26/12): ld_vao (bản trước ở 20261219210003_moc_lam_lai.sql) thêm vào mỗi phần
-- trong cacPhan một trường "nghe": danh sách soLanNghe của các bài nghe (null trong danh sách = trang dùng mặc định), null nếu phần không có bài nghe.
-- Chỉ đọc; không trả tên tệp âm thanh, câu hỏi hay đáp án; không đổi đề, cách chấm.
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
                          'soCau', (select count(*) from jsonb_array_elements(p->'muc') m where m->>'loai' <> 'doan'),
                          'nghe', (select jsonb_agg(m->'soLanNghe') from jsonb_array_elements(p->'muc') m where m ? 'audio')) order by i)
                        from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(p, i)), '[]'::jsonb),
    'batDauMuonNhat', case when not lt then noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(de.noi_dung)) end, 'daBatDau', l.id is not null, 'daNop', l.nop is not null);
end $$;
