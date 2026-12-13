-- Sổ kỹ năng viết (QĐ-095, cô Trang duyệt cả 5 câu ngày 13/12/2026).
-- 1. viet_ky_nang: danh mục 12 kỹ năng (V3–V5 có hai bản: nêu ý kiến, kể tiếp), chia năm phần điểm của barem 12 điểm,
--    kèm câu nhận xét soạn sẵn hai bản: "bạn" (Phòng học, Kiên) và "con" (lời cô gửi ba mẹ). Không trí tuệ nhân tạo nào chấm.
-- 2. viet_bai: mỗi bài, mỗi lần (cham = cô Ngọc chấm, doc_lai = cô Nguyên đọc lại): kiểu đề, lạc đề, thói quen làm bài, hai câu nhận xét.
--    viet_muc: mức từng kỹ năng 0 Chưa thấy · 1 Đang tập · 2 Đã vững. Chốt = dòng doc_lai nếu có, không thì dòng cham.
-- 3. bai_lam.duyet_luc, duyet_boi: cô Trang duyệt; hồ sơ chỉ hiện bài viết đã duyệt (phiên Hồ sơ làm ở migration sau).
-- 4. Hàm cho Bàn làm việc: kv_co_de (danh sách đề có đoạn văn), kv_co_bai (bài từng em), kv_co_ghi (ghi mức, trả điểm
--    năm phần cho màn chấm), kv_co_duyet (cô Trang; lúc duyệt mới ghi năm phần vào cham_tay, bỏ duyệt thì câu về chưa chấm). Điểm tự cộng: Đã vững trọn, Đang tập một nửa, Chưa thấy 0; mỗi phần
--    làm tròn tới 0,5 trên thang 12, rồi đổi theo điểm tối đa của câu trong đề.

-- ===== 1. Danh mục =====
create table public.viet_ky_nang (
  ma text not null check (ma ~ '^V([1-9]|1[0-2])$'),
  kieu text not null default 'chung' check (kieu in ('chung', 'y_kien', 'ke_tiep')),
  thu_tu int not null,
  nhom text not null check (nhom in ('A', 'B', 'C', 'D', 'E')),
  ten_nhom text not null,
  diem_nhom numeric not null,
  ten text not null,
  vung text not null,
  tap text not null,
  tot_ban text not null, tiep_ban text not null,
  tot_con text not null, tiep_con text not null,
  primary key (ma, kieu)
);

insert into public.viet_ky_nang values
 ('V1','chung',1,'A','Đúng đề',1.5,'Đúng kiểu đoạn, đúng đề tài, đủ ý gợi ý',
  'Đúng kiểu đề hỏi, không lạc đề tài, trả lời đủ mọi câu gợi ý trong đề.','Đúng kiểu nhưng bỏ sót một câu gợi ý, hoặc có câu lạc sang chuyện khác.',
  'bạn viết đúng điều đề hỏi.','bạn đọc lại từng câu gợi ý của đề và trả lời đủ.',
  'con viết đúng điều đề hỏi.','con đọc lại từng câu gợi ý của đề và trả lời đủ.'),
 ('V2','chung',2,'A','Đúng đề',1.5,'Đúng độ dài, một đoạn liền',
  'Một đoạn, lùi đầu dòng, đúng số câu hoặc số dòng đề cho (lệch tối đa một câu).','Quá ngắn hoặc quá dài hai câu trở lên, hoặc tách thành nhiều đoạn.',
  'đoạn văn của bạn đúng độ dài đề cho.','bạn đếm số câu trước khi nộp, giữ đúng khoảng đề cho.',
  'đoạn văn của con đúng độ dài đề cho.','con đếm số câu trước khi nộp, giữ đúng khoảng đề cho.'),
 ('V3','y_kien',3,'B','Nội dung',4,'Ý kiến rõ ngay câu mở',
  'Câu đầu nói rõ em đồng ý, tán thành hay nghĩ gì.','Có ý kiến nhưng tới giữa đoạn mới rõ, hoặc còn nước đôi.',
  'bạn nêu ý kiến rõ ngay câu đầu.','bạn nói rõ ý kiến của mình ngay ở câu đầu.',
  'con nêu ý kiến rõ ngay câu đầu.','con nói rõ ý kiến của mình ngay ở câu đầu.'),
 ('V4','y_kien',4,'B','Nội dung',4,'Hai lý do khác nhau',
  'Hai lý do khác hẳn nhau, không lý do nào nhắc lại ý kiến.','Chỉ một lý do, hoặc hai lý do trùng ý.',
  'bạn có hai lý do khác nhau.','bạn tìm lý do thứ hai khác hẳn lý do thứ nhất.',
  'con có hai lý do khác nhau.','con tìm lý do thứ hai khác hẳn lý do thứ nhất.'),
 ('V5','y_kien',5,'B','Nội dung',4,'Dẫn chứng cụ thể ngay sau lý do',
  'Mỗi lý do có một dẫn chứng: ai, lúc nào, làm gì, kết quả ra sao.','Dẫn chứng chung chung ("ai cũng…") hoặc thiếu kết quả.',
  'dẫn chứng của bạn có người thật, việc thật.','mỗi dẫn chứng thêm một kết quả thấy được, như "bác cười thật tươi".',
  'dẫn chứng của con có người thật, việc thật.','mỗi dẫn chứng con thêm một kết quả thấy được, như "bác cười thật tươi".'),
 ('V3','ke_tiep',3,'B','Nội dung',4,'Nối đúng mạch truyện',
  'Nhân vật, tình huống, cách xưng hô khớp đoạn đề cho.','Có nối nhưng lệch một chi tiết của truyện.',
  'phần bạn kể nối đúng mạch truyện.','bạn đọc lại đoạn đề cho để giữ đúng nhân vật và cách xưng hô.',
  'phần con kể nối đúng mạch truyện.','con đọc lại đoạn đề cho để giữ đúng nhân vật và cách xưng hô.'),
 ('V4','ke_tiep',4,'B','Nội dung',4,'Sự việc và lời thoại hợp lý',
  'Có sự việc diễn ra, lời thoại đúng tính nhân vật, trả lời đủ các câu hỏi gợi ý.','Kể lướt, hoặc thiếu một câu hỏi gợi ý.',
  'lời thoại của nhân vật rất hợp tính cách.','bạn kể chậm lại ở sự việc chính, thêm một câu thoại.',
  'lời thoại của nhân vật rất hợp tính cách.','con kể chậm lại ở sự việc chính, thêm một câu thoại.'),
 ('V5','ke_tiep',5,'B','Nội dung',4,'Kết thúc có ý nghĩa',
  'Kết khép lại câu chuyện, gắn với thông điệp của truyện.','Kết vội hoặc bỏ lửng.',
  'kết thúc của bạn có ý nghĩa.','bạn viết câu kết nói lên điều nhân vật nhận ra.',
  'kết thúc của con có ý nghĩa.','con viết câu kết nói lên điều nhân vật nhận ra.'),
 ('V6','chung',6,'C','Tổ chức đoạn',1.5,'Có mở, triển khai, kết',
  'Câu mở dẫn vào, các câu giữa triển khai, câu kết khép lại hoặc khẳng định lại.','Thiếu câu kết, hoặc câu kết chỉ chép lại câu mở.',
  'đoạn văn có câu mở và câu kết rõ.','bạn viết câu kết khép lại bằng lời mới.',
  'đoạn văn của con có câu mở và câu kết rõ.','con viết câu kết khép lại bằng lời mới.'),
 ('V7','chung',7,'C','Tổ chức đoạn',1.5,'Từ nối giữa các câu',
  'Dùng đúng từ nối (Thứ nhất, Chẳng hạn, Vì vậy, Bỗng…) để các câu nối nhau.','Có từ nối nhưng dùng sai chỗ, hoặc lặp một từ nối nhiều lần.',
  'bạn dùng từ nối mạch lạc.','bạn thêm từ nối như "Chẳng hạn", "Vì vậy" giữa các câu.',
  'con dùng từ nối mạch lạc.','con thêm từ nối như "Chẳng hạn", "Vì vậy" giữa các câu.'),
 ('V8','chung',8,'D','Diễn đạt',2.5,'Câu trọn vẹn, đúng ngữ pháp',
  'Mọi câu đủ ý, không câu cụt, không câu dài lê thê.','Có một, hai câu cụt hoặc câu ghép rối.',
  'câu của bạn trọn vẹn, dễ đọc.','bạn đọc to từng câu để tìm câu còn cụt.',
  'câu của con trọn vẹn, dễ đọc.','con đọc to từng câu để tìm câu còn cụt.'),
 ('V9','chung',9,'D','Diễn đạt',2.5,'Dùng từ đúng nghĩa, không lặp từ',
  'Từ đúng nghĩa, đúng ngữ cảnh; không lặp một từ ở các câu liền nhau.','Một, hai từ dùng chưa đúng hoặc lặp từ.',
  'bạn dùng từ đúng nghĩa.','bạn thay từ bị lặp bằng một từ cùng nghĩa.',
  'con dùng từ đúng nghĩa.','con thay từ bị lặp bằng một từ cùng nghĩa.'),
 ('V10','chung',10,'D','Diễn đạt',2.5,'Chính tả và dấu câu',
  'Không quá 2 lỗi chính tả, dấu câu; viết hoa đúng.','3 đến 5 lỗi.',
  'bài của bạn sạch lỗi chính tả.','bạn soát chính tả một lượt trước khi nộp.',
  'bài của con sạch lỗi chính tả.','con soát chính tả một lượt trước khi nộp.'),
 ('V11','chung',11,'E','Sáng tạo',2.5,'Hình ảnh: so sánh, nhân hoá, tả bằng giác quan',
  'Có ít nhất một hình ảnh so sánh, nhân hoá hoặc chi tiết nghe, nhìn, chạm hợp với bài.','Có hình ảnh nhưng sáo, hoặc không hợp ý câu.',
  'bạn có hình ảnh so sánh rất sống động.','bạn thêm một hình ảnh so sánh hoặc nhân hoá.',
  'con có hình ảnh so sánh rất sống động.','con thêm một hình ảnh so sánh hoặc nhân hoá.'),
 ('V12','chung',12,'E','Sáng tạo',2.5,'Ý riêng, liên hệ bản thân',
  'Có chi tiết hay góc nhìn của riêng em, không chép bài mẫu; biết liên hệ bản thân.','Ý đúng nhưng giống bài mẫu, hoặc liên hệ chung chung.',
  'bài có ý riêng của bạn.','bạn kể một chuyện của chính mình thay cho ý chung.',
  'bài có ý riêng của con.','con kể một chuyện của chính mình thay cho ý chung.');

-- ===== 2. Kết quả từng bài =====
create table public.viet_bai (
  bai_lam_id uuid not null references public.bai_lam(id) on delete cascade,
  lan text not null check (lan in ('cham', 'doc_lai')),
  ma_cau text not null,
  kieu text not null check (kieu in ('y_kien', 'ke_tiep')),
  lac_de boolean not null default false,
  dan_y boolean not null default false,
  tu_soat boolean not null default false,
  nhan_xet_tot text,
  nhan_xet_tiep text,
  tot_ma text,   -- kỹ năng của câu "làm tốt" lấy từ kho (để đổi sang bản "con" cho ba mẹ); null khi cô tự gõ
  tiep_ma text,
  ghi_chu text,
  nguoi_ghi text not null,
  luc timestamptz not null default now(),
  primary key (bai_lam_id, lan)
);

create table public.viet_muc (
  bai_lam_id uuid not null references public.bai_lam(id) on delete cascade,
  lan text not null check (lan in ('cham', 'doc_lai')),
  ma_kn text not null check (ma_kn ~ '^V([1-9]|1[0-2])$'),
  muc smallint not null check (muc between 0 and 2),
  nguoi_ghi text not null,
  luc timestamptz not null default now(),
  unique (bai_lam_id, ma_kn, lan)
);
create index on public.viet_muc (bai_lam_id);

alter table public.bai_lam add column duyet_luc timestamptz, add column duyet_boi text;

-- Luật sua_bai_lam cho vai cham_bai sửa bai_lam: chặn tự đặt cờ duyệt, chỉ vai giang_day (cô Trang) đặt được.
-- Đặt về null thì vẫn cho, để kv_co_ghi bỏ duyệt khi mức đổi.
create function noi_bo.kv_chan_tu_duyet() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.duyet_luc is not null and new.duyet_luc is distinct from old.duyet_luc
     and not noi_bo.co_vai('giang_day') then
    raise exception 'Chỉ cô Trang duyệt được bài viết.' using errcode = '42501';
  end if;
  if new.duyet_boi is not null and new.duyet_boi is distinct from old.duyet_boi
     and not noi_bo.co_vai('giang_day') then
    raise exception 'Chỉ cô Trang duyệt được bài viết.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger kv_chan_tu_duyet before update of duyet_luc, duyet_boi on public.bai_lam
  for each row execute function noi_bo.kv_chan_tu_duyet();

alter table public.viet_ky_nang enable row level security;
alter table public.viet_bai enable row level security;
alter table public.viet_muc enable row level security;
create policy doc_viet_ky_nang on public.viet_ky_nang for select using (true);
-- Nhân sự đọc mọi bài; em và ba mẹ chỉ đọc bài cô Trang đã duyệt.
create function noi_bo.kv_da_duyet(p_bai uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.bai_lam where id = p_bai and duyet_luc is not null)
$$;
revoke execute on function noi_bo.kv_da_duyet(uuid) from public, anon;
grant execute on function noi_bo.kv_da_duyet(uuid) to authenticated;
create policy doc_viet_bai on public.viet_bai for select using (noi_bo.la_nhan_su() or (
  noi_bo.xem_duoc_hs(noi_bo.hs_cua_bai(bai_lam_id))
  and noi_bo.kv_da_duyet(bai_lam_id)));
create policy doc_viet_muc on public.viet_muc for select using (noi_bo.la_nhan_su() or (
  noi_bo.xem_duoc_hs(noi_bo.hs_cua_bai(bai_lam_id))
  and noi_bo.kv_da_duyet(bai_lam_id)));
-- Không có luật ghi: chỉ ghi qua các hàm kv_co_* bên dưới.
grant select on public.viet_ky_nang to anon, authenticated;
grant select on public.viet_bai, public.viet_muc to authenticated;

do $$
declare t text;
begin
  foreach t in array array['viet_bai', 'viet_muc']
  loop
    execute format('create trigger nhat_ky_%1$s after insert or update or delete on public.%1$s for each row execute function noi_bo.ghi_nhat_ky()', t);
  end loop;
end $$;

-- ===== 3. Câu đoạn văn của một đề =====
-- Câu tự luận thuộc chủ đề viết TV21–TV33 của khung 18 tuần, hoặc câu tự luận của đề loại bai_viet.
create function noi_bo.kv_cau_viet(p_de text) returns table (ma_cau text, diem numeric)
language sql stable security definer set search_path = '' as $$
  select k.key, (k.value->>'diem')::numeric
  from public.dap_an_de d join public.de_thi t on t.ma = d.ma_de, jsonb_each(d.noi_dung->'cau') k
  where d.ma_de = p_de and k.value->>'loai' = 'tuluan'
    and (t.loai = 'bai_viet' or coalesce(k.value->>'chuDe', '') ~ '^TV(2[1-9]|3[0-3])$')
$$;

-- Chốt của một bài: lần doc_lai nếu có, không thì lần cham.
create function noi_bo.kv_lan_chot(p_bai uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.viet_bai where bai_lam_id = p_bai and lan = 'doc_lai') then 'doc_lai'
              when exists (select 1 from public.viet_bai where bai_lam_id = p_bai and lan = 'cham') then 'cham' end
$$;

-- Năm phần điểm theo lần chốt (chỉ tính, không ghi). Mỗi phần: điểm phần × (tổng mức / 2 × số kỹ năng), tròn 0,5 trên thang 12,
-- rồi nhân (điểm tối đa của câu / 12). Lạc đề: phần Nội dung về 0.
create function noi_bo.kv_phan_diem(p_bai uuid)
returns table (ma_cau text, tieu_chi text, muc text, diem numeric, diem_toi_da numeric, nhan_xet text, diem_hong text, nguoi_cham text)
language plpgsql stable security definer set search_path = '' as $$
declare v public.viet_bai; lan_c text := noi_bo.kv_lan_chot(p_bai); toi numeric; k numeric;
begin
  if lan_c is null then return; end if;
  select * into v from public.viet_bai x where x.bai_lam_id = p_bai and x.lan = lan_c;
  select c.diem_toi_da into toi from public.cau_tra_loi c where c.bai_lam_id = p_bai and c.ma_cau = v.ma_cau;
  k := coalesce(toi, 12) / 12.0;
  return query
  select v.ma_cau, n.ten_nhom,
    case when v.lac_de and n.nhom = 'B' then 'Lạc đề' end,
    case when v.lac_de and n.nhom = 'B' then 0::numeric
         else round(round(n.diem_nhom * n.tong / (2.0 * n.so) * 2) / 2 * k, 2) end,
    -- điểm tối đa từng phần tròn 0,01; phần E nhận phần lẻ để năm phần cộng đúng bằng điểm tối đa của câu
    case when n.nhom = 'E' then round(coalesce(toi, 12), 2) - sum(round(n.diem_nhom * k, 2)) over () + round(n.diem_nhom * k, 2)
         else round(n.diem_nhom * k, 2) end,
    case when n.nhom = 'A' then nullif(concat_ws(' ',
      case when v.nhan_xet_tot is not null then 'Điều bạn làm tốt: ' || v.nhan_xet_tot end,
      case when v.nhan_xet_tiep is not null then 'Việc bạn làm tiếp: ' || v.nhan_xet_tiep end), '') end,
    n.chua_vung,
    v.nguoi_ghi
  from (select kn.nhom, kn.ten_nhom, kn.diem_nhom, count(*) so, sum(m.muc) tong,
          string_agg(case when m.muc < 2 then kn.ten end, '; ' order by kn.thu_tu) chua_vung
        from public.viet_muc m
        join public.viet_ky_nang kn on kn.ma = m.ma_kn and kn.kieu in ('chung', v.kieu)
        where m.bai_lam_id = p_bai and m.lan = lan_c
        group by kn.nhom, kn.ten_nhom, kn.diem_nhom) n
  order by n.nhom;
end $$;

-- Ghi năm phần vào cham_tay: chỉ gọi lúc cô Trang duyệt (kv_co_duyet), để ba mẹ không thấy điểm bài chưa duyệt.
create function noi_bo.kv_ghi_diem(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare cau text;
begin
  select v.ma_cau into cau from public.viet_bai v where v.bai_lam_id = p_bai and v.lan = noi_bo.kv_lan_chot(p_bai);
  if cau is null then return; end if;
  delete from public.cham_tay where bai_lam_id = p_bai and ma_cau = cau;
  insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, muc, diem, diem_toi_da, nhan_xet, diem_hong, nguoi_cham, luc)
  select p_bai, d.ma_cau, d.tieu_chi, d.muc, d.diem, d.diem_toi_da, d.nhan_xet, d.diem_hong, d.nguoi_cham, now()
  from noi_bo.kv_phan_diem(p_bai) d;
end $$;

-- Bỏ duyệt: câu đoạn văn trở về dạng chưa chấm như mọi câu tự luận (một dòng, diem trống); ld_cong_diem tự cộng lại bai_lam.diem.
-- Chỉ động tới câu đoạn văn (kv_cau_viet) mà Sổ kỹ năng viết có ghi.
create function noi_bo.kv_bo_diem(p_bai uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select distinct c.ma_cau, c.diem_toi_da
    from public.viet_bai v
    join public.cau_tra_loi c on c.bai_lam_id = v.bai_lam_id and c.ma_cau = v.ma_cau
    join public.luot_thi l on l.bai_lam_id = v.bai_lam_id
    join noi_bo.kv_cau_viet(l.ma_de) k on k.ma_cau = v.ma_cau
    where v.bai_lam_id = p_bai
  loop
    if exists (select 1 from public.cham_tay t where t.bai_lam_id = p_bai and t.ma_cau = r.ma_cau
               and (t.diem is not null or t.tieu_chi <> 'Cả câu (chưa chấm)')) then
      delete from public.cham_tay where bai_lam_id = p_bai and ma_cau = r.ma_cau;
      insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem_toi_da)
      values (p_bai, r.ma_cau, 'Cả câu (chưa chấm)', coalesce(r.diem_toi_da, 0));
    end if;
  end loop;
end $$;

-- ===== 4. Hàm cho Bàn làm việc =====
-- Đề có đoạn văn, kèm số bài đã nộp, đã chấm, đã duyệt.
create function public.kv_co_de() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform noi_bo.ld_can_nhan_su();
  return coalesce((select jsonb_agg(jsonb_build_object('ma', t.ma, 'tieuDe', t.tieu_de, 'loai', t.loai, 'mo', t.mo,
      'soNop', (select count(*) from public.luot_thi l where l.ma_de = t.ma and l.nop is not null),
      'soCham', (select count(distinct l.bai_lam_id) from public.luot_thi l join public.viet_bai v on v.bai_lam_id = l.bai_lam_id
                 where l.ma_de = t.ma and v.lan = 'cham'),
      'soDuyet', (select count(distinct l.bai_lam_id) from public.luot_thi l join public.bai_lam b on b.id = l.bai_lam_id
                 where l.ma_de = t.ma and b.duyet_luc is not null)) order by t.mo desc)
    from public.de_thi t where exists (select 1 from noi_bo.kv_cau_viet(t.ma))), '[]'::jsonb);
end $$;

-- Bài từng em của một đề: đoạn văn đã gõ, ảnh, giờ viết, và kết quả hai lần chấm.
create function public.kv_co_bai(p_de text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi;
begin
  perform noi_bo.ld_can_nhan_su();
  select * into de from public.de_thi where ma = p_de;
  if not found then raise exception 'Chưa có đề “%”.', p_de; end if;
  return jsonb_build_object(
    'de', jsonb_build_object('ma', de.ma, 'tieuDe', de.tieu_de, 'loai', de.loai, 'noiDung', de.noi_dung),
    'cau', coalesce((select jsonb_agg(jsonb_build_object('maCau', c.ma_cau, 'diem', c.diem)) from noi_bo.kv_cau_viet(p_de) c), '[]'::jsonb),
    'bai', coalesce((select jsonb_agg(jsonb_build_object(
        'baiId', b.id, 'luotId', l.id, 'hoTen', h.ho_ten, 'tenGoi', h.ten_goi, 'maHs', h.ma_hs, 'laMau', h.la_mau,
        'batDau', l.bat_dau, 'nop', l.nop, 'traLoi', l.tra_loi,
        'anh', coalesce((select jsonb_object_agg(x.ma_cau, x.ids) from (select a.ma_cau, jsonb_agg(a.id order by a.luc) ids
                 from public.anh_nop a where a.luot_thi_id = l.id group by a.ma_cau) x), '{}'::jsonb),
        'duyetLuc', b.duyet_luc, 'duyetBoi', b.duyet_boi, 'diem', b.diem, 'diemToiDa', b.diem_toi_da,
        'lan', coalesce((select jsonb_object_agg(v.lan, jsonb_build_object('maCau', v.ma_cau, 'kieu', v.kieu, 'lacDe', v.lac_de,
                 'danY', v.dan_y, 'tuSoat', v.tu_soat, 'tot', v.nhan_xet_tot, 'tiep', v.nhan_xet_tiep, 'totMa', v.tot_ma, 'tiepMa', v.tiep_ma, 'ghiChu', v.ghi_chu,
                 'nguoi', v.nguoi_ghi, 'luc', v.luc,
                 'muc', (select jsonb_object_agg(m.ma_kn, m.muc) from public.viet_muc m where m.bai_lam_id = b.id and m.lan = v.lan)))
               from public.viet_bai v where v.bai_lam_id = b.id), '{}'::jsonb)) order by h.ma_hs, l.nop)
      from public.luot_thi l join public.hoc_sinh h on h.id = l.hoc_sinh_id join public.bai_lam b on b.id = l.bai_lam_id
      where l.ma_de = p_de and l.nop is not null), '[]'::jsonb));
end $$;

-- Bản chốt của một bài (lần đọc lại nếu có, không thì lần chấm): cái cô Trang duyệt.
create function noi_bo.kv_ban_chot(p_bai uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('maCau', v.ma_cau, 'kieu', v.kieu, 'lacDe', v.lac_de, 'tot', v.nhan_xet_tot, 'tiep', v.nhan_xet_tiep,
    'muc', (select jsonb_object_agg(m.ma_kn, m.muc) from public.viet_muc m where m.bai_lam_id = p_bai and m.lan = v.lan))
  from public.viet_bai v where v.bai_lam_id = p_bai and v.lan = noi_bo.kv_lan_chot(p_bai)
$$;

-- Ghi một lần chấm (cô Ngọc: lan = 'cham') hoặc đọc lại (cô Nguyên: lan = 'doc_lai'). p_muc: {"V1":2,…,"V12":1}, đủ 12 kỹ năng.
-- Trả điểm năm phần tính theo lần chốt cho màn chấm; chưa ghi vào cham_tay.
create function public.kv_co_ghi(p_bai uuid, p_lan text, p_ma_cau text, p_kieu text, p_muc jsonb,
  p_lac_de boolean default false, p_dan_y boolean default false, p_tu_soat boolean default false,
  p_tot text default null, p_tiep text default null, p_ghi_chu text default null,
  p_tot_ma text default null, p_tiep_ma text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare toi text := noi_bo.toi_email(); truoc jsonb; sau jsonb; ma text; m int; lech int;
begin
  if not (noi_bo.co_vai('cham_bai') or noi_bo.co_vai('giao_vu')) then
    raise exception 'Chỉ cô Ngọc, cô Nguyên và cô Trang ghi được kỹ năng viết.';
  end if;
  if p_lan not in ('cham', 'doc_lai') then raise exception 'Lần chấm không đúng.'; end if;
  if p_kieu not in ('y_kien', 'ke_tiep') then raise exception 'Kiểu đề không đúng.'; end if;
  if p_tot_ma is not null and p_tot_ma !~ '^V([1-9]|1[0-2])$' or p_tiep_ma is not null and p_tiep_ma !~ '^V([1-9]|1[0-2])$' then
    raise exception 'Mã câu nhận xét không đúng.';
  end if;
  if not exists (select 1 from public.luot_thi l join noi_bo.kv_cau_viet(l.ma_de) c on c.ma_cau = p_ma_cau where l.bai_lam_id = p_bai) then
    raise exception 'Bài này không có câu đoạn văn “%”.', p_ma_cau;
  end if;
  for i in 1..12 loop
    ma := 'V' || i;
    if jsonb_typeof(p_muc->ma) is distinct from 'number' then raise exception 'Cô chọn mức cho đủ 12 kỹ năng (còn thiếu %).', ma; end if;
    m := (p_muc->>ma)::int;
    if m not between 0 and 2 then raise exception 'Mức của % phải là 0, 1 hoặc 2.', ma; end if;
  end loop;

  truoc := noi_bo.kv_ban_chot(p_bai);

  insert into public.viet_bai (bai_lam_id, lan, ma_cau, kieu, lac_de, dan_y, tu_soat, nhan_xet_tot, nhan_xet_tiep, tot_ma, tiep_ma, ghi_chu, nguoi_ghi, luc)
  values (p_bai, p_lan, p_ma_cau, p_kieu, coalesce(p_lac_de, false), coalesce(p_dan_y, false), coalesce(p_tu_soat, false),
    nullif(btrim(coalesce(p_tot, '')), ''), nullif(btrim(coalesce(p_tiep, '')), ''), p_tot_ma, p_tiep_ma, nullif(btrim(coalesce(p_ghi_chu, '')), ''), toi, now())
  on conflict (bai_lam_id, lan) do update set ma_cau = excluded.ma_cau, kieu = excluded.kieu, lac_de = excluded.lac_de,
    dan_y = excluded.dan_y, tu_soat = excluded.tu_soat, nhan_xet_tot = excluded.nhan_xet_tot, nhan_xet_tiep = excluded.nhan_xet_tiep,
    tot_ma = excluded.tot_ma, tiep_ma = excluded.tiep_ma,
    ghi_chu = excluded.ghi_chu, nguoi_ghi = excluded.nguoi_ghi, luc = excluded.luc;
  insert into public.viet_muc (bai_lam_id, lan, ma_kn, muc, nguoi_ghi, luc)
  select p_bai, p_lan, 'V' || i, (p_muc->>('V' || i))::smallint, toi, now() from generate_series(1, 12) i
  on conflict (bai_lam_id, ma_kn, lan) do update set muc = excluded.muc, nguoi_ghi = excluded.nguoi_ghi, luc = excluded.luc;

  -- Không ghi cham_tay ở đây: điểm chỉ vào cham_tay lúc cô Trang duyệt.
  -- Bài đã duyệt mà bản chốt đổi (mức, lạc đề, kiểu đề, nhận xét) thì bỏ duyệt và đưa câu về chưa chấm, chờ cô Trang duyệt lại.
  sau := noi_bo.kv_ban_chot(p_bai);
  if truoc is distinct from sau and exists (select 1 from public.bai_lam where id = p_bai and duyet_luc is not null) then
    update public.bai_lam set duyet_luc = null, duyet_boi = null where id = p_bai;
    perform noi_bo.kv_bo_diem(p_bai);
  end if;
  select count(*) into lech from public.viet_muc a join public.viet_muc b on b.bai_lam_id = a.bai_lam_id and b.ma_kn = a.ma_kn
   where a.bai_lam_id = p_bai and a.lan = 'cham' and b.lan = 'doc_lai' and a.muc <> b.muc;
  return jsonb_build_object('ok', true, 'lech', lech,
    'diem', (select sum(d.diem) from noi_bo.kv_phan_diem(p_bai) d),
    'diemToiDa', (select sum(d.diem_toi_da) from noi_bo.kv_phan_diem(p_bai) d),
    'duyet', exists (select 1 from public.bai_lam where id = p_bai and duyet_luc is not null));
end $$;

-- Cô Trang duyệt (hoặc bỏ duyệt) các bài đã chấm. Chỉ bài đã có lần chấm mới duyệt được.
-- Duyệt: ghi năm phần vào cham_tay (ba mẹ thấy điểm từ đây). Bỏ duyệt: câu đoạn văn về dạng chưa chấm.
create function public.kv_co_duyet(p_bai uuid[], p_co boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare n int := 0; v_id uuid;
begin
  if not noi_bo.co_vai('giang_day') then raise exception 'Chỉ cô Trang duyệt được bài viết.'; end if;
  for v_id in select b.id from public.bai_lam b
            where b.id = any(p_bai) and (not p_co or noi_bo.kv_lan_chot(b.id) is not null)
  loop
    update public.bai_lam set duyet_luc = case when p_co then now() end, duyet_boi = case when p_co then noi_bo.toi_email() end
     where bai_lam.id = v_id;
    if p_co then perform noi_bo.kv_ghi_diem(v_id); else perform noi_bo.kv_bo_diem(v_id); end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'so', n);
end $$;

revoke execute on function noi_bo.kv_cau_viet(text), noi_bo.kv_lan_chot(uuid), noi_bo.kv_ghi_diem(uuid),
  noi_bo.kv_phan_diem(uuid), noi_bo.kv_bo_diem(uuid), noi_bo.kv_ban_chot(uuid) from public, anon, authenticated;
revoke execute on function public.kv_co_de(), public.kv_co_bai(text),
  public.kv_co_ghi(uuid, text, text, text, jsonb, boolean, boolean, boolean, text, text, text, text, text),
  public.kv_co_duyet(uuid[], boolean) from public, anon;
grant execute on function public.kv_co_de(), public.kv_co_bai(text),
  public.kv_co_ghi(uuid, text, text, text, jsonb, boolean, boolean, boolean, text, text, text, text, text),
  public.kv_co_duyet(uuid[], boolean) to authenticated;
