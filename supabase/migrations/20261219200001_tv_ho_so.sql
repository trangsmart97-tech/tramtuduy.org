-- Từ vựng vào hồ sơ (phiên "Từ vựng vào hồ sơ", 13/12/2026). CHƯA ÁP: chờ cô Trang duyệt 8:30 14/12 và phiên Review mã.
-- Thử trên PGlite: node cong-cu/tu-vung/thu_ho_so_tv.mjs (mô phỏng 14–25/12, áp migration giữa chừng để thử phần điền bù).
-- Không đổi bảng cũ, không xoá dữ liệu. Ba việc:
--   1. tv_bac: nhật ký mỗi lần một từ đổi bậc (kể cả lúc lên Tự dùng khi bạn mở thư cô Nguyên — việc này tv_luot không ghi).
--      Trigger trên tv_hs_tu ghi; lần áp đầu tiên điền bù từ tv_luot (bac_truoc, bac_sau) và từ tv_hs_tu.
--   2. tv_ghi: máy cũ (ví dụ iPad mất mạng, gửi muộn) không ghi đè trạng thái mới hơn của một từ (so chi_tiet.lan);
--      ngày học của lần gửi được đưa vào nhật ký bậc.
--   3. tv_ho_so(p_ma, p_ngay): khối Từ vựng cho hồ sơ (trang bạn và trang ba mẹ), Phòng học và Kế hoạch tuần. Chỉ đọc.
-- Luật hồ sơ: hàm trả số đếm (x, y), không trả phần trăm.

begin;

-- ===== 1. Nhật ký đổi bậc =====
create table if not exists public.tv_bac (
  id bigint generated always as identity primary key,
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  tu_id text not null,
  bac_truoc smallint check (bac_truoc between 1 and 4),          -- null: lần đầu gặp từ
  bac_sau smallint not null check (bac_sau between 1 and 4),
  ngay date not null,                                            -- ngày học (giờ Việt Nam)
  luc timestamptz not null default now(),
  nguon text not null default 'ghi' check (nguon in ('ghi', 'bu'))  -- bu: điền bù lúc áp migration
);
create index if not exists tv_bac_hs on public.tv_bac (hoc_sinh_id, ngay, tu_id);
alter table public.tv_bac enable row level security;
drop policy if exists doc_tv_bac on public.tv_bac;
create policy doc_tv_bac on public.tv_bac for select using (noi_bo.la_nhan_su());
revoke insert, update, delete on public.tv_bac from anon, authenticated;

-- Điền bù (chạy lại cũng không ghi đôi: chỉ điền cho từ chưa có dòng nào)
insert into public.tv_bac (hoc_sinh_id, tu_id, bac_truoc, bac_sau, ngay, luc, nguon)
select x.hoc_sinh_id, x.tu_id, x.truoc, x.bac_sau, x.ngay, x.luc, 'bu'
from (
  select l.hoc_sinh_id, l.tu_id, l.bac_sau, l.ngay, l.luc,
         lag(l.bac_sau) over w as truoc, row_number() over w as thu_tu
  from public.tv_luot l
  where l.bac_sau is not null
  window w as (partition by l.hoc_sinh_id, l.tu_id order by l.ngay, l.luc, l.nhan_luc, l.id)
) x
where (x.thu_tu = 1 or x.bac_sau is distinct from x.truoc)
  and not exists (select 1 from public.tv_bac b where b.hoc_sinh_id = x.hoc_sinh_id and b.tu_id = x.tu_id)
order by x.ngay, x.luc;

insert into public.tv_bac (hoc_sinh_id, tu_id, bac_truoc, bac_sau, ngay, luc, nguon)
select t.hoc_sinh_id, t.tu_id, b.bac_sau, t.bac, (t.cap_nhat at time zone 'Asia/Ho_Chi_Minh')::date, t.cap_nhat, 'bu'
from public.tv_hs_tu t
left join lateral (select b.bac_sau from public.tv_bac b where b.hoc_sinh_id = t.hoc_sinh_id and b.tu_id = t.tu_id
                   order by b.ngay desc, b.luc desc, b.id desc limit 1) b on true
where b.bac_sau is distinct from t.bac;

create or replace function noi_bo.tv_ghi_bac() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.bac is distinct from old.bac then
    insert into public.tv_bac (hoc_sinh_id, tu_id, bac_truoc, bac_sau, ngay)
    values (new.hoc_sinh_id, new.tu_id, case when tg_op = 'UPDATE' then old.bac end, new.bac,
            coalesce(nullif(current_setting('tv.ngay', true), '')::date, noi_bo.tv_hom_nay()));
  end if;
  return new;
end $$;
drop trigger if exists tv_hs_tu_bac on public.tv_hs_tu;
create trigger tv_hs_tu_bac after insert or update of bac on public.tv_hs_tu
  for each row execute function noi_bo.tv_ghi_bac();

-- Số nguyên trong chi_tiet (lan), kẹp trong 0..999999 (số quá lớn không làm hỏng lần ghi), chữ lạ thì 0
create or replace function noi_bo.tv_so(p jsonb) returns int
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number' then least(greatest((p #>> '{}')::numeric, 0), 999999)::int
              when p #>> '{}' ~ '^[0-9]{1,6}$' then (p #>> '{}')::int else 0 end
$$;

-- ===== 2. tv_ghi: như bản 20261217000001, thêm hai điều ở trên =====
create or replace function public.tv_ghi(p_ma text, p_luot jsonb default '[]'::jsonb, p_tu jsonb default '[]'::jsonb,
  p_buoi jsonb default null, p_ngay date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; r jsonb; so int := 0; cu int := 0; n int; v_ngay date; v_ngay_bac date; xt boolean;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if jsonb_typeof(coalesce(p_luot, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_tu, '[]'::jsonb)) <> 'array' then
    raise exception 'Dữ liệu chưa đúng dạng.'; end if;
  if jsonb_array_length(coalesce(p_luot, '[]'::jsonb)) > 300 or jsonb_array_length(coalesce(p_tu, '[]'::jsonb)) > 300
     or length(coalesce(p_buoi, '{}'::jsonb)::text) > 60000 then
    raise exception 'Một lần gửi nhiều quá. Bạn tải lại trang nhé.'; end if;
  xt := noi_bo.ld_xem_truoc(hs);
  v_ngay := case when xt then coalesce(p_ngay, noi_bo.tv_hom_nay()) else noi_bo.tv_hom_nay() end;
  -- Ngày ghi vào nhật ký bậc: ngày học muộn nhất trong lần gửi (học lúc mất mạng, gửi hôm sau vẫn đúng ngày học)
  v_ngay_bac := coalesce((select max((x->>'ngay')::date) from jsonb_array_elements(coalesce(p_luot, '[]'::jsonb)) x
                          where x->>'ngay' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'), v_ngay);
  if not xt then v_ngay_bac := least(greatest(v_ngay_bac, v_ngay - 7), v_ngay); end if;
  perform set_config('tv.ngay', v_ngay_bac::text, true);
  for r in select * from jsonb_array_elements(coalesce(p_luot, '[]'::jsonb)) loop
    insert into public.tv_luot (id, hoc_sinh_id, tu_id, bai_tap, dang, buoc, dung, gan_dung, chac, tra_loi, giay, ngay, luc,
      bac_truoc, bac_sau, kc_sau, hen_sau)
    values ((r->>'id')::uuid, hs.id, r->>'tu', left(r->>'baiTap', 80), r->>'dang', r->>'buoc',
      (r->>'dung')::boolean, coalesce((r->>'ganDung')::boolean, false),
      case when r->>'chac' in ('chac', 'hoi', 'doan') then r->>'chac' end, left(r->>'traLoi', 400),
      least(greatest(coalesce((r->>'giay')::numeric, 0), 0), 3600),
      coalesce((r->>'ngay')::date, v_ngay), coalesce((r->>'luc')::timestamptz, now()),
      (r->>'bacTruoc')::smallint, (r->>'bacSau')::smallint, least((r->>'kcSau')::int, 400)::smallint, (r->>'henSau')::date)
    on conflict (id) do nothing;
    so := so + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_tu, '[]'::jsonb)) loop
    insert into public.tv_hs_tu (hoc_sinh_id, tu_id, bac, hen, kc, chi_tiet, cap_nhat)
    values (hs.id, r->>'id', (r->>'bac')::smallint, (r->>'hen')::date, least((r->>'kc')::int, 400)::smallint,
      coalesce(r->'ct', '{}'::jsonb), now())
    on conflict (hoc_sinh_id, tu_id) do update set bac = excluded.bac, hen = excluded.hen, kc = excluded.kc,
      chi_tiet = excluded.chi_tiet, cap_nhat = now()
      where not (excluded.chi_tiet ? 'lan') or noi_bo.tv_so(excluded.chi_tiet->'lan') >= noi_bo.tv_so(public.tv_hs_tu.chi_tiet->'lan');
    get diagnostics n = row_count;
    if n = 0 then cu := cu + 1; end if;           -- trạng thái cũ hơn trên kho: bỏ qua (lượt vẫn ở tv_luot)
  end loop;
  if p_buoi is not null then
    insert into public.tv_buoi (hoc_sinh_id, ngay, trang_thai, cap_nhat, xong_luc)
    values (hs.id, v_ngay, p_buoi, now(), case when p_buoi->>'xong' = 'true' then now() end)
    on conflict (hoc_sinh_id, ngay) do update set trang_thai = excluded.trang_thai, cap_nhat = now(),
      xong_luc = coalesce(public.tv_buoi.xong_luc, excluded.xong_luc);
  end if;
  return jsonb_build_object('ok', true, 'soLuot', so, 'boQuaCu', cu);
end $$;

-- ===== 3. Khối Từ vựng cho hồ sơ =====
-- Trả số đếm thô; trang tự viết "x trên y", không phần trăm. Tên từ (chữ, nghĩa, tuần) trang lấy ở /tu-vung/du-lieu/muc-luc.json.
--   bac [Gặp, Hiểu, Chọn đúng, Tự dùng] (tới hết ngày homNay) · daGap · tu[[mã, bậc]] · tuanNay{…} · theoTuan[{dau, bac, daGap, ngayHoc, phut}]
--   vietDung{tap, dung, ngheViet, ngheVietDung} · nhoLau{dung, tong} · tuSua{dung, tong} · canGo[≤3] · cau{…} · cauHay[≤3]
--   ngayHoc[] (42 ngày, Phòng học dùng thay localStorage) · denHan · henMai · capNhat
create or replace function public.tv_ho_so(p_ma text, p_ngay date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; v_ngay date := noi_bo.tv_hom_nay(); v_dau date; v_tuan1 date := noi_bo.ld_tuan_1();
  v_mai date; v_ngay_co int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  if p_ngay is not null and noi_bo.ld_xem_truoc(hs) then v_ngay := p_ngay; end if;   -- chỉ tài khoản xem trước của cô
  v_dau := v_ngay - (extract(isodow from v_ngay)::int - 1);                         -- thứ Hai của tuần
  v_mai := v_ngay + case when extract(isodow from v_ngay) = 6 then 2 else 1 end;    -- ngày học kế tiếp (bỏ Chủ nhật)
  v_ngay_co := least(extract(isodow from v_ngay)::int, 6);                          -- số ngày học đã qua trong tuần, tối đa 6
  return (
  with l as (   -- lượt chính (bỏ lần viết lại sau gợi ý ":lai"), chỉ tới hết ngày v_ngay
    select x.*, lag(x.ngay) over (partition by x.tu_id order by x.ngay, x.luc, x.id) as ngay_truoc
    from public.tv_luot x where x.hoc_sinh_id = hs.id and x.ngay <= v_ngay and coalesce(x.bai_tap, '') not like '%:lai'
  ), lai as (
    select x.* from public.tv_luot x where x.hoc_sinh_id = hs.id and x.ngay <= v_ngay and x.bai_tap like '%:lai'
  ), b as (     -- nhật ký bậc tới hết ngày v_ngay
    select * from public.tv_bac where hoc_sinh_id = hs.id and ngay <= v_ngay
  ), tuan as (
    select g::date as dau from generate_series(least(v_tuan1, v_dau), v_dau, interval '7 days') g
  ), chot as (  -- bậc của mỗi từ vào cuối mỗi tuần (Chủ nhật, hoặc hôm nay với tuần này)
    select t.dau, s.tu_id, s.bac_sau
    from tuan t
    join lateral (select distinct on (b.tu_id) b.tu_id, b.bac_sau from b
                  where b.ngay <= least(t.dau + 6, v_ngay) order by b.tu_id, b.ngay desc, b.luc desc, b.id desc) s on true
  ), buoi as (
    select ngay from public.tv_buoi where hoc_sinh_id = hs.id and xong_luc is not null and ngay <= v_ngay
  ), sai_chac as (   -- chắc mà sai trong 14 ngày, sau đó chưa đúng lại
    select distinct on (l.tu_id) l.tu_id, l.ngay, l.dang from l
    where l.chac = 'chac' and l.dung = false and l.ngay > v_ngay - 14
      and not exists (select 1 from l l2 where l2.tu_id = l.tu_id and l2.dung and (l2.ngay, l2.luc) > (l.ngay, l.luc))
    order by l.tu_id, l.ngay desc, l.luc desc
  )
  select jsonb_build_object(
    'homNay', v_ngay, 'dauTuan', v_dau, 'tuan1', v_tuan1,
    'capNhat', (select max(nhan_luc) from public.tv_luot where hoc_sinh_id = hs.id),
    -- bậc hiện tại lấy từ nhật ký (cùng nguồn với theoTuan); công cụ đối chiếu so với tv_hs_tu mỗi đêm
    'bac', (select jsonb_build_array(count(*) filter (where c.bac_sau = 1), count(*) filter (where c.bac_sau = 2),
                                     count(*) filter (where c.bac_sau = 3), count(*) filter (where c.bac_sau = 4)) from chot c where c.dau = v_dau),
    'daGap', (select count(*) from chot c where c.dau = v_dau),
    'tu', coalesce((select jsonb_agg(jsonb_build_array(c.tu_id, c.bac_sau) order by c.bac_sau desc, c.tu_id)
                    from chot c where c.dau = v_dau), '[]'::jsonb),   -- [mã, bậc] từng từ: ô vuông bạn bấm xem
    'denHan', (select count(*) from public.tv_hs_tu where hoc_sinh_id = hs.id and hen <= v_ngay),
    'henMai', (select count(*) from public.tv_hs_tu where hoc_sinh_id = hs.id and hen = v_mai),
    'tuanNay', jsonb_build_object(
      'ngayHoc', (select count(*) from buoi where ngay >= v_dau),
      'ngayLuyen', (select count(distinct ngay) from l where ngay >= v_dau),
      'ngayCo', v_ngay_co,
      'luot', (select count(*) from l where ngay >= v_dau),
      'phut', (select round(coalesce(sum(least(giay, 120)), 0) / 60.0) from public.tv_luot
               where hoc_sinh_id = hs.id and ngay between v_dau and v_ngay),
      'moi', (select count(*) from b where bac_truoc is null and ngay >= v_dau),
      'lenBac', (select count(distinct tu_id) from b where bac_truoc is not null and bac_sau > bac_truoc and ngay >= v_dau),
      'tuDung', coalesce((select jsonb_agg(distinct tu_id) from b where bac_sau = 4 and coalesce(bac_truoc, 0) < 4 and ngay >= v_dau), '[]'::jsonb)),
    'theoTuan', coalesce((select jsonb_agg(jsonb_build_object(
        'dau', t.dau,
        'bac', (select jsonb_build_array(count(*) filter (where c.bac_sau = 1), count(*) filter (where c.bac_sau = 2),
                                         count(*) filter (where c.bac_sau = 3), count(*) filter (where c.bac_sau = 4)) from chot c where c.dau = t.dau),
        'daGap', (select count(*) from chot c where c.dau = t.dau),
        'ngayHoc', (select count(*) from buoi where ngay between t.dau and t.dau + 6),
        'phut', (select round(coalesce(sum(least(giay, 120)), 0) / 60.0) from public.tv_luot
                 where hoc_sinh_id = hs.id and ngay between t.dau and least(t.dau + 6, v_ngay))) order by t.dau)
      from tuan t where t.dau >= v_tuan1 or exists (select 1 from b where b.ngay between t.dau and t.dau + 6)), '[]'::jsonb),
    'vietDung', jsonb_build_object(
      'tap', (select count(distinct tu_id) from l where dang = 'chinh-ta'),
      'dung', (select count(distinct tu_id) from l where dang = 'chinh-ta' and dung),
      'ngheViet', (select count(distinct tu_id) from l where bai_tap = 'chinh-ta-9c'),
      'ngheVietDung', (select count(distinct tu_id) from l where bai_tap = 'chinh-ta-9c' and dung)),
    'nhoLau', jsonb_build_object(   -- gặp lại sau từ 7 ngày trở lên
      'dung', (select count(*) from l where buoc in ('on', 'thu') and ngay - ngay_truoc >= 7 and dung),
      'tong', (select count(*) from l where buoc in ('on', 'thu') and ngay - ngay_truoc >= 7 and dung is not null)),
    'tuSua', jsonb_build_object(    -- viết lại đúng sau một gợi ý, 7 ngày gần nhất
      'dung', (select count(*) from lai where ngay > v_ngay - 7 and dung),
      'tong', (select count(*) from lai where ngay > v_ngay - 7)),
    'canGo', coalesce((select jsonb_agg(jsonb_build_object('tuId', s.tu_id, 'ngay', s.ngay, 'dang', s.dang) order by s.ngay desc)
                       from (select * from sai_chac order by ngay desc limit 3) s), '[]'::jsonb),
    'cau', (select jsonb_build_object('gui', count(*), 'daDoc', count(*) filter (where danh_gia is not null),
                                      'dung', count(*) filter (where danh_gia = 'dung'), 'cho', count(*) filter (where danh_gia is null))
            from public.tv_cau where hoc_sinh_id = hs.id),
    'cauHay', coalesce((select jsonb_agg(jsonb_build_object('tuId', c.tu_id, 'cau', c.cau, 'ngay', (c.cham_luc at time zone 'Asia/Ho_Chi_Minh')::date)
                                         order by c.cham_luc desc)
                        from (select * from public.tv_cau where hoc_sinh_id = hs.id and cau_hay and cham_luc > now() - interval '14 days'
                              order by cham_luc desc limit 3) c), '[]'::jsonb),
    'ngayHoc', coalesce((select jsonb_agg(ngay order by ngay) from buoi where ngay > v_ngay - 42), '[]'::jsonb)
  ));
end $$;

revoke execute on function noi_bo.tv_ghi_bac(), noi_bo.tv_so(jsonb) from public, anon, authenticated;
revoke execute on function public.tv_ho_so(text, date) from public;
grant execute on function public.tv_ho_so(text, date) to anon, authenticated;
grant execute on function public.tv_ghi(text, jsonb, jsonb, jsonb, date) to anon, authenticated;

commit;
