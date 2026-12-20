#!/usr/bin/env python3
"""Sinh ngày giờ lớp học xong từng trạm kiến thức, để Bản đồ hành trình biết trạm nào lớp đã học, trạm nào chưa (QĐ-113).

Nguồn: KHUNG CHƯƠNG TRÌNH 18 TUẦN v2.xlsx, sheet "Khung theo phiếu" (Tuần, Ngày học, Giờ, Mã chủ đề).
Phiếu hai phần thì phần nào mã ấy; một trạm có ở nhiều phiếu thì lấy buổi sớm nhất.
Chạy lại khi khung đổi:  python3 cong-cu/ho-so/tao-lich-tram.py "<đường dẫn tệp Excel>"
"""
import datetime as dt, json, re, sys
from pathlib import Path
import openpyxl

KHO = Path(__file__).resolve().parents[2]
wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
rows = list(wb["Khung theo phiếu"].iter_rows(values_only=True))
danh_muc = {}
for r in wb["Danh mục chủ đề"].iter_rows(values_only=True):
    if r and re.fullmatch(r"[A-Z]{2}\d{2}", str(r[0] or "").strip()):
        danh_muc[str(r[0]).strip()] = r
def cac_ngay(v):
    if isinstance(v, (dt.datetime, dt.date)): return [dt.date(v.year, v.month, v.day)]
    return [dt.date(int(y), int(m), int(d)) for d, m, y in re.findall(r"(\d{1,2})/(\d{1,2})/(\d{4})", str(v or ""))]
ra, loi, hoi = {}, [], []
def ghi(ma, d, h, m, tu_hoc):
    xong = f"{d.isoformat()}T{h:02d}:{m:02d}:00+07:00"
    if ma not in ra or xong < ra[ma][0]: ra[ma] = [xong, 1 if tu_hoc else 0]
for r in rows[1:]:
    if len(r) < 8: continue
    ds, ngays = re.findall(r"\b[A-Z]{2}\d{2}\b", str(r[7] or "")), cac_ngay(r[3])
    su_dia = re.match(r"(LỊCH SỬ|ĐỊA LÝ) TUẦN \d+ PHIẾU", str(r[5] or ""))
    if not ds and not su_dia: continue
    if not ngays: loi.append((r[0], r[3], ds)); continue
    gio = re.findall(r"(\d{1,2})[:h.](\d{2})", str(r[4] or ""))
    tu_hoc = len(gio) < 2
    h, m = (int(gio[-1][0]), int(gio[-1][1])) if not tu_hoc else (23, 59)
    # Phiếu hai phần: phần 1 là mã đầu, phần 2 là mã sau. Số mã khác số buổi thì báo ra để người xem lại.
    if len(ngays) > 1 and ds and len(ds) != len(ngays): hoi.append((r[0], r[5], ds))
    for i, ma in enumerate(ds): ghi(ma, ngays[min(i, len(ngays) - 1)], h, m, tu_hoc)
    # Kiến thức xã hội của tuần n (XHn) học ở phần 2 của phiếu Sử hoặc Địa tuần ấy (sheet "Lịch từng ngày").
    if su_dia: ghi(f"XH{int(r[0]):02d}", ngays[-1], h, m, False)
thieu = sorted(set(danh_muc) - set(ra)); la = sorted(set(ra) - set(danh_muc))
print(f"{len(ra)} trạm có ngày học; không thấy ngày: {thieu}; mã lạ: {la}; dòng không đọc được ngày: {loi[:5]}; cần xem lại: {hoi}")
than = ",\n  ".join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(ra.items()))
dau = "// SINH TỰ ĐỘNG bằng cong-cu/ho-so/tao-lich-tram.py từ KHUNG CHƯƠNG TRÌNH 18 TUẦN v2.xlsx. Không sửa tay.\n// Mã trạm → [giờ lớp học xong trạm ấy, 1 nếu là phiếu tự học ở nhà].\n"
(KHO / "web/src/lib/lichTram.ts").write_text(dau + "export const LICH_TRAM: Record<string, [string, 0 | 1]> = {\n  " + than + ",\n};\n", encoding="utf-8")
(KHO / "web/public/hoc-sinh/ho-so/lich-tram.js").write_text(dau + "var LICH_TRAM = {\n  " + than + "\n};\n", encoding="utf-8")
