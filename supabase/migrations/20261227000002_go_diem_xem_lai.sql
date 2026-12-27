-- Gỡ điểm, đợt 1: màn Soi lại biết mỗi câu thuộc điểm kiến thức nào (cô Trang duyệt mẫu 27/12/2026, QĐ-119).
-- Chỉ thay hàm ld_t3_ket_qua: khối chiTiet có thêm 'diemKT' (mảng mã điểm, trống thì []). Phần còn lại chép nguyên
-- từ 20261206000001. Không đổi bảng, không đổi cách tính điểm. chiTiet vẫn chỉ trả khi đã được mở Soi lại.
create or replace function public.ld_t3_ket_qua(p_ma text, p_de text, p_lan int default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; l public.luot_thi; l1 public.luot_thi; da jsonb; kq jsonb; lop jsonb; ma_cd text[]; ma_kn text[];
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  de := noi_bo.ld_t3_de(p_de);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null
    and (p_lan is null or lan = p_lan) order by lan desc limit 1;
  if not found then raise exception 'Bạn chưa nộp bài.'; end if;
  select * into l1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and lan = 1;
  lop := noi_bo.ld_t3_lop(hs.id, p_de);
  if not (lop->>'moSoi')::boolean then
    return jsonb_build_object('daNop', true, 'moSoi', false, 'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop), 'tuNop', l.tu_nop, 'lop', lop);
  end if;
  select noi_dung into da from public.dap_an_de where ma_de = p_de;
  kq := noi_bo.ld_cham(da, l.tra_loi);
  select array_agg(distinct v->>'chuDe'), array_agg(distinct v->>'kyNang') into ma_cd, ma_kn from jsonb_each(da->'cau') t(k, v);
  return jsonb_build_object('daNop', true, 'moSoi', true, 'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten),
    'lan', l.lan, 'luc', noi_bo.ld_ms(l.nop), 'tuNop', l.tu_nop, 'lop', lop,
    'diem', kq->'diemMay', 'toiDa', (kq->>'toiDaMay')::numeric + (kq->>'toiDaCoCham')::numeric,
    -- Đề kèm bài đọc (bạn vừa đọc khi làm); khối đánh dấu anSauThi thì bỏ.
    'de', jsonb_set(de.noi_dung, '{phan}', coalesce((select jsonb_agg(jsonb_set(ph, '{muc}', coalesce((select jsonb_agg(m order by j)
              from jsonb_array_elements(ph->'muc') with ordinality u(m, j) where not coalesce((m->>'anSauThi')::boolean, false)), '[]'::jsonb)) order by i)
            from jsonb_array_elements(de.noi_dung->'phan') with ordinality t(ph, i)), '[]'::jsonb)),
    -- Câu viết chưa khớp câu mẫu thì cô chấm (choCham): không tính đúng, không hỏi lý do sai.
    'chiTiet', (select coalesce(jsonb_object_agg(t.k, jsonb_build_object('dung', coalesce((kq->'chiTiet'->t.k->>'dung')::boolean, false),
                  'choCham', coalesce((kq->'chiTiet'->t.k->>'choCham')::boolean, false),
                  'dapAn', case when t.v->>'loai' = 'chon' then t.v->'dung' else noi_bo.ld_mang(coalesce(t.v->'dapAn', t.v->'chapNhan')) end,
                  'goiMo', coalesce(t.v->>'goiMo', ''), 'giaiThich', coalesce(t.v->>'giaiThich', ''), 'meo', coalesce(t.v->>'meo', ''),
                  'chuDe', t.v->>'chuDe', 'kyNang', t.v->>'kyNang', 'bloom', t.v->>'bloom',
        'diemKT', coalesce(to_jsonb(noi_bo.ld_mang_kt(t.v->'diemKT')), '[]'::jsonb))), '{}'::jsonb)
                from jsonb_each(da->'cau') t(k, v)),
    'cau', noi_bo.ld_t3_cau_cua(l.id),
    'soLoi', coalesce((select jsonb_object_agg(s.ma_cau, jsonb_build_object('lyDo', s.ly_do, 'daChep', s.chep_luc is not null))
                       from public.ld_so_loi s where s.luot_thi_id = l.id), '{}'::jsonb),
    'chuDe', coalesce((select jsonb_object_agg(c.ma, jsonb_build_object('ten', c.ten_tre, 'bac', coalesce(b.bac, 0),
                         'vuaLenHieu', b.hieu_luc is not null and l1.nop is not null and b.hieu_luc >= l1.nop - interval '1 minute')
                       ) from public.chu_de c left join public.ld_bac_chu_de b on b.ma_chu_de = c.ma and b.hoc_sinh_id = hs.id
                       where c.ma = any(ma_cd)), '{}'::jsonb),
    'kyNang', coalesce((select jsonb_object_agg(k.ma, k.ten) from public.ky_nang k where k.ma = any(ma_kn)), '{}'::jsonb),
    'cacLan', coalesce((select jsonb_agg(jsonb_build_object('lan', x.lan, 'luc', noi_bo.ld_ms(x.nop), 'diem', x.diem, 'toiDa', x.diem_toi_da,
                          'dung', (select count(*) from jsonb_each(coalesce(x.dung_sai, '{}')) e where e.value = 'true'::jsonb),
                          'tong', (select count(*) from jsonb_each(coalesce(x.dung_sai, '{}')))) order by x.lan)
                        from public.luot_thi x where x.hoc_sinh_id = hs.id and x.ma_de = p_de and x.nop is not null), '[]'::jsonb));
end $$;

revoke all on function public.ld_t3_ket_qua(text, text, int) from public;
grant execute on function public.ld_t3_ket_qua(text, text, int) to anon, authenticated;
