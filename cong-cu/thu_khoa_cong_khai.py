# Thử bằng khoá công khai (khách chưa đăng nhập), chỉ ĐỌC: dữ liệu thật của học sinh không được lộ.
# Bảng có hàng đọc được chỉ được phép là danh mục chung hoặc hàng của học sinh mẫu (la_mau = true).
# Chạy từ gốc kho: python3 -I cong-cu/thu_khoa_cong_khai.py
import json, re, glob, urllib.request, urllib.error, sys
URL = "https://pqildzyhzpudfkjinhyx.supabase.co/rest/v1/"
KHOA = re.search(r"sb_publishable_[A-Za-z0-9_-]+", open("web/src/lib/supabase.ts").read()).group(0)
DANH_MUC = {"chu_de", "ky_nang", "nhom_lop", "doi_ngu"}   # danh mục công khai có chủ đích
def doc(duong):
    req = urllib.request.Request(URL + duong, headers={"apikey": KHOA})
    try:
        with urllib.request.urlopen(req, timeout=20) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"null")
bang = sorted({m for f in glob.glob("supabase/migrations/*.sql") for m in re.findall(r"create table (?:if not exists )?public\.([a-z_0-9]+)", open(f).read(), re.I)})
bang += [b for b in sys.argv[1:] if b not in bang]
_, hs = doc("hoc_sinh?select=id,ma_hs,la_mau")
mau = {h["id"] for h in hs if h.get("la_mau")}
that_lo = [h["ma_hs"] for h in hs if not h.get("la_mau")]
_, bl = doc("bai_lam?select=id,hoc_sinh_id")
bai_mau = {b["id"] for b in bl if b["hoc_sinh_id"] in mau}
loi = []
for b in bang:
    ma, d = doc(b + "?select=*&limit=1000")
    if not isinstance(d, list) or not d:
        print(f"  chặn      {b:24s} {ma} {(d or {}).get('code','') if isinstance(d, dict) else ''}"); continue
    if b in DANH_MUC: print(f"  danh mục  {b:24s} {len(d)} hàng (công khai có chủ đích)"); continue
    if b == "hoc_sinh": la = [x for x in d if not x.get("la_mau")]
    elif "hoc_sinh_id" in d[0]: la = [x for x in d if x["hoc_sinh_id"] not in mau]
    elif "bai_lam_id" in d[0]: la = [x for x in d if x["bai_lam_id"] not in bai_mau]
    else: la = d
    if la: loi.append(b); print(f"  HỞ        {b:24s} {len(la)} hàng không phải học sinh mẫu")
    else: print(f"  mẫu       {b:24s} {len(d)} hàng, tất cả của học sinh mẫu")
print(f"\nHọc sinh thật đọc được bằng khoá công khai: {len(that_lo)}. Bảng hở dữ liệu thật: {len(loi)} {loi}")
sys.exit(1 if loi or that_lo else 0)
