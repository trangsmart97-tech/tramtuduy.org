-- Kết quả 5 Mốc và thi thử vào thẳng hồ sơ học tập (cô Trang duyệt 09/12/2026, thử học sinh đề xuất 6).
-- Đề đầu vào là điểm xuất phát (public.ld_dau_vao, 20261214000003); mỗi Mốc, mỗi đề thi thử so với chính bạn.
-- Hành trình xuyên Việt và bản "Ba mẹ xem" đọc cùng gói này. Không đổi ld_ho_so.
--
-- public.ld_moc(p_ma) → mảng, cũ trước mới sau: [{ ma, loai ('moc'|'thuc_chien'), ten, ngay, choCham, mon [{mon, dung, tong}] }]
-- Cùng kiểu ld_dau_vao: số câu đúng theo môn trên câu đã chấm, không điểm phần trăm (hồ sơ ít áp lực).
-- Chỉ bài lần 1 (bai_lam + cau_tra_loi), chỉ khi đề đã đóng giờ (cả lớp nộp xong, như trang kết quả của phòng thi).
create or replace function public.ld_moc(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return coalesce((select jsonb_agg(jsonb_build_object('ma', x.ma_bai, 'loai', x.loai, 'ten', noi_bo.ld_ten_gon(x.ten_bai), 'ngay', x.ngay,
      'choCham', (select count(*) from public.cau_tra_loi c where c.bai_lam_id = x.id and c.dung is null),
      'mon', coalesce((select jsonb_agg(jsonb_build_object('mon', y.mon, 'dung', y.dung, 'tong', y.tong) order by y.mon)
         from (select c.nhom_mon mon, count(*) filter (where c.dung) dung, count(*) tong
               from public.cau_tra_loi c where c.bai_lam_id = x.id and c.dung is not null group by 1) y), '[]'::jsonb))
    order by x.ngay, x.tao_luc)
    from (select b.* from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai
          where b.hoc_sinh_id = hs.id and b.loai in ('moc', 'thuc_chien') and now() >= d.dong) x), '[]'::jsonb);
end $$;
revoke execute on function public.ld_moc(text) from public;
grant execute on function public.ld_moc(text) to anon, authenticated;
