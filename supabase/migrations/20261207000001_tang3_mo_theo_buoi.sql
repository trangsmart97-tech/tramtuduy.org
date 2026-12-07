-- Tầng 3 mở theo giờ buổi học (cô Trang góp ý 07/12/2026: không mở đồng loạt 8 phiếu mỗi thứ Hai, gây áp lực).
-- CHƯA ÁP. Chỉ áp khi cô nói thẳng. Đi cùng trang "Bài của bạn" bản F (luyende index.html), trang đó vẫn chạy đúng khi chưa áp
-- (tự lấy giờ buổi học từ lich-khung-v2.js); áp rồi thì máy chủ mới thật sự chặn phiếu chưa tới giờ.
--
-- Luật (QĐ-016: Tầng 3 làm trọn trong giờ học; KHUNG CHƯƠNG TRÌNH 18 TUẦN v2):
--   1. Mỗi phiếu Tầng 3 mở từ đầu buổi học của phiếu đó (de_thi.lop_mo), để mở tới hết khoá để làm lại.
--      Phiếu chưa có lop_mo thì vẫn mở theo tuần như cũ (ld_mo_tuan, 00:00 thứ Hai).
--   2. Tuần vẫn hiện trên "Bài của bạn" từ thứ Hai (để bạn thấy thực đơn), nhưng phiếu chưa tới giờ chỉ là ô khoá có ngày giờ.
--   3. Học sinh mẫu và THU-CO vẫn xem trước được mọi phiếu (ld_xem_truoc).
--   4. ld_danh_sach trả thêm moPhieu, lopDong cho từng phiếu; gộp năm truy vấn con mỗi phiếu thành một lần đọc luot_thi
--      (nhẹ hơn khi 100–200 bạn mở trang cùng lúc đầu buổi học).
-- Bản trước: ld_dat_gio_tang3 ở 20261206000001; ld_t3_bat_dau ở 20261206000001; ld_danh_sach ở 20261205000002.

-- ===== 1. Giờ mở của phiếu = đầu buổi học =====
create or replace function noi_bo.ld_dat_gio_tang3() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.loai = 'tang3' and new.tuan is not null and new.tuan >= 1 then
    -- dang_de.mjs ghi giờ buổi học vào mo, dong: giữ lại vào lop_mo, lop_dong (như bản 06/12).
    if new.dong is distinct from timestamptz '2027-07-31 23:59:00+07' and new.dong < timestamptz '2027-07-31 23:59:00+07'
       and new.mo is distinct from noi_bo.ld_mo_tuan(new.tuan) and new.mo is distinct from new.lop_mo then
      new.lop_mo := new.mo; new.lop_dong := new.dong;
    end if;
    new.mo := coalesce(new.lop_mo, noi_bo.ld_mo_tuan(new.tuan));
    new.dong := timestamptz '2027-07-31 23:59:00+07';
  end if;
  return new;
end $$;
update public.de_thi set tuan = tuan where loai = 'tang3' and tuan is not null;

-- ===== 2. Vào làm: phiếu chưa tới giờ thì báo đúng giờ buổi học =====
create or replace function public.ld_t3_bat_dau(p_ma text, p_de text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; de public.de_thi; kq jsonb; l public.luot_thi;
  thu text[] := array['Chủ nhật','thứ Hai','thứ Ba','thứ Tư','thứ Năm','thứ Sáu','thứ Bảy'];
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  de := noi_bo.ld_t3_de(p_de);
  if now() < de.mo and not noi_bo.ld_xem_truoc(hs) then
    raise exception 'Phiếu này mở lúc % % %, đầu buổi học. Bạn làm cùng cả lớp nhé.',
      to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI'),
      thu[extract(dow from de.mo at time zone 'Asia/Ho_Chi_Minh')::int + 1],
      to_char(de.mo at time zone 'Asia/Ho_Chi_Minh', 'DD/MM');
  end if;
  if not exists (select 1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is null)
     and exists (select 1 from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de and nop is not null)
     and not noi_bo.ld_t3_mo_soi(hs.id, p_de) then
    raise exception 'Cả lớp chưa nộp xong. Soi lại mở rồi bạn mới làm lại được nhé.';
  end if;
  kq := public.ld_bat_dau(p_ma, p_de, null);
  select * into l from public.luot_thi where hoc_sinh_id = hs.id and ma_de = p_de order by lan desc limit 1;
  return kq || jsonb_build_object('cau', noi_bo.ld_t3_cau_cua(l.id),
    'het', noi_bo.ld_ms(l.bat_dau + make_interval(secs => 60 * (select coalesce(sum((p->>'phut')::numeric), 0)
                                                                    from jsonb_array_elements(de.noi_dung->'phan') p)::double precision)));
end $$;

-- ===== 3. Danh sách: giờ mở từng phiếu + một lần đọc luot_thi cho mỗi phiếu =====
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
              'moPhieu', noi_bo.ld_ms(d.mo), 'lopDong', noi_bo.ld_ms(d.lop_dong), 'daMoPhieu', xt or nay >= d.mo,
              'soLan', coalesce(k.so_lan, 0), 'dangLam', coalesce(k.dang, false),
              'lanDau', k.lan_dau, 'totNhat', k.tot_nhat, 'toiDa', k.toi_da)
            order by d.mo, array_position(array['toan','tieng-anh','tieng-viet','khoa-hoc','lich-su','dia-ly'],
                                    substring(d.ma from '^tang3-tuan-[0-9]+-(.+)-[0-9]+$')), d.ma) phieu
            from public.de_thi d
            left join lateral (
              select count(*) filter (where l.nop is not null) so_lan,
                     bool_or(l.nop is null) dang,
                     (array_agg(l.diem order by l.lan) filter (where l.nop is not null))[1] lan_dau,
                     max(l.diem) filter (where l.nop is not null) tot_nhat,
                     (array_agg(l.diem_toi_da order by l.lan desc) filter (where l.nop is not null))[1] toi_da
              from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma) k on true
            where d.loai = 'tang3' and d.tuan is not null
              and (xt or nay >= noi_bo.ld_mo_tuan(d.tuan) or noi_bo.ld_mo_tuan(d.tuan) < nay + interval '35 days')
            group by d.tuan) t), '[]'::jsonb),
    -- Đề thi có giờ (đầu vào, Mốc, Thực chiến) chưa đóng quá 2 ngày; bài tự kiểm, bài viết đang mở. (Giữ như 20261205000002.)
    'deThi', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'loai', d.loai, 'tuan', d.tuan,
        'mo', noi_bo.ld_ms(d.mo), 'dong', noi_bo.ld_ms(d.dong), 'batDauMuonNhat', noi_bo.ld_ms(noi_bo.ld_bat_dau_muon_nhat(d.noi_dung)), 'tuLam', d.noi_dung ? 'thayCho',
        'daNop', exists (select 1 from public.luot_thi l where l.hoc_sinh_id = hs.id and l.ma_de = d.ma and l.nop is not null)) order by d.mo)
      from public.de_thi d
      where (d.loai in ('dau_vao','moc','thuc_chien') and d.dong > nay - interval '2 days' and d.ma not like '%-thu-co' and d.ma not like '%-mau'
              and (not d.noi_dung ? 'thayCho' or (nay >= d.mo and not noi_bo.ld_da_thi_de_goc(hs.id, d))))
         or (d.loai in ('tu_kiem','bai_viet') and d.mo <= nay + interval '7 days' and d.dong > nay)), '[]'::jsonb));
end $$;

revoke execute on function noi_bo.ld_dat_gio_tang3() from public, anon, authenticated;
revoke execute on function public.ld_danh_sach(text), public.ld_t3_bat_dau(text, text) from public;
grant execute on function public.ld_danh_sach(text), public.ld_t3_bat_dau(text, text) to anon, authenticated;
