-- Kiên gọi học sinh là "bạn", không gọi "con" (cô Trang 09/12/2026).
-- Đổi tên trạm cho trẻ (chu_de.ten_tre) và lời cho trẻ (ky_nang.loi_cho_tre). Câu nói với ba mẹ giữ "con".
begin;
update public.chu_de set ten_tre = 'Thành phố của bạn trên bản đồ' where ma = 'DL10' and ten_tre = 'Thành phố của con trên bản đồ';
update public.chu_de set ten_tre = 'Việc nhỏ của bạn cho một thế giới lớn' where ma = 'DL12' and ten_tre = 'Việc nhỏ của con cho một thế giới lớn';
update public.chu_de set ten_tre = 'Cơ thể bạn làm việc thế nào?' where ma = 'KH15' and ten_tre = 'Cơ thể con làm việc thế nào?';
update public.chu_de set ten_tre = 'Trong đĩa cơm của bạn có những chất gì?' where ma = 'KH16' and ten_tre = 'Trong đĩa cơm của con có những chất gì?';
update public.chu_de set ten_tre = 'Số liệu nói gì với bạn?' where ma = 'KH18' and ten_tre = 'Số liệu nói gì với con?';
update public.chu_de set ten_tre = 'Bạn đang lớn và bạn biết tự bảo vệ' where ma = 'KH23' and ten_tre = 'Con đang lớn và con biết tự bảo vệ';
update public.chu_de set ten_tre = 'Gặp một nền văn minh chưa học: bạn hỏi gì?' where ma = 'LS12' and ten_tre = 'Gặp một nền văn minh chưa học: con hỏi gì?';
update public.chu_de set ten_tre = 'Thành phố của bạn rộng ra đến đâu?' where ma = 'MO12' and ten_tre = 'Thành phố của con rộng ra đến đâu?';
update public.chu_de set ten_tre = 'Bài không nói thẳng, bạn suy ra' where ma = 'TA24' and ten_tre = 'Bài không nói thẳng, con suy ra';
update public.chu_de set ten_tre = 'Hộp công cụ Toán của bạn' where ma = 'TO23' and ten_tre = 'Hộp công cụ Toán của con';
update public.chu_de set ten_tre = 'Câu chuyện muốn nhắn bạn điều gì' where ma = 'TV04' and ten_tre = 'Câu chuyện muốn nhắn con điều gì';
update public.chu_de set ten_tre = 'Bạn nghĩ sao? Vì sao bạn nghĩ vậy?' where ma = 'TV06' and ten_tre = 'Con nghĩ sao? Vì sao con nghĩ vậy?';
update public.chu_de set ten_tre = 'Tấm bản đồ tiếng Việt của bạn' where ma = 'TV12' and ten_tre = 'Tấm bản đồ tiếng Việt của con';
update public.chu_de set ten_tre = 'Câu chuyện chưa hết: bạn kể tiếp' where ma = 'TV22' and ten_tre = 'Câu chuyện chưa hết: con kể tiếp';
update public.chu_de set ten_tre = 'Bài thơ gợi cho bạn nghĩ gì' where ma = 'TV25' and ten_tre = 'Bài thơ gợi cho con nghĩ gì';
update public.chu_de set ten_tre = 'Viết để người đọc đồng ý với bạn' where ma = 'TV27' and ten_tre = 'Viết để người đọc đồng ý với con';
update public.chu_de set ten_tre = 'Đánh bóng câu văn của bạn' where ma = 'TV29' and ten_tre = 'Đánh bóng câu văn của con';
update public.chu_de set ten_tre = 'Nếu bạn là nhân vật ấy' where ma = 'TV30' and ten_tre = 'Nếu con là nhân vật ấy';
update public.ky_nang set loi_cho_tre = 'Bạn ' || substr(loi_cho_tre, 5) where loi_cho_tre like 'Con %';
commit;
