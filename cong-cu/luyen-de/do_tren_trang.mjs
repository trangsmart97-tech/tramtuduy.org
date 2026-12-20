// Đo độ chính xác TRÊN MÀN HÌNH (QĐ-113): mở từng trang hồ sơ với dữ liệu thật của từng em, đọc chữ trên từng ô,
// so với số tính lại từ bài làm, đáp án của đề và lịch dạy. Phần tính lại viết riêng ở tệp này: không gọi hàm của trang, không gọi hàm SQL.
// Kho thật chỉ được ĐỌC (supabase db query --read-only); dữ liệu nằm trong bộ nhớ, nạp vào kho thử PGlite, tên em thay bằng “Em n”,
// không đọc mã học sinh, email, khoá. Mọi yêu cầu ra ngoài từ trang đều bị chặn.
// Chạy: node cong-cu/luyen-de/do_tren_trang.mjs <thư mục web đã dựng> [--ghi tệp.md]
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import os from "os"; import vm from "vm"; import { execFileSync } from "child_process"; import http from "http"; import path from "path"; import { createRequire } from "module"; import { fileURLToPath } from "url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const WEB = path.resolve(process.argv[2] || path.join(KHO, "web/dist"));
// ===== 1. Kho thử =====
const db = new PGlite({ extensions: { pgcrypto } });
const q = async (s, p) => (await db.query(s, p)).rows;
// Một kết nối, nhiều yêu cầu cùng lúc từ trang: xếp hàng để vai không lẫn nhau.
let hang = Promise.resolve();
const vai = (ten, email, s, p = []) => {
  const viec = hang.then(async () => {
    await db.exec(`set role ${ten}`); await q("select set_config('request.jwt.claims', $1, false)", [email ? JSON.stringify({ email, role: ten }) : ""]);
    try { return (await db.query(s, p)).rows; } finally { await db.exec("reset role"); await q("select set_config('request.jwt.claims', '', false)"); }
  });
  hang = viec.catch(() => {}); return viec;
};
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));

// ===== 1b. Nạp hồ sơ thật (chỉ đọc) =====
const THEO_HS = ["bai_lam", "luot_thi", "ld_bac_chu_de"], THEO_BAI = ["cau_tra_loi", "cham_tay", "viet_bai", "viet_muc"];
const BO_COT = ["nguoi_cham", "nguoi_ghi", "duyet_boi", "ma_hs", "ho_ten", "ten_goi", "ghi_chu", "con_lai"];
const EM = `with h as (select id, row_number() over (order by ma_hs) em from public.hoc_sinh where not la_mau
  and not exists (select 1 from public.bai_lam b where b.hoc_sinh_id = hoc_sinh.id and b.ma_bai like '%-thu-%'))`;
const bo = BO_COT.map((c) => `'${c}'`).join(",");
const lay = (b, dk) => `'${b}', (select coalesce(jsonb_agg(to_jsonb(t) - array[${bo}]), '[]') from public.${b} t ${dk})`;
const SQL = `${EM} select jsonb_build_object('luc', now(), 'em', (select jsonb_agg(h order by em) from h), ${[
  lay("hoc_sinh", "where id in (select id from h)"), lay("chu_de", ""), lay("ky_nang", ""), lay("viet_ky_nang", ""), lay("de_thi", ""), lay("dap_an_de", ""),
  ...THEO_HS.map((b) => lay(b, "where hoc_sinh_id in (select id from h)")),
  ...THEO_BAI.map((b) => lay(b, "where bai_lam_id in (select id from public.bai_lam where hoc_sinh_id in (select id from h))")),
  lay("ld_cau_lam", "where luot_thi_id in (select id from public.luot_thi where hoc_sinh_id in (select id from h))"),
].join(",\n")}) x;`;
const docKho = () => {
  const tm = fs.mkdtempSync(path.join(os.tmpdir(), "do-man-"));
  try {
    const f = path.join(tm, "doc.sql"); fs.writeFileSync(f, SQL);
    const r = execFileSync("supabase", ["db", "query", "--remote=pqildzyhzpudfkjinhyx", "--read-only", "--output-format", "json", "-f", f], { encoding: "utf8", maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "ignore"] });
    const x = JSON.parse(r).rows[0].x; return typeof x === "string" ? JSON.parse(x) : x;
  } finally { fs.rmSync(tm, { recursive: true, force: true }); }
};
const K = docKho();
const soEm = new Map(K.em.map((e) => [e.id, e.em]));
K.hoc_sinh.forEach((h) => Object.assign(h, { ma_hs: "DO-" + soEm.get(h.id), ho_ten: "Em " + soEm.get(h.id), ten_goi: "Em " + soEm.get(h.id) }));
await db.exec("set session_replication_role = replica");
const THU_TU = ["hoc_sinh", "chu_de", "ky_nang", "viet_ky_nang", "de_thi", "dap_an_de", ...THEO_HS, ...THEO_BAI, "ld_cau_lam"];
for (const b of [...THU_TU].reverse()) await db.exec(`delete from public.${b}`);
for (const b of THU_TU) {
  if (!K[b].length) continue;
  const co = new Set(K[b].flatMap(Object.keys));
  const cot = (await q("select column_name c from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'", [b])).map((r) => r.c).filter((c) => co.has(c)).map((c) => `"${c}"`).join(",");
  await q(`insert into public.${b} (${cot}) overriding system value select ${cot} from jsonb_populate_recordset(null::public.${b}, $1)`, [JSON.stringify(K[b])]);
  const n = (await q(`select count(*)::int n from public.${b}`))[0].n; if (n !== K[b].length) throw new Error(`nạp ${b}: ${n} trên ${K[b].length}`);
}
await db.exec("set session_replication_role = origin");
const MA = new Map(K.em.map((e) => [e.id, ("domanhinh" + e.em + "0".repeat(28)).slice(0, 28)]));
await db.exec("delete from public.nhan_su; insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co@thu','Cô Thử','giang_day',true)");
for (const [id, m] of MA) { await q("insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)", [id, m]); await q("insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1)", [id]); }

// ===== 2. Máy chủ thử =====
let cheDo = "du";   // du: đủ số; thieu: kho chưa có hàm mới (404); trong: hàm có, các khối còn trống
const TRONG = { phongThi: {}, khongCan: 0, diemKT: [], cacLan: {}, capNhat: "08:00" };
const TEN_COT = /^[a-z_]+$/;
async function kho(u, than, nguoi, don) {
  const loi = (ma, code) => ({ ma, than: { code, message: "thử", details: null, hint: null } });
  const p = u.pathname.replace("/rest/v1/", "");
  if (u.pathname.startsWith("/auth/")) return { ma: 200, than: { id: "0", email: "co@thu", aud: "authenticated", role: "authenticated" } };
  const [v, e] = nguoi ? ["authenticated", nguoi] : ["anon", null];
  try {
    if (p.startsWith("rpc/")) {
      const ham = p.slice(4), cs = Object.keys(than || {});
      if (!TEN_COT.test(ham) || !cs.every((c) => TEN_COT.test(c))) return loi(400, "x");
      if (/_ho_so_diem$/.test(ham)) { if (cheDo === "thieu") return loi(404, "PGRST202"); if (cheDo === "trong") return { ma: 200, than: TRONG }; }
      const kt = await vai(v, e, `select to_jsonb(public.${ham}(${cs.map((c, i) => `${c} => $${i + 1}`).join(", ")})) r`, cs.map((c) => than[c]));
      return { ma: 200, than: kt.length ? kt[0].r : null };
    }
    if (!TEN_COT.test(p)) return loi(404, "x");
    const dk = [], gt = [], thuTu = []; let duoi = "";
    for (const [k, w] of u.searchParams) {
      if (k === "select" || k === "columns") continue;
      if (k === "order") { w.split(",").forEach((x) => { const [c, h] = x.split("."); thuTu.push(`${c} ${h === "desc" ? "desc" : "asc"}`); }); continue; }
      if (k === "limit" || k === "offset") { duoi += ` ${k} ${+w}`; continue; }
      const [, pt, g] = /^(eq|neq|in|gte|lte)\.(.*)$/s.exec(w) || []; if (!pt || !TEN_COT.test(k)) return loi(400, "lọc chưa hỗ trợ " + k);
      if (pt === "in") { const ds = g.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, "")); gt.push(ds); dk.push(`${k}::text = any($${gt.length}::text[])`); }
      else { gt.push(g); dk.push(`${k}::text ${{ eq: "=", neq: "<>", gte: ">=", lte: "<=" }[pt]} $${gt.length}`); }
    }
    const cot = p === "gia_dinh" ? "t.hoc_sinh_id, (select jsonb_build_object('id', h.id, 'ho_ten', h.ho_ten) from public.hoc_sinh h where h.id = t.hoc_sinh_id) hoc_sinh" : "t.*";
    const kt = await vai(v, e, `select coalesce(jsonb_agg(to_jsonb(x)), '[]') r from (select ${cot} from public.${p} t ${dk.length ? "where " + dk.join(" and ") : ""} ${thuTu.length ? "order by " + thuTu.join(",") : ""} ${duoi}) x`, gt);
    const ds = kt[0].r;
    if (don) return ds.length === 1 ? { ma: 200, than: ds[0] } : loi(406, "PGRST116");
    return { ma: 200, than: ds };
  } catch (x) { if (process.env.SOI) console.log("   kho:", p, x.message); return loi(x.code === "42883" ? 404 : 400, x.code || "x"); }
}
const KIEU = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2" };
const mc = http.createServer(async (rq, rs) => {
  const u = new URL(rq.url, "http://localhost");
  if (u.pathname.startsWith("/rest/")) {
    let s = ""; for await (const c of rq) s += c;
    const k = await kho(u, s ? JSON.parse(s) : {}, null, false);
    rs.writeHead(k.ma, { "content-type": "application/json" }); return rs.end(JSON.stringify(k.than));
  }
  let f = path.join(WEB, path.normalize(decodeURIComponent(u.pathname)));
  if (!f.startsWith(WEB)) { rs.writeHead(403); return rs.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { rs.writeHead(404); return rs.end(); }
  rs.writeHead(200, { "content-type": KIEU[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(rs);
});
await new Promise((r) => mc.listen(0, "127.0.0.1", r));
const GOC = `http://127.0.0.1:${mc.address().port}`;

// ===== 3. Trình duyệt =====
const require = createRequire(process.env.PLAYWRIGHT_CORE || "/Users/duongthithuytrang/.local/node/lib/node_modules/@playwright/cli/node_modules/playwright-core/package.json");
const { chromium, devices } = require("playwright-core");
const td = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
async function moTrang(may, nguoi) {
  const ct = await td.newContext({ ...may, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  if (nguoi) {
    const han = Math.floor(Date.now() / 1000) + 864e3;
    const phien = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ email: nguoi, exp: han, role: "authenticated" })}.thu`, token_type: "bearer", expires_in: 864e3, expires_at: han, refresh_token: "thu", user: { id: "0", email: nguoi, aud: "authenticated" } };
    await ct.addInitScript((p) => localStorage.setItem("sb-pqildzyhzpudfkjinhyx-auth-token", JSON.stringify(p)), phien);
  }
  await ct.route("**/*", async (r) => {
    const rq = r.request(), u = new URL(rq.url());
    if (u.origin === GOC || u.protocol === "data:" || u.protocol === "blob:") return r.continue();
    if (u.pathname === "/cau-hinh.js") return r.fulfill({ contentType: "text/javascript", body: `window.CAU_HINH={supabase:${JSON.stringify(GOC)},khoaCongKhai:"thu"}` });
    if (u.hostname.endsWith(".supabase.co")) {
      const h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "*", "access-control-allow-methods": "*" };
      if (rq.method() === "OPTIONS") return r.fulfill({ status: 204, headers: h });
      const k = await kho(u, rq.postData() ? JSON.parse(rq.postData()) : {}, nguoi, /pgrst\.object/.test(rq.headers().accept || ""));
      return r.fulfill({ status: k.ma, headers: h, contentType: "application/json", body: JSON.stringify(k.than) });
    }
    return r.abort();
  });
  const tr = await ct.newPage(); tr.loi = [];
  tr.on("pageerror", (e) => tr.loi.push(e.message));
  return tr;
}
const mo = async (tr, duong) => { await tr.goto(GOC + duong, { waitUntil: "load" }); await tr.waitForLoadState("networkidle").catch(() => {}); await tr.waitForTimeout(500); };

// ===== 4. Số đúng, tính lại từ bài làm, đáp án của đề và lịch dạy =====
const LICH = (() => { const h = {}; vm.createContext(h); vm.runInContext(fs.readFileSync(path.join(WEB, "hoc-sinh/ho-so/lich-tram.js"), "utf8").replace(/\b(const|let) /g, "var "), h); return vm.runInContext("LICH_TRAM", h); })();
const VN = (t) => new Date(new Date(t).getTime() + 7 * 36e5).toISOString().slice(0, 10), dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const homNay = VN(Date.now()), cachNgay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const TUAN = Math.floor(cachNgay("2026-12-14", homNay) / 7) + 1;
const so = (x) => String(+Number(x).toFixed(2)).replace(".", ",");
const MON = ["Toán", "Tiếng Anh", "Tiếng Việt (đọc hiểu)", "Khoa học", "Lịch sử, Địa lý, Xã hội"];
const monTram = (c) => /Toán/.test(c.nhom_mon) ? MON[0] : /Anh/.test(c.nhom_mon) ? MON[1] : /Việt|Đọc|Viết/i.test(c.nhom_mon) ? MON[2] : /Khoa/.test(c.nhom_mon) ? MON[3] : /Sử|Địa|Xã/i.test(c.nhom_mon) ? MON[4] : "?" + c.nhom_mon;
const NHAN = { truoc: "Lớp chưa học", trong: "Đã học, chưa có câu", moi: "Mới học", luyen: "Đang luyện", vung: "Đã vững", on: "Cần ôn lại" };
const BAC = ["", "Nhớ", "Hiểu", "Vận dụng", "Vận dụng cao"], COT = /^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$/;
const tram = K.chu_de.filter((c) => LICH[c.ma]), tenTram = new Map(K.chu_de.map((c) => [c.ma, c.ten_tre.replace(/\s+/g, " ").trim()]));
// Tên bài trên trang bỏ phần mã nội bộ (cùng luật noi_bo.ld_ten_gon).
const gon = (t) => String(t ?? "").replace(/^Tầng 3 THỬ \(kiểm định\): /, "").replace(/, Tầng 3:.*$/, "");
const daDay = (ma) => !!LICH[ma] && Date.parse(LICH[ma][0]) <= Date.now();
const ngayHoc = (ma) => !LICH[ma] ? "Chưa xếp ngày học" : `${LICH[ma][1] ? "Tự học" : "Lớp học"} ngày ${dm(VN(LICH[ma][0]))}`;
const DAP = new Map(K.dap_an_de.map((d) => [d.ma_de ?? d.ma, d.noi_dung.cau ?? {}])), DE = new Map(K.de_thi.map((d) => [d.ma, d]));
const mang = (x) => x == null ? [] : Array.isArray(x) ? x : [x];

// Đúng sai từng câu: câu chọn thì so đáp án em chọn với đáp án của đề; câu khác lấy kết quả ghi trong lượt làm; câu cô chấm lấy điểm cô.
const cauLech = []; let cauSo = 0;
const dungSai = (luot, k, d) => { const t = luot.tra_loi?.[k]; return d.loai === "chon" && typeof d.dung === "number" ? t === d.dung : luot.dung_sai?.[k] ?? null; };
function emCua(id) {
  // Bài tự kiểm chỉ tính phiếu Cốt lõi: hàm ld_ho_so và trang cô cùng bỏ các bài tự kiểm khác (quy ước G2).
  const bai = K.bai_lam.filter((b) => b.hoc_sinh_id === id && (b.loai !== "tu_kiem" || COT.test(b.ma_bai || ""))), theo = new Map(bai.map((b) => [b.id, b]));
  const cau = K.cau_tra_loi.filter((c) => theo.has(c.bai_lam_id)), luot = K.luot_thi.filter((l) => l.hoc_sinh_id === id && l.nop).sort((a, b) => Date.parse(a.nop) - Date.parse(b.nop));
  return { id, bai, theo, cau, luot };
}
function tramCua(e, ma) {
  const ds = e.cau.filter((c) => c.ma_chu_de === ma && e.theo.get(c.bai_lam_id).loai !== "nghe" && e.theo.get(c.bai_lam_id).do_tin_cay !== 4);
  const mc = ds.filter((c) => c.dung !== null), tay = ds.filter((c) => c.dung === null), cham = tay.filter((c) => c.diem !== null), n = mc.length;
  const dung = mc.filter((c) => +c.diem === +c.diem_toi_da).length, ng = [...new Set(mc.map((c) => e.theo.get(c.bai_lam_id).ngay))].sort();
  let tt = "truoc";
  if (daDay(ma)) tt = !ds.length ? "trong" : n < 4 ? "moi" : n >= 6 && cachNgay(ng[0], ng.at(-1)) >= 7 && dung * 10 >= n * 8 ? (cachNgay(ng.at(-1), homNay) > 28 ? "on" : "vung") : "luyen";
  const dong = [NHAN[tt]]; if (tt === "truoc") dong.push(ngayHoc(ma));
  if (n) dong.push(`${tt === "truoc" ? "Đã làm trước: đúng" : "Đúng"} ${dung} trên ${n} câu`);
  if (cham.length) dong.push(`Cô chấm: ${so(cham.reduce((s, c) => s + +c.diem, 0))} trên ${so(cham.reduce((s, c) => s + +c.diem_toi_da, 0))} điểm`);
  if (tay.length > cham.length) dong.push(`${tay.length - cham.length} câu chờ cô chấm`);
  return { tt, dong };
}
const tinhBac = (b) => ["tang3", "moc", "thuc_chien"].includes(b.loai) || (b.loai === "tu_kiem" && COT.test(b.ma_bai || ""));
function bacCua(e, ma) {   // đi lại từng bài theo thứ tự làm
  let bac = 0, dau = null;
  for (const b of e.bai.filter(tinhBac).sort((x, y) => Date.parse(x.tao_luc) - Date.parse(y.tao_luc))) {
    const cs = e.cau.filter((c) => c.bai_lam_id === b.id), cua = cs.filter((c) => c.ma_chu_de === ma); if (!cua.length) continue;
    const co = cs.filter((c) => c.dung !== null), nua = 2 * co.filter((c) => c.dung).length > co.length;
    if (!bac) { bac = 1; dau = VN(b.tao_luc); }
    const n = cachNgay(dau, b.ngay);
    if (b.loai === "tang3" && nua && bac < 2) bac = 2;
    if (bac === 2 && n >= 7 && cua.some((c) => c.dung && c.bloom === "Vận dụng")) bac = 3;
    if (bac === 3 && b.loai !== "tu_kiem" && (b.loai === "moc" || (n >= 21 && n <= 42)) && cua.some((c) => c.dung && c.chac === "chac" && ["Phân tích", "Đánh giá", "Sáng tạo"].includes(c.bloom))) bac = 4;
  }
  return bac;
}
// Câu cô chấm tay (không phải bài viết, tự luận): khi cô đã cho điểm hết các dòng thì đủ điểm tối đa là đúng, thiếu điểm là sai.
function dungSauCham(b, c) {
  if (c.dung !== null) return c.dung;
  if (["viet", "tuluan"].includes(DAP.get(b.ma_bai)?.[c.ma_cau]?.loai)) return null;
  const t = K.cham_tay.filter((x) => x.bai_lam_id === b.id && x.ma_cau === c.ma_cau);
  return t.length && t.every((x) => x.diem !== null) ? t.reduce((s, x) => s + +x.diem, 0) >= +c.diem_toi_da : null;
}
// Điểm nghẽn: ở bài mới nhất có chủ đề này, sai từ 2 câu mà em bấm “Chắc”, hoặc có từ 3 câu và đúng không quá một phần ba.
function nghenCua(e, ma) {
  const b = e.bai.filter((x) => tinhBac(x) || x.loai === "dau_vao").sort((x, y) => y.ngay.localeCompare(x.ngay) || Date.parse(y.tao_luc) - Date.parse(x.tao_luc)).find((x) => e.cau.some((c) => c.bai_lam_id === x.id && c.ma_chu_de === ma && dungSauCham(x, c) !== null));
  if (!b) return false;
  const cs = e.cau.filter((c) => c.bai_lam_id === b.id && c.ma_chu_de === ma && dungSauCham(b, c) !== null);
  return cs.filter((c) => !dungSauCham(b, c) && c.chac === "chac").length >= 2 || (cs.length >= 3 && cs.filter((c) => dungSauCham(b, c)).length * 3 <= cs.length);
}
function hsTramCua(e, ma) {
  const bac = bacCua(e, ma), cu = (x, y) => x.ngay.localeCompare(y.ngay) || Date.parse(x.tao_luc) - Date.parse(y.tao_luc);
  const gap = e.bai.filter((b) => (tinhBac(b) || b.loai === "dau_vao") && e.cau.some((c) => c.bai_lam_id === b.id && c.ma_chu_de === ma && dungSauCham(b, c) !== null)).sort(cu).map((b) => gon(b.ten_bai))[0];
  if (bac) return { dong: [ngayHoc(ma), nghenCua(e, ma) ? "Điểm nghẽn" : BAC[bac]], gap, bac };
  const daGap = gap ? "Đã gặp ở " + sach(gap) : null;
  return { dong: daDay(ma) ? [ngayHoc(ma), daGap ?? "Đã học, chưa xếp bậc"] : [daGap ?? "Bài sắp tới", ngayHoc(ma)], gap, bac };
}
const CAO = ["Vận dụng", "Phân tích", "Đánh giá", "Sáng tạo"];
function phieuCua(e) {
  return e.bai.filter((b) => b.loai === "tang3" && DE.has(b.ma_bai)).sort((x, y) => y.ngay.localeCompare(x.ngay) || Date.parse(y.tao_luc) - Date.parse(x.tao_luc)).map((b) => {
    const dap = DAP.get(b.ma_bai), de = DE.get(b.ma_bai), l1 = e.luot.find((l) => l.ma_de === b.ma_bai), gom = new Map();
    for (const c of e.cau.filter((x) => x.bai_lam_id === b.id)) {
      const d = dap[c.ma_cau]; if (!d) { cauLech.push(`em ${soEm.get(e.id)} · ${b.ma_bai} · câu ${c.ma_cau}: không có trong đáp án của đề`); continue; }
      let ok = c.dung;
      if (c.dung !== null && l1) { ok = dungSai(l1, c.ma_cau, d) ?? false; cauSo++; if (ok !== c.dung) cauLech.push(`em ${soEm.get(e.id)} · ${b.ma_bai} · câu ${c.ma_cau}: so với đáp án của đề là ${ok ? "đúng" : "sai"}, hồ sơ ghi ${c.dung ? "đúng" : "sai"}`); }
      if (c.dung === null) ok = dungSauCham(b, c);
      if (ok === null) continue;
      for (const m of mang(d.diemKT)) { const g = gom.get(m) || { so: 0, dung: 0, cao: false }; g.so++; if (ok) g.dung++; if (ok && c.chac === "chac" && CAO.includes(d.bloom)) g.cao = true; gom.set(m, g); }
    }
    const diem = (de.noi_dung.diemKT || []).filter((x) => gom.has(x.ma)).map((x) => {
      const g = gom.get(x.ma), tt = g.dung === g.so || (x.trongTam && g.so >= 2 && g.cao) ? "nam" : g.dung === 0 && !x.nheTay ? "can" : "dang";
      const sau = tt === "nam" || !l1 ? [] : e.luot.filter((l) => Date.parse(l.nop) > Date.parse(l1.nop) && l.id !== l1.id && (DE.get(l.ma_de)?.loai === "moc" || (DE.get(l.ma_de)?.loai === "tang3" && l.lan >= 2) || /^cot-loi-tuan-[0-9]+-./.test(l.ma_de)))
        .filter((l) => { const ks = Object.entries(DAP.get(l.ma_de) || {}).filter(([, d]) => mang(d.diemKT).includes(x.ma)); return ks.length && ks.every(([k, d]) => dungSai(l, k, d) === true); });
      return { ma: x.ma, ten: x.ten.replace(/\s+/g, " ").trim(), trongTam: !!x.trongTam, nheTay: !!x.nheTay, tt, go: sau[0] ? VN(sau[0].nop) : null };
    });
    const may = Object.entries(dap).filter(([, d]) => !["viet", "tuluan"].includes(d.loai) && d.coChamTay !== true), cacLuot = e.luot.filter((l) => l.ma_de === b.ma_bai).sort((x, y) => x.lan - y.lan);
    const lan = cacLuot.length > 1 ? [cacLuot[0], cacLuot.at(-1)].map((l, i) => `${i ? `lần ${l.lan}:` : "Lần đầu"} ${may.filter(([k, d]) => dungSai(l, k, d) === true).length} trên ${may.length} câu (${dm(VN(l.nop))})`).join("; ") : null;
    return { ma: b.ma_bai, ten: gon(b.ten_bai), ngay: b.ngay, diem, lan };
  });
}

// ===== 5. Đọc màn hình và so từng ô =====
const bang = new Map(), lech = [];
const so1 = (nhom, o, hien, dung) => { const b = bang.get(nhom) || { n: 0, d: 0 }; bang.set(nhom, b); b.n++; if (JSON.stringify(hien) === JSON.stringify(dung)) b.d++; else lech.push({ nhom, o, hien, dung }); };
const sach = (x) => String(x ?? "").replace(/[✚◐●○◔↻✓]/g, "").replace(/\s+/g, " ").replace(/^\s*[–·]\s*/, "").trim();
const dongSach = (x, ten) => String(x).split("\n").map(sach).filter((y) => y && y !== ten && !/^(✚ )?MỞ RỘNG/i.test(y) && y !== "–" && y !== "·");
const ngayDu = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const RONG = { viewport: { width: 1440, height: 900 } };
const co = await moTrang(RONG, "co@thu"), bm = await moTrang(RONG, "bame@thu"), hs = await moTrang(RONG);
const tramXet = tram.filter((c) => c.tuan <= TUAN + 1);
const thuTuMon = (nhom, o, ds) => so1(nhom, o, ds.map((d) => MON.indexOf(d)), ds.map((d) => MON.indexOf(d)).slice().sort((a, b) => a - b));
for (const { id, em } of K.em) {
  const e = emCua(id), dungTram = new Map(tramXet.map((c) => [c.ma, tramCua(e, c.ma)])), phieu = phieuCua(e);
  // Trang cô, trang ba mẹ đã đăng nhập
  for (const [nguoi, tr] of [["cô", co], ["ba mẹ (đăng nhập)", bm]]) {
    await mo(tr, "/#/ho-so/" + id); await tr.waitForSelector(".ban-do .tram", { timeout: 15000 });
    const m = await tr.evaluate(() => {
      const t = (x) => x?.innerText ?? "", o = (s) => Object.fromEntries([...document.querySelectorAll(s + " .chi-so .o")].map((x) => [t(x.querySelector(".ten")).split("\n")[0].trim(), t(x.querySelector(".gt")).trim()]));
      return { tuan: [...document.querySelectorAll(".ban-do .tuan")].map((w) => ({ h: t(w.querySelector("h3")), mon: [...w.querySelectorAll(".dong-mon")].map((d) => ({ ten: t(d.querySelector(".ten-mon")).trim(), tram: [...d.querySelectorAll(".tram")].map((x) => ({ ten: t(x.querySelector(".ten")), chu: t(x) })) })) })),
        dau: t([...document.querySelectorAll("section.phan")].find((s) => s.querySelector(".ban-do"))?.querySelector(".nguon")), o: o("body"), dk: o("#khoi-diem-kt"),
        ph: [...document.querySelectorAll("#khoi-diem-kt tbody tr")].map((r) => [...r.children].map((x) => x.innerText)) };
    });
    const nb = `Bản đồ · trang ${nguoi}`, hien = new Map();
    for (const w of m.tuan) { const n = +(/Tuần (\d+)/.exec(w.h) || [])[1]; thuTuMon(`Thứ tự môn · trang ${nguoi}`, `em ${em} · tuần ${n}`, w.mon.map((d) => d.ten)); for (const d of w.mon) for (const x of d.tram) hien.set(`${n}|${d.ten}|${sach(x.ten)}`, dongSach(x.chu, sach(x.ten))); }
    for (const c of tramXet) { const k = `${c.tuan}|${monTram(c)}|${sach(tenTram.get(c.ma))}`; so1(nb, `em ${em} · tuần ${c.tuan} · ${monTram(c)} · ${c.ma}`, hien.get(k) ?? "không thấy ô", dungTram.get(c.ma).dong); hien.delete(k); }
    for (const k of hien.keys()) so1(nb, `em ${em} · ${k}`, "ô thừa", "không có");
    const hoc = tram.filter((c) => !/^MO/.test(c.ma) && daDay(c.ma)).map((c) => (dungTram.get(c.ma) || tramCua(e, c.ma)).tt), dem = (t) => hoc.filter((x) => x === t).length;
    so1(`Dòng đầu Bản đồ · trang ${nguoi}`, `em ${em}`, m.dau.replace(/\s+/g, " ").match(/Lớp đã học \d+ trạm: [^.]*?chưa có câu/)?.[0] ?? m.dau, `Lớp đã học ${hoc.length} trạm: ${dem("vung")} đã vững · ${dem("luyen")} đang luyện · ${dem("moi")} mới học · ${dem("on")} cần ôn lại · ${dem("trong")} chưa có câu`);
    so1(`Dòng đầu Bản đồ · trang ${nguoi}`, `em ${em} · ô “Trạm đã vững”`, m.o["Trạm đã vững"] ?? "không thấy", `${dem("vung")} trên ${hoc.length}`);
    const nd = `Điểm kiến thức từng phiếu · trang ${nguoi}`, ds = phieu.flatMap((p) => p.diem);
    if (ds.length) for (const [t, n] of [["Đã nắm", ds.filter((d) => d.tt === "nam").length], ["Đang nắm", ds.filter((d) => d.tt === "dang" && !d.go).length], ["Cần gỡ", ds.filter((d) => d.tt === "can" && !d.go).length], ["Đã gỡ", ds.filter((d) => d.go).length]]) so1(nd, `em ${em} · ô ${t}`, m.dk[t] ?? "không thấy", String(n));
    so1(nd, `em ${em} · số phiếu`, m.ph.length, phieu.length);
    phieu.forEach((p) => {
      const r = m.ph.find((x) => sach(x[0]).startsWith(sach(p.ten)) && x[0].includes(ngayDu(p.ngay))), o = `em ${em} · ${p.ma}`;
      if (!r) return so1(nd, o, "không thấy phiếu", p.ten);
      const can = p.diem.filter((d) => d.trongTam && d.tt === "can" && !d.go).map((d) => "Cần gỡ " + sach(d.ten)), go = p.diem.filter((d) => d.go).map((d) => `Đã gỡ ${sach(d.ten)} (${dm(d.go)})`), g = (x) => x.split("\n").map(sach).filter((y) => y && y !== "–").sort();
      so1(nd, o + " · Đã nắm", sach(r[1]), `${p.diem.filter((d) => d.tt === "nam").length} trên ${p.diem.length}`);
      so1(nd, o + " · Cần gỡ", g(r[2]), (can.length ? can : ["Không có"]).sort()); so1(nd, o + " · Đã gỡ", g(r[3]), go.sort()); so1(nd, o + " · các lần", sach(r[4]).replace(/^–$/, ""), p.lan ?? "");
    });
  }
  // Trang học sinh, trang ba mẹ mở bằng mã
  for (const [nguoi, duoi] of [["học sinh", ""], ["ba mẹ (bằng mã)", "&ai=ba-me"]]) {
    await mo(hs, `/hoc-sinh/ho-so/?ma=${MA.get(id)}&man=chu-de${duoi}`); await hs.waitForSelector("[data-cd],[data-tram]", { timeout: 15000, state: "attached" });
    const m = await hs.evaluate(() => [...document.querySelectorAll(".tuan-cd")].map((w) => ({ h: w.querySelector("h3")?.innerText ?? "", mon: [...w.querySelectorAll(".dong-mon")].map((d) => ({ ten: d.querySelector("h4")?.innerText.trim() ?? "", tram: [...d.querySelectorAll("[data-cd],[data-tram]")].map((x) => ({ ma: x.dataset.cd || x.dataset.tram, chu: x.innerText })) })) })));
    const nb = `Bản đồ · trang ${nguoi}`, hien = new Map();
    for (const w of m) { const n = +(/Tuần (\d+)/i.exec(w.h) || [])[1] || 0; thuTuMon(`Thứ tự môn · trang ${nguoi}`, `em ${em} · ${w.h}`, w.mon.map((d) => d.ten)); for (const d of w.mon) for (const x of d.tram) hien.set(x.ma, { n, mon: d.ten, dong: dongSach(x.chu, null) }); }
    const xa = K.chu_de.filter((c) => c.tuan > TUAN + 1 && (bacCua(e, c.ma) || hsTramCua(e, c.ma).gap));
    for (const c of [...tramXet, ...xa]) {
      const d = hsTramCua(e, c.ma), h = hien.get(c.ma), o = `em ${em} · tuần ${c.tuan} · ${monTram(c)} · ${c.ma}`; hien.delete(c.ma);
      so1(nb, o, h ? [h.n, h.mon, ...h.dong.slice().sort()] : "không thấy ô", [c.tuan > TUAN + 1 ? 0 : c.tuan, monTram(c), ...[sach(tenTram.get(c.ma)), ...d.dong].sort()]);
    }
    for (const k of hien.keys()) so1(nb, `em ${em} · ${k}`, "ô thừa", "không có");
  }
  await mo(hs, `/hoc-sinh/ho-so/?ma=${MA.get(id)}&man=diem`); await hs.waitForTimeout(300);
  const d = await hs.evaluate(() => ({ o: Object.fromEntries(["nam", "go", "dang", "can"].map((k) => [k, document.querySelector(`#man-diem-kt .dk-tong .dk-${k} b`)?.innerText ?? "0"])),
    ph: [...document.querySelectorAll("section[data-phieu]")].map((s) => ({ ma: s.dataset.phieu, dau: s.querySelector("h2")?.innerText ?? "", nho: [...s.querySelectorAll(".dk-nho")].map((x) => x.innerText).join(" | "), li: [...s.querySelectorAll(".dk-ds li")].map((l) => ({ ten: l.querySelector("span")?.firstChild?.textContent ?? "", the: l.querySelector("span small")?.innerText ?? "", nhan: l.querySelector(".dk-nhan")?.innerText ?? "" })) })) }));
  const nh = "Điểm kiến thức từng phiếu · trang học sinh", moi = new Map();
  for (const p of phieu) for (const x of p.diem) if (!moi.has(x.ma)) moi.set(x.ma, x);
  const ds = [...moi.values()];
  for (const [k, t, n] of [["nam", "Đã nắm", ds.filter((x) => x.tt === "nam").length], ["go", "Đã gỡ", ds.filter((x) => x.go).length], ["dang", "Đang nắm", ds.filter((x) => x.tt === "dang" && !x.go).length], ["can", "Cần gỡ", ds.filter((x) => x.tt === "can" && !x.go).length]]) so1(nh, `em ${em} · ô ${t}`, d.o[k].trim(), String(n));
  so1(nh, `em ${em} · số phiếu`, d.ph.map((p) => p.ma).sort(), phieu.map((p) => p.ma).sort());
  for (const p of phieu) {
    const h = d.ph.find((x) => x.ma === p.ma); if (!h) continue;
    so1(nh, `em ${em} · ${p.ma} · tên, ngày, các lần`, [sach(h.dau).includes(sach(p.ten)), h.dau.includes(dm(p.ngay)), !p.lan || h.nho.includes(p.lan)], [true, true, true]);
    so1(nh, `em ${em} · ${p.ma} · số điểm kiến thức`, h.li.length, p.diem.length);
    for (const x of p.diem) { const l = h.li.find((y) => sach(y.ten) === sach(x.ten)); so1(nh, `em ${em} · ${p.ma} · ${x.ma}`, l ? [sach(l.nhan), /Trọng tâm/.test(l.the)] : "không thấy", [x.go ? `Đã gỡ (${dm(x.go)})` : { nam: "Đã nắm", dang: "Đang nắm", can: "Cần gỡ" }[x.tt], x.trongTam]); }
  }
  await mo(hs, `/hoc-sinh/ho-so/?ma=${MA.get(id)}&ai=ba-me`); await hs.waitForTimeout(300);
  const b = await hs.evaluate(() => [...document.querySelectorAll("#khoi-diem-kt .dk-dong[data-phieu]")].map((s) => ({ ma: s.dataset.phieu, so: s.querySelector(".dk-dau span")?.textContent.trim() ?? "", chu: s.textContent.replace(/\s+/g, " ") }))), nm = "Điểm kiến thức từng phiếu · trang ba mẹ (bằng mã)";
  so1(nm, `em ${em} · số phiếu`, b.map((p) => p.ma).sort(), phieu.map((p) => p.ma).sort());
  for (const p of phieu) {
    const h = b.find((x) => x.ma === p.ma); if (!h) continue; const o = `em ${em} · ${p.ma}`, can = p.diem.filter((x) => x.trongTam && x.tt === "can" && !x.go).map((x) => x.ten), go = p.diem.filter((x) => x.go).map((x) => x.ten);
    so1(nm, o + " · Đã nắm", /(\d+ trên \d+) điểm Đã nắm/.exec(h.so)?.[1], `${p.diem.filter((x) => x.tt === "nam").length} trên ${p.diem.length}`);
    so1(nm, o + " · ngày", /Làm ngày (\d\d\/\d\d)/.exec(h.chu)?.[1], dm(p.ngay));
    so1(nm, o + " · Cần gỡ", /Điểm trọng tâm còn Cần gỡ: (.*)\./.exec(h.chu)?.[1]?.trim() ?? "", can.join("; "));
    so1(nm, o + " · Đã gỡ", /✓ Đã gỡ (.*?)\.( Điểm trọng tâm|$)/.exec(h.chu.trim())?.[1] ?? "", go.join("; "));
    if (p.lan) so1(nm, o + " · các lần", h.chu.includes(p.lan), true);
  }
}
const loiTrang = [...co.loi, ...bm.loi, ...hs.loi];
await td.close(); mc.close();

// ===== 6. Báo cáo =====
const tong = [...bang.values()].reduce((s, b) => ({ n: s.n + b.n, d: s.d + b.d }), { n: 0, d: 0 }), gio = new Date(new Date(K.luc).getTime() + 7 * 36e5).toISOString().slice(0, 16).replace("T", " ");
const cauLechRieng = [...new Set(cauLech)], v = (x) => typeof x === "string" ? x : JSON.stringify(x);
const bao = `# Đo số hiện trên màn hình so với hồ sơ thật

- Đọc kho thật lúc ${gio} (giờ Việt Nam), chỉ đọc, dự án tramtuduy. ${K.em.length} em thật (ghi “em 1” tới “em ${K.em.length}”), ${K.bai_lam.length} bài làm, ${K.cau_tra_loi.length} câu, ${K.luot_thi.length} lượt làm.
- Cách đo: mở trang bằng trình duyệt với dữ liệu ấy, đọc chữ trên từng ô, so với số tính lại riêng từ bài làm, đáp án của đề và lịch dạy (lịch từ KHUNG CHƯƠNG TRÌNH 18 TUẦN v2).
- **Kết quả: ${tong.d} trên ${tong.n} ô đúng.** Trang báo lỗi: ${loiTrang.length}.
- Đúng sai từng câu ở phiếu Tầng 3, so lại với đáp án của đề: ${cauSo - cauLechRieng.length} trên ${cauSo} câu khớp.

| Phần đo | Ô đúng | Tổng ô |
|---|---|---|
${[...bang].map(([k, b]) => `| ${k} | ${b.d} | ${b.n} |`).join("\n")}

## Ô lệch
${lech.length ? lech.map((l) => `- ${l.nhom} · ${l.o}: hiện ${v(l.hien)}; đúng ra ${v(l.dung)}`).join("\n") : "Không có."}

## Câu lệch với đáp án của đề
${cauLechRieng.length ? cauLechRieng.map((x) => "- " + x).join("\n") : "Không có."}
`;
const ghi = process.argv.indexOf("--ghi"); if (ghi > 0) fs.writeFileSync(process.argv[ghi + 1], bao);
console.log(`${tong.d} trên ${tong.n} ô đúng; ${cauSo - cauLechRieng.length} trên ${cauSo} câu khớp đáp án; lỗi trang ${loiTrang.length}; đọc kho ${gio}`);
process.exit(lech.length || cauLechRieng.length || loiTrang.length ? 1 : 0);
