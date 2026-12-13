-- Kỹ năng viết, sửa sau khi thử trên web thật 13/12/2026 (theo luật (4) của R: không đụng điểm đã chấm theo cách cũ).
-- Câu đoạn văn của Đề đầu vào đã được cô chấm điểm ở Bàn làm việc → Luyện đề (dòng 'Cả câu' có điểm), kết quả đã gửi ba mẹ.
-- Nay cô vẫn ghi mức 12 kỹ năng cho các bài ấy được (mức hiện trên hồ sơ sau khi cô Trang duyệt), nhưng duyệt hay bỏ duyệt
-- không thay, không xoá điểm cũ. kv_co_bai báo 'diemCu' để màn chấm nói rõ điều này. Chạy sau 20261219000002.

-- Câu này đã có điểm cô chấm theo cách cũ: một dòng cham_tay có điểm mà không phải năm phần của Sổ kỹ năng viết.
create function noi_bo.kv_diem_cu(p_bai uuid, p_cau text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cham_tay t where t.bai_lam_id = p_bai and t.ma_cau = p_cau and t.diem is not null
                 and t.tieu_chi not in (select distinct k.ten_nhom from public.viet_ky_nang k))
$$;
revoke execute on function noi_bo.kv_diem_cu(uuid, text) from public, anon, authenticated;

create or replace function noi_bo.kv_ghi_diem(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare cau text;
begin
  select v.ma_cau into cau from public.viet_bai v where v.bai_lam_id = p_bai and v.lan = noi_bo.kv_lan_chot(p_bai);
  if cau is null or noi_bo.kv_diem_cu(p_bai, cau) then return; end if;
  delete from public.cham_tay where bai_lam_id = p_bai and ma_cau = cau;
  insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, muc, diem, diem_toi_da, nhan_xet, diem_hong, nguoi_cham, luc)
  select p_bai, d.ma_cau, d.tieu_chi, d.muc, d.diem, d.diem_toi_da, d.nhan_xet, d.diem_hong, d.nguoi_cham, now()
  from noi_bo.kv_phan_diem(p_bai) d;
end $$;

create or replace function noi_bo.kv_bo_diem(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select distinct c.ma_cau, c.diem_toi_da
    from public.viet_bai v
    join public.cau_tra_loi c on c.bai_lam_id = v.bai_lam_id and c.ma_cau = v.ma_cau
    join public.luot_thi l on l.bai_lam_id = v.bai_lam_id
    join noi_bo.kv_cau_viet(l.ma_de) k on k.ma_cau = v.ma_cau
    where v.bai_lam_id = p_bai
  loop
    continue when noi_bo.kv_diem_cu(p_bai, r.ma_cau);
    if exists (select 1 from public.cham_tay t where t.bai_lam_id = p_bai and t.ma_cau = r.ma_cau
               and (t.diem is not null or t.tieu_chi <> 'Cả câu (chưa chấm)')) then
      delete from public.cham_tay where bai_lam_id = p_bai and ma_cau = r.ma_cau;
      insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem_toi_da)
      values (p_bai, r.ma_cau, 'Cả câu (chưa chấm)', coalesce(r.diem_toi_da, 0));
    end if;
  end loop;
end $$;

create or replace function public.kv_co_bai(p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  perform noi_bo.ld_can_nhan_su();
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”.', p_de; end if;
  return jsonb_build_object(
    'de', jsonb_build_object('ma', de.ma, 'tieuDe', de.tieu_de, 'loai', de.loai, 'noiDung', de.noi_dung),
    'cau', coalesce((select jsonb_agg(jsonb_build_object('maCau', c.ma_cau, 'diem', c.diem)) from noi_bo.kv_cau_viet(p_de) c), '[]'::jsonb),
    'bai', coalesce((select jsonb_agg(jsonb_build_object(
        'baiId', b.id, 'luotId', l.id, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi, 'maHs', h.ma_hs, 'laMau', h.la_mau,
        'batDau', l.bat_dau, 'nop', l.nop, 'traLoi', l.tra_loi,
        'anh', coalesce((select jsonb_object_agg(x.ma_cau, x.ids) from (select a.ma_cau, jsonb_agg(a.id order by a.luc) ids
                 from public.anh_nop a where a.luot_thi_id = l.id group by a.ma_cau) x), '{}'::jsonb),
        'diemCu', exists (select 1 from noi_bo.kv_cau_viet(p_de) k where noi_bo.kv_diem_cu(b.id, k.ma_cau)),
        'duyetLuc', b.duyet_luc, 'duyetBoi', b.duyet_boi, 'diem', b.diem, 'diemToiDa', b.diem_toi_da,
        'lan', coalesce((select jsonb_object_agg(v.lan, jsonb_build_object('maCau', v.ma_cau, 'kieu', v.kieu, 'lacDe', v.lac_de,
                 'danY', v.dan_y, 'tuSoat', v.tu_soat, 'tot', v.nhan_xet_tot, 'tiep', v.nhan_xet_tiep, 'totMa', v.tot_ma, 'tiepMa', v.tiep_ma, 'ghiChu', v.ghi_chu,
                 'nguoi', v.nguoi_ghi, 'luc', v.luc,
                 'muc', (select jsonb_object_agg(m.ma_kn, m.muc) from public.viet_muc m where m.bai_lam_id = b.id and m.lan = v.lan)))
               from public.viet_bai v where v.bai_lam_id = b.id), '{}'::jsonb)) order by h.ma_hs, l.nop)
      from public.luot_thi l join public.hoc_sinh h on h.id = l.hoc_sinh_id join public.bai_lam b on b.id = l.bai_lam_id
      where l.ma_de = p_de and l.nop is not null), '[]'::jsonb));
end $$;
