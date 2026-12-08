-- Hồ sơ học tập bản 2 và "Hành trình của An" đọc số thật của từng bạn (cô Trang duyệt bản mẫu 08/12/2026).
-- Trang: tramtuduy.org/hoc-sinh/ho-so/ và /hoc-sinh/ho-so/hanh-trinh/ (?ma=<mã luyende>, máy nhớ mã sau lần đầu).
--
-- public.ld_ho_so(p_ma) trả một gói cho cả hai trang:
--   ten, tuan (tuần học hiện tại, 0 = trước 14/12), bac {chủ đề: 1–4}, truoc [bậc 0..4 cách đây 7 ngày],
--   baiTuan (bài lần 1 trong 7 ngày qua), kyNang {KN: [đúng, số câu]}, cdBai {chủ đề: [[bài, ngày, đúng, số câu]]},
--   nghen {chủ đề: {loai, dung, tong, bai, ngay}}, soLoi [câu đã chép vào sổ lỗi, kèm đề, đáp án, lời giải].
-- Chỉ đọc bài lần 1 (cau_tra_loi): Tầng 3, Mốc, thực chiến, đề đầu vào. "Đề mẫu để thử máy" (loai de) không tính.
--
-- Chỗ cần gỡ (điểm nghẽn), xét ở bài gần nhất có chủ đề ấy:
--   'cs' chắc mà sai: sai từ 2 câu trở lên mà đã chọn "Chắc";
--   'kt' hổng kiến thức: có từ 3 câu, đúng không quá 1/3 số câu.
--   Bài sau làm tốt hơn thì chỗ ấy tự gỡ.
-- Sổ lỗi chỉ hiện đáp án, lời giải khi đề đã mở Soi lại cho bạn (chờ cả lớp như trang Tầng 3).

-- Tên bài gọn: "Toán tuần 3, phiếu 1" (bỏ tiền tố đề thử và phần tên chủ đề sau "Tầng 3:").
create or replace function noi_bo.ld_ten_gon(t text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(coalesce(t, ''), '^Tầng 3 THỬ \(kiểm định\): ', ''), ', Tầng 3:.*$', '')
$$;

create or replace function public.ld_ho_so(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; t7 timestamptz := now() - interval '7 days';
  loai_tinh text[] := array['tang3','moc','thuc_chien','dau_vao'];
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return jsonb_build_object(
    'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'tuan', case when nay < noi_bo.ld_tuan_1() then 0 else (nay - noi_bo.ld_tuan_1()) / 7 + 1 end,
    'bac', coalesce((select jsonb_object_agg(b.ma_chu_de, b.bac) from public.ld_bac_chu_de b where b.hoc_sinh_id = hs.id), '{}'::jsonb),
    'truoc', (select jsonb_build_array(0,
        count(*) filter (where k = 1), count(*) filter (where k = 2), count(*) filter (where k = 3), count(*) filter (where k = 4))
      from (select case when b.van_dung_cao_luc <= t7 then 4 when b.van_dung_luc <= t7 then 3 when b.hieu_luc <= t7 then 2
                        when b.nho_luc <= t7 then 1 else 0 end k
            from public.ld_bac_chu_de b where b.hoc_sinh_id = hs.id) x),
    'baiTuan', coalesce((select jsonb_agg(jsonb_build_object('mon', x.mon, 'ten', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay, 'dung', x.dung, 'tong', x.tong) order by x.ngay, x.tao_luc)
      from (select b.ten_bai, b.ngay, b.tao_luc, min(c.nhom_mon) mon, count(*) filter (where c.dung) dung, count(c.*) tong
            from public.bai_lam b join public.cau_tra_loi c on c.bai_lam_id = b.id
            where b.hoc_sinh_id = hs.id and b.loai = 'tang3' and b.ngay > nay - 7
            group by b.id) x), '[]'::jsonb),
    'kyNang', coalesce((select jsonb_object_agg(x.kn, jsonb_build_array(x.dung, x.tong))
      from (select c.ma_ky_nang kn, count(*) filter (where c.dung) dung, count(*) tong
            from public.cau_tra_loi c join public.bai_lam b on b.id = c.bai_lam_id
            where b.hoc_sinh_id = hs.id and b.loai = any(loai_tinh) and c.ma_ky_nang is not null group by 1) x), '{}'::jsonb),
    'cdBai', coalesce((select jsonb_object_agg(y.cd, y.ds) from (
        select x.cd, jsonb_agg(jsonb_build_array(noi_bo.ld_ten_gon(x.ten_bai), x.ngay, x.dung, x.tong) order by x.ngay, x.tao_luc) ds
        from (select c.ma_chu_de cd, b.ten_bai, b.ngay, b.tao_luc, count(*) filter (where c.dung) dung, count(*) tong
              from public.cau_tra_loi c join public.bai_lam b on b.id = c.bai_lam_id
              where b.hoc_sinh_id = hs.id and b.loai = any(loai_tinh) and c.ma_chu_de is not null
              group by c.ma_chu_de, b.id) x group by x.cd) y), '{}'::jsonb),
    'nghen', coalesce((select jsonb_object_agg(x.cd, jsonb_build_object('loai', case when x.chac_sai >= 2 then 'cs' else 'kt' end,
                         'dung', x.dung, 'tong', x.tong, 'bai', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay))
      from (select distinct on (c.ma_chu_de) c.ma_chu_de cd, b.ten_bai, b.ngay,
                   count(*) filter (where c.dung) over w dung, count(*) over w tong,
                   count(*) filter (where not c.dung and c.chac = 'chac') over w chac_sai
            from public.cau_tra_loi c join public.bai_lam b on b.id = c.bai_lam_id
            where b.hoc_sinh_id = hs.id and b.loai = any(loai_tinh) and c.ma_chu_de is not null
            window w as (partition by c.ma_chu_de, b.id)
            order by c.ma_chu_de, b.ngay desc, b.tao_luc desc) x
      where x.chac_sai >= 2 or (x.tong >= 3 and x.dung * 3 <= x.tong)), '{}'::jsonb),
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
  );
end $$;

revoke execute on function noi_bo.ld_ten_gon(text) from public;
revoke execute on function public.ld_ho_so(text) from public;
grant execute on function public.ld_ho_so(text) to anon, authenticated;
