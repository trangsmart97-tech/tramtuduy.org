#!/usr/bin/env node
// Ảnh chụp tiến trình học của từng em giữa tuần học cuối mỗi chặng (G11, QĐ-097; cô Trang duyệt 13/12/2026, QĐ-102).
// Tuần tổng ôn soạn từ bản này. Lần đầu: giữa tuần 3 — thử bằng THU-CO ngày 23/12, chụp thật ngày 30/12/2026.
//
// Chụp theo lịch chạy trên MÁY CHỦ (QĐ-099, máy cô tắt vẫn chụp): pg_cron → noi_bo.chup_theo_lich() → Edge Function
// chup-tien-trinh → một dòng trong noi_bo.anh_tien_trinh (migration 20261221000005). Lịch ở bảng noi_bo.lich_chup.
// Công cụ này, trên máy cô:
//   node cong-cu/ho-so/chup-tien-trinh.mjs --keo           kéo mọi bản máy chủ đã chụp về BẢNG SỰ THẬT (bản đã có tệp thì bỏ qua)
//   node cong-cu/ho-so/chup-tien-trinh.mjs                 chụp ngay trên máy cô (mọi em đang học, không gồm học sinh mẫu, THU-…)
//   node cong-cu/ho-so/chup-tien-trinh.mjs --chi THU-CO    chụp ngay một em (bản thử)
// Cùng một mã tính với máy chủ: supabase/functions/_shared/ho-so/chup-loi.mjs. Chỉ đọc (Supabase CLI, giao dịch chỉ đọc).
// Mã riêng của em (đường dẫn) chỉ dùng để gọi hàm như trang web gọi, không in, không ghi ra tệp.
// Ra: 00 ĐIỀU PHỐI/BẢNG SỰ THẬT/ANH TIEN TRINH <yyyy-mm-dd>[ THU-CO].md và .json (đủ số liệu cho phiên soạn tổng ôn).

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { chup, viet } from "../../supabase/functions/_shared/ho-so/chup-loi.mjs";

const DU_AN = "pqildzyhzpudfkjinhyx";
const DAY = dirname(fileURLToPath(import.meta.url));
const KHO = resolve(DAY, "../..");
const argv = process.argv.slice(2);
const chiIdx = argv.indexOf("--chi");
const CHI = chiIdx >= 0 ? argv[chiIdx + 1] : null;
const KEO = argv.includes("--keo");

function timThuMucGoc() {
  let d = KHO;
  for (let i = 0; i < 6; i++) { if (existsSync(join(d, "00 ĐIỀU PHỐI"))) return d; d = dirname(d); }
  throw new Error("Không tìm thấy thư mục 00 ĐIỀU PHỐI phía trên " + KHO);
}
const THU_MUC = process.env.CHUP_RA || join(timThuMucGoc(), "00 ĐIỀU PHỐI", "BẢNG SỰ THẬT");   // CHUP_RA: thư mục khác khi chạy thử
const tenTep = (ngay, chi) => join(THU_MUC, `ANH TIEN TRINH ${ngay}${chi ? " " + chi : ""}`);

function chayDoc(sql) {
  const tm = mkdtempSync(join(tmpdir(), "chup-"));
  const f = join(tm, "q.sql");
  writeFileSync(f, sql);
  try {
    let ra;
    try { ra = execFileSync("supabase", ["db", "query", `--remote=${DU_AN}`, "--read-only", "-o", "json", "-f", f],
      { cwd: KHO, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { ra = String(e.stdout || ""); if (!ra.includes("{")) throw new Error("Không chạy được supabase db query: " + String(e.stderr || e.message).slice(0, 300)); }
    const i = ra.search(/[[{]/);
    const j = JSON.parse(ra.slice(i));
    if (Array.isArray(j)) return j;
    if (j.error) throw new Error(j.error.message);
    return j.rows;
  } finally { rmSync(tm, { recursive: true, force: true }); }
}

// Chỉ lấy khoá công khai từ trang; địa chỉ luôn là của dự án (DU_AN): trang bị sửa cũng không đưa được mã các em đi nơi khác.
const DIA_CHI = `https://${DU_AN}.supabase.co`;
let CH = null;
async function goiRpc(ham, ma) {
  if (!CH) {
    const js = await (await fetch("https://luyende.tramtuduy.org/cau-hinh.js", { signal: AbortSignal.timeout(20_000) })).text();
    const url = /supabase:\s*"([^"]+)"/.exec(js), khoa = /khoaCongKhai:\s*"([^"]+)"/.exec(js);
    if (!url || !khoa) throw new Error("Không đọc được cau-hinh.js của luyende.");
    if (url[1].replace(/\/+$/, "") !== DIA_CHI) throw new Error("cau-hinh.js trỏ tới địa chỉ lạ, không gọi hồ sơ.");
    CH = { url: DIA_CHI, khoa: khoa[1] };
  }
  const r = await fetch(`${CH.url}/rest/v1/rpc/${ham}`, { method: "POST",
    headers: { "Content-Type": "application/json", apikey: CH.khoa, Authorization: "Bearer " + CH.khoa }, body: JSON.stringify({ p_ma: ma }),
    signal: AbortSignal.timeout(30_000) });
  const j = await r.json();
  if (!r.ok) throw new Error(j && j.message ? j.message : String(r.status));
  return j;
}

function ghi(ngay, chi, json, md) {
  mkdirSync(THU_MUC, { recursive: true });
  const goc = tenTep(ngay, chi);
  writeFileSync(goc + ".json", typeof json === "string" ? json : JSON.stringify(json, null, 1));
  writeFileSync(goc + ".md", md);
  console.log("Đã ghi: " + goc + ".md và .json");
}

if (KEO) {
  // Kéo bản máy chủ. Kho chưa có bảng (migration 20261221000005 chưa áp) thì báo, không hỏng.
  const co = chayDoc("select to_regclass('noi_bo.anh_tien_trinh') is not null as co")[0]?.co === true;
  if (!co) { console.log("Máy chủ chưa có bảng noi_bo.anh_tien_trinh (migration G11 chưa áp): chưa có gì để kéo."); process.exit(0); }
  const ds = chayDoc(`select id, ngay::text ngay, chi, so_em, loi, to_char(luc at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') luc
    from noi_bo.anh_tien_trinh order by luc`);
  if (!ds.length) console.log("Máy chủ chưa chụp lần nào.");
  for (const x of ds) {
    if (x.loi) { console.log(`Lần chụp ${x.luc}${x.chi ? " " + x.chi : ""} hỏng: ${x.loi}`); continue; }
    if (existsSync(tenTep(x.ngay, x.chi) + ".md")) { console.log(`Bản ${x.ngay}${x.chi ? " " + x.chi : ""}: đã có tệp.`); continue; }
    const r = chayDoc(`select noi_dung::text nd, bao_cao from noi_bo.anh_tien_trinh where id = ${Number(x.id)}`)[0];
    ghi(x.ngay, x.chi, JSON.stringify(JSON.parse(r.nd), null, 1), r.bao_cao);
  }
} else {
  const kq = await chup({ docSql: async (q) => chayDoc(q), goiRpc, chi: CHI });
  ghi(kq.luc.slice(0, 10), CHI, kq, viet(kq) + "\n");
}
