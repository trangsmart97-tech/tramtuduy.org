-- G10 (QĐ-098, QĐ-102; cô Trang chốt 13/12): làm lại tuần đã qua ghi đủ, tách rõ trên hồ sơ. Chạy sau 20261221000001.
-- Mốc và Cốt lõi mở làm lại tới 31/07/2027; Tầng 3 làm lại được từ 05/12. Số đo không đổi; các lần sau ghi riêng.
--   Mốc: số đo = lần làm trong giờ thi chính thức; mọi lần khác là "luyện thêm".
--        Giờ thi chính thức kết thúc lúc de_thi.lop_dong nếu có (đề Mốc đăng lại với dongDe 31/07/2027 thì giữ giờ thi thật ở
--        lop_mo, lop_dong như Tầng 3), không thì de_thi.dong. Lần 1 bắt đầu trước giờ ấy là lần chính thức.
--   Tầng 3: số đo = lần 1 (như cũ); lần 2 trở đi là luyện thêm.
--   Cốt lõi (tu_kiem, cot-loi-tuan-n-<môn>): thẻ B làm trong ld_ho_so (lần đầu = số đo, lần mới nhất = tiến bộ). Không làm ở đây.
--
-- 1. public.ld_moc (bản trước 20261215000001): giữ mọi khoá cũ, cách tính cũ (lần 1, câu đã chấm); thêm
--      chinhThuc  lần 1 có làm trong giờ thi chính thức không (false: em làm sau giờ thi, chưa có số đo chính thức),
--      luyenThem  [{lan, ngay, mon: [{mon, dung, tong}]}] các lần sau, câu máy chấm (theo luot_thi.dung_sai).
--    Mốc hiện khi đã hết giờ thi chính thức (coalesce(lop_dong, dong)), không đợi tới 31/07/2027.
-- 2. noi_bo.ld_cac_lan_hs(hs): mỗi bài Tầng 3 và Mốc có lần làm lại: {ma: {loai, ten, soLan, soDo: {lan, dung, tong, ngay},
--      ganNhat: {lan, dung, tong, ngay}, luyenThem: số lần luyện thêm}}. dung, tong đếm câu máy chấm (bỏ câu viết, tự luận,
--      câu điền cô chấm) theo luot_thi.dung_sai, để số đo và lần gần nhất cùng một thước ("lần đầu 4 trên 9, lần 3: 8 trên 9").
--    public.ld_ho_so_diem thêm khoá cacLan (bản trước 20261221000001).

create or replace function noi_bo.ld_cau_may(p_de text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(t.k order by t.k), '{}') from public.dap_an_de a, jsonb_each(a.noi_dung->'cau') t(k, v)
  where a.ma_de = p_de and coalesce(t.v->>'loai', '') not in ('viet', 'tuluan') and coalesce(t.v->'coChamTay', 'false'::jsonb) <> 'true'::jsonb
$$;

-- Hết giờ thi chính thức của một đề.
create or replace function noi_bo.ld_het_gio_thi(de public.de_thi) returns timestamptz
language sql stable set search_path = '' as $$ select coalesce(de.lop_dong, de.dong) $$;

-- ===== 1. Mốc =====
create or replace function public.ld_moc(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return coalesce((select jsonb_agg(jsonb_build_object('ma', x.ma_bai, 'loai', x.loai, 'ten', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay,
      'choCham', (select count(*) from public.cau_tra_loi c where c.bai_lam_id = x.id and c.dung is null),
      'mon', coalesce((select jsonb_agg(jsonb_build_object('mon', y.mon, 'dung', y.dung, 'tong', y.tong) order by y.mon)
         from (select c.nhom_mon mon, count(*) filter (where c.dung) dung, count(*) tong
               from public.cau_tra_loi c where c.bai_lam_id = x.id and c.dung is not null group by 1) y), '[]'::jsonb),
      'chinhThuc', coalesce((select l.bat_dau < x.het from public.luot_thi l where l.bai_lam_id = x.id and l.lan = 1), true),
      'luyenThem', coalesce((select jsonb_agg(jsonb_build_object('lan', l.lan, 'ngay', (l.nop at time zone 'Asia/Ho_Chi_Minh')::date,
            'mon', (select coalesce(jsonb_agg(jsonb_build_object('mon', z.mon, 'dung', z.dung, 'tong', z.tong) order by z.mon), '[]'::jsonb)
                    from (select coalesce(nullif(a.noi_dung->'cau'->k->>'nhom', ''), 'Khác') mon,
                                 count(*) filter (where (l.dung_sai->>k)::boolean) dung, count(*) tong
                          from public.dap_an_de a, unnest(noi_bo.ld_cau_may(x.ma_bai)) k where a.ma_de = x.ma_bai group by 1) z))
          order by l.lan)
        from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = x.ma_bai and l.nop is not null and l.lan >= 2), '[]'::jsonb))
    order by x.ngay, x.tao_luc)
    from (select b.*, noi_bo.ld_het_gio_thi(d) het from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai
          where b.hoc_sinh_id = hs.id and b.loai in ('moc', 'thuc_chien') and now() >= noi_bo.ld_het_gio_thi(d)) x), '[]'::jsonb);
end $$;

-- ===== 2. Các lần làm của Tầng 3 và Mốc =====
create or replace function noi_bo.ld_cac_lan_hs(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with l as (
    select l.ma_de, d.loai, d.tieu_de, l.lan, l.nop, l.bat_dau, l.dung_sai, noi_bo.ld_het_gio_thi(d) het, noi_bo.ld_cau_may(l.ma_de) may
    from public.luot_thi l join public.de_thi d on d.ma = l.ma_de
    where l.hoc_sinh_id = p_hs and l.nop is not null and d.loai in ('tang3', 'moc')
      and (d.loai = 'tang3' or now() >= noi_bo.ld_het_gio_thi(d))
  ), so as (
    select l.*, (select count(*) from unnest(l.may) k where (l.dung_sai->>k)::boolean) dung, cardinality(l.may) tong,
           case when l.loai = 'moc' then l.lan = 1 and l.bat_dau < l.het else l.lan = 1 end chinh
    from l
  )
  select coalesce(jsonb_object_agg(g.ma_de, g.v), '{}'::jsonb) from (
    select s.ma_de, jsonb_build_object('loai', min(s.loai), 'ten', noi_bo.ld_ten_gon(min(s.tieu_de)), 'soLan', count(*),
      'soDo', (select jsonb_build_object('lan', x.lan, 'dung', x.dung, 'tong', x.tong, 'ngay', (x.nop at time zone 'Asia/Ho_Chi_Minh')::date)
               from so x where x.ma_de = s.ma_de and x.chinh),
      'ganNhat', (select jsonb_build_object('lan', x.lan, 'dung', x.dung, 'tong', x.tong, 'ngay', (x.nop at time zone 'Asia/Ho_Chi_Minh')::date)
                  from so x where x.ma_de = s.ma_de and not x.chinh order by x.lan desc limit 1),
      'luyenThem', count(*) filter (where not s.chinh)) v
    from so s group by s.ma_de having count(*) filter (where not s.chinh) > 0
  ) g
$$;

-- public.ld_ho_so_diem: thêm cacLan (bản trước 20261221000001).
create or replace function public.ld_ho_so_diem(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; kn jsonb;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  kn := noi_bo.ld_kn_phong_thi(hs.id);
  return jsonb_build_object('phongThi', coalesce(kn->'phongThi', '{}'::jsonb), 'khongCan', coalesce((kn->>'khongCan')::int, 0),
    'diemKT', noi_bo.ld_diem_kt(hs.id),
    'cacLan', noi_bo.ld_cac_lan_hs(hs.id),
    'capNhat', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'));
end $$;

revoke execute on function noi_bo.ld_cau_may(text), noi_bo.ld_het_gio_thi(public.de_thi), noi_bo.ld_cac_lan_hs(uuid) from public, anon, authenticated;
revoke execute on function public.ld_moc(text), public.ld_ho_so_diem(text) from public;
grant execute on function public.ld_moc(text), public.ld_ho_so_diem(text) to anon, authenticated;
