-- Luyện nghe → MỘT hồ sơ quản lý học sinh, hai cửa xem cùng đọc (cô Trang duyệt 5 khối, 08/12/2026 tối).
-- Bản phác: "11 TRUYỀN THÔNG/THIẾT KẾ LẠI WEBSITE/LUYEN NGHE DOT 4/HO SO NGHE 08-12/XEM TRUOC SAU.html".
--
-- Năm luật đo:
--   1. Chỉ lần nộp đầu của mỗi bài là số đo năng lực. Lần làm lại (đã thấy đáp án) chỉ tính phút nghe và chỗ tự sửa.
--   2. Mỗi việc NG1–NG5 cần ít nhất 4 câu, từ ít nhất 2 bài, mới xếp bậc; ít hơn thì bac = 0 ("đang nghe thêm n/4").
--   3. Bậc chốt theo từng tuần học (tuần lịch của khoá, tuần 1 = 14/12/2026, nghỉ Tết 01/02–14/02/2027 gộp vào tuần 7):
--      bậc của tuần W tính trên lần nộp đầu của các tuần W-3..W. Lịch sử không mất khi cửa sổ 4 tuần trôi.
--   4. Máy chủ tự xếp kiểu lỗi của câu điền sai ngay trong ln_nop (cùng luật hàm chanDoan của trang). ln_ghi_loi không nhận
--      kiểu lỗi từ máy học sinh nữa.
--   5. Câu "nhận ra ý nói lại bằng lời khác" thuộc NG4 (trước đây bị gộp nhầm vào NG1).
-- Hai cửa xem: public.ln_doi_tai(p_ma) cho học sinh và ba mẹ (hoc-sinh/ho-so ?man=nghe, trang Luyện nghe);
--              public.ln_ho_so_hs(p_hs) cho hồ sơ quản lý (cô, nhân sự, ba mẹ đã đăng nhập; quyền như bảng bai_lam).
-- Khối trả về giữ các khoá cũ (viec, truot, tuSua, soBai, tuan) và thêm lichSu, bai, tuanNay.

begin;

-- ===== 1. Gộp tên kỹ năng nghe về năm việc: thêm "lời khác", "nói lại" cho NG4 =====
create or replace function noi_bo.ln_viec(p_loai text, p_ky_nang_nghe text, p_viec text default null) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_viec in ('NG1', 'NG2', 'NG3', 'NG4', 'NG5') then p_viec
    when coalesce(p_ky_nang_nghe, '') ~ '(ý chính)' then 'NG3'
    when coalesce(p_ky_nang_nghe, '') ~ '(suy ra|đoán nghĩa|thái độ|cảm xúc)' then 'NG5'
    when coalesce(p_ky_nang_nghe, '') ~ '(cách nói khác|đổi cách nói|lời khác|nói lại)' then 'NG4'
    when p_loai = 'dien' and coalesce(p_ky_nang_nghe, '') ~ '(cụm|động từ|âm cuối)' then 'NG2'
    when coalesce(p_ky_nang_nghe, '') ~ '(chi tiết|nơi chốn|địa điểm|số|thời gian|giờ|trình tự|màu|liệt kê)' then 'NG1'
    when p_loai = 'dien' then 'NG2'
    else 'NG1' end
$$;
-- Câu đã ghi theo luật cũ: sửa lại việc theo tên kỹ năng trong đáp án.
update public.ln_cau q set viec = noi_bo.ln_viec(d.noi_dung->'cau'->q.ma_cau->>'loai', d.noi_dung->'cau'->q.ma_cau->>'kyNangNghe',
                                                  d.noi_dung->'cau'->q.ma_cau->>'viec')
from public.bai_lam b join public.dap_an_nghe d on d.ma_bai = b.ma_bai
where b.id = q.bai_lam_id and d.noi_dung->'cau' ? q.ma_cau
  and q.viec is distinct from noi_bo.ln_viec(d.noi_dung->'cau'->q.ma_cau->>'loai', d.noi_dung->'cau'->q.ma_cau->>'kyNangNghe',
                                            d.noi_dung->'cau'->q.ma_cau->>'viec');

-- ===== 2. Xếp kiểu lỗi ở máy chủ (cùng luật hàm chanDoan trong nghe.html) =====
create or replace function noi_bo.ln_chuan(s text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(translate(lower(coalesce(s, '')), '‘’', ''''''),
    '^[\s.,;:!?"''“”]+|[\s.,;:!?"''“”]+$', '', 'g'), '\s+', ' ', 'g')
$$;
create or replace function noi_bo.ln_khoang_cach(a text, b text) returns int
language plpgsql immutable set search_path = '' as $$
declare m int := length(a); n int := length(b); truoc int[]; nay int[]; i int; j int;
begin
  if m = 0 then return n; end if;
  if n = 0 then return m; end if;
  truoc := array(select generate_series(0, n));
  for i in 1..m loop
    nay := array[i];
    for j in 1..n loop
      nay := nay || least(truoc[j + 1] + 1, nay[j] + 1, truoc[j] + case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end);
    end loop;
    truoc := nay;
  end loop;
  return truoc[n + 1];
end $$;
-- Hai từ chỉ khác nhau ở đuôi s, es, ed, d, ing.
create or replace function noi_bo.ln_khac_am_cuoi(a text, b text) returns boolean
language sql immutable set search_path = '' as $$
  select length(ngan) > 1 and left(dai, length(ngan)) = ngan and substr(dai, length(ngan) + 1) ~ '^(s|es|ed|d|ing)$'
  from (select case when length(a) >= length(b) then a else b end dai, case when length(a) >= length(b) then b else a end ngan) x
$$;
create or replace function noi_bo.ln_chan_doan(p_tra text, p_dap_an jsonb) returns text
language plpgsql immutable set search_path = '' as $$
declare t text := noi_bo.ln_chuan(p_tra); d text; kc int := 1000000; k int; x text;
  tu text[]; tu_da text[]; i int; lech int := 0; cung boolean := true; thieu int; thua int;
begin
  if t = '' then return 'bo-trong'; end if;
  for x in select jsonb_array_elements_text(noi_bo.ld_mang(p_dap_an)) loop
    k := noi_bo.ln_khoang_cach(t, noi_bo.ln_chuan(x));
    if k < kc then kc := k; d := noi_bo.ln_chuan(x); end if;
  end loop;
  if d is null then return 'nghe-khac'; end if;
  tu := string_to_array(t, ' '); tu_da := string_to_array(d, ' ');
  if cardinality(tu) > 4 then return 'qua-dai'; end if;
  if array_to_string(array(select w from unnest(tu) with ordinality u(w, o) where w not in ('a', 'an', 'the') order by o), ' ')
     = array_to_string(array(select w from unnest(tu_da) with ordinality u(w, o) where w not in ('a', 'an', 'the') order by o), ' ') then
    return 'mao-tu';
  end if;
  if cardinality(tu) = cardinality(tu_da) then
    for i in 1..cardinality(tu) loop
      if tu[i] = tu_da[i] then continue; end if;
      if noi_bo.ln_khac_am_cuoi(tu[i], tu_da[i]) then lech := lech + 1; else cung := false; end if;
    end loop;
    if cung and lech > 0 then return 'am-cuoi'; end if;
  end if;
  select count(*) into thieu from unnest(tu_da) w where w <> all (tu);
  select count(*) into thua from unnest(tu) w where w <> all (tu_da);
  if thua = 0 and thieu > 0 then return 'thieu-tu'; end if;
  if thieu = 0 and thua > 0 then return 'thua-tu'; end if;
  -- Số khác nhau (78 thành 87) là tai nghe nhầm, không phải chính tả.
  if array_to_string(array(select (regexp_matches(t, '\d+', 'g'))[1]), ' ')
     <> array_to_string(array(select (regexp_matches(d, '\d+', 'g'))[1]), ' ') then return 'nghe-khac'; end if;
  if kc <= greatest(1, floor(length(d) * 0.2)) then return 'chinh-ta'; end if;
  return 'nghe-khac';
end $$;

-- ln_nop: như bản 20261211000001, thêm một việc: câu điền sai được máy chủ xếp kiểu lỗi ngay khi ghi.
create or replace function public.ln_nop(p_ma text, p_bai text, p_tra_loi jsonb, p_lan_nghe integer default 0,
  p_phut numeric default null, p_chi_tiet jsonb default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare hs public.hoc_sinh; da jsonb; kq jsonb; bai uuid; lan int; nay timestamptz := now(); r record;
  ct jsonb := coalesce(p_chi_tiet, '{}'::jsonb); cc jsonb; do_dai numeric; so_tu int; dung_cau boolean;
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
    dung_cau := (kq->'chiTiet'->r.key->>'dung')::boolean;
    insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da, chac)
    values (bai, r.key, coalesce(nullif(r.value->>'nhom', ''), 'Khác'),
      (select c.ma from public.chu_de c where c.ma = r.value->>'chuDe'),
      (select k.ma from public.ky_nang k where k.ma = r.value->>'kyNang'),
      case when r.value->>'bloom' in ('Nhớ','Hiểu','Vận dụng','Phân tích','Đánh giá','Sáng tạo') then r.value->>'bloom' end,
      dung_cau, (kq->'chiTiet'->r.key->>'diem')::numeric, coalesce((r.value->>'diem')::numeric, 0),
      case when cc->>'chac' in ('chac', 'hoi', 'doan') then cc->>'chac' end);
    insert into public.ln_cau (bai_lam_id, ma_cau, viec, doi_cach, loi)
    values (bai, r.key, noi_bo.ln_viec(r.value->>'loai', r.value->>'kyNangNghe', r.value->>'viec'),
      case when r.value->>'doiCach' in ('mot-tu', 'ca-cau') then r.value->>'doiCach' end,
      case when r.value->>'loai' = 'dien' and dung_cau is false
           then noi_bo.ln_chan_doan(coalesce(p_tra_loi, '{}'::jsonb)->>r.key, r.value->'dapAn') end);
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

-- Trang cũ vẫn gọi ln_ghi_loi sau khi nộp: không nhận kiểu lỗi từ máy học sinh nữa (máy chủ đã tự xếp).
create or replace function public.ln_ghi_loi(p_ma text, p_bai text, p_loi jsonb) returns int
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform noi_bo.ld_hoc_sinh(p_ma);
  return 0;
end $$;

-- ===== 3. Tuần học của khoá =====
-- Tuần 1 bắt đầu thứ Hai 14/12/2026. Nghỉ Tết 01/02–14/02/2027 gộp vào tuần 7; tuần 8 bắt đầu 15/02/2027.
-- Bài làm trước 14/12 (thử) tính vào tuần 1.
create or replace function noi_bo.ln_tuan_lich(d date) returns int
language sql immutable set search_path = '' as $$
  select case when d < date '2027-02-01' then greatest(1, (d - date '2026-12-14') / 7 + 1)
              when d < date '2027-02-15' then 7
              else 8 + (d - date '2027-02-15') / 7 end
$$;
create or replace function noi_bo.ln_ngay_tuan(w int) returns date
language sql immutable set search_path = '' as $$
  select case when w <= 7 then date '2026-12-14' + 7 * (greatest(w, 1) - 1) else date '2027-02-15' + 7 * (w - 8) end
$$;

-- ===== 4. Bậc năm việc của tuần W (lần nộp đầu của các tuần W-3..W) =====
create or replace function noi_bo.ln_bac(p_hs uuid, p_w int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with dau as (
    select b.id, b.tao_luc, l.lan_nghe, l.cham,
           (coalesce(l.giong, 'Mỹ') <> 'Mỹ' or coalesce(l.do_dai_giay, 0) >= 90 or coalesce(l.tu_moi_phut, 0) >= 140) kho
    from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
    where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1
      and noi_bo.ln_tuan_lich(b.ngay) between p_w - 3 and p_w),
  cau as (
    select d.*, q.viec, q.loi, q.doi_cach, c.chac,
           (c.dung or q.loi = 'chinh-ta') dung_nghe,       -- chính tả không hạ bậc nghe
           (d.lan_nghe <= 2 and not d.cham) dk_thi
    from dau d join public.cau_tra_loi c on c.bai_lam_id = d.id join public.ln_cau q on q.bai_lam_id = d.id and q.ma_cau = c.ma_cau
    where q.viec is not null and c.dung is not null),
  gan_nhat as (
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
      case when t.tong < 4 or t.so_bai < 2 then 0     -- luật 2: chưa đủ căn cứ
      else least(
        case
          when t.n_thi >= 10 and t.b_thi >= 3 and t.co_kho and t.n_thi_kd > 0 and t.d_thi_kd >= 0.7 * t.n_thi_kd
               and t.chac_sai <= 0.15 * t.n_chac and t.d_thi >= 0.7 * t.n_thi then 4
          when t.n_thi >= 6 and t.b_thi >= 2 and t.d_thi >= 0.7 * t.n_thi then 3
          when t.dung >= 0.7 * t.tong then 2
          else 1 end,
        case when t.viec = 'NG2' and coalesce((select giai_ma from gan_nhat), false) then 2
             when t.viec = 'NG4' and not coalesce(t.co_ca_cau, false) then 3 else 4 end) end bac
    from tinh t)
  select coalesce(jsonb_object_agg(viec, jsonb_build_object('bac', bac, 'dung', dung, 'tong', tong, 'bai', so_bai)), '{}'::jsonb) from bac
$$;

-- ===== 5. Khối nghe của hồ sơ (một nguồn cho hai cửa) =====
-- Trả về: { tuanNay, viec{NG1..: bac 0–4, dung, tong, bai}, truot{loi: n}, tuSua, soBai,
--           tuan[{tuan (tuần của bài), phut, dung, tong, giot}],
--           lichSu[{tuan, tu, viec{...}, truot{...}, tuSua, phut, dung, tong, giot, soBai}],
--           bai[{ma, ten, tuan, tuanLich, ngay, dung, tong, lanNghe, cham, chacSai[], truot{}, tuSua, phut, soLan}] }
-- p_ngay: ngày xem (mặc định hôm nay). Máy chủ thử đặt "ln.ngay_thu" để xem như đang ở một tuần khác.
drop function if exists noi_bo.ln_khoi_nghe(uuid);
create function noi_bo.ln_khoi_nghe(p_hs uuid, p_ngay date default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare w_nay int := noi_bo.ln_tuan_lich(coalesce(p_ngay, nullif(current_setting('ln.ngay_thu', true), '')::date,
    (now() at time zone 'Asia/Ho_Chi_Minh')::date)); w_dau int; ls jsonb := '[]'::jsonb; w int;
  dau_tuan record; truot jsonb; tu_sua int;
begin
  select min(noi_bo.ln_tuan_lich(b.ngay)) into w_dau from public.bai_lam b where b.hoc_sinh_id = p_hs and b.loai = 'nghe';
  if w_dau is not null then
    for w in greatest(w_dau, w_nay - 29)..w_nay loop
      select coalesce(sum(b.thoi_gian_phut), 0) phut, sum(b.diem) filter (where l.lan = 1) dung,
             sum(b.diem_toi_da) filter (where l.lan = 1) tong, count(*) filter (where l.lan = 1) so_bai
        into dau_tuan
        from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and noi_bo.ln_tuan_lich(b.ngay) = w;
      select coalesce(jsonb_object_agg(loi, n), '{}'::jsonb) into truot from (
        select q.loi, count(*) n from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and q.loi is not null and noi_bo.ln_tuan_lich(b.ngay) = w
        group by q.loi) x;
      select count(*) into tu_sua from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and q.tu_sua_luc is not null
          and noi_bo.ln_tuan_lich((q.tu_sua_luc at time zone 'Asia/Ho_Chi_Minh')::date) = w;
      ls := ls || jsonb_build_object('tuan', w, 'tu', to_char(noi_bo.ln_ngay_tuan(w), 'DD/MM'), 'viec', noi_bo.ln_bac(p_hs, w),
        'truot', truot, 'tuSua', tu_sua, 'phut', round(dau_tuan.phut, 1), 'dung', dau_tuan.dung, 'tong', dau_tuan.tong,
        'soBai', dau_tuan.so_bai,
        'giot', dau_tuan.phut >= 24 and coalesce(dau_tuan.tong, 0) > 0 and dau_tuan.dung >= 0.7 * dau_tuan.tong);
    end loop;
  end if;
  return jsonb_build_object(
    'tuanNay', w_nay,
    'viec', noi_bo.ln_bac(p_hs, w_nay),
    'truot', coalesce((select jsonb_object_agg(loi, n) from (
        select q.loi, count(*) n from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1 and q.loi is not null
          and noi_bo.ln_tuan_lich(b.ngay) between w_nay - 3 and w_nay group by q.loi) x), '{}'::jsonb),
    'tuSua', (select count(*) from public.ln_cau q join public.bai_lam b on b.id = q.bai_lam_id
              where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and q.tu_sua_luc is not null),
    'soBai', (select count(*) from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
              where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1),
    'tuan', coalesce((select jsonb_agg(jsonb_build_object('tuan', tuan, 'phut', phut, 'dung', dung, 'tong', tong,
              'giot', phut >= 24 and tong > 0 and dung >= 0.7 * tong) order by tuan) from (
        select b.tuan, round(coalesce(sum(b.thoi_gian_phut), 0), 1) phut,
          sum(b.diem) filter (where l.lan = 1) dung, sum(b.diem_toi_da) filter (where l.lan = 1) tong
        from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and b.tuan is not null group by b.tuan) t), '[]'::jsonb),
    'lichSu', ls,
    'bai', coalesce((select jsonb_agg(x order by x->>'ngay' desc, x->>'ma') from (
        select jsonb_build_object('ma', b.ma_bai, 'ten', regexp_replace(coalesce(b.ten_bai, b.ma_bai), ' \(lần \d+\)$', ''),
          'tuan', b.tuan, 'tuanLich', noi_bo.ln_tuan_lich(b.ngay), 'ngay', b.ngay, 'dung', b.diem, 'tong', b.diem_toi_da,
          'lanNghe', l.lan_nghe, 'cham', l.cham,
          'chacSai', coalesce((select jsonb_agg(c.ma_cau order by c.ma_cau) from public.cau_tra_loi c
              left join public.ln_cau q on q.bai_lam_id = c.bai_lam_id and q.ma_cau = c.ma_cau
              where c.bai_lam_id = b.id and c.chac = 'chac' and c.dung is false and coalesce(q.loi, '') <> 'chinh-ta'), '[]'::jsonb),
          'truot', coalesce((select jsonb_object_agg(loi, n) from (select q.loi, count(*) n from public.ln_cau q
              where q.bai_lam_id = b.id and q.loi is not null group by q.loi) y), '{}'::jsonb),
          'tuSua', (select count(*) from public.ln_cau q join public.bai_lam b2 on b2.id = q.bai_lam_id
              where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe' and q.tu_sua_luc is not null),
          'phut', (select round(coalesce(sum(b2.thoi_gian_phut), 0), 1) from public.bai_lam b2
              where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe'),
          'soLan', (select count(*) from public.bai_lam b2 where b2.hoc_sinh_id = p_hs and b2.ma_bai = b.ma_bai and b2.loai = 'nghe')) x
        from public.bai_lam b join public.ln_lam l on l.bai_lam_id = b.id
        where b.hoc_sinh_id = p_hs and b.loai = 'nghe' and l.lan = 1
        order by b.ngay desc limit 60) z), '[]'::jsonb));
end $$;

-- Cửa của hồ sơ quản lý: ai xem được bài làm của bạn (noi_bo.xem_duoc_hs) thì xem được khối nghe.
create or replace function public.ln_ho_so_hs(p_hs uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not noi_bo.xem_duoc_hs(p_hs) then raise exception 'Bạn chưa có quyền xem hồ sơ này.'; end if;
  return noi_bo.ln_khoi_nghe(p_hs);
end $$;

revoke execute on function noi_bo.ln_khoi_nghe(uuid, date), noi_bo.ln_chuan(text), noi_bo.ln_khoang_cach(text, text), noi_bo.ln_khac_am_cuoi(text, text),
  noi_bo.ln_chan_doan(text, jsonb), noi_bo.ln_tuan_lich(date), noi_bo.ln_ngay_tuan(int), noi_bo.ln_bac(uuid, int)
  from public, anon, authenticated;
revoke execute on function public.ln_ho_so_hs(uuid) from public, anon;
grant execute on function public.ln_ho_so_hs(uuid) to authenticated;

commit;
