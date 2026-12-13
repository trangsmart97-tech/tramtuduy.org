-- QĐ-092 (cô Trang 13/12/2026): "Thực chiến" là tinh thần của khoá, không phải tên bài.
-- Bỏ đuôi ", Tầng 3: Thực chiến" → ", Tầng 3" ở tiêu đề 9 đề Tầng 3 (cột tieu_de và noi_dung.tieuDe).
-- Chỉ đổi chữ tiêu đề; giữ nguyên mã, giờ mở, giờ đóng, câu hỏi, đáp án, lượt thi. Chạy lại vẫn an toàn.
-- Tệp nguồn "08 CHỜ ĐĂNG WEB/TUẦN n/tang3-*.json" đã sửa cùng lúc, lần đăng sau không kéo chữ cũ về.
update public.de_thi
   set tieu_de = replace(tieu_de, ', Tầng 3: Thực chiến', ', Tầng 3')
 where loai = 'tang3' and tieu_de like '%, Tầng 3: Thực chiến';

update public.de_thi
   set noi_dung = jsonb_set(noi_dung, '{tieuDe}', to_jsonb(replace(noi_dung->>'tieuDe', ', Tầng 3: Thực chiến', ', Tầng 3')))
 where loai = 'tang3' and noi_dung->>'tieuDe' like '%, Tầng 3: Thực chiến';

-- Kiểm: phải ra 0.
-- select count(*) from public.de_thi where tieu_de ilike '%Thực chiến%' or noi_dung->>'tieuDe' ilike '%Thực chiến%';
