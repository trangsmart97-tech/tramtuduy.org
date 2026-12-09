-- Chấm và trả kết quả Đề đầu vào (cô Trang giao 09/12/2026, sau buổi thi thử tối 09/12).
-- 1. Cô Ngọc (giáo vụ) cũng ghi được điểm câu cô chấm, như cô Nguyên (chấm bài) và cô Trang (quản trị).
-- 2. Hồ sơ đếm đúng "câu cô còn chấm": trước đây đếm câu có dung = null nên câu tự luận đã chấm vẫn bị tính là còn chấm.
--    Câu điền đáp án cô chấm tay: đủ điểm tính là đúng, dưới mức tối đa tính là chưa đúng.
--    Câu viết, tự luận (điểm từng phần) không vào số câu đúng; điểm và nhận xét của cô đi riêng ở 'phanViet'.
-- 3. public.ld_co_ket_qua(p_de): bảng kết quả từng bạn cho các cô soạn tin gửi ba mẹ (Bàn làm việc → Luyện đề).
-- Cùng sửa ld_moc (Mốc, thi thử) cho cùng cách đếm.
-- Không đụng phòng thi (ld_vao, ld_nop, ld_ket_qua giữ nguyên). Không có điểm phần trăm.

-- ===== 1. Quyền ghi điểm =====
create or replace function public.ld_co_cham(p_id uuid, p_diem numeric, p_nhan_xet text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare t public.cham_tay;
begin
  if not (noi_bo.co_vai('cham_bai') or noi_bo.co_vai('giao_vu')) then
    raise exception 'Chỉ cô Nguyên, cô Ngọc và cô Trang ghi được điểm.';
  end if;
  select * into t from public.cham_tay where id = p_id for update;
  if not found then raise exception 'Không tìm thấy câu cần chấm.'; end if;
  if p_diem is not null and (p_diem < 0 or p_diem > coalesce(t.diem_toi_da, p_diem)) then
    raise exception 'Điểm phải từ 0 đến %.', t.diem_toi_da;
  end if;
  update public.cham_tay set diem = p_diem, nhan_xet = nullif(btrim(coalesce(p_nhan_xet, '')), ''),
    nguoi_cham = noi_bo.toi_email(), luc = now(),
    tieu_chi = case when tieu_chi = 'Cả câu (chưa chấm)' and p_diem is not null then 'Cả câu' else tieu_chi end
  where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- ===== 2. Từng câu của một bài làm sau khi cô chấm =====
-- loai lấy từ đáp án của đề ('chon','dien','viet','tuluan'…); viet = true với câu viết, tự luận do cô chấm (có dòng cham_tay).
-- Câu viết máy đã chấm được (khớp đáp án) vẫn tính đúng/sai như câu thường.
create or replace function noi_bo.ld_cau_sau_cham(p_bai uuid)
returns table (ma_cau text, mon text, loai text, viet boolean, cho boolean, dung boolean, diem numeric, toi_da numeric, nhan_xet text)
language sql stable security definer set search_path = '' as $$
  select c.ma_cau, c.nhom_mon, x.loai,
    coalesce(x.loai, '') in ('viet', 'tuluan') and t.so_dong > 0,
    t.so_cho > 0,
    case when c.dung is not null then c.dung
         when t.so_dong > 0 and t.so_cho = 0 and coalesce(x.loai, '') not in ('viet', 'tuluan')
           then coalesce(c.diem, 0) >= coalesce(c.diem_toi_da, 0) end,
    c.diem, c.diem_toi_da, t.nhan_xet
  from public.cau_tra_loi c
  join public.bai_lam b on b.id = c.bai_lam_id
  left join public.dap_an_de d on d.ma_de = b.ma_bai
  left join lateral (select d.noi_dung->'cau'->c.ma_cau->>'loai' as loai) x on true
  left join lateral (select count(*) so_dong, count(*) filter (where ct.diem is null) so_cho,
      string_agg(ct.nhan_xet, ' ' order by ct.luc) filter (where ct.nhan_xet is not null) nhan_xet
    from public.cham_tay ct where ct.bai_lam_id = c.bai_lam_id and ct.ma_cau = c.ma_cau) t on true
  where c.bai_lam_id = p_bai
$$;

-- Gói chung cho hồ sơ và cho tin gửi ba mẹ: số câu đúng theo môn (câu đã chấm, trừ câu viết), câu cô còn chấm, phần viết.
create or replace function noi_bo.ld_goi_ket_qua(p_bai uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'choCham', (select count(*) from noi_bo.ld_cau_sau_cham(p_bai) q where q.cho),
    'mon', coalesce((select jsonb_agg(jsonb_build_object('mon', y.mon, 'dung', y.dung, 'tong', y.tong) order by y.mon)
       from (select q.mon, count(*) filter (where q.dung) dung, count(*) tong
             from noi_bo.ld_cau_sau_cham(p_bai) q where q.dung is not null group by 1) y), '[]'::jsonb),
    'phanViet', coalesce((select jsonb_agg(jsonb_build_object('maCau', q.ma_cau, 'mon', q.mon, 'daCham', not q.cho,
         'diem', case when not q.cho then q.diem end, 'toiDa', q.toi_da, 'nhanXet', q.nhan_xet) order by q.mon, q.ma_cau)
       from noi_bo.ld_cau_sau_cham(p_bai) q where q.viet), '[]'::jsonb))
$$;

-- Hồ sơ học tập: cùng kiểu trả về như 20261214000003 (ten, ngay, choCham, mon), thêm phanViet.
create or replace function public.ld_dau_vao(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; b public.bai_lam;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select * into b from public.bai_lam x where x.hoc_sinh_id = hs.id and x.loai = 'dau_vao' order by x.tao_luc desc limit 1;
  if b.id is null then return null; end if;
  return jsonb_build_object('ten', noi_bo.ld_ten_gon(b.ten_bai), 'ngay', b.ngay) || noi_bo.ld_goi_ket_qua(b.id);
end $$;

-- Mốc và thi thử (ld_moc, 20261215000001): cùng cách đếm, cùng kiểu trả về, thêm phanViet.
create or replace function public.ld_moc(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return coalesce((select jsonb_agg(jsonb_build_object('ma', x.ma_bai, 'loai', x.loai, 'ten', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay)
      || noi_bo.ld_goi_ket_qua(x.id) order by x.ngay, x.tao_luc)
    from (select b.* from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai
          where b.hoc_sinh_id = hs.id and b.loai in ('moc', 'thuc_chien') and now() >= d.dong) x), '[]'::jsonb);
end $$;

-- ===== 3. Kết quả từng bạn cho các cô (soạn tin gửi ba mẹ) =====
create or replace function public.ld_co_ket_qua(p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'maHs', h.ma_hs, 'hoTen', h.ho_ten, 'tenGoi', coalesce(nullif(h.ten_goi, ''), h.ho_ten),
      'nop', l.nop, 'nopMuon', coalesce(l.nop_muon, false),
      'coGiaDinh', exists (select 1 from public.gia_dinh g where g.hoc_sinh_id = h.id))
      || noi_bo.ld_goi_ket_qua(l.bai_lam_id) order by h.ma_hs)
    from public.luot_thi l join public.hoc_sinh h on h.id = l.hoc_sinh_id
    where l.ma_de = p_de and l.nop is not null and l.bai_lam_id is not null and not h.la_mau), '[]'::jsonb);
end $$;

revoke execute on function noi_bo.ld_cau_sau_cham(uuid), noi_bo.ld_goi_ket_qua(uuid) from public, anon, authenticated;
revoke execute on function public.ld_co_ket_qua(text), public.ld_co_cham(uuid, numeric, text) from public, anon;
grant execute on function public.ld_co_ket_qua(text), public.ld_co_cham(uuid, numeric, text) to authenticated;
revoke execute on function public.ld_dau_vao(text), public.ld_moc(text) from public;
grant execute on function public.ld_dau_vao(text), public.ld_moc(text) to anon, authenticated;
