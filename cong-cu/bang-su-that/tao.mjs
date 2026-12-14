#!/usr/bin/env node
// Bảng sự thật (QĐ-084, cô Trang 11/12/2026): đọc thẳng từ nguồn sống, CHỈ ĐỌC, ghi ra
// "00 ĐIỀU PHỐI/BẢNG SỰ THẬT/<yyyy-mm-dd>.md" (≤ ~60 dòng). Mỗi dòng ghi nguồn và giờ kiểm.
// Nguồn: Supabase (qua `supabase db query --read-only`, khoá đăng nhập của Supabase CLI trong
// Keychain; không đọc, không in khoá), web thật tramtuduy.org + luyennghe.tramtuduy.org,
// GitHub (gh), thư mục dự án. Chạy: node cong-tramtuduy/cong-cu/bang-su-that/tao.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MA_WEB = path.resolve(DIR, "../..");                 // cong-tramtuduy
const DU_AN = path.resolve(MA_WEB, "..");                  // thư mục dự án
const REF = process.env.SUPABASE_PROJECT_REF || "pqildzyhzpudfkjinhyx"; // mã dự án, không phải khoá
const KHO = "trangsmart97-tech/tramtuduy.org";
const KHO_NGHE = "trangsmart97-tech/luyennghechatluongcao";
const KHO_DE = "trangsmart97-tech/luyende.tramtuduy.org";
const NGAY_BAT_DAU = "2026-12-14";                         // web/src/lib/hoSo.ts
// Điều đã được xác nhận đúng (ghi kèm, không coi là việc cần người xem). Có thông tin học sinh nên
// KHÔNG để trong mã (kho công khai): đọc từ tệp trên máy, ngoài kho. Không có tệp thì bỏ qua.
let daBiet = {};
try { daBiet = JSON.parse(fs.readFileSync(path.join(DU_AN, "00 ĐIỀU PHỐI/BẢNG SỰ THẬT/da-biet.json"), "utf8")); }
catch (e) { if (e.code !== "ENOENT") console.error("da-biet.json lỗi:", e.message); }
const DA_BIET_HS = daBiet.hs || {}, DA_BIET_TRUNG = daBiet.trung || {};

const vn = (d) => new Date(new Date(d).getTime() + 7 * 3600e3);
const gio = (d = new Date()) => vn(d).toISOString().slice(11, 16);
const ngayGio = (d) => (d ? vn(d).toISOString().slice(5, 16).replace(/(\d\d)-(\d\d)T/, "$2/$1 ") : "chưa");
const homNay = vn(new Date()).toISOString().slice(0, 10);
const loi = [];

// Lấy khối JSON đầu tiên: CLI in {"rows":[...]} khi chạy trong phiên Claude, nhưng in thẳng [...]
// khi chạy bằng lịch (launchd); có thể kèm dòng chữ trước/sau. Trả về mảng dòng.
function docJson(out) {
  const a = out.search(/[[{]/);
  let sau = 0, chuoi = false, thoat = false;
  for (let i = a; a >= 0 && i < out.length; i++) {
    const c = out[i];
    if (chuoi) { if (thoat) thoat = false; else if (c === "\\") thoat = true; else if (c === '"') chuoi = false; continue; }
    if (c === '"') chuoi = true; else if (c === "{" || c === "[") sau++;
    else if ((c === "}" || c === "]") && --sau === 0) { const j = JSON.parse(out.slice(a, i + 1)); return Array.isArray(j) ? j : j.rows; }
  }
  throw new Error("không thấy JSON trong kết quả: " + out.slice(0, 120));
}
function sql(q) {
  try {
    const out = execFileSync("supabase", ["db", "query", `--remote=${REF}`, "--read-only", "--output-format", "json", q],
      { cwd: MA_WEB, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 90e3 });
    const r = docJson(out); if (!Array.isArray(r)) throw new Error("kết quả không có dòng"); return r;
  } catch (e) { loi.push("Supabase: " + String(e.stderr || e.message).split("\n").find((l) => l.trim()) ); return null; }
}
function chay(cmd, args, cwd = DU_AN) {
  try { return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60e3 }).trim(); }
  catch (e) { loi.push(`${cmd} ${args[0]}: ${String(e.stderr || e.message).split("\n")[0]}`); return null; }
}
async function layWeb(url, json = false) {
  try {
    const r = await fetch(url, { headers: { "cache-control": "no-cache" } });
    return { ok: r.ok, status: r.status, sua: r.headers.get("last-modified"), body: json ? await r.json() : null };
  } catch (e) { loi.push(`web ${url}: ${e.message}`); return null; }
}
const ls = (p) => { try { return fs.readdirSync(path.join(DU_AN, p)).filter((f) => !f.startsWith(".")); } catch { return null; } };

const L = [];
const t0 = new Date();
L.push(`# BẢNG SỰ THẬT — ${homNay.split("-").reverse().join("/")} (chạy lúc ${gio(t0)})`);
// Dòng đầu: lần đối chiếu hồ sơ gần nhất (G5, QĐ-099). Máy chủ chạy 23:00 mỗi đêm (bảng noi_bo.doi_chieu_lan); máy cô ghi
// "DOI CHIEU GAN NHAT.md" mỗi lần chạy hay kéo bản máy chủ về. Lấy lần mới hơn; quá 26 giờ thì điều phối báo cô.
{
  const ds = [];   // [{ms, nguon, chu}]
  const co = sql(`select to_regclass('noi_bo.doi_chieu_lan') is not null as co`);
  if (co && co[0] && co[0].co === true) {
    const r = sql(`select extract(epoch from luc) * 1000 as ms, so_hs, so_lech from noi_bo.doi_chieu_lan
      where nguon = 'may_chu' and loi is null order by luc desc limit 1`);
    if (r && r[0]) ds.push({ ms: Number(r[0].ms), nguon: "máy chủ, 23:00 mỗi đêm; nguồn: Supabase noi_bo.doi_chieu_lan",
      chu: `${r[0].so_hs} học sinh, ${Number(r[0].so_lech) === 0 ? "khớp 100%" : r[0].so_lech + " chỗ lệch"}` });
  }
  const BST = "00 ĐIỀU PHỐI/BẢNG SỰ THẬT";
  try {
    const t = fs.readFileSync(path.join(DU_AN, BST, "DOI CHIEU GAN NHAT.md"), "utf8");
    const m = /luc=(\d{4}-\d\d-\d\d) (\d\d:\d\d)/.exec(t), k = /: ([^.]*(khớp 100%|chỗ lệch))/.exec(t);
    if (m) ds.push({ ms: Date.parse(`${m[1]}T${m[2]}:00+07:00`), nguon: `máy cô; nguồn: ${BST}/DOI CHIEU GAN NHAT.md`, chu: k ? k[1] : "" });
  } catch { /* chưa có tệp */ }
  const cu = (ls(BST) || []).filter((f) => /^DOI CHIEU HO SO \d{4}-\d\d-\d\d\.md$/.test(f)).sort().pop();
  if (cu && !ds.some((d) => d.nguon.startsWith("máy cô"))) {
    const t = fs.readFileSync(path.join(DU_AN, BST, cu), "utf8"), g = /Giờ kiểm: (\d\d:\d\d)/.exec(t), k = /\*\*(\d+ học sinh, [^*]+)\*\*/.exec(t);
    if (g) ds.push({ ms: Date.parse(`${cu.slice(16, 26)}T${g[1]}:00+07:00`), nguon: `máy cô; nguồn: ${BST}/${cu}`, chu: k ? k[1] : "" });
  }
  const moi = ds.sort((a, b) => b.ms - a.ms)[0];
  if (!moi) L.push(`**Đối chiếu gần nhất: chưa thấy lần nào. Điều phối báo cô.** [${gio(t0)}]`);
  else {
    const gioTruoc = (t0 - moi.ms) / 3600e3;
    L.push(`Đối chiếu gần nhất lúc ${ngayGio(new Date(moi.ms))} (${moi.nguon}): ${moi.chu}.` +
      (gioTruoc > 26 ? ` **Đã quá 26 giờ (${Math.floor(gioTruoc)} giờ) chưa đối chiếu: điều phối báo cô.**` : "") + ` [${gio(t0)}]`);
  }
}
L.push(`Tạo bằng \`cong-tramtuduy/cong-cu/bang-su-that/tao.mjs\`, chỉ đọc. Giờ Việt Nam. [giờ] = lúc kiểm nguồn đó.`);

// 1. Học sinh và tài khoản
const hs = sql(`select hs.ma_hs, hs.ten_goi, hs.la_mau,
  count(distinct u.id) tk, max(u.last_sign_in_at) dn,
  (select count(*) from may_hoc m where m.hoc_sinh_id=hs.id) may,
  (select count(*) from luot_thi l where l.hoc_sinh_id=hs.id and l.ma_de='dau-vao' and l.nop is not null) dv_nop,
  (select count(*) from cham_tay c join bai_lam b on b.id=c.bai_lam_id where b.hoc_sinh_id=hs.id and b.loai='dau_vao') dv_cham
  from hoc_sinh hs left join gia_dinh g on g.hoc_sinh_id=hs.id left join auth.users u on lower(u.email)=lower(g.email)
  where not hs.la_mau group by hs.id order by hs.ma_hs`);
const g1 = gio();
L.push("", `## 1. Học sinh và tài khoản — nguồn: Supabase hoc_sinh, gia_dinh, auth.users, may_hoc, luot_thi [${g1}]`);
if (hs) {
  const that = hs.filter((r) => r.ma_hs.startsWith("HS-"));
  L.push(`${that.length} học sinh thật (không tính 6 hồ sơ mẫu và THU-CO). Cột: tài khoản · đăng nhập lần cuối · số máy · đầu vào nộp/số ý đã chấm.`);
  for (const r of that) L.push(`- ${r.ma_hs} ${r.ten_goi}: ${r.tk ? "có TK" : "CHƯA có TK"} · ${r.dn ? ngayGio(r.dn) : "chưa đăng nhập"} · ${r.may} máy · đầu vào ${r.dv_nop ? "đã nộp" : "chưa nộp"}/${r.dv_cham} ý chấm${DA_BIET_HS[r.ma_hs] ? ` (${DA_BIET_HS[r.ma_hs]})` : ""}`);
  const co = hs.find((r) => r.ma_hs === "THU-CO");
  if (co) L.push(`- THU-CO (tài khoản thử của cô): đầu vào ${co.dv_nop ? "có" : "không"} bài thử, ${co.dv_cham} ý chấm (không tính vào số học sinh).`);
}
const ns = sql(`select n.vai, (u.id is not null) tk, u.last_sign_in_at dn,
  (select string_agg(h.ma_hs, ',') from gia_dinh g join hoc_sinh h on h.id=g.hoc_sinh_id where lower(g.email)=lower(n.email)) trung
  from nhan_su n left join auth.users u on lower(u.email)=lower(n.email) order by n.thu_tu`);
if (ns) L.push(`- Cô (Supabase nhan_su, auth.users) [${gio()}]: ` + ns.map((r) => `${r.vai} ${r.tk ? ngayGio(r.dn) : "CHƯA có TK"}${r.trung ? ` (cùng email gia đình ${r.trung}${DA_BIET_TRUNG[r.vai] ? "; " + DA_BIET_TRUNG[r.vai] : ""})` : ""}`).join(" · "));

// 2. Bài đã nộp theo trang con (chỉ học sinh thật HS-xx)
const nop = sql(`with h as (select id from hoc_sinh where ma_hs like 'HS-%')
  select 'phieu' k, count(*) n, count(distinct hoc_sinh_id) e from bai_lam where hoc_sinh_id in (select id from h) and loai in ('thuc_chien','bai_viet','moc','de_giay','lab')
  union all select 'tang3', count(*), count(distinct l.hoc_sinh_id) from luot_thi l join de_thi d on d.ma=l.ma_de where l.hoc_sinh_id in (select id from h) and d.loai='tang3' and l.nop is not null
  union all select 'nghe', count(*), count(distinct hoc_sinh_id) from bai_lam where hoc_sinh_id in (select id from h) and loai='nghe'
  union all select 'tuvung', count(*), count(distinct hoc_sinh_id) from tv_luot where hoc_sinh_id in (select id from h)
  union all select 'de', count(*), count(distinct l.hoc_sinh_id) from luot_thi l join de_thi d on d.ma=l.ma_de where l.hoc_sinh_id in (select id from h) and d.loai in ('de','tu_kiem') and l.nop is not null
  union all select 'anh', count(*), count(distinct l.hoc_sinh_id) from anh_nop a join luot_thi l on l.id=a.luot_thi_id where l.hoc_sinh_id in (select id from h)`);
const g2 = gio();
L.push("", `## 2. Bài học sinh thật đã nộp — nguồn: Supabase bai_lam, luot_thi, tv_luot, anh_nop [${g2}]`);
if (nop) {
  const m = Object.fromEntries(nop.map((r) => [r.k, r]));
  const s = (k) => `${m[k]?.n ?? 0} bài (${m[k]?.e ?? 0} em)`;
  L.push(`- Phiếu tuần / bài viết / Mốc: ${s("phieu")}; ảnh chụp bài làm nộp lên web (mọi loại bài, kể cả đầu vào): ${m.anh?.n ?? 0} ảnh (${m.anh?.e ?? 0} em)`);
  L.push(`- Tầng 3: ${s("tang3")} · Luyện nghe: ${s("nghe")} · Từ vựng: ${m.tuvung?.n ?? 0} lượt (${m.tuvung?.e ?? 0} em) · Luyện đề và Cốt lõi: ${s("de")}`);
}

// 3. Tuần đang mở
const mo = sql(`select loai, tuan, min(mo) mo from de_thi where tuan is not null and loai in ('tang3','tu_kiem','bai_viet') group by 1,2 order by 1,2`);
const g3 = gio();
const tuanHoc = Math.max(0, Math.floor((Date.parse(homNay) - Date.parse(NGAY_BAT_DAU)) / 7 / 864e5) + 1);
L.push("", `## 3. Tuần đang mở trên web`);
L.push(`- Khai giảng ${NGAY_BAT_DAU.split("-").reverse().join("/")} (web/src/lib/hoSo.ts): hôm nay là ${tuanHoc === 0 ? "trước tuần 1" : "tuần " + tuanHoc} [${g3}]`);
if (mo) {
  for (const loai of ["tang3", "tu_kiem", "bai_viet"]) {
    const ds = mo.filter((r) => r.loai === loai);
    if (!ds.length) continue;
    const daMo = ds.filter((r) => new Date(r.mo) <= t0).map((r) => r.tuan);
    const ke = ds.find((r) => new Date(r.mo) > t0);
    const ten = { tang3: "Tầng 3", tu_kiem: "Cốt lõi tự kiểm", bai_viet: "Bài viết" }[loai];
    L.push(`- ${ten} (Supabase de_thi.mo) [${g3}]: đã mở tuần ${daMo.join(", ") || "chưa có"}${ke ? `; kế tiếp tuần ${ke.tuan} lúc ${ngayGio(ke.mo)}` : ""}`);
  }
}
const tv = await layWeb("https://tramtuduy.org/tu-vung/du-lieu/danh-sach.json", true);
if (tv?.body) L.push(`- Từ vựng (tramtuduy.org/tu-vung/du-lieu/danh-sach.json) [${gio()}]: có tuần ${tv.body.tuan.join(", ")}`);
const ln = await layWeb("https://luyennghe.tramtuduy.org/bai/danh-sach.json", true);
if (ln?.body) {
  const bai = ln.body.filter((b) => b.tuan);
  const daMo = bai.filter((b) => !b.moLuc || new Date(b.moLuc) <= t0);
  const ke = bai.find((b) => b.moLuc && new Date(b.moLuc) > t0);
  L.push(`- Luyện nghe (luyennghe.tramtuduy.org/bai/danh-sach.json) [${gio()}]: ${bai.length} bài tuần ${Math.min(...bai.map((b) => b.tuan))}–${Math.max(...bai.map((b) => b.tuan))}; học sinh mở được ${daMo.length} bài (tuần ${[...new Set(daMo.map((b) => b.tuan))].join(", ")})${ke ? `; kế tiếp ${ke.ma} lúc ${ngayGio(ke.moLuc)}` : ""}`);
}

// 4. Mã và đăng trang
L.push("", `## 4. Mã trên main và giờ đăng trang`);
for (const [kho, ten, url] of [[KHO, "tramtuduy.org", "https://tramtuduy.org/"], [KHO_DE, "luyende", "https://luyende.tramtuduy.org/"], [KHO_NGHE, "luyennghe", "https://luyennghe.tramtuduy.org/"]]) {
  const c = chay("gh", ["api", `repos/${kho}/commits/main`, "--jq", "[.sha[0:7], .commit.committer.date, (.commit.message|split(\"\\n\")[0]|.[0:70])]|@tsv"]);
  const run = chay("gh", ["api", `repos/${kho}/actions/runs?branch=main&per_page=1`, "--jq", ".workflow_runs[0]|[.head_sha[0:7], .conclusion // .status, .updated_at]|@tsv"]);
  const w = await layWeb(url);
  const gk = gio();
  if (c) { const [sha, d, msg] = c.split("\t"); L.push(`- ${ten}: commit main \`${sha}\` ${ngayGio(d)} "${msg}" (GitHub) [${gk}]`); }
  if (run) { const [sha, kq, d] = run.split("\t"); L.push(`  đăng trang: lần chạy cho \`${sha}\` ${kq === "success" ? "thành công" : kq} ${ngayGio(d)} (GitHub Actions); trang thật sửa lần cuối ${w?.sua ? ngayGio(w.sua) : "?"} (HTTP ${w?.status ?? "lỗi"}) [${gk}]`); }
}
const local = chay("git", ["status", "-sb", "--porcelain=v1"], MA_WEB);
if (local != null) {
  const dong = local.split("\n"); const doi = dong.length - 1;
  L.push(`- Máy cô (cong-tramtuduy): ${dong[0].replace(/^## /, "")}; ${doi} tệp chưa commit [${gio()}]`);
}

// 5. Phát hành và slide
const gp = gio();
L.push("", `## 5. Thư mục phát hành và slide — nguồn: 09 PHÁT HÀNH/, 10 SLIDE GIẢNG DẠY/ [${gp}]`);
const tuanPH = (ls("09 PHÁT HÀNH") || []).filter((t) => t.startsWith("TUẦN")).sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5)));
L.push("- " + (tuanPH.map((t) => {
  const pdf = (p) => (ls(`09 PHÁT HÀNH/${t}/${p}`) || []).filter((f) => f.toLowerCase().endsWith(".pdf")).length;
  const sl = (ls(`10 SLIDE GIẢNG DẠY/${t}`) || []).filter((f) => f.toLowerCase().endsWith(".pptx")).length;
  return `${t}: ${pdf("1. PHIẾU HỌC SINH")} PDF học sinh, ${pdf("2. ĐÁP ÁN")} PDF đáp án, ${sl} slide`;
}).join(" · ") || "chưa có tuần nào"));
const tuanSL = (ls("10 SLIDE GIẢNG DẠY") || []).filter((t) => t.startsWith("TUẦN") && !tuanPH.includes(t));
if (tuanSL.length) L.push(`- Slide có mà phát hành chưa có: ${tuanSL.join(", ")}`);

// 6. Kết quả đầu vào
const gd = gio();
const dv = ls("KẾT QUẢ THI ĐẦU VÀO") || [];
const docx = dv.filter((f) => f.endsWith(".docx")).map((f) => f.replace(/^Phieu_Ghi_Nhan_Cot_Moc_Khoi_Dau_|\.docx$/g, "").replace(/_/g, " "));
const traVe = (ls("KẾT QUẢ THI ĐẦU VÀO/PHIẾU TRẢ VỀ") || []).filter((f) => f.toLowerCase().endsWith(".pdf"));
L.push("", `## 6. Kết quả đầu vào — nguồn: KẾT QUẢ THI ĐẦU VÀO/ [${gd}] và Supabase (mục 1)`);
L.push(`- ${docx.length} phiếu ghi nhận (.docx): ${docx.join(", ")}; ${traVe.length} PDF trong PHIẾU TRẢ VỀ/`);
if (hs) {
  const thieu = hs.filter((r) => r.ma_hs.startsWith("HS-") && !r.dv_nop).map((r) => `${r.ma_hs} ${r.ten_goi}${DA_BIET_HS[r.ma_hs] ? " (đã biết)" : ""}`);
  L.push(`- Trên web: ${hs.filter((r) => r.ma_hs.startsWith("HS-") && r.dv_nop).length} em đã nộp bài đầu vào; chưa nộp: ${thieu.join(", ") || "không"} [${g1}]`);
}

// 7. Phiên chờ cô duyệt (tự khai)
const gt = gio();
const TT = "00 ĐIỀU PHỐI/TRANG THAI";
const cho = [];
for (const f of (ls(TT) || []).filter((f) => f.endsWith(".md"))) {
  const p = path.join(DU_AN, TT, f);
  const nd = fs.readFileSync(p, "utf8");
  if (/[Cc]hờ cô (duyệt|xem|gật|trả lời|chọn|xác nhận|bấm)/.test(nd)) cho.push(`${f.replace(/\.md$/, "")} (${ngayGio(fs.statSync(p).mtime)})`);
}
L.push("", `## 7. Phiên tự ghi "chờ cô" — nguồn: tệp TRẠNG THÁI (tự khai, KHÔNG phải sự thật sống) [${gt}]`);
L.push(`- ${cho.length} tệp, kèm giờ sửa cuối: ${cho.join("; ")}`);

if (loi.length) L.push("", "## Nguồn không đọc được", ...loi.map((e) => "- " + e));

const ra = path.join(DU_AN, "00 ĐIỀU PHỐI/BẢNG SỰ THẬT", `${homNay}.md`);
fs.mkdirSync(path.dirname(ra), { recursive: true });
fs.writeFileSync(ra, L.join("\n") + "\n");
console.log(`Đã ghi ${ra} (${L.length} dòng${loi.length ? `, ${loi.length} nguồn lỗi` : ""})`);
process.exit(loi.length ? 2 : 0);
