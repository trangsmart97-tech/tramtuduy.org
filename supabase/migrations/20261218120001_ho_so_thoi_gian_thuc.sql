-- Hồ sơ thời gian thực (QĐ-082, cô Trang 11/12/2026). Chỉ thay hàm public.ld_ho_so; không đổi bảng nào.
--
-- 1. Đề đầu vào là điểm xuất phát, không phải "đã học": chủ đề chỉ vào hồ sơ (bậc, bậc 7 ngày trước, chỗ cần gỡ)
--    khi bạn đã nộp ít nhất một bài học thật có chủ đề ấy (Tầng 3, Mốc, thực chiến). Trước đây Đề đầu vào gắn bậc
--    "Nhớ" cho 34 chủ đề, nên hồ sơ trước tuần 1 ghi "0 trên 34 chủ đề… cần thêm thời gian".
--    Bảng ld_bac_chu_de giữ nguyên; hàm chỉ lọc khi đọc.
-- 2. "x trên y câu" dùng một luật đúng/sai cho mọi số: noi_bo.ld_cau_sau_cham (như kết quả Đề đầu vào, Mốc), tức là
--    câu máy chấm lấy kết quả máy; câu cô chấm tay lấy kết quả sau khi cô chấm xong. Câu còn chờ chấm, câu viết
--    (chấm theo điểm) không vào "x trên y" và không bị tính là sai.
-- 3. Thêm cho trang:
--    capNhat  giờ đọc số (hh:mm, giờ Việt Nam) để trang ghi "Cập nhật lúc hh:mm";
--    nopCuoi  giờ nộp bài gần nhất (ISO);
--    baiGoc   mọi bài gốc (Tầng 3, Mốc, thực chiến, Đề đầu vào, Luyện nghe; bỏ "Đề mẫu để thử máy"):
--             {id, loai, ma (mã bài), ten, ngay, luc (hh:mm lúc nộp), cau: [[mã câu, số câu, đúng (true/false/null), chủ đề, kỹ năng, môn]]}
--             để mỗi con số trên hồ sơ bấm vào xem được bài gốc: tên bài, giờ nộp, câu nào đúng.
-- Mọi trường cũ giữ tên và kiểu như 20261209000001 (hai trang hồ sơ và Hành trình đọc như cũ).
-- Công cụ cong-cu/ho-so/doi-chieu.mjs tính lại các số này thẳng từ bai_lam + cau_tra_loi và báo chỗ lệch.

create or replace function public.ld_ho_so(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; t7 timestamptz := now() - interval '7 days';
  loai_tinh text[] := array['tang3','moc','thuc_chien','dau_vao'];
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return (
  with cau as (   -- mọi câu của bạn, đúng/sai theo một luật (ld_cau_sau_cham)
    select b.id bai, b.loai, b.ma_bai, b.ten_bai, b.ngay, b.tao_luc, c.ma_cau, c.nhom_mon mon, c.ma_chu_de cd, c.ma_ky_nang kn, c.chac, q.dung,
           (regexp_match(c.ma_cau, '(\d+)$'))[1]::int so
    from public.bai_lam b
    cross join lateral noi_bo.ld_cau_sau_cham(b.id) q
    join public.cau_tra_loi c on c.bai_lam_id = b.id and c.ma_cau = q.ma_cau
    where b.hoc_sinh_id = hs.id and b.loai = any(loai_tinh || array['nghe'])
  ), tinh as (select * from cau where loai = any(loai_tinh) and dung is not null),
  hoc as (        -- chủ đề đã học: có câu trong một bài học thật đã nộp (không tính Đề đầu vào)
    select distinct cd from cau where loai in ('tang3','moc','thuc_chien') and cd is not null
  )
  select jsonb_build_object(
    'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'tuan', case when nay < noi_bo.ld_tuan_1() then 0 else (nay - noi_bo.ld_tuan_1()) / 7 + 1 end,
    'capNhat', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'),
    'nopCuoi', (select max(b.tao_luc) from public.bai_lam b where b.hoc_sinh_id = hs.id and b.loai <> 'de'),
    'bac', coalesce((select jsonb_object_agg(b.ma_chu_de, b.bac) from public.ld_bac_chu_de b
                     where b.hoc_sinh_id = hs.id and b.ma_chu_de in (select cd from hoc)), '{}'::jsonb),
    'truoc', (select jsonb_build_array(0,
        count(*) filter (where k = 1), count(*) filter (where k = 2), count(*) filter (where k = 3), count(*) filter (where k = 4))
      from (select case when b.van_dung_cao_luc <= t7 then 4 when b.van_dung_luc <= t7 then 3 when b.hieu_luc <= t7 then 2
                        when b.nho_luc <= t7 then 1 else 0 end k
            from public.ld_bac_chu_de b where b.hoc_sinh_id = hs.id and b.ma_chu_de in (select cd from hoc)) x),
    'baiTuan', coalesce((select jsonb_agg(jsonb_build_object('mon', x.mon, 'ten', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay,
                                                             'dung', x.dung, 'tong', x.tong, 'id', left(x.bai::text, 8)) order by x.ngay, x.tao_luc)
      from (select t.bai, t.ten_bai, t.ngay, t.tao_luc, min(t.mon) mon, count(*) filter (where t.dung) dung, count(*) tong
            from tinh t where t.loai = 'tang3' and t.ngay > nay - 7 group by 1, 2, 3, 4) x), '[]'::jsonb),
    'kyNang', coalesce((select jsonb_object_agg(x.kn, jsonb_build_array(x.dung, x.tong))
      from (select t.kn, count(*) filter (where t.dung) dung, count(*) tong from tinh t where t.kn is not null group by 1) x), '{}'::jsonb),
    'cdBai', coalesce((select jsonb_object_agg(y.cd, y.ds) from (
        select x.cd, jsonb_agg(jsonb_build_array(noi_bo.ld_ten_gon(x.ten_bai), x.ngay, x.dung, x.tong, left(x.bai::text, 8)) order by x.ngay, x.tao_luc) ds
        from (select t.cd, t.bai, t.ten_bai, t.ngay, t.tao_luc, count(*) filter (where t.dung) dung, count(*) tong
              from tinh t where t.cd is not null group by 1, 2, 3, 4, 5) x group by x.cd) y), '{}'::jsonb),
    'nghen', coalesce((select jsonb_object_agg(x.cd, jsonb_build_object('loai', case when x.chac_sai >= 2 then 'cs' else 'kt' end,
                         'dung', x.dung, 'tong', x.tong, 'bai', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay, 'id', left(x.bai::text, 8)))
      from (select distinct on (t.cd) t.cd, t.bai, t.ten_bai, t.ngay,
                   count(*) filter (where t.dung) over w dung, count(*) over w tong,
                   count(*) filter (where not t.dung and t.chac = 'chac') over w chac_sai
            from tinh t where t.cd in (select cd from hoc)
            window w as (partition by t.cd, t.bai)
            order by t.cd, t.ngay desc, t.tao_luc desc) x
      where x.chac_sai >= 2 or (x.tong >= 3 and x.dung * 3 <= x.tong)), '{}'::jsonb),
    'baiGoc', coalesce((select jsonb_agg(jsonb_build_object('id', left(g.bai::text, 8), 'loai', g.loai, 'ma', g.ma_bai, 'ten', noi_bo.ld_ten_gon(g.ten_bai), 'ngay', g.ngay,
          'luc', to_char(g.tao_luc at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'), 'cau', g.ds) order by g.tao_luc desc)
      from (select c.bai, c.loai, c.ma_bai, c.ten_bai, c.ngay, c.tao_luc,
                   jsonb_agg(jsonb_build_array(c.ma_cau, c.so, c.dung, c.cd, c.kn, c.mon) order by c.mon, c.so nulls last, c.ma_cau) ds
            from cau c group by 1, 2, 3, 4, 5, 6) g), '[]'::jsonb),
    'soLoi', coalesce((select jsonb_agg(z.o order by z.luc desc) from (
      select s.chep_luc luc, jsonb_build_object(
          'id', l.ma_de || '.' || s.ma_cau,
          'de_ma', l.ma_de,
          'cd', v->>'chuDe',
          'nguon', noi_bo.ld_ten_gon(d.tieu_de) || coalesce(' · Câu ' || q.so, ''),
          'ngay', (l.nop at time zone 'Asia/Ho_Chi_Minh')::date,
          'de', coalesce(q.m->>'cau', ''),
          'loai', v->>'loai',
          'pa', coalesce(q.m->'luaChon', '[]'::jsonb),
          'ban', l.tra_loi->s.ma_cau,
          'dung', case when v->>'loai' = 'chon' then v->'dung' else to_jsonb(noi_bo.ld_mang(coalesce(v->'dapAn', v->'chapNhan'))->>0) end,
          'ly', s.ly_do,
          'chac', (select cl.chac = 'chac' from public.ld_cau_lam cl where cl.luot_thi_id = l.id and cl.ma_cau = s.ma_cau),
          'goiMo', coalesce(v->>'goiMo', ''), 'giai', coalesce(v->>'giaiThich', ''),
          'tt', coalesce((select case when (x.dung_sai->>s.ma_cau)::boolean then 'dung' else 'van-sai' end
                          from public.luot_thi x where x.hoc_sinh_id = hs.id and x.ma_de = l.ma_de and x.lan > l.lan
                            and x.nop is not null and x.dung_sai ? s.ma_cau order by x.lan desc limit 1), 'chua')) o
      from public.ld_so_loi s
      join public.luot_thi l on l.id = s.luot_thi_id and l.hoc_sinh_id = hs.id
      join public.de_thi d on d.ma = l.ma_de
      join public.dap_an_de a on a.ma_de = l.ma_de
      cross join lateral (select a.noi_dung->'cau'->s.ma_cau v) vv
      left join lateral (select m, so from (select m, row_number() over (order by i, j) so
                           from jsonb_array_elements(d.noi_dung->'phan') with ordinality p(ph, i),
                                jsonb_array_elements(ph->'muc') with ordinality u(m, j)
                           where a.noi_dung->'cau' ? (m->>'id')) n where n.m->>'id' = s.ma_cau) q on true
      where s.chep_luc is not null and noi_bo.ld_t3_mo_soi(hs.id, l.ma_de)) z), '[]'::jsonb)
  ));
end $$;

revoke execute on function public.ld_ho_so(text) from public;
grant execute on function public.ld_ho_so(text) to anon, authenticated;
