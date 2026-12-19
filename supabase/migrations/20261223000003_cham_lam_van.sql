-- CHƯA ÁP. Cô Trang chạy, sau khi phiên Review mã soát (QĐ-085).
-- Thêm phần “Làm văn Tiếng Việt” vào màn Chấm phiếu giấy (cô Trang hỏi 19/12/2026). Chỉ thêm, không đổi điểm đã chấm.
-- Chạy lại vẫn an toàn.
-- Năm mục và thang 12 lấy đúng năm nhóm của sổ Kỹ năng viết (bảng viet_ky_nang, QĐ-095).
insert into public.cham_phieu_khung (loai, ma, thu_tu, ten, goi_y, toi_da) values
 ('viet_van','V1',1,'Đúng đề','Đúng kiểu đoạn, đúng đề tài, đủ ý gợi ý; đúng độ dài, một đoạn liền.',1.5),
 ('viet_van','V2',2,'Nội dung','Đoạn nêu ý kiến: ý kiến rõ ngay câu mở, hai lý do khác nhau, mỗi lý do có dẫn chứng. Đoạn kể tiếp: nối đúng mạch truyện, sự việc và lời thoại hợp lý, kết thúc có ý nghĩa.',4),
 ('viet_van','V3',3,'Tổ chức đoạn','Có mở, triển khai, kết; có từ nối giữa các câu.',1.5),
 ('viet_van','V4',4,'Diễn đạt','Câu trọn vẹn, đúng ngữ pháp; dùng từ đúng nghĩa, không lặp từ; đúng chính tả và dấu câu.',2.5),
 ('viet_van','V5',5,'Sáng tạo','Có hình ảnh: so sánh, nhân hoá, tả bằng giác quan; có ý riêng, liên hệ bản thân.',2.5)
on conflict do nothing;

alter table public.cham_phieu drop constraint if exists cham_phieu_loai_check,
  add constraint cham_phieu_loai_check check (loai in ('toan', 'doc_hieu', 'viet_van', 'viet_anh'));

create or replace function noi_bo.cp_ten(p_loai text) returns text language sql immutable set search_path = '' as $$
  select case p_loai when 'toan' then 'Toán tự luận' when 'doc_hieu' then 'Đọc hiểu Tiếng Việt' when 'viet_van' then 'Làm văn Tiếng Việt' else 'Viết Tiếng Anh' end $$;

-- Cách kiểm (chỉ đọc): phải ra 19 và 12.
-- select count(*), sum(toi_da) filter (where loai = 'viet_van') from public.cham_phieu_khung;
