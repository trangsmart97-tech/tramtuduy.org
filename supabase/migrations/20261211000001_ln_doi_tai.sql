-- Luyện nghe: "Năm việc của đôi tai" và thang bốn bậc vào hồ sơ (cô Trang duyệt 08/12/2026: bỏ Nhớ/Hiểu cho kỹ năng nghe,
-- đo bằng điều kiện nghe; tên bậc Tai tò mò · Tai kiên nhẫn · Tai thính · Tai thám hiểm). Luật: tệp
-- "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN NGHE DOT 4/03 THANG ĐÁNH GIÁ ĐÔI TAI - CHỜ CÔ.md".
--
-- Bản soạn của phiên Luyện nghe, CHỜ PHIÊN WEB DUYỆT VÀ ÁP. Không đổi ld_ho_so: hồ sơ gọi thêm ln_doi_tai(p_ma), hoặc
-- phiên Web ghép noi_bo.ln_khoi_nghe(hs.id) vào ld_ho_so dưới khoá 'nghe'.
--
-- Việc của tệp này:
--   1. Năm việc của đôi tai thành năm dòng ky_nang NG1–NG5 (mã riêng, không lẫn KN01–KN10 kỹ năng làm bài).
--      noi_bo.ln_viec gộp 16 tên kỹ năng nghe của bài (kyNangNghe) về năm việc; đáp án ghi sẵn "viec" thì theo đó.
--   2. Bảng ln_lam (mỗi lần nộp: số lượt nghe, có nghe chậm, giọng, số từ mỗi phút, độ dài) và ln_cau (mỗi câu: việc,
--      kiểu lỗi, nhãn đổi một từ / đổi cả câu, lúc tự sửa). Độ chắc ghi vào cột có sẵn cau_tra_loi.chac.
--   3. ln_nop nhận thêm p_chi_tiet (trang chỉ gửi khi bật cờ DOI_TAI_MAY_CHU). Trang cũ gọi 5 tham số vẫn chạy.
--   4. ln_ghi_loi(p_ma, p_bai, p_loi): ngay sau khi nộp, trang gửi kiểu lỗi của các câu điền chưa đúng (trang chỉ biết
--      kiểu lỗi sau khi có đáp án). ln_tu_sua(p_ma, p_bai, p_cau): ghi một chỗ bạn tự sửa đúng sau khi nghe lại.
--      Cả hai không đổi điểm.
--   5. noi_bo.ln_khoi_nghe(hs_id) và public.ln_doi_tai(p_ma): khối "Đôi tai của bạn" cho màn D và trang Luyện nghe.
--
-- Luật tính bậc (lần nộp đầu của mỗi bài, 28 ngày gần nhất; chính tả không hạ bậc nghe: câu điền sai chính tả tính là nghe đúng):
--   "Điều kiện thi" = nghe ≤ 2 lượt và không nghe chậm trước khi nộp.
--   Bậc 4 Tai thám hiểm: câu ở điều kiện thi ≥ 10 câu từ ≥ 3 bài, có ít nhất một bài "khó" (giọng không phải Mỹ, hoặc dài
--         ≥ 90 giây, hoặc ≥ 140 từ mỗi phút); đúng ≥ 70% khi không tính câu bấm "Đoán"; câu "Chắc" mà sai ≤ 15%.
--   Bậc 3 Tai thính: câu ở điều kiện thi ≥ 6 câu từ ≥ 2 bài, đúng ≥ 70%.
--   Bậc 2 Tai kiên nhẫn: đúng ≥ 70% (nghe hơn 2 lượt hoặc nghe chậm cũng được).
--   Bậc 1 Tai tò mò: đã có câu của việc này.
--   NG2 (bắt trọn cụm từ): bài gần nhất còn lỗi đuôi -s/-ed hay a/the thì cao nhất bậc 2.
--   NG4 (nhận ra cách nói khác): bậc 4 cần đúng ít nhất một câu nhãn "ca-cau".
--   Ngưỡng 70% · 6 · 10 · 15% · 140 từ/phút là đề xuất (nguồn không cho số), chạy 4 tuần rồi chỉnh.
-- Giọt mật của tuần (luật cô 05/12): phút nghe của tuần ≥ 24 (80% của 2 bài × 15 phút) và lần đầu đúng ≥ 70%.
-- Trang Luyện nghe tính đúng luật này ở máy học sinh (tệp doi-tai.js) cho tới khi máy chủ trả khối này.

begin;

-- ===== 1. Năm việc của đôi tai =====
insert into public.ky_nang (ma, ten, loi_cho_tre) values
  ('NG1', 'Bắt chi tiết', 'Bạn bắt giờ, số, nơi chốn, màu, các thứ được liệt kê.'),
  ('NG2', 'Bắt trọn cụm từ', 'Bạn viết trọn cụm nghe được, đủ cả đuôi -s, -ed và a, the.'),
  ('NG3', 'Nắm ý chính', 'Bạn nói được bài nghe nói về điều gì.'),
  ('NG4', 'Nhận ra cách nói khác', 'Bạn nhận ra ý của bài khi câu hỏi dùng chữ khác.'),
  ('NG5', 'Suy ra', 'Bạn suy ra lý do, cảm xúc, nghĩa của từ lạ.')
on conflict (ma) do update set ten = excluded.ten, loi_cho_tre = excluded.loi_cho_tre;

-- 16 tên kỹ năng nghe đang dùng → năm việc (cùng luật với hàm viecCua trong doi-tai.js của trang).
create or replace function noi_bo.ln_viec(p_loai text, p_ky_nang_nghe text, p_viec text default null) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_viec in ('NG1', 'NG2', 'NG3', 'NG4', 'NG5') then p_viec
    when coalesce(p_ky_nang_nghe, '') ~ '(ý chính)' then 'NG3'
    when coalesce(p_ky_nang_nghe, '') ~ '(suy ra|đoán nghĩa|thái độ|cảm xúc)' then 'NG5'
    when coalesce(p_ky_nang_nghe, '') ~ '(cách nói khác|đổi cách nói)' then 'NG4'
    when p_loai = 'dien' and coalesce(p_ky_nang_nghe, '') ~ '(cụm|động từ|âm cuối)' then 'NG2'
    when coalesce(p_ky_nang_nghe, '') ~ '(chi tiết|nơi chốn|địa điểm|số|thời gian|giờ|trình tự|màu|liệt kê)' then 'NG1'
    when p_loai = 'dien' then 'NG2'
    else 'NG1' end
$$;

-- ===== 2. Bảng =====
create table if not exists public.ln_lam (
  bai_lam_id uuid primary key references public.bai_lam(id) on delete cascade,
  lan int not null,                                   -- lần nộp thứ mấy của bài này
  lan_nghe int not null default 0 check (lan_nghe between 0 and 50),
  cham boolean not null default false,                -- có nghe ở tốc độ 0,75 trước khi nộp
  giong text check (length(giong) <= 20),
  tu_moi_phut numeric,
  do_dai_giay numeric check (do_dai_giay between 0 and 3600)
);
create table if not exists public.ln_cau (
  bai_lam_id uuid not null references public.bai_lam(id) on delete cascade,
  ma_cau text not null,
  viec text references public.ky_nang(ma),
  loi text check (loi in ('bo-trong', 'qua-dai', 'mao-tu', 'am-cuoi', 'thieu-tu', 'thua-tu', 'chinh-ta', 'nghe-khac')),
  doi_cach text check (doi_cach in ('mot-tu', 'ca-cau')),
  tu_sua_luc timestamptz,
  primary key (bai_lam_id, ma_cau)
);
alter table public.ln_lam enable row level security;
alter table public.ln_cau enable row level security;
drop policy if exists doc_ln_lam on public.ln_lam;
drop policy if exists doc_ln_cau on public.ln_cau;
create policy doc_ln_lam on public.ln_lam for select using (noi_bo.la_nhan_su());
create policy doc_ln_cau on public.ln_cau for select using (noi_bo.la_nhan_su());

-- ===== 3. ln_nop nhận p_chi_tiet =====
-- p_chi_tiet: { "cham": bool, "giong": "Mỹ", "doDai": giây, "cau": { "dt1": { "chac": "chac|hoi|doan" } } }
-- Số từ mỗi phút máy chủ tự tính từ bản chép lời và độ dài.
drop function if exists public.ln_nop(text, text, jsonb, int, numeric);
create or replace function public.ln_nop(p_ma text, p_bai text, p_tra_loi jsonb, p_lan_nghe integer default 0,
  p_phut numeric default null, p_chi_tiet jsonb default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare hs public.hoc_sinh; da jsonb; kq jsonb; bai uuid; lan int; nay timestamptz := now(); r record;
  ct jsonb := coalesce(p_chi_tiet, '{}'::jsonb); cc jsonb; do_dai numeric; so_tu int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if length(coalesce(p_tra_loi, '{}'::jsonb)::text) > 5000 then raise exception 'Bài làm dài quá mức cho phép. Bạn báo cô nhé.'; end if;
  if length(ct::text) > 5000 then raise exception 'Bài làm dài quá mức cho phép. Bạn báo cô nhé.'; end if;
  da := noi_bo.ln_dap_an(p_bai);
  perform pg_advisory_xact_lock(hashtext(hs.id::text || p_bai));  -- hai lần bấm nộp cùng lúc không đếm sai số lần
  if (select count(*) from public.bai_lam where hoc_sinh_id = hs.id and loai = 'nghe' and ma_bai = p_bai
      and tao_luc > nay - interval '24 hours') >= 10 then
    raise exception 'Bạn đã nộp bài này 10 lần trong hôm nay. Ngày mai bạn làm lại nhé.';
  end if;
  select count(*) + 1 into lan from public.bai_lam where hoc_sinh_id = hs.id and loai = 'nghe' and ma_bai = p_bai;
  kq := noi_bo.ld_cham(da, coalesce(p_tra_loi, '{}'::jsonb));

  insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da, thoi_gian_phut, ghi_chu)
  values (hs.id, 'nghe', p_bai, (da->>'tieuDe') || ' (lần ' || lan || ')', (nay at time zone 'Asia/Ho_Chi_Minh')::date,
    nullif(da->>'tuan', '')::int, 2, (kq->>'diemMay')::numeric, (kq->>'toiDaMay')::numeric,
    case when p_phut is null then null else round(least(greatest(p_phut, 0), 60), 1) end,
    'Nghe ' || greatest(coalesce(p_lan_nghe, 0), 0) || ' lần trước khi nộp.')
  returning id into bai;

  for r in select key, value from jsonb_each(da->'cau') loop
    cc := case when jsonb_typeof(ct->'cau'->r.key) = 'object' then ct->'cau'->r.key else '{}'::jsonb end;
    insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da, chac)
    values (bai, r.key, coalesce(nullif(r.value->>'nhom', ''), 'Khác'),
      (select c.ma from public.chu_de c where c.ma = r.value->>'chuDe'),
      (select k.ma from public.ky_nang k where k.ma = r.value->>'kyNang'),
      case when r.value->>'bloom' in ('Nhớ','Hiểu','Vận dụng','Phân tích','Đánh giá','Sáng tạo') then r.value->>'bloom' end,
      (kq->'chiTiet'->r.key->>'dung')::boolean,
      (kq->'chiTiet'->r.key->>'diem')::numeric,
      coalesce((r.value->>'diem')::numeric, 0),
      case when cc->>'chac' in ('chac', 'hoi', 'doan') then cc->>'chac' end);
    insert into public.ln_cau (bai_lam_id, ma_cau, viec, doi_cach)
    values (bai, r.key, noi_bo.ln_viec(r.value->>'loai', r.value->>'kyNangNghe', r.value->>'viec'),
      case when r.value->>'doiCach' in ('mot-tu', 'ca-cau') then r.value->>'doiCach' end);
  end loop;

  -- Số từ mỗi phút: đếm chữ của bản chép lời, bỏ tên người nói ("Anna:") và dòng ghi chú trong ngoặc.
  do_dai := case when (ct->>'doDai') ~ '^[0-9]+(\.[0-9]+)?$' then least((ct->>'doDai')::numeric, 3600) end;
  select count(*) into so_tu from regexp_split_to_table(
    regexp_replace(regexp_replace(coalesce(da->>'banChepLoi', ''), '(^|\n)\([^\n]*\)', '', 'g'), '(^|\n)[^\n:]{1,30}:', '\1', 'g'),
    '\s+') w where w ~ '[A-Za-z0-9]';
  insert into public.ln_lam (bai_lam_id, lan, lan_nghe, cham, giong, tu_moi_phut, do_dai_giay)
  values (bai, lan, least(greatest(coalesce(p_lan_nghe, 0), 0), 50), coalesce(ct->'cham' = 'true'::jsonb, false),
    left(coalesce(nullif(da->>'giong', ''), nullif(ct->>'giong', '')), 20),
    case when do_dai > 5 and so_tu > 0 then round(so_tu / (do_dai / 60.0)) end, round(do_dai, 1));

  return noi_bo.ln_tra_ve(da, kq) || jsonb_build_object('vaoHoSo', true, 'lan', lan,
    'ten', coalesce(nullif(hs.ten_goi, ''), hs.ho_ten));
end $function$;
revoke execute on function public.ln_nop(text, text, jsonb, int, numeric, jsonb) from public;
grant execute on function public.ln_nop(text, text, jsonb, int, numeric, jsonb) to anon, authenticated;

-- ===== 4a. Kiểu lỗi của câu điền chưa đúng, gửi ngay sau khi nộp (lần nộp mới nhất, trong 30 phút, chỉ ghi một lần) =====
-- p_loi: { "dt2": "am-cuoi", "dt4": "chinh-ta" }
create or replace function public.ln_ghi_loi(p_ma text, p_bai text, p_loi jsonb) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; bai uuid; n int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if length(coalesce(p_loi, '{}'::jsonb)::text) > 2000 or jsonb_typeof(coalesce(p_loi, '{}'::jsonb)) <> 'object' then return 0; end if;
  select b.id into bai from public.bai_lam b where b.hoc_sinh_id = hs.id and b.loai = 'nghe' and b.ma_bai = p_bai
    and b.tao_luc > now() - interval '30 minutes' order by b.tao_luc desc limit 1;
  if bai is null then return 0; end if;
  update public.ln_cau l set loi = p_loi->>l.ma_cau
  from public.cau_tra_loi c
  where l.bai_lam_id = bai and c.bai_lam_id = bai and c.ma_cau = l.ma_cau and c.dung is false and l.loi is null
    and p_loi->>l.ma_cau in ('bo-trong','qua-dai','mao-tu','am-cuoi','thieu-tu','thua-tu','chinh-ta','nghe-khac');
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.ln_ghi_loi(text, text, jsonb) from public;
grant execute on function public.ln_ghi_loi(text, text, jsonb) to anon, authenticated;

-- ===== 4b. Một chỗ tự sửa đúng sau khi nghe lại (lần nộp mới nhất của bài, câu đã chấm sai). Không đổi điểm. =====
create or replace function public.ln_tu_sua(p_ma text, p_bai text, p_cau text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare hs public.hoc_sinh; bai uuid;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  select b.id into bai from public.bai_lam b where b.hoc_sinh_id = hs.id and b.loai = 'nghe' and b.ma_bai = p_bai
  order by b.tao_luc desc limit 1;
  if bai is null then return false; end if;
  update public.ln_cau l set tu_sua_luc = coalesce(l.tu_sua_luc, now())
  where l.bai_lam_id = bai and l.ma_cau = p_cau
    and exists (select 1 from public.cau_tra_loi c where c.bai_lam_id = bai and c.ma_cau = p_cau and c.dung is false);
  return found;
end $$;
revoke execute on function public.ln_tu_sua(text, text, text) from public;
grant execute on function public.ln_tu_sua(text, text, text) to anon, authenticated;

-- ===== 5. Khối "Đôi tai của bạn" =====
-- Trả về: { viec: { NG1: { bac 0–4, dung, tong, bai } … }, truot: { "am-cuoi": n, … }, tuSua: n, soBai: n,
--           tuan: [ { tuan, phut, dung, tong, giot } ] }
create or replace function noi_bo.ln_khoi_nghe(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with dau as (   -- lần nộp đầu của mỗi bài, 28 ngày gần nhất
    select b.id, b.ma_bai, b.tao_luc, l.lan_nghe, l.cham, l.giong, l.tu_moi_phut, l.do_dai_giay,
           (coalesce(l.giong, 'Mỹ') <> 'Mỹ' or coalesce(l.do_dai_giay, 0) >= 90 or coalesce(l.tu_moi_phut, 0) >= 140) kho
    from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and b.tao_luc > now() - interval '28 days'),
  cau as (
    select d.*, q.viec, q.loi, q.doi_cach, c.chac,
           (c.dung or q.loi = 'chinh-ta') dung_nghe,
           (d.lan_nghe <= 2 and not d.cham) dk_thi
    from dau d join public.cau_tra_loi c on c.bai_lam_id = d.id join public.ln_cau q on q.bai_lam_id = d.id and q.ma_cau = c.ma_cau
    where q.viec is not null and c.dung is not null),
  gan_nhat as (   -- bài gần nhất có câu NG2: còn lỗi đuôi hay a/the không
    select bool_or(loi in ('am-cuoi', 'mao-tu')) giai_ma from cau
    where viec = 'NG2' and id = (select id from cau where viec = 'NG2' order by tao_luc desc limit 1)),
  tinh as (
    select viec, count(*) tong, count(*) filter (where dung_nghe) dung, count(distinct id) so_bai,
      count(*) filter (where dk_thi) n_thi, count(distinct id) filter (where dk_thi) b_thi,
      count(*) filter (where dk_thi and dung_nghe) d_thi,
      count(*) filter (where dk_thi and coalesce(chac, '') <> 'doan') n_thi_kd,
      count(*) filter (where dk_thi and dung_nghe and coalesce(chac, '') <> 'doan') d_thi_kd,
      bool_or(dk_thi and kho) co_kho,
      count(*) filter (where chac = 'chac') n_chac, count(*) filter (where chac = 'chac' and not dung_nghe) chac_sai,
      bool_or(doi_cach = 'ca-cau' and dung_nghe) co_ca_cau
    from cau group by viec),
  bac as (
    select t.viec, t.dung, t.tong, t.so_bai,
      least(
        case
          when t.n_thi >= 10 and t.b_thi >= 3 and t.co_kho and t.n_thi_kd > 0 and t.d_thi_kd >= 0.7 * t.n_thi_kd
               and t.chac_sai <= 0.15 * t.n_chac and t.d_thi >= 0.7 * t.n_thi then 4
          when t.n_thi >= 6 and t.b_thi >= 2 and t.d_thi >= 0.7 * t.n_thi then 3
          when t.dung >= 0.7 * t.tong then 2
          else 1 end,
        case when t.viec = 'NG2' and coalesce((select giai_ma from gan_nhat), false) then 2
             when t.viec = 'NG4' and not coalesce(t.co_ca_cau, false) then 3 else 4 end) bac
    from tinh t),
  tuan as (
    select b.tuan, round(coalesce(sum(b.thoi_gian_phut), 0), 1) phut,
      sum(b.diem) filter (where l.lan = 1) dung, sum(b.diem_toi_da) filter (where l.lan = 1) tong
    from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and b.tuan is not null group by b.tuan)
  select jsonb_build_object(
    'viec', coalesce((select jsonb_object_agg(viec, jsonb_build_object('bac', bac, 'dung', dung, 'tong', tong, 'bai', so_bai)) from bac), '{}'::jsonb),
    'truot', coalesce((select jsonb_object_agg(loi, n) from (select loi, count(*) n from cau where loi is not null group by loi) x), '{}'::jsonb),
    'tuSua', (select count(*) from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
              where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and q.tu_sua_luc is not null),
    'soBai', (select count(*) from dau),
    'tuan', coalesce((select jsonb_agg(jsonb_build_object('tuan', tuan, 'phut', phut, 'dung', dung, 'tong', tong,
              'giot', phut >= 24 and tong > 0 and dung >= 0.7 * tong) order by tuan) from tuan), '[]'::jsonb))
$$;

create or replace function public.ln_doi_tai(p_ma text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  return noi_bo.ln_khoi_nghe(hs.id);
end $$;

revoke execute on function noi_bo.ln_viec(text, text, text), noi_bo.ln_khoi_nghe(uuid) from public, anon, authenticated;
revoke execute on function public.ln_doi_tai(text) from public;
grant execute on function public.ln_doi_tai(text) to anon, authenticated;

commit;
