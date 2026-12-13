#!/usr/bin/env python3
"""Sinh migration thêm diemKT cho đề Tầng 3 đã đăng mà chưa có mã điểm kiến thức (G12, đặc tả mục D, cách a).

Chạy: python3 cong-cu/ho-so/tao-diem-kt-tuan.py <tệp tuan-n.json> <tệp .sql ra> [--nhe MA,MA] [--khop <thư mục đề soạn lại>]
Tệp vào: do-phu-tang3/ma-diem-kt/tuan-n.json, dạng {ma_de: {danhMuc: [{ma, ten, trongTam, muc}], cau: {id: [mã]}}}.
Migration chỉ THÊM khoá diemKT (de_thi.noi_dung.diemKT, dap_an_de.noi_dung.cau[id].diemKT) khi chưa có; không đổi câu, đáp án.
Rồi điền cau_tra_loi.ma_diem_kt cho bài đã nộp. Chạy lại nhiều lần không sao.
"""
import json, sys

# --nhe MA[,MA]: điểm "đọc nhẹ tay" (dạy ngay trước giờ thi): sai lần đầu chưa xếp Cần gỡ (thêm nheTay: true vào danhMuc).
args = sys.argv[1:]
nhe = set()
if "--nhe" in args:
    i = args.index("--nhe"); nhe = set(args[i + 1].split(",")); del args[i:i + 2]
# --khop <thư mục đề soạn lại>: chỉ gắn vào đề mà đáp án trên kho khớp từng câu với tệp <ma>.dapan.json trong thư mục ấy
# (cùng bộ câu, cùng loai, dung, dapAn). Dùng khi đề soạn lại giữ mã cũ mà đổi câu (tuần 3): chạy trước lần đăng bản mới thì
# không gắn nhầm điểm vào câu cũ.
khop_dir = None
if "--khop" in args:
    i = args.index("--khop"); khop_dir = args[i + 1]; del args[i:i + 2]
vao, ra = args[0], args[1]
d = json.load(open(vao, encoding="utf-8"))
goi = {}
for ma, v in d.items():
    if not isinstance(v, dict) or "danhMuc" not in v:
        continue
    assert not v.get("cauChuaGan"), f"{ma}: còn câu chưa gắn mã"
    goi[ma] = {"danhMuc": [{"ma": x["ma"], "ten": x["ten"], "trongTam": bool(x["trongTam"]), "muc": x.get("muc"),
                            **({"nheTay": True} if x["ma"] in nhe or x.get("nheTay") else {})} for x in v["danhMuc"]],
               "cau": v["cau"]}
thay = {x["ma"] for v in goi.values() for x in v["danhMuc"] if x.get("nheTay")}
assert thay >= nhe, f"không thấy mã {nhe - thay}"
lit = json.dumps(goi, ensure_ascii=False, separators=(",", ":"))
assert "$DKT$" not in lit
khop = lambda cot: ""
if khop_dir:
    import os
    dau = {}
    for ma, v in goi.items():
        a_ = json.load(open(os.path.join(khop_dir, ma + ".dapan.json"), encoding="utf-8"))["cau"]
        assert set(a_) == set(v["cau"]), f"{ma}: bộ câu đáp án khác tệp điểm"
        dau[ma] = {k: {x: c.get(x) for x in ("loai", "dung", "dapAn")} for k, c in a_.items()}
    dl = json.dumps(dau, ensure_ascii=False, separators=(",", ":"))
    assert "$DAU$" not in dl
    khop = lambda cot: f"""
  and {cot} in (select a.ma_de from public.dap_an_de a join jsonb_each($DAU${dl}$DAU$::jsonb) m(ma_de, v) on m.ma_de = a.ma_de
    where (select array_agg(k order by k) from jsonb_object_keys(a.noi_dung->'cau') k) = (select array_agg(k order by k) from jsonb_object_keys(m.v) k)
      and not exists (select 1 from jsonb_each(m.v) t(k, c) where coalesce(a.noi_dung->'cau'->t.k->'loai', 'null') <> coalesce(c->'loai', 'null')
        or coalesce(a.noi_dung->'cau'->t.k->'dung', 'null') <> coalesce(c->'dung', 'null') or coalesce(a.noi_dung->'cau'->t.k->'dapAn', 'null') <> coalesce(c->'dapAn', 'null')))"""
nhe_sql = "" if not thay else f"""-- Điểm đọc nhẹ tay ({", ".join(sorted(thay))}): đặt nheTay cả khi đề đã đăng kèm diemKT (đề đăng trước migration).
-- LƯU Ý: dang_de đăng lại đề ghi đè cả de_thi lẫn dap_an_de, làm mất nheTay nếu tệp nguồn chưa có. Chạy tệp này SAU lần đăng lại
-- cuối cùng của các đề trên, hoặc thêm "nheTay": true vào danhMuc trong tệp nguồn trước khi đăng.
update public.de_thi d set noi_dung = jsonb_set(d.noi_dung, '{{diemKT}}', coalesce(
  (select jsonb_agg(case when e->>'ma' = any(array[{", ".join("'" + m + "'" for m in sorted(thay))}]) then e || '{{"nheTay": true}}'::jsonb else e end order by i)
   from jsonb_array_elements(d.noi_dung->'diemKT') with ordinality t(e, i)), '[]'::jsonb))
where d.ma in ({", ".join("'" + m + "'" for m in goi)}) and jsonb_typeof(d.noi_dung->'diemKT') = 'array'{khop('d.ma')};

"""
khop_ghi = "" if not khop_dir else """-- Đề soạn lại giữ mã cũ mà đổi câu: CHẠY SAU khi đã đăng bản mới. Mỗi câu update chỉ áp cho đề mà đáp án trên kho khớp
-- bản soạn lại từng câu (bộ câu, loai, dung, dapAn); chạy trước lần đăng thì không gắn gì (không gắn nhầm vào câu cũ).
"""
sql = khop_ghi + f"""-- Thêm mã điểm kiến thức (diemKT) cho {len(goi)} đề Tầng 3 đã đăng (G12, đặc tả mục D, cách a). Sinh bằng
-- cong-cu/ho-so/tao-diem-kt-tuan.py từ {vao.split('/')[-1]}; chạy sau 20261221000001_g12_phong_thi_diem_kt.sql.
-- Chỉ thêm khoá khi chưa có; không đổi câu, đáp án. Điền ngược cau_tra_loi.ma_diem_kt cho bài đã nộp. Chạy lại được.
with src as (select key ma_de, value v from jsonb_each($DKT${lit}$DKT$::jsonb))
update public.de_thi d set noi_dung = d.noi_dung || jsonb_build_object('diemKT', src.v->'danhMuc')
from src where d.ma = src.ma_de and not (d.noi_dung ? 'diemKT'){khop('d.ma')};

with src as (select key ma_de, value v from jsonb_each($DKT${lit}$DKT$::jsonb))
update public.dap_an_de a set noi_dung = jsonb_set(a.noi_dung, '{{cau}}', coalesce(
  (select jsonb_object_agg(t.k, case when (src.v->'cau') ? t.k and not (t.c ? 'diemKT') then t.c || jsonb_build_object('diemKT', src.v->'cau'->t.k) else t.c end)
   from jsonb_each(a.noi_dung->'cau') t(k, c)), '{{}}'::jsonb))
from src where a.ma_de = src.ma_de and jsonb_typeof(a.noi_dung->'cau') = 'object'{khop('a.ma_de')};

{nhe_sql}update public.cau_tra_loi c set ma_diem_kt = noi_bo.ld_mang_kt(d.noi_dung->'cau'->c.ma_cau->'diemKT')
from public.bai_lam b join public.dap_an_de d on d.ma_de = b.ma_bai
where b.id = c.bai_lam_id and c.ma_diem_kt is null and b.ma_bai in ({", ".join("'" + m + "'" for m in goi)})
  and noi_bo.ld_mang_kt(d.noi_dung->'cau'->c.ma_cau->'diemKT') is not null{khop('b.ma_bai')};
"""
open(ra, "w", encoding="utf-8").write(sql)
print(f"Đã ghi {ra}: {len(goi)} đề, {sum(len(v['danhMuc']) for v in goi.values())} điểm, {sum(len(v['cau']) for v in goi.values())} câu")
