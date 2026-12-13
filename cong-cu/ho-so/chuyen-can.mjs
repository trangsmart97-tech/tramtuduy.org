#!/usr/bin/env node
// Chuyên cần từng em (G7): em vắng buổi nào, buổi nào đã qua mà chưa ghi. CHỈ ĐỌC (Supabase CLI, giao dịch chỉ đọc).
// Cho phiên Kế hoạch tuần (S8) và điều phối. Không in mã riêng của học sinh.
// Chạy: node cong-cu/ho-so/chuyen-can.mjs                 (tuần đang học)
//       node cong-cu/ho-so/chuyen-can.mjs --tuan 3        (một tuần)
//       node cong-cu/ho-so/chuyen-can.mjs --tu 2026-12-14 --den 2026-12-20
//       thêm --json để lấy dữ liệu máy đọc: [{maHs, ten, coMat, vang:[{ngay, buoi}], chuaGhi:[ngay]}]
// Nguồn: bảng public.chuyen_can (cô Ngọc ghi ở Bàn làm việc → Giáo vụ), ngày học từ web/src/lib/lichBuoi.ts.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const KHO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const a = process.argv.slice(2), lay = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const ts = readFileSync(join(KHO, "web/src/lib/lichBuoi.ts"), "utf8");
const NGAY_HOC = JSON.parse(ts.slice(ts.indexOf("= [") + 2, ts.lastIndexOf("]") + 1).replace(/,\s*\]$/, "]"));
const nay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
let ds;
if (lay("--tu")) ds = NGAY_HOC.filter((n) => n.ngay >= lay("--tu") && n.ngay <= (lay("--den") || nay));
else {
  const t = lay("--tuan") ? (/^\d+$/.test(lay("--tuan")) ? +lay("--tuan") : lay("--tuan")) : (NGAY_HOC.find((n) => n.ngay >= nay) ?? NGAY_HOC.at(-1)).tuan;
  ds = NGAY_HOC.filter((n) => n.tuan === t);
}
if (!ds.length) { console.error("Không có ngày học nào trong khoảng này."); process.exit(2); }
const tu = ds[0].ngay, den = ds.at(-1).ngay;
const tm = mkdtempSync(join(tmpdir(), "chuyen-can-")), f = join(tm, "q.sql");
writeFileSync(f, `select h.ma_hs, coalesce(nullif(h.ten_goi, ''), h.ho_ten) ten,
  coalesce((select jsonb_agg(jsonb_build_object('ngay', c.ngay, 'coMat', c.co_mat, 'buoi', c.buoi) order by c.ngay) from public.chuyen_can c
            where c.hoc_sinh_id = h.id and c.ngay between '${tu}' and '${den}'), '[]') cc
from public.hoc_sinh h where not h.la_mau and h.dang_hoc and h.ma_hs like 'HS-%' order by h.ma_hs`);
let ra;
try { ra = execFileSync("supabase", ["db", "query", "--remote=pqildzyhzpudfkjinhyx", "--read-only", "-o", "json", "-f", f], { cwd: KHO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); }
finally { rmSync(tm, { recursive: true, force: true }); }
const i = ra.search(/[[{]/), j = JSON.parse(ra.slice(i, ra.lastIndexOf(ra[i] === "[" ? "]" : "}") + 1)), rows = Array.isArray(j) ? j : j.rows;
const kq = rows.map((r) => ({ maHs: r.ma_hs, ten: r.ten, coMat: r.cc.filter((c) => c.coMat).length,
  vang: r.cc.filter((c) => !c.coMat).map((c) => ({ ngay: c.ngay, buoi: c.buoi })),
  chuaGhi: ds.filter((n) => n.ngay <= nay && !r.cc.some((c) => c.ngay === n.ngay)).map((n) => n.ngay) }));
if (a.includes("--json")) { console.log(JSON.stringify({ tu, den, gioKiem: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16), hs: kq })); process.exit(0); }
const d = (n) => n.slice(8, 10) + "/" + n.slice(5, 7);
console.log(`Chuyên cần ${d(tu)}–${d(den)} (nguồn: Supabase chuyen_can, kiểm lúc ${new Date(Date.now() + 7 * 3600e3).toISOString().slice(11, 16)}):`);
for (const x of kq) console.log(`- ${x.maHs} ${x.ten}: có mặt ${x.coMat}; ${x.vang.length ? "vắng " + x.vang.map((v) => `${d(v.ngay)}${v.buoi ? " (" + v.buoi + ")" : ""}`).join(", ") : "không vắng"}${x.chuaGhi.length ? `; chưa ghi ${x.chuaGhi.map(d).join(", ")}` : ""}`);
