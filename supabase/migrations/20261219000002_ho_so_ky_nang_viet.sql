-- Hồ sơ đọc Sổ kỹ năng viết (G9, QĐ-095; cô Trang duyệt 13/12/2026). Thay hàm public.ld_ho_so, lấy bản 20261218120001 làm gốc,
-- và thêm hàm public.kv_kip_gio (cuối tệp) cho trang cô, ba mẹ đã đăng nhập.
-- Ở ld_ho_so, mọi khoá cũ giữ nguyên tên, kiểu và cách tính; chỉ thêm hai khoá mới. Chạy sau 20261219000001_ky_nang_viet.sql.
--
-- Chỉ tính bài cô Trang đã duyệt (bai_lam.duyet_luc). Mỗi bài lấy lần chốt: dòng doc_lai (cô Nguyên đọc lại) nếu có, không thì dòng cham.
-- baiViet   nop   số bài có câu đoạn văn đã nộp (luot_thi.nop; câu đoạn văn: như noi_bo.kv_cau_viet)
--           cham  số bài cô đã chấm và cô Trang đã duyệt
--           bai   mỗi bài đã duyệt, mới trước: {id, ma, ten, ngay, kieu, lacDe, danY, tuSoat, kipGio (nộp không muộn),
--                 diem, toi (12), phan: [[phần, điểm, điểm tối đa]] năm phần lấy từ cham_tay đổi về thang 12, tròn 0,5,
--                 tot, tiep (câu nhận xét bản "bạn"), totCon, tiepCon (bản "con": câu trong kho nếu cô chọn từ kho; câu cô tự gõ thì đổi
--                 chữ "bạn" xưng hô thành "con", trừ "bạn bè" và "bạn" đứng trước tên riêng như "bạn Lan")}
-- kyNangViet vung số kỹ năng Đã vững, tong 12,
--           kn    [{ma, ten, nhom, muc: [mức ba bài gần nhất, cũ trước], tt}] theo thứ tự kỹ năng;
--                 mức 0 Chưa thấy · 1 Đang tập · 2 Đã vững; tt = 'vung' khi hai bài gần nhất đều 2, 'chua' khi bài gần nhất 0, còn lại 'tap'.
-- Hai khối không gọi hàm noi_bo nào, để công cụ cong-cu/ho-so/doi-chieu.mjs --ban-moi chạy thử được bằng vai chỉ đọc
-- (công cụ cũng tự tính lại hai khối từ viet_bai, viet_muc, cham_tay, luot_thi rồi so).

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
  ),
  vb as (         -- bài viết cô Trang đã duyệt, mỗi bài một dòng chốt (doc_lai nếu có, không thì cham)
    select b.id bai, b.ma_bai, b.ten_bai, b.ngay, b.tao_luc, v.lan, v.ma_cau, v.kieu, v.lac_de, v.dan_y, v.tu_soat,
           v.nhan_xet_tot, v.nhan_xet_tiep, v.tot_ma, v.tiep_ma,
           (select l.nop_muon from public.luot_thi l where l.bai_lam_id = b.id order by l.nop desc nulls last limit 1) nop_muon
    from public.bai_lam b
    cross join lateral (select * from public.viet_bai x where x.bai_lam_id = b.id order by (x.lan = 'doc_lai') desc limit 1) v
    where b.hoc_sinh_id = hs.id and b.duyet_luc is not null
  ),
  vp as (         -- năm phần điểm của bài đã duyệt, đổi về thang 12 (cham_tay ghi theo điểm tối đa của câu trong đề)
    select p.bai, p.tieu_chi, p.tt,
           (round(coalesce(p.diem, 0) * 12 / nullif(p.toi_cau, 0) * 2) / 2)::float8 d12,
           (round(coalesce(p.diem_toi_da, 0) * 12 / nullif(p.toi_cau, 0) * 2) / 2)::float8 t12
    from (select ct.bai_lam_id bai, ct.tieu_chi, ct.diem, ct.diem_toi_da,
                 sum(ct.diem_toi_da) over (partition by ct.bai_lam_id) toi_cau,
                 (select min(k.thu_tu) from public.viet_ky_nang k where k.ten_nhom = ct.tieu_chi) tt
          from public.cham_tay ct join vb on vb.bai = ct.bai_lam_id and vb.ma_cau = ct.ma_cau) p
  ),
  vk as (         -- mức từng kỹ năng ở ba bài gần nhất (r = 1 là bài mới nhất)
    select x.ma_kn, jsonb_agg(x.muc order by x.r desc) muc,
           max(x.muc) filter (where x.r = 1) m1, max(x.muc) filter (where x.r = 2) m2, max(x.kieu) filter (where x.r = 1) kieu
    from (select m.ma_kn, m.muc, vb.kieu,
                 row_number() over (partition by m.ma_kn order by vb.ngay desc, vb.tao_luc desc, vb.bai desc) r
          from vb join public.viet_muc m on m.bai_lam_id = vb.bai and m.lan = vb.lan) x
    where x.r <= 3 group by x.ma_kn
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
    'baiViet', jsonb_build_object(
      'nop', (select count(distinct l.bai_lam_id) from public.luot_thi l
              where l.hoc_sinh_id = hs.id and l.nop is not null and l.bai_lam_id is not null
                and exists (select 1 from public.dap_an_de d join public.de_thi t on t.ma = d.ma_de, jsonb_each(d.noi_dung->'cau') k
                            where d.ma_de = l.ma_de and k.value->>'loai' = 'tuluan'
                              and (t.loai = 'bai_viet' or coalesce(k.value->>'chuDe', '') ~ '^TV(2[1-9]|3[0-3])$'))),
      'cham', (select count(*) from vb),
      'bai', coalesce((select jsonb_agg(jsonb_build_object('id', left(v.bai::text, 8), 'ma', v.ma_bai, 'ten', noi_bo.ld_ten_gon(v.ten_bai), 'ngay', v.ngay,
          'kieu', v.kieu, 'lacDe', v.lac_de, 'danY', v.dan_y, 'tuSoat', v.tu_soat, 'kipGio', not coalesce(v.nop_muon, false),
          'diem', (select coalesce(sum(p.d12), 0) from vp p where p.bai = v.bai), 'toi', 12,
          'phan', coalesce((select jsonb_agg(jsonb_build_array(p.tieu_chi, p.d12, p.t12) order by p.tt, p.tieu_chi) from vp p where p.bai = v.bai), '[]'::jsonb),
          'tot', v.nhan_xet_tot, 'tiep', v.nhan_xet_tiep,
          'totCon', coalesce((select k.tot_con from public.viet_ky_nang k where k.ma = v.tot_ma and k.kieu in ('chung', v.kieu)),
                             nullif(regexp_replace(regexp_replace(coalesce(v.nhan_xet_tot, ''), 'bạn(?![a-zA-Z])(?! (bè|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]))', 'con', 'g'), 'Bạn(?![a-zA-Z])(?! (bè|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]))', 'Con', 'g'), '')),
          'tiepCon', coalesce((select k.tiep_con from public.viet_ky_nang k where k.ma = v.tiep_ma and k.kieu in ('chung', v.kieu)),
                              nullif(regexp_replace(regexp_replace(coalesce(v.nhan_xet_tiep, ''), 'bạn(?![a-zA-Z])(?! (bè|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]))', 'con', 'g'), 'Bạn(?![a-zA-Z])(?! (bè|[A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]))', 'Con', 'g'), '')))
        order by v.ngay desc, v.tao_luc desc, v.bai desc) from vb v), '[]'::jsonb)),
    'kyNangViet', jsonb_build_object(
      'vung', (select count(*) from vk where vk.m1 = 2 and vk.m2 = 2),
      'tong', 12,
      'kn', coalesce((select jsonb_agg(jsonb_build_object('ma', vk.ma_kn, 'ten', k.ten, 'nhom', k.ten_nhom, 'muc', vk.muc,
          'tt', case when vk.m1 = 2 and vk.m2 = 2 then 'vung' when vk.m1 = 0 then 'chua' else 'tap' end) order by k.thu_tu)
        from vk join public.viet_ky_nang k on k.ma = vk.ma_kn and k.kieu = case when k.ma in ('V3', 'V4', 'V5') then vk.kieu else 'chung' end), '[]'::jsonb)),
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

-- "Kịp giờ" cho trang cô và ba mẹ đã đăng nhập (HoSo.tsx đọc thẳng bảng, nhưng luot_thi không mở quyền đọc; điều phối 13/12:
-- không mở luot_thi). Hàm này chỉ trả một cờ cho mỗi bài viết đã duyệt của một bạn, và chỉ cho người xem được hồ sơ bạn ấy
-- (cùng luật với cham_tay, viet_muc: noi_bo.xem_duoc_hs). Không trả câu trả lời, giờ nộp hay thông tin nào khác của luot_thi.
-- kipGio = nộp không muộn (luot_thi.nop_muon không phải true), cùng luật với baiViet.bai[].kipGio của ld_ho_so.
create function public.kv_kip_gio(p_hs uuid) returns table (bai_lam_id uuid, kip_gio boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, not coalesce((select l.nop_muon from public.luot_thi l where l.bai_lam_id = b.id order by l.nop desc nulls last limit 1), false)
  from public.bai_lam b
  where b.hoc_sinh_id = p_hs and b.duyet_luc is not null and noi_bo.xem_duoc_hs(p_hs)
    and exists (select 1 from public.viet_bai v where v.bai_lam_id = b.id)
$$;
revoke execute on function public.kv_kip_gio(uuid) from public, anon;
grant execute on function public.kv_kip_gio(uuid) to authenticated;
