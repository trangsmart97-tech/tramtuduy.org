-- Gỡ điểm, đợt 2: câu luyện mới, kết quả lưu ở máy chủ, hỏi lại sau một tuần (QĐ-119, cô Trang duyệt mẫu 27/12/2026).
--
-- Mỗi điểm có chín câu mới: ba câu lượt 1, ba câu lượt 2, hai câu thử thách, một câu hỏi lại.
-- Luật:
--   1. Một ĐỢT gỡ bắt đầu khi có câu trả lời đầu tiên. Mỗi câu được thử hai lần, đúng ở lần hai vẫn tính đúng.
--   2. Đúng cả ba câu của một lượt: Đã gỡ. Sai thì làm lượt ba câu khác. Sai cả hai lượt: hẹn cô giải cùng (gap_co_luc),
--      từ hôm sau làm được đợt mới. Đợt chẵn đổi thứ tự hai lượt để bạn không gặp ngay ba câu vừa làm.
--   3. Gỡ xong bảy ngày thì hỏi lại một câu. Đúng: giữ nhãn. Sai: điểm về Cần gỡ, mở đợt mới.
--   4. Câu thử thách làm lúc nào cũng được, không đổi nhãn (ghi ở đợt 0).
--   5. Kết quả làm phiếu lần đầu không đổi.
-- Đáp án chỉ trả về khi câu ấy đã xong. Gửi lại một câu trả lời (mất mạng) thì nhận kết quả đã lưu, không tính thêm lần.

create table public.go_diem_cau (
  ma text primary key,
  diem text not null,
  vai text not null check (vai in ('luot1', 'luot2', 'thuThach', 'hoiLai')),
  thu_tu int not null default 1,
  noi_dung jsonb not null,   -- {loai, cau, luaChon}
  dap_an jsonb not null      -- {loai, dapAn | dung, bay, goiMo, giaiThich, meo}
);
create index go_diem_cau_diem on public.go_diem_cau (diem, vai, thu_tu);

create table public.go_diem_dot (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  diem text not null,
  dot int not null check (dot >= 1),
  ma_de text not null,       -- phiếu bạn mở điểm này ra để gỡ
  vong int not null default 1 check (vong in (1, 2)),
  bat_dau timestamptz not null default now(),
  xong_luc timestamptz,
  gap_co_luc timestamptz,
  hoi_luc timestamptz,
  hoi_dung boolean,
  primary key (hoc_sinh_id, diem, dot)
);

create table public.go_diem_tra (
  hoc_sinh_id uuid not null references public.hoc_sinh(id) on delete cascade,
  diem text not null,
  dot int not null,          -- 0 = câu thử thách
  ma_cau text not null references public.go_diem_cau(ma),
  lan_thu int not null check (lan_thu in (1, 2)),
  tra text not null,
  dung boolean not null,
  luc timestamptz not null default now(),
  primary key (hoc_sinh_id, diem, dot, ma_cau, lan_thu)
);

alter table public.go_diem_cau enable row level security;   -- có đáp án: không ai đọc thẳng
alter table public.go_diem_dot enable row level security;
alter table public.go_diem_tra enable row level security;
create policy doc_go_diem_dot on public.go_diem_dot for select using (noi_bo.la_nhan_su());
create policy doc_go_diem_tra on public.go_diem_tra for select using (noi_bo.la_nhan_su());
revoke all on public.go_diem_cau from anon, authenticated;
revoke all on public.go_diem_dot, public.go_diem_tra from anon;

create function noi_bo.go_ngay(t timestamptz) returns date
language sql immutable set search_path = '' as $$ select (t at time zone 'Asia/Ho_Chi_Minh')::date $$;

-- Bạn đang ở bước nào của điểm này. p_nop1 = giờ nộp lần đầu của phiếu đang mở: phiếu mới lại Cần gỡ thì mở đợt mới.
create function noi_bo.go_diem_hien(p_hs uuid, p_diem text, p_nop1 timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.go_diem_dot; nay date := noi_bo.go_ngay(now());
begin
  select * into r from public.go_diem_dot where hoc_sinh_id = p_hs and diem = p_diem order by dot desc limit 1;
  if not found then return jsonb_build_object('dot', 1, 'vong', 1, 'buoc', 'lam'); end if;
  if r.xong_luc is not null then
    if coalesce(r.hoi_dung, true) and r.xong_luc > p_nop1 then
      return jsonb_build_object('dot', r.dot, 'vong', r.vong,
        'buoc', case when r.hoi_dung is null and nay >= noi_bo.go_ngay(r.xong_luc) + 7 then 'hoiLai' else 'xong' end,
        'ngayXong', noi_bo.go_ngay(r.xong_luc),
        'ngayHoi', case when r.hoi_dung is null then noi_bo.go_ngay(r.xong_luc) + 7 end);
    end if;
    return jsonb_build_object('dot', r.dot + 1, 'vong', 1, 'buoc', 'lam', 'hoiSai', not coalesce(r.hoi_dung, true));
  end if;
  if r.gap_co_luc is not null then
    if nay > noi_bo.go_ngay(r.gap_co_luc) then
      return jsonb_build_object('dot', r.dot + 1, 'vong', 1, 'buoc', 'lam', 'lamLai', true);
    end if;
    return jsonb_build_object('dot', r.dot, 'vong', r.vong, 'buoc', 'gapCo', 'moLai', nay + 1);
  end if;
  return jsonb_build_object('dot', r.dot, 'vong', r.vong, 'buoc', 'lam');
end $$;

-- Câu của bước đang làm.
create function noi_bo.go_diem_vai(p_buoc text, p_dot int, p_vong int) returns text
language sql immutable set search_path = '' as $$
  select case when p_buoc = 'hoiLai' then 'hoiLai' when (p_dot % 2 = 1) = (p_vong = 1) then 'luot1' else 'luot2' end
$$;

-- Một câu như bạn được thấy: chưa xong thì không có đáp án; sai một lần thì có gợi ý.
create function noi_bo.go_diem_mot_cau(p_hs uuid, p_dot int, c public.go_diem_cau) returns jsonb
language sql stable security definer set search_path = '' as $$
  select c.noi_dung || jsonb_build_object('id', c.ma, 'lan', t.n, 'dung', t.dung, 'xong', t.dung or t.n >= 2, 'tra', t.tra)
    || case when t.n >= 1 then jsonb_build_object('goiMo', coalesce(c.dap_an->>'goiMo', '')) else '{}'::jsonb end
    || case when t.dung or t.n >= 2 then jsonb_build_object(
         'dapAn', case when c.dap_an->>'loai' = 'chon' then c.dap_an->'dung' else noi_bo.ld_mang(c.dap_an->'dapAn') end,
         'giaiThich', coalesce(c.dap_an->>'giaiThich', ''), 'meo', coalesce(c.dap_an->>'meo', ''),
         'bay', coalesce(c.dap_an->'bay', '{}'::jsonb)) else '{}'::jsonb end
  from (select count(*)::int n, coalesce(bool_or(g.dung), false) dung,
               coalesce(jsonb_agg(g.tra order by g.lan_thu), '[]'::jsonb) tra
        from public.go_diem_tra g
        where g.hoc_sinh_id = p_hs and g.diem = c.diem and g.dot = p_dot and g.ma_cau = c.ma) t
$$;

create function noi_bo.go_diem_man(p_hs uuid, p_diem text, p_nop1 timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare h jsonb := noi_bo.go_diem_hien(p_hs, p_diem, p_nop1); v text;
begin
  v := noi_bo.go_diem_vai(h->>'buoc', (h->>'dot')::int, (h->>'vong')::int);
  return h || jsonb_build_object('co', true,
    'cau', (select coalesce(jsonb_agg(noi_bo.go_diem_mot_cau(p_hs, (h->>'dot')::int, c) order by c.thu_tu), '[]'::jsonb)
            from public.go_diem_cau c where c.diem = p_diem and c.vai = v),
    'thuThach', (select coalesce(jsonb_agg(noi_bo.go_diem_mot_cau(p_hs, 0, c) order by c.thu_tu), '[]'::jsonb)
                 from public.go_diem_cau c where c.diem = p_diem and c.vai = 'thuThach'));
end $$;

-- Giờ nộp lần đầu, chỉ khi đã mở Soi lại và điểm này thuộc phiếu; điểm chưa có câu mới thì trống.
create function noi_bo.go_diem_nop1(p_hs uuid, p_de text, p_kt text) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare de public.de_thi; n timestamptz;
begin
  de := noi_bo.ld_t3_de(p_de);
  select nop into n from public.luot_thi where hoc_sinh_id = p_hs and ma_de = p_de and lan = 1;
  if n is null or not coalesce((noi_bo.ld_t3_lop(p_hs, p_de)->>'moSoi')::boolean, false)
    or not exists (select 1 from jsonb_array_elements(coalesce(de.noi_dung->'diemKT', '[]'::jsonb)) e where e->>'ma' = p_kt)
    or not exists (select 1 from public.go_diem_cau where diem = p_kt) then return null; end if;
  return n;
end $$;

create function public.ld_go_diem(p_ma text, p_de text, p_kt text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare hs public.hoc_sinh; n timestamptz;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  n := noi_bo.go_diem_nop1(hs.id, p_de, p_kt);
  if n is null then return jsonb_build_object('co', false); end if;
  return noi_bo.go_diem_man(hs.id, p_kt, n);
end $$;

create function public.ld_go_tra_loi(p_ma text, p_de text, p_kt text, p_dot int, p_cau text, p_lan int, p_tra text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; n timestamptz; h jsonb; c public.go_diem_cau; v text; tra text := left(btrim(coalesce(p_tra, '')), 300);
        d boolean; xong int; dung int; tong int; da int;
begin
  hs := noi_bo.ld_hoc_sinh(p_ma);
  n := noi_bo.go_diem_nop1(hs.id, p_de, p_kt);
  select * into c from public.go_diem_cau where ma = p_cau and diem = p_kt;
  if n is null or not found then raise exception 'Câu này không thuộc phần Gỡ điểm bạn đang mở.'; end if;
  if tra = '' then raise exception 'Bạn chưa trả lời câu này.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(hs.id::text || p_kt, 0));

  -- Đã lưu lần thử này rồi (gửi lại vì mất mạng): trả kết quả cũ.
  if exists (select 1 from public.go_diem_tra where hoc_sinh_id = hs.id and diem = p_kt and dot = p_dot and ma_cau = p_cau and lan_thu = p_lan) then
    return jsonb_build_object('cau', noi_bo.go_diem_mot_cau(hs.id, p_dot, c), 'moi', noi_bo.go_diem_man(hs.id, p_kt, n));
  end if;

  h := noi_bo.go_diem_hien(hs.id, p_kt, n);
  if c.vai <> 'thuThach' then
    v := noi_bo.go_diem_vai(h->>'buoc', (h->>'dot')::int, (h->>'vong')::int);
    -- Bước đã đổi (mở ở hai máy): gửi màn mới, không ghi gì.
    if h->>'buoc' not in ('lam', 'hoiLai') or p_dot <> (h->>'dot')::int or c.vai <> v then
      return jsonb_build_object('doi', true, 'moi', noi_bo.go_diem_man(hs.id, p_kt, n));
    end if;
  elsif p_dot <> 0 then raise exception 'Câu này không thuộc phần Gỡ điểm bạn đang mở.';
  end if;
  select count(*), coalesce(bool_or(t.dung), false) into da, d from public.go_diem_tra t
    where t.hoc_sinh_id = hs.id and t.diem = p_kt and t.dot = p_dot and t.ma_cau = p_cau;
  if d or da >= 2 or p_lan is distinct from da + 1 then
    return jsonb_build_object('doi', true, 'moi', noi_bo.go_diem_man(hs.id, p_kt, n));
  end if;

  d := case when c.dap_an->>'loai' = 'chon' then tra = c.dap_an->>'dung' else noi_bo.ld_khop(tra, c.dap_an->'dapAn') end;
  if h->>'buoc' = 'lam' and c.vai <> 'thuThach' then
    insert into public.go_diem_dot (hoc_sinh_id, diem, dot, ma_de) values (hs.id, p_kt, p_dot, p_de) on conflict do nothing;
  end if;
  insert into public.go_diem_tra (hoc_sinh_id, diem, dot, ma_cau, lan_thu, tra, dung) values (hs.id, p_kt, p_dot, p_cau, p_lan, tra, d);

  if c.vai = 'hoiLai' then
    if d or p_lan = 2 then
      update public.go_diem_dot set hoi_luc = now(), hoi_dung = d where hoc_sinh_id = hs.id and diem = p_kt and dot = p_dot;
    end if;
  elsif c.vai <> 'thuThach' then
    select count(*), count(*) filter (where t.dung or t.n >= 2), count(*) filter (where t.dung) into tong, xong, dung
    from (select g.ma, count(l.lan_thu) n, coalesce(bool_or(l.dung), false) dung
          from public.go_diem_cau g left join public.go_diem_tra l
            on l.hoc_sinh_id = hs.id and l.diem = p_kt and l.dot = p_dot and l.ma_cau = g.ma
          where g.diem = p_kt and g.vai = c.vai group by g.ma) t;
    if xong = tong then
      update public.go_diem_dot set
        xong_luc = case when dung = tong then now() end,
        gap_co_luc = case when dung < tong and vong = 2 then now() end,
        vong = case when dung < tong then 2 else vong end
      where hoc_sinh_id = hs.id and diem = p_kt and dot = p_dot;
    end if;
  end if;
  return jsonb_build_object('cau', noi_bo.go_diem_mot_cau(hs.id, p_dot, c), 'moi', noi_bo.go_diem_man(hs.id, p_kt, n));
end $$;

-- Hồ sơ: điểm gỡ bằng câu mới cũng là Đã gỡ; hỏi lại chưa đúng thì về Cần gỡ. Chép nguyên từ 20261221000001, thêm:
--   nguồn thứ hai trong go, khoá hoi (ngày hỏi lại), gapCo (ngày hẹn cô giải cùng), hoiSai.
create or replace function noi_bo.ld_diem_kt(p_hs uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with bai as (     -- phiếu Tầng 3 đã nộp lần 1 (bai_lam lần đầu)
    select b.id, b.ma_bai, b.ten_bai, b.ngay, b.tao_luc, coalesce(d.noi_dung->'diemKT', '[]'::jsonb) dm,
           (select min(l.nop) from public.luot_thi l where l.bai_lam_id = b.id and l.lan = 1) nop1
    from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai
    where b.hoc_sinh_id = p_hs and b.loai = 'tang3'
  ), cau as (       -- mỗi câu lần 1, mỗi mã điểm của câu; câu chờ cô chấm chưa tính
    select bai.id bai, k.ma, q.dung, c.bloom, c.chac
    from bai join public.cau_tra_loi c on c.bai_lam_id = bai.id
    cross join lateral unnest(c.ma_diem_kt) k(ma)
    join noi_bo.ld_cau_sau_cham(bai.id) q on q.ma_cau = c.ma_cau
    where q.dung is not null
  ), diem as (
    select c.bai, c.ma, count(*) so, count(*) filter (where c.dung) dung,
           bool_or(c.dung and c.bloom in ('Vận dụng','Phân tích','Đánh giá','Sáng tạo') and c.chac = 'chac') vd_chac,
           coalesce((select (e->>'trongTam')::boolean from bai, jsonb_array_elements(bai.dm) e where bai.id = c.bai and e->>'ma' = c.ma limit 1), false) trong_tam,
           coalesce((select (e->>'nheTay')::boolean from bai, jsonb_array_elements(bai.dm) e where bai.id = c.bai and e->>'ma' = c.ma limit 1), false) nhe_tay
    from cau c group by c.bai, c.ma
  ), tt as (
    select d.*, case when d.dung = 0 and not d.nhe_tay then 'can'   -- điểm "đọc nhẹ tay" (nheTay): sai một lần chưa xếp Cần gỡ
                     when d.dung = d.so then 'nam'
                     when d.trong_tam and d.so >= 2 and d.vd_chac then 'nam'
                     else 'dang' end tt
    from diem d
  ), dm as (        -- đợt gỡ bằng câu mới, tính cho mọi phiếu có điểm ấy nộp lần đầu trước đó
    select t.bai, t.ma, g.dot, g.xong_luc, g.gap_co_luc, g.hoi_luc, g.hoi_dung,
           row_number() over (partition by t.bai, t.ma order by g.dot desc) moi
    from tt t join bai on bai.id = t.bai
    join public.go_diem_dot g on g.hoc_sinh_id = p_hs and g.diem = t.ma and coalesce(g.xong_luc, g.gap_co_luc, g.bat_dau) > bai.nop1
    where t.tt <> 'nam'
  ), hs_sai as (    -- lần hỏi lại chưa đúng gần nhất: mọi lần gỡ trước đó không còn tính
    select dm.bai, dm.ma, max(dm.hoi_luc) luc from dm where dm.hoi_dung = false group by dm.bai, dm.ma
  ), go as (        -- lần gỡ sớm nhất sau giờ nộp lần 1: một lần làm sau đúng MỌI câu mang mã ấy trong bài đó
    select distinct on (y.bai, y.ma) y.bai, y.ma, y.nop, y.ma_de, y.lan
    from (select t.bai, t.ma, l.id, l.nop, l.ma_de, l.lan
          from tt t join bai on bai.id = t.bai
          join public.luot_thi l on l.hoc_sinh_id = p_hs and l.nop > bai.nop1 and l.dung_sai is not null
          join public.de_thi dx on dx.ma = l.ma_de
          join public.dap_an_de ax on ax.ma_de = l.ma_de
          cross join lateral jsonb_each(ax.noi_dung->'cau') s(k, v)
          where t.tt <> 'nam'
            and ((dx.loai = 'tang3' and l.lan >= 2) or (dx.loai = 'tu_kiem' and dx.ma ~ '^cot-loi-tuan-[0-9]+-.') or dx.loai = 'moc')
            and t.ma = any(noi_bo.ld_mang_kt(s.v->'diemKT'))
          group by t.bai, t.ma, l.id, l.nop, l.ma_de, l.lan
          having bool_and(coalesce((l.dung_sai->>s.k)::boolean, false))
          union all
          select dm.bai, dm.ma, null::uuid, dm.xong_luc, 'go-diem', dm.dot from dm
          where dm.xong_luc is not null and coalesce(dm.hoi_dung, true)) y
    where not exists (select 1 from hs_sai h where h.bai = y.bai and h.ma = y.ma and h.luc >= y.nop)
    order by y.bai, y.ma, y.nop
  )
  select coalesce(jsonb_agg(jsonb_build_object('ma', b.ma_bai, 'ten', noi_bo.ld_ten_gon(b.ten_bai), 'ngay', b.ngay, 'id', left(b.id::text, 8),
      'nam', (select count(*) from tt where tt.bai = b.id and tt.tt = 'nam'),
      'tong', (select count(*) from tt where tt.bai = b.id),
      'diem', (select jsonb_agg(jsonb_build_object('ma', t.ma,
                 'ten', coalesce((select e->>'ten' from jsonb_array_elements(b.dm) e where e->>'ma' = t.ma limit 1), t.ma),
                 'trongTam', t.trong_tam, 'nheTay', t.nhe_tay, 'tt', t.tt, 'dung', t.dung, 'so', t.so,
                 'go', (select jsonb_build_object('ngay', (g.nop at time zone 'Asia/Ho_Chi_Minh')::date, 'ma', g.ma_de, 'lan', g.lan)
                        from go g where g.bai = t.bai and g.ma = t.ma),
                 'hoi', (select noi_bo.go_ngay(dm.xong_luc) + 7 from dm where dm.bai = t.bai and dm.ma = t.ma and dm.moi = 1
                         and dm.xong_luc is not null and dm.hoi_luc is null),
                 'gapCo', (select noi_bo.go_ngay(dm.gap_co_luc) from dm where dm.bai = t.bai and dm.ma = t.ma and dm.moi = 1),
                 'hoiSai', exists (select 1 from hs_sai h where h.bai = t.bai and h.ma = t.ma
                           and not exists (select 1 from go g where g.bai = t.bai and g.ma = t.ma)))
               order by (select i from jsonb_array_elements(b.dm) with ordinality e(x, i) where x->>'ma' = t.ma limit 1) nulls last, t.ma)
               from tt t where t.bai = b.id))
    order by b.ngay, b.tao_luc), '[]'::jsonb)
  from bai b where exists (select 1 from tt where tt.bai = b.id)
$$;

revoke execute on function noi_bo.go_ngay(timestamptz), noi_bo.go_diem_hien(uuid, text, timestamptz), noi_bo.go_diem_vai(text, int, int),
  noi_bo.go_diem_mot_cau(uuid, int, public.go_diem_cau), noi_bo.go_diem_man(uuid, text, timestamptz),
  noi_bo.go_diem_nop1(uuid, text, text), noi_bo.ld_diem_kt(uuid) from public, anon, authenticated;
revoke execute on function public.ld_go_diem(text, text, text), public.ld_go_tra_loi(text, text, text, int, text, int, text) from public;
grant execute on function public.ld_go_diem(text, text, text), public.ld_go_tra_loi(text, text, text, int, text, int, text) to anon, authenticated;
