-- Cốt lõi lên hồ sơ (G2, QĐ-102; cô Trang duyệt Cốt lõi Q1–Q4 "đều Có", QĐ-103, tối 13/12/2026) và một cách tính đề chặng 2 (G6, QĐ-092).
-- CHƯA ÁP: cô Trang chạy một lệnh sau khi Review mã 2 soát. Chạy sau 20261219000002_ho_so_ky_nang_viet.sql. Chạy lại vẫn an toàn.
-- Không đổi bảng, không đổi ràng buộc, không đụng ld_bat_dau/ld_vao/ld_nop/ld_ket_qua (phần làm lại Cốt lõi là của phiên S3).
--
-- Bài Cốt lõi = bài loại tu_kiem có mã đúng dạng cot-loi-tuan-<n>-<môn>, môn ∈ toan, tieng-anh, tieng-viet, khoa-hoc, ls-dl.
-- Ba bài tự kiểm cũ (cot-loi-tuan-1..3, không có môn) KHÔNG được tính.
-- Lần đầu là số đo: cau_tra_loi chỉ ghi lần đầu (như Tầng 3), nên xét bậc, chủ đề, kỹ năng, chỗ cần gỡ chỉ dùng lần đầu.
-- Lần mới nhất cho thấy tiến bộ: bai_lam.cac_lan[-1].dungSai (khi so_lan > 1). Không hiện điểm cao nhất (Q2).
--
-- 1. noi_bo.cl_khoi(hs): khối "cotLoi" cho hồ sơ (dùng chung cho trang mã và trang cô, một cách tính):
--    bai  mỗi bài Cốt lõi, theo tuần rồi môn (Toán, Tiếng Việt, Tiếng Anh, Khoa học, Lịch sử và Địa lý):
--         {id (8 ký tự), ma, tuan, mon (đuôi mã), ngay, soLan, dung, tong (lần đầu, mọi câu đã có đúng/sai),
--          on: [đúng, số câu] câu ôn cách quãng lần đầu (loaiCau = 'on' trong đáp án),
--          moi: {dung, tong, luc} lần mới nhất khi đã làm lại, không thì null,
--          cacLan: [{lan, luc, dung, tong}] mọi lần làm theo bai_lam.cac_lan (dòng "các lần làm"; không có điểm cao nhất),
--          the: [{cd, dung, tong, muc, daGo}] mỗi mã (chủ đề) của tuần, chỉ câu không phải câu ôn}
--         muc theo lần đầu: đúng hết = 'vung' (3 trên 3 Vững), đúng từ hai phần ba = 'gan' (2 trên 3 Gần vững), còn lại 'go' (0–1 trên 3 Chỗ cần gỡ).
--         daGo: thẻ chưa Vững mà ở lần mới nhất (đã làm lại) đúng mọi câu của mã ấy → "Đã gỡ".
--    vung, gan, go, daGo: số thẻ mỗi loại trên mọi bài.
--    Đúng/sai lấy cột cau_tra_loi.dung (Cốt lõi chỉ có câu chọn và điền ngắn, máy chấm). Không gọi hàm noi_bo nào,
--    để công cụ đối chiếu --ban-moi chạy thử được bằng vai chỉ đọc.
-- 2. public.ld_ho_so: thêm khoá cotLoi; bài Cốt lõi vào bài gốc, kỹ năng, từng chủ đề, chủ đề đã học, chỗ cần gỡ (lần đầu).
--    Mọi khoá cũ giữ tên, kiểu, cách tính; bạn chưa có bài Cốt lõi thì mọi khoá cũ y như bản 20261219000002.
-- 3. public.cl_ho_so(p_hs): khối cotLoi cho trang cô và ba mẹ đã đăng nhập (HoSo.tsx không đọc được dap_an_de),
--    chỉ cho người xem được hồ sơ bạn ấy (noi_bo.xem_duoc_hs), như kv_kip_gio.
-- 4. noi_bo.ld_xet_bac: xét thêm bài Cốt lõi. Luật "quá nửa lên bậc Hiểu" giữ riêng cho Tầng 3. Câu Cốt lõi (kể cả câu ôn) nâng lên
--    Vận dụng khi câu gắn bloom "Vận dụng", đúng ở lần đầu, chủ đề đang ở bậc Hiểu và cách ngày Nhớ ít nhất 7 ngày.
--    Cốt lõi không nâng bậc Vận dụng cao (chỉ Mốc và ôn 3–6 tuần của Tầng 3 như cũ). Lần làm lại không nâng bậc (trigger chỉ xét lần 1).
-- 5. G6, đề chặng 2: một cách tính cho hai trang. Đề chặng 2 đăng loại thuc_chien (dang_de.mjs --loai thuc_chien; tiêu đề không dùng chữ
--    "Thực chiến", QĐ-092), tính như Mốc: xét bậc, kỹ năng, chủ đề, chỗ cần gỡ (ld_ho_so, đã có), điểm từng môn sau giờ đóng (ld_moc, đã có).
--    Trang cô (HoSo.tsx) thôi bỏ loại này cho học sinh thật. Migration này không đổi gì thêm cho G6.

create or replace function noi_bo.cl_khoi(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $cl$
  with clb as (   -- mỗi bài Cốt lõi của bạn
    select b.id bai, b.ma_bai, b.ngay, b.tao_luc, coalesce(b.so_lan, 1) so_lan,
           case when jsonb_typeof(b.cac_lan) = 'array' then b.cac_lan else '[]'::jsonb end cac_lan,
           (regexp_match(b.ma_bai, '^cot-loi-tuan-([0-9]+)-'))[1]::int tuan,
           (regexp_match(b.ma_bai, '^cot-loi-tuan-[0-9]+-(.+)$'))[1] mon,
           case when coalesce(b.so_lan, 1) > 1 and jsonb_typeof(b.cac_lan) = 'array' then b.cac_lan->-1 end lan_moi
    from public.bai_lam b
    where b.hoc_sinh_id = p_hs and b.loai = 'tu_kiem' and b.ma_bai ~ '^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$'
  ), clc as (     -- từng câu lần đầu, kèm đúng/sai ở lần mới nhất
    select x.bai, c.ma_cau, c.ma_chu_de cd, c.dung,
           coalesce(d.noi_dung->'cau'->c.ma_cau->>'loaiCau', 'moi') = 'on' la_on,
           case when x.lan_moi->'dungSai'->>c.ma_cau in ('true', 'false') then (x.lan_moi->'dungSai'->>c.ma_cau)::boolean end dung_moi
    from clb x join public.cau_tra_loi c on c.bai_lam_id = x.bai
    left join public.dap_an_de d on d.ma_de = x.ma_bai
    where c.dung is not null
  ), clt as (     -- thẻ cho từng mã (chủ đề) của tuần, theo lần đầu
    select y.bai, y.cd, y.dung, y.tong,
           case when y.dung = y.tong then 'vung' when 3 * y.dung >= 2 * y.tong then 'gan' else 'go' end muc,
           y.dung < y.tong and y.moi_het da_go
    from (select bai, cd, count(*) filter (where dung) dung, count(*) tong,
                 bool_and(coalesce(dung_moi, false)) moi_het
          from clc where not la_on and cd is not null group by bai, cd) y
  )
  select jsonb_build_object(
    'vung', (select count(*) from clt where muc = 'vung'),
    'gan', (select count(*) from clt where muc = 'gan'),
    'go', (select count(*) from clt where muc = 'go'),
    'daGo', (select count(*) from clt where da_go),
    'bai', coalesce((select jsonb_agg(jsonb_build_object(
        'id', left(x.bai::text, 8), 'ma', x.ma_bai, 'tuan', x.tuan, 'mon', x.mon, 'ngay', x.ngay, 'soLan', x.so_lan,
        'dung', (select count(*) filter (where c.dung) from clc c where c.bai = x.bai),
        'tong', (select count(*) from clc c where c.bai = x.bai),
        'on', (select jsonb_build_array(count(*) filter (where c.dung), count(*)) from clc c where c.bai = x.bai and c.la_on),
        'moi', case when x.lan_moi is not null then (
            select jsonb_build_object('dung', count(*) filter (where e.value = 'true'::jsonb),
                                      'tong', count(*) filter (where jsonb_typeof(e.value) = 'boolean'), 'luc', x.lan_moi->'luc')
            from jsonb_each(coalesce(x.lan_moi->'dungSai', '{}'::jsonb)) e) end,
        'cacLan', coalesce((select jsonb_agg(jsonb_build_object('lan', l.v->'lan', 'luc', l.v->'luc',
            'dung', (select count(*) from jsonb_each(coalesce(l.v->'dungSai', '{}'::jsonb)) e where e.value = 'true'::jsonb),
            'tong', (select count(*) from jsonb_each(coalesce(l.v->'dungSai', '{}'::jsonb)) e where jsonb_typeof(e.value) = 'boolean')) order by l.o)
          from jsonb_array_elements(x.cac_lan) with ordinality l(v, o)), '[]'::jsonb),
        'the', coalesce((select jsonb_agg(jsonb_build_object('cd', t.cd, 'dung', t.dung, 'tong', t.tong, 'muc', t.muc, 'daGo', t.da_go) order by t.cd)
                         from clt t where t.bai = x.bai), '[]'::jsonb))
      order by x.tuan, array_position(array['toan','tieng-viet','tieng-anh','khoa-hoc','ls-dl'], x.mon), x.tao_luc) from clb x), '[]'::jsonb))
$cl$;
revoke execute on function noi_bo.cl_khoi(uuid) from public, anon, authenticated;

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
    where b.hoc_sinh_id = hs.id and (b.loai = any(loai_tinh || array['nghe']) or (b.loai = 'tu_kiem' and b.ma_bai ~ '^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$'))
  ), tinh as (select * from cau where (loai = any(loai_tinh) or loai = 'tu_kiem') and dung is not null),
  hoc as (        -- chủ đề đã học: có câu trong một bài học thật đã nộp (không tính Đề đầu vào)
    select distinct cd from cau where loai in ('tang3','moc','thuc_chien','tu_kiem') and cd is not null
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
    'cotLoi', noi_bo.cl_khoi(hs.id),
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

-- Khối Cốt lõi cho trang cô và ba mẹ đã đăng nhập (HoSo.tsx), cùng cách tính với ld_ho_so.cotLoi.
create or replace function public.cl_ho_so(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when noi_bo.xem_duoc_hs(p_hs) then noi_bo.cl_khoi(p_hs) end
$$;
revoke execute on function public.cl_ho_so(uuid) from public, anon;
grant execute on function public.cl_ho_so(uuid) to authenticated;

-- Xét bậc: thêm bài Cốt lõi (bản gốc 20261218120002_xet_bac_chi_bai_hoc, chỉ thêm biến cot và hai điều kiện).
create or replace function noi_bo.ld_xet_bac(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare b public.bai_lam; r record; qua_nua boolean; cd public.ld_bac_chu_de; nay timestamptz := now(); so_ngay int; cot boolean;
begin
  select * into b from public.bai_lam where id = p_bai;
  if not found then return; end if;
  cot := b.loai = 'tu_kiem' and coalesce(b.ma_bai, '') ~ '^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$';
  if b.loai not in ('tang3', 'moc', 'thuc_chien') and not cot then return; end if;
  select 2 * count(*) filter (where q.dung) > count(*) into qua_nua
  from noi_bo.ld_cau_sau_cham(p_bai) q where q.dung is not null;
  for r in select c.ma_chu_de,
      bool_or(q.dung and c.bloom = 'Vận dụng') vd,
      bool_or(q.dung and c.bloom in ('Phân tích','Đánh giá','Sáng tạo') and c.chac = 'chac') vdc
    from public.cau_tra_loi c join noi_bo.ld_cau_sau_cham(p_bai) q on q.ma_cau = c.ma_cau
    where c.bai_lam_id = p_bai and c.ma_chu_de is not null group by c.ma_chu_de
  loop
    insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac, nho_luc) values (b.hoc_sinh_id, r.ma_chu_de, 1, nay)
    on conflict do nothing;
    select * into cd from public.ld_bac_chu_de where hoc_sinh_id = b.hoc_sinh_id and ma_chu_de = r.ma_chu_de for update;
    so_ngay := b.ngay - (cd.nho_luc at time zone 'Asia/Ho_Chi_Minh')::date;
    if b.loai = 'tang3' and qua_nua and cd.bac < 2 then
      cd.bac := 2; cd.hieu_luc := nay;
    end if;
    if coalesce(r.vd, false) and cd.bac = 2 and so_ngay >= 7 then
      cd.bac := 3; cd.van_dung_luc := nay;
    end if;
    if coalesce(r.vdc, false) and cd.bac = 3 and not cot and (b.loai = 'moc' or so_ngay between 21 and 42) then
      cd.bac := 4; cd.van_dung_cao_luc := nay;
    end if;
    update public.ld_bac_chu_de set bac = cd.bac, hieu_luc = cd.hieu_luc, van_dung_luc = cd.van_dung_luc, van_dung_cao_luc = cd.van_dung_cao_luc
    where hoc_sinh_id = cd.hoc_sinh_id and ma_chu_de = cd.ma_chu_de;
  end loop;
end $$;
revoke execute on function noi_bo.ld_xet_bac(uuid) from public, anon, authenticated;

-- Bài Cốt lõi nộp trước khi áp lệnh này (nếu có): xét bậc một lần theo lần đầu. Bậc chỉ lên, chạy lại không đổi gì thêm.
do $$ declare x uuid; begin
  for x in select id from public.bai_lam where loai = 'tu_kiem'
             and ma_bai ~ '^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$' order by tao_luc loop
    perform noi_bo.ld_xet_bac(x);
  end loop;
end $$;

-- Kiểm sau khi áp (chỉ đọc):
--   select to_regprocedure('public.cl_ho_so(uuid)') is not null, to_regprocedure('noi_bo.cl_khoi(uuid)') is not null;  -- true, true
--   select public.ld_ho_so('<mã một bạn>') ? 'cotLoi';                                                                -- true
