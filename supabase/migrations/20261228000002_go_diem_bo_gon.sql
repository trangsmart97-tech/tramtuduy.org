-- Gỡ điểm, bộ gọn 5 câu (cô Trang chọn 28/12/2026): 3 câu làm lại, 1 câu thử thách, 1 câu hỏi lại; không có lượt 2.
-- Điểm có đủ 9 câu chạy y như cũ. Điểm bộ gọn: ba câu làm lại chưa đúng hết thì hẹn cô giải cùng ngay (vong giữ 1);
-- từ hôm sau làm lại chính ba câu ấy. Phải chạy tệp này trước khi nạp câu đợt 2.

create function noi_bo.go_diem_vai(p_diem text, p_buoc text, p_dot int, p_vong int) returns text
language sql stable security definer set search_path = '' as $$
  select case when v = 'luot2' and not exists (select 1 from public.go_diem_cau where diem = p_diem and vai = 'luot2') then 'luot1' else v end
  from (select noi_bo.go_diem_vai(p_buoc, p_dot, p_vong) v) x
$$;
revoke execute on function noi_bo.go_diem_vai(text, text, int, int) from public, anon, authenticated;

-- Chép nguyên từ 20261228000001, chỉ đổi cách chọn câu.
create or replace function noi_bo.go_diem_man(p_hs uuid, p_diem text, p_nop1 timestamptz) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare h jsonb := noi_bo.go_diem_hien(p_hs, p_diem, p_nop1); v text;
begin
  v := noi_bo.go_diem_vai(p_diem, h->>'buoc', (h->>'dot')::int, (h->>'vong')::int);
  return h || jsonb_build_object('co', true,
    'cau', (select coalesce(jsonb_agg(noi_bo.go_diem_mot_cau(p_hs, (h->>'dot')::int, c) order by c.thu_tu), '[]'::jsonb)
            from public.go_diem_cau c where c.diem = p_diem and c.vai = v),
    'thuThach', (select coalesce(jsonb_agg(noi_bo.go_diem_mot_cau(p_hs, 0, c) order by c.thu_tu), '[]'::jsonb)
                 from public.go_diem_cau c where c.diem = p_diem and c.vai = 'thuThach'));
end $$;

-- Chép nguyên từ 20261228000001, đổi cách chọn câu và lúc hẹn cô (gon).
create or replace function public.ld_go_tra_loi(p_ma text, p_de text, p_kt text, p_dot int, p_cau text, p_lan int, p_tra text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare hs public.hoc_sinh; n timestamptz; h jsonb; c public.go_diem_cau; v text; tra text := left(btrim(coalesce(p_tra, '')), 300);
        d boolean; xong int; dung int; tong int; da int; gon boolean;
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
    v := noi_bo.go_diem_vai(p_kt, h->>'buoc', (h->>'dot')::int, (h->>'vong')::int);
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
      gon := not exists (select 1 from public.go_diem_cau g where g.diem = p_kt and g.vai = 'luot2');
      update public.go_diem_dot set
        xong_luc = case when dung = tong then now() end,
        gap_co_luc = case when dung < tong and (gon or vong = 2) then now() end,
        vong = case when dung < tong and not gon then 2 else vong end
      where hoc_sinh_id = hs.id and diem = p_kt and dot = p_dot;
    end if;
  end if;
  return jsonb_build_object('cau', noi_bo.go_diem_mot_cau(hs.id, p_dot, c), 'moi', noi_bo.go_diem_man(hs.id, p_kt, n));
end $$;
