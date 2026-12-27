// Thử điểm kiến thức, các lần làm lại, kỹ năng phòng thi trên trang (thẻ D, G10 và G12): học sinh, ba mẹ, cô, Hành trình, khách.
// Kho là PGlite chạy đủ migration; mọi yêu cầu ra ngoài bị chặn, không chạm kho thật. Học sinh đều là em thử THU-…
// Chạy: node cong-cu/luyen-de/thu_ho_so_diem_trang.mjs [thư mục web đã dựng, mặc định web/dist] [thư mục lưu ảnh]
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import http from "http"; import path from "path"; import { createRequire } from "module"; import { fileURLToPath } from "url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const WEB = path.resolve(process.argv[2] || path.join(KHO, "web/dist"));
const ANH = process.argv[3] ? path.resolve(process.argv[3]) : null;
if (ANH) fs.mkdirSync(ANH, { recursive: true });
let hong = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { hong++; console.log("  HỎNG:", ten, String(JSON.stringify(chi) || "").slice(0, 400)); } };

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
const mig = path.join(KHO, "supabase/migrations"), CO = "20261224000001_ho_so_diem_trang_co.sql";
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(fs.readFileSync(path.join(mig, CO), "utf8"));   // chạy lại lần hai không lỗi
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));

const HS = {};
for (const [ma, ten] of [["THU-A", "Nguyễn Thử An"], ["THU-B", "Trần Thử Bình"], ["THU-C", "Lê Thử Chi"]]) {
  const id = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ($1,$2,'lop5') returning id`, [ma, ten]))[0].id;
  const m = ("trang" + ma.toLowerCase().replace("-", "") + "0".repeat(40)).slice(0, 28);
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)`, [id, m]); HS[ma] = { id, m };
}
await q(`delete from public.nhan_su`);
await q(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co@thu','Cô Thử','giang_day',true)`);
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1)`, [HS["THU-A"].id]);

const cau = (mon, kt, kn = "KN01", cd = "TO01") => ({ loai: "chon", dung: 1, diem: 1, chuDe: cd, kyNang: kn, bloom: "Hiểu", nhom: mon, diemKT: kt });
const taoDe = async (ma, ten, loai, cac, diemKT) => {
  await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,$2,$3, now() - interval '1 hour', now() + interval '200 days', $4)`,
    [ma, ten, loai, { phan: [{ phut: 12, muc: Object.keys(cac).map((id) => ({ id, loai: "chon", luaChon: ["a", "b", "c", "d"] })) }], ...(diemKT ? { diemKT } : {}) }]);
  await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1,$2)`, [ma, { cau: cac }]);
};
const TOAN = "tang3-tuan-1-toan-1", DIA = "tang3-tuan-2-dia-ly-1", MOC1 = "moc-1", MOC2 = "moc-2";
await taoDe(TOAN, "Toán · Tuần 1", "tang3", { c1: cau("Toán", ["TO01.1"]), c2: cau("Toán", ["TO01.2"], "KN03"), c3: cau("Toán", ["TO01.2"], "KN03"), c4: cau("Toán", ["TO01.3"]), c5: cau("Toán", ["TO01.4"]), c6: cau("Toán", ["TO01.4"]) },
  [{ ma: "TO01.1", ten: "Dãy tăng: cộng thêm cùng một số", trongTam: true, muc: "đủ" }, { ma: "TO01.2", ten: "Đếm khoảng cách giữa hai cây", trongTam: true, muc: "đủ" },
   { ma: "TO01.3", ten: "Tìm số hạng đứng trước", trongTam: false, muc: "đủ" }, { ma: "TO01.4", ten: "Số hạng thứ n", trongTam: true, muc: "đủ" }]);
await taoDe(DIA, "Địa lý · Tuần 2", "tang3", { d1: cau("Địa lý", ["DL01.1"], "KN01", "TO01"), d2: cau("Địa lý", ["DL01.2"]), d3: cau("Địa lý", ["DL01.2"]) },
  [{ ma: "DL01.1", ten: "Đọc chú giải để hiểu kí hiệu", trongTam: true, muc: "đủ" }, { ma: "DL01.2", ten: "Tỉ lệ bản đồ: đổi cm ra mét", trongTam: true, muc: "đủ" }]);
const cauMoc = { m1: cau("Toán"), m2: cau("Toán"), m3: cau("Tiếng Anh"), m4: cau("Tiếng Việt") };
for (const c of Object.values(cauMoc)) delete c.diemKT;
await taoDe(MOC1, "Bài Mốc 1", "moc", cauMoc); await taoDe(MOC2, "Bài Mốc 2", "moc", cauMoc);

const goi = async (ham, cs, p) => (await vai("anon", null, `select public.${ham}(${cs}) r`, p))[0].r;
const bai = async (hs, de, dung, them = {}) => {
  const ids = Object.keys((await q(`select noi_dung->'cau' c from public.dap_an_de where ma_de=$1`, [de]))[0].c);
  const cac = Object.fromEntries(ids.map((id) => [id, { chon: dung.includes(id) ? 1 : 0, chac: "chac", gach: [3], ghe: 1, doi: 0, quaDau: false, giay: 25 }]));
  await goi("ld_t3_bat_dau", "$1,$2", [HS[hs].m, de]);
  await goi("ld_t3_nop", "$1,$2,$3::jsonb,false", [HS[hs].m, de, JSON.stringify({ ...cac, raSoat: 40, conLai: 120, ...them })]);
};
const lamMoc = async (hs, de, dung) => {
  await goi("ld_bat_dau", "$1,$2,null", [HS[hs].m, de]);
  await goi("ld_nop", "$1,$2,$3::jsonb", [HS[hs].m, de, JSON.stringify(Object.fromEntries(Object.keys(cauMoc).map((k) => [k, { chon: dung.includes(k) ? 1 : 0 }])))]);
};
const hetGio = (de) => q(`update public.de_thi set lop_mo = mo, lop_dong = now() - interval '1 second' where ma=$1`, [de]);
// An: Mốc 1 trong giờ 2/4; sau giờ làm thêm Mốc 1 (3/4) và Mốc 2 (chỉ sau giờ). Toán lần đầu 2/6, làm lại 5/6; Địa lý 1/3.
await q(`update public.de_thi set lop_mo = mo, lop_dong = now() + interval '1 day' where ma=$1`, [MOC1]);
await lamMoc("THU-A", MOC1, ["m1", "m3"]);
await bai("THU-A", TOAN, ["c1", "c5"]); await bai("THU-A", DIA, ["d1"]);
await new Promise((r) => setTimeout(r, 1200)); for (const d of [TOAN, DIA, MOC1, MOC2]) await hetGio(d);
await bai("THU-A", TOAN, ["c1", "c2", "c3", "c5", "c6"]);
await lamMoc("THU-A", MOC1, ["m1", "m2", "m3"]); await lamMoc("THU-A", MOC2, ["m1", "m2"]);
await lamMoc("THU-B", MOC2, ["m4"]);   // Bình: chỉ làm Mốc sau giờ. Chi: chưa làm gì.

console.log("1. Kho: hàm cho trang cô");
const hA = await goi("ld_ho_so_diem", "$1", [HS["THU-A"].m]);
const co = async (email, hs) => (await vai("authenticated", email, `select public.cl_ho_so_diem($1) r`, [HS[hs].id]))[0].r;
const cA = await co("co@thu", "THU-A"), bo = (x) => { const y = { ...x }; delete y.capNhat; return JSON.stringify(y); };
kiem(hA.diemKT.length === 2 && cA && bo(cA) === bo(hA), "trang cô và trang học sinh đọc ra cùng một bộ số", [hA, cA]);
kiem(bo(await co("bame@thu", "THU-A")) === bo(hA), "ba mẹ đăng nhập xem được con mình", null);
kiem((await co("bame@thu", "THU-B")) === null && (await co("la@thu", "THU-A")) === null, "ba mẹ không xem được em khác; người lạ không xem được ai", null);
kiem(await vai("anon", null, `select public.cl_ho_so_diem($1) r`, [HS["THU-A"].id]).then(() => false, () => true), "không đăng nhập thì không gọi được hàm của trang cô", null);
kiem(hA.cacLan[MOC2] && hA.cacLan[MOC2].soDo === null && hA.cacLan[TOAN].soDo.dung === 2 && hA.cacLan[TOAN].ganNhat.dung === 5, "dữ liệu thử đủ: lần đầu, lần 2, Mốc chỉ làm sau giờ", hA.cacLan);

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
    if (u.pathname === "/tang3.html") return r.fulfill({ status: 204 }); // ở lại trang để bấm tiếp đường sau
    return r.abort();
  });
  const tr = await ct.newPage(); tr.loi = [];
  tr.on("pageerror", (e) => tr.loi.push(e.message));
  return tr;
}
const mo = async (tr, duong) => { await tr.goto(GOC + duong, { waitUntil: "load" }); await tr.waitForLoadState("networkidle").catch(() => {}); await tr.waitForTimeout(500); };
const chup = async (tr, ten, khoi) => { if (!ANH) return; const f = path.join(ANH, ten + ".png"); if (khoi) await tr.locator(khoi).first().screenshot({ path: f, style: ".dau-trang { visibility: hidden !important }" }); else await tr.screenshot({ path: f, fullPage: true }); };
const chu = (tr, s = "body") => tr.locator(s).first().innerText().catch(() => "");
// Bấm từng đường “Gỡ điểm này”, “Xem lại”, “Xem câu”: phải tới đúng phiếu, đúng điểm, đúng người xem. Không in mã ra.
async function bamGo(tr, s, ten, soDuong, baMe) {
  const o = tr.locator(s + ' a[href*="tang3.html"]'), n = await o.count(), sai = [];
  for (let i = 0; i < n; i++) {
    const cho = tr.waitForRequest((r) => r.isNavigationRequest() && r.url().includes("/tang3.html"), { timeout: 5000 }).catch(() => null);
    const phieu = await o.nth(i).evaluate((e) => e.closest("[data-phieu]")?.dataset.phieu || "");
    await o.nth(i).click({ noWaitAfter: true }); const r = await cho; if (!r) { sai.push(`đường ${i + 1}: bấm không đi đâu`); continue; }
    const u = new URL(r.url()), q = u.searchParams;
    if (u.hostname !== "luyende.tramtuduy.org" || !q.get("ma") || !/^[a-z0-9.-]+$/i.test(q.get("diem") || "") || !q.get("de") || (phieu && q.get("de") !== phieu) || (q.get("xem") === "ba-me") !== baMe) sai.push(`đường ${i + 1}: de=${q.get("de")} diem=${q.get("diem")} xem=${q.get("xem")}`);
  }
  kiem(n === soDuong && !sai.length, ten, sai.length ? sai : `có ${n} đường`);
}
// Luật hiện chữ: không phần trăm, không màu đỏ, nút đủ cao, không tràn ngang, không lộ mã.
async function luat(tr, s, ten, nutCao = true) {
  const k = await tr.evaluate((s) => {
    const g = document.querySelector(s); if (!g) return null;
    const mau = [], thap = [];
    for (const e of [g, ...g.querySelectorAll("*")]) {
      const c = getComputedStyle(e);
      for (const m of [c.color, c.backgroundColor]) { const x = (m.match(/[\d.]+/g) || []).map(Number); if (x.length >= 3 && (x[3] === undefined || x[3] > 0) && x[0] > 170 && x[1] < 85 && x[2] < 85) mau.push(m); }
      if (e.matches("button, a.nut, summary") && e.offsetParent && e.getBoundingClientRect().height < 43.5) thap.push(e.textContent.trim().slice(0, 30));
    }
    return { pt: /%|phần trăm/.test(g.innerText), mau: [...new Set(mau)], thap, tran: document.documentElement.scrollWidth - innerWidth };
  }, s);
  kiem(k && !k.pt && !k.mau.length && (!nutCao || !k.thap.length) && k.tran <= 0, `${ten}: không phần trăm, không đỏ, nút đủ cao, không tràn ngang`, k);
  const than = await chu(tr); kiem(!Object.values(HS).some((h) => than.includes(h.m)) && !Object.values(HS).some((h) => tr.url().includes(h.m)), `${ten}: không lộ mã`, null);
}
const MAY = [["máy tính", "may-tinh", { viewport: { width: 1440, height: 900 } }], ["iPad", "ipad", devices["iPad Pro 11 landscape"]]];
const KHOI_HT = '[data-khoi="M1.9"]';
const HO_SO = "/hoc-sinh/ho-so/", ma = (h) => "ma=" + HS[h].m;
// ----- Bản đồ hành trình (QĐ-113): em Dung, bài làm chèn thẳng để biết trước từng ô phải hiện gì -----
const DUNG = await (async () => {
  const id = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-D','Phạm Thử Dung','lop5') returning id`))[0].id;
  const m = ("trangthud" + "0".repeat(40)).slice(0, 28);
  await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)`, [id, m]); HS["THU-D"] = { id, m };
  await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bamedung@thu',$1)`, [id]);
  // [loại, tên bài, ngày, tuần, [[trạm, nhóm môn, các câu]]]; câu: 1 đúng · 0 sai · "cho" chờ cô chấm · [điểm, tối đa] cô đã chấm
  const BAI = [
    ["dau_vao", "Đề đầu vào", "2026-12-06", 1, [["TO03", "Toán", [1, 1, 0]], ["XH01", "Lịch sử và Địa lý", [1, 1, 1]]]],
    ["dau_vao", "Đề cũ", "2026-11-01", 1, [["LS02", "Lịch sử và Địa lý", [1, 1, 1]]]], ["tang3", "Bài cũ", "2026-11-12", 1, [["LS02", "Lịch sử và Địa lý", [1, 1, 1]]]],
    ["tang3", "Tiếng Anh · Tuần 1", "2026-12-14", 1, [["TA01", "Tiếng Anh", [1, 0]]]],
    ["tang3", "Tiếng Việt · Tuần 1", "2026-12-17", 1, [["TV21", "Tiếng Việt", [[1.5, 2]]], ["LS01", "Lịch sử và Địa lý", ["cho"]]]],
    ["tang3", "Xã hội · Tuần 1", "2026-12-16", 1, [["XH01", "Lịch sử và Địa lý", [1, 1, 1]]]],
    ["tang3", "Toán · Tuần 1", "2026-12-19", 1, [["TO01", "Toán", [1, 1, 1, 1, 0]]]]];
  let n = 0;
  for (const [loai, ten, ngay, tuan, cac] of BAI) {
    const b = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da) values ($1,$2,$3,$4,$5,$6,1,1,10) returning id`, [id, loai, "thu-ban-do-" + ++n, ten, ngay, tuan]))[0].id;
    let i = 0;
    for (const [cd, nhom, ds] of cac) for (const c of ds) await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, ma_ky_nang, bloom, dung, diem, diem_toi_da) values ($1,$2,$3,$4,'KN01','Hiểu',$5,$6,$7)`,
      [b, "b" + ++i, nhom, cd, typeof c === "number" ? !!c : null, c === "cho" ? null : typeof c === "number" ? c : c[0], Array.isArray(c) ? c[1] : 1]);
  }
  for (const [cd, bac] of [["TO01", 2], ["XH01", 3], ["LS02", 1]]) await q(`insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac) values ($1,$2,$3)`, [id, cd, bac]);
  return id;
})();
const moBanDo = async (may, ai, luc) => {
  const tr = await moTrang(may, ai === "co" ? "co@thu" : ai === "bame" ? "bamedung@thu" : undefined); await tr.clock.setFixedTime(new Date(luc));
  await mo(tr, ai === "co" || ai === "bame" ? `/#/ho-so/${DUNG}` : `${HO_SO}?${ma("THU-D")}&man=chu-de${ai === "ma-bm" ? "&ai=ba-me" : ""}`); return tr;
};
const PHAN_BD = "section.phan:has(.ban-do)", CHI_BD = process.env.CHI_BAN_DO === "1";   // CHI_BAN_DO=1: chỉ chạy phần 9
const CU = process.env.BAN_CU === "1";   // chỉ chụp ảnh bản web trước khi sửa
if (CU) {
  for (const [, t, may] of [...MAY, ["điện thoại", "dien-thoai", devices["iPhone 15"]]]) for (const ai of ["co", "bame", "ma", "ma-bm"]) {
    const tr = await moBanDo(may, ai, "2026-12-20T18:00:00+07:00"); await chup(tr, `ban-do-${ai}-${t}`, /^ma/.test(ai) ? undefined : PHAN_BD); await tr.context().close();
  }
  if (CHI_BD) { await td.close(); mc.close(); process.exit(0); }
  for (const [, t, may] of MAY) {
    let tr = await moTrang(may); await mo(tr, `${HO_SO}?${ma("THU-A")}`); await chup(tr, `hoc-sinh-${t}`); await mo(tr, `${HO_SO}?ai=ba-me`); await chup(tr, `ba-me-${t}`); await mo(tr, HO_SO + "hanh-trinh/?man=ba-lo"); await chup(tr, `ba-lo-${t}`);
    tr = await moTrang(may, "co@thu"); await mo(tr, `/#/ho-so/${HS["THU-A"].id}`); await chup(tr, `co-${t}`);
  }
  await td.close(); mc.close(); process.exit(0);
}

for (const [ten, t, may] of CHI_BD ? [] : MAY) {
  console.log(`2. ${ten}: học sinh, đủ số`);
  cheDo = "du";
  let tr = await moTrang(may); await mo(tr, `${HO_SO}?${ma("THU-A")}`);
  const ht = await chu(tr);
  kiem(/hanh-trinh/.test(tr.url()) && await tr.locator(KHOI_HT).count() === 1 && /luyện thêm/i.test(ht), "vào hồ sơ là Hành trình, có khối điểm kiến thức và Mốc luyện thêm", ht.slice(0, 400));
  await luat(tr, KHOI_HT, "khối trên Hành trình"); await chup(tr, `hoc-sinh-${t}`);
  await tr.locator(KHOI_HT + " a.nut").click(); await tr.waitForLoadState("networkidle").catch(() => {}); await tr.waitForTimeout(600);
  const man = await chu(tr, "#app");
  kiem(await tr.locator("[data-phieu]").count() === 2 && /Toán · Tuần 1/.test(man) && /Địa lý · Tuần 2/.test(man), "bấm nút mở màn từng phiếu, đủ hai phiếu", man);
  kiem(/Đã nắm/.test(man) && /Cần gỡ/.test(man) && /✓ Đã gỡ/.test(man), "có Đã nắm, Cần gỡ và dấu Đã gỡ", man);
  kiem(/Lần đầu 2 trên 6 câu \(\d\d\/\d\d\); lần 2: 5 trên 6 câu/.test(man), "dòng “Lần đầu 2 trên 6 câu; lần 2: 5 trên 6 câu”", man);
  await luat(tr, "#app", "màn từng phiếu", false); await chup(tr, `hoc-sinh-tung-phieu-${t}`);
  kiem(!/\bcon (đã|còn|cần)\b/i.test(man), "lời cho học sinh không gọi “con”", man);
  const tuan1 = tr.locator(`[data-phieu="${TOAN}"] .dk-on a`);
  kiem(await tuan1.count() === 1, "phiếu còn điểm cần ôn có một nút ôn", await tuan1.count());

  await bamGo(tr, "#app", "bấm “Gỡ điểm này”, “Xem lại” tới đúng phiếu, đúng điểm", 4, false);

  console.log(`3. ${ten}: ba mẹ, đủ số`);
  await mo(tr, `${HO_SO}?ai=ba-me`);
  const bm = await chu(tr, "#khoi-diem-kt");
  kiem(/1 trên 4 điểm Đã nắm/.test(bm) && /1 trên 2 điểm Đã nắm/.test(bm), "ba mẹ thấy “x trên y điểm Đã nắm”", bm);
  kiem(/Điểm trọng tâm còn Cần gỡ:\s*Tỉ lệ bản đồ/.test(bm) && !/kẹt|\bbạn\b/i.test(bm), "ba mẹ thấy điểm trọng tâm còn Cần gỡ, lời không gọi “bạn”", bm);
  await luat(tr, "#khoi-diem-kt", "khối cho ba mẹ"); await chup(tr, `ba-me-${t}`);
  await bamGo(tr, "#khoi-diem-kt", "ba mẹ bấm “Xem câu” tới đúng phiếu, đúng điểm, mở góc nhìn ba mẹ", 1, true);
  const bmTr = await chu(tr);
  kiem(/làm thêm|luyện thêm/i.test(bmTr) && /Mốc 2/.test(bmTr), "Mốc chỉ làm sau giờ thi hiện là luyện thêm", bmTr.slice(0, 300));
  await mo(tr, `${HO_SO}?man=ky&ai=ba-me`); const ky = await chu(tr, "#app");
  kiem(/lượt làm bài/.test(ky), "màn Kỹ năng làm bài có kỹ năng phòng thi, tính theo lượt làm bài", ky.slice(0, 900)); kiem(/\d+ trên \d+ câu gạch đúng phương án sai/.test(ky), "kỹ năng gạch phương án ghi rõ là câu gạch đúng", ky.slice(0, 900)); await luat(tr, "#app", "màn kỹ năng", false); await chup(tr, `ba-me-ky-nang-${t}`);

  console.log(`4. ${ten}: ba lô đồ nghề (kỹ năng phòng thi)`);
  await mo(tr, HO_SO + "hanh-trinh/?man=ba-lo"); const bl = await chu(tr);
  kiem(/Đạt \d+ trên \d+ lượt làm bài/.test(bl), "kỹ năng phòng thi có số, tính theo lượt làm bài", bl.slice(0, 700)); await luat(tr, "#app", "ba lô đồ nghề", false); await chup(tr, `ba-lo-${t}`);
  kiem(!tr.loi.length, "không lỗi trên trang", tr.loi); await tr.context().close();

  console.log(`5. ${ten}: trang cô`);
  tr = await moTrang(may, "co@thu"); await mo(tr, `/#/ho-so/${HS["THU-A"].id}`);
  const c = await chu(tr, "#khoi-diem-kt");
  kiem(/Toán · Tuần 1/.test(c) && /1 trên 4/.test(c) && /Lần đầu 2 trên 6/i.test(c), "cô thấy từng phiếu, x trên y điểm Đã nắm, lần đầu và lần 2", c || (await chu(tr)).slice(0, 400));
  const cTr = await chu(tr); kiem(/Mốc 2/.test(cTr) && /luyện thêm/i.test(cTr), "cô thấy Mốc luyện thêm", null);
  kiem(["KN03", "KN06", "KN07", "KN08"].every((k) => hA.phongThi[k] === undefined || cTr.includes(k)) || /Gạch|Rà soát/i.test(cTr), "bảng kỹ năng có kỹ năng phòng thi", null);
  await luat(tr, "#khoi-diem-kt", "khối trên trang cô", false); await chup(tr, `co-${t}`); await chup(tr, `co-khoi-${t}`, "#khoi-diem-kt");
  kiem(!tr.loi.length, "trang cô không lỗi", tr.loi);

  for (const [cd, noi] of [["thieu", "kho chưa có hàm mới"], ["trong", "hàm có, khối còn trống"]]) {
    console.log(`6. ${ten}: ${noi}`); cheDo = cd;
    await mo(tr, "/"); await mo(tr, `/#/ho-so/${HS["THU-A"].id}`); const x = await chu(tr);
    kiem(/Nguyễn Thử An/.test(x) && !/undefined|NaN|null/.test(x) && !tr.loi.length, "trang cô hiện bình thường", [tr.loi, x.slice(0, 200)]);
    const t2 = await moTrang(may);
    for (const [d, n] of [[`?${ma("THU-A")}`, "học sinh"], ["?ai=ba-me", "ba mẹ"], ["?man=diem", "mở thẳng màn từng phiếu"], ["hanh-trinh/", "Hành trình"]]) {
      await mo(t2, HO_SO + d); const y = await chu(t2);
      kiem((y.length > 200 || /hiện ở đây/.test(y)) && !/undefined|NaN/.test(y) && !t2.loi.length && await t2.locator("[data-phieu]").count() === 0 && !/Số minh hoạ của bạn mẫu An/.test(await chu(t2, "#man-diem-kt")), `${n}: hiện như cũ, không khối trống, không lẫn số mẫu`, [t2.loi, y.slice(0, 200)]);
    }
    await t2.context().close();
  }
  await tr.context().close(); cheDo = "du";

  console.log(`7. ${ten}: em chỉ làm Mốc sau giờ, em chưa làm gì, khách`);
  for (const h of ["THU-B", "THU-C"]) {
    tr = await moTrang(may); await mo(tr, `${HO_SO}?${ma(h)}`); const a = await chu(tr); await mo(tr, `${HO_SO}?ai=ba-me`); const b = await chu(tr);
    kiem(!tr.loi.length && !/undefined|NaN/.test(a + b) && await tr.locator("[data-phieu]").count() === 0, `${h}: không lỗi, không khối trống`, tr.loi);
    if (h === "THU-B") kiem(/Mốc 2/.test(a + b), "THU-B: Mốc làm sau giờ vẫn có trên hồ sơ", b.slice(0, 300));
    await tr.context().close();
  }
  tr = await moTrang(may); await mo(tr, `${HO_SO}?mau=1&man=diem`); const kh = await chu(tr);
  kiem(/Số minh hoạ của bạn mẫu An/.test(kh) && !tr.loi.length, "khách thấy bạn mẫu An, có ghi rõ số minh hoạ", kh.slice(0, 200)); await chup(tr, `khach-${t}`); await tr.context().close();
}

if (!CHI_BD) {
  console.log("8. Nút ôn: trước và sau giờ mở bài Cốt lõi; điện thoại");
  const tr = await moTrang(devices["iPhone 15"]);
  await tr.clock.setFixedTime(new Date("2026-12-19T10:00:00+07:00")); await mo(tr, `${HO_SO}?${ma("THU-A")}&man=diem`);
  const s = `[data-phieu="${TOAN}"] .dk-on a`, truoc = [await chu(tr, s), await tr.locator(s).getAttribute("href")];
  kiem(/Xem giờ mở/.test(truoc[0]) && truoc[1] === "/phong-hoc/", "trước tối Chủ nhật: dẫn về Phòng học", truoc[0]);
  await tr.clock.setFixedTime(new Date("2026-12-20T20:05:00+07:00")); await mo(tr, `${HO_SO}?man=diem`);
  const h = await tr.locator(s).getAttribute("href");
  kiem(/Ôn bằng bài Cốt lõi tuần 1/.test(await chu(tr, s)) && /thi\.html\?de=cot-loi-tuan-1-toan&ma=/.test(h), "sau 20:00 Chủ nhật: mở thẳng bài Cốt lõi tuần 1", await chu(tr, s));
  await luat(tr, "#app", "điện thoại", false); kiem(!tr.loi.length, "điện thoại không lỗi", tr.loi); await tr.context().close();
}
// ===== 9. Bản đồ hành trình: đọc chữ đang hiện ở từng ô, so với bảng viết tay dưới đây =====
{
  const LICH = { TO01: "19/12", TO02: "20/12", MO01: "18/12", TA01: "14/12", TA21: "16/12", TV01: "15/12", TV21: "17/12", KH01: "19/12", KH02: "20/12", LS01: "14/12", LS02: "16/12", XH01: "16/12",
    TO03: "26/12", TO04: "27/12", MO02: "25/12", TA02: "21/12", TA22: "23/12", TV02: "22/12", TV22: "24/12", KH03: "26/12", KH04: "27/12", DL01: "21/12", DL02: "23/12", XH02: "23/12" };
  const XEP = { 1: [["TO01", "TO02", "MO01"], ["TA01", "TA21"], ["TV01", "TV21"], ["KH01", "KH02"], ["LS01", "LS02", "XH01"]], 2: [["TO03", "TO04"], ["TA02", "TA22"], ["TV02", "TV22"], ["KH03", "KH04"], ["DL01", "DL02", "XH02", "MO02"]] };
  const MON5 = ["Toán", "Tiếng Anh", "Tiếng Việt (đọc hiểu)", "Khoa học", "Lịch sử, Địa lý, Xã hội"];
  const CO_BAI = { TO01: ["Đang luyện", "Đúng 4 trên 5 câu"], TA01: ["Mới học", "Đúng 1 trên 2 câu"], TV21: ["Mới học", "Cô chấm: 1,5 trên 2 điểm"], LS01: ["Mới học", "1 câu chờ cô chấm"],
    XH01: ["Đã vững", "Đúng 6 trên 6 câu"], LS02: ["Cần ôn lại", "Đúng 6 trên 6 câu"], TO03: ["Lớp chưa học", "Lớp học ngày 26/12", "Đã làm trước: đúng 2 trên 3 câu"] };
  const HS_HIEN = { TO01: "bac", XH01: "bac", LS02: "bac", TA01: "gap", TO03: "truoc" };
  const ten = Object.fromEntries((await q(`select ma, ten_tre from public.chu_de`)).map((c) => [c.ma, c.ten_tre])), sach = (x) => x.replace(/^\s*[–·]\s*/, "").replace(/[✚◐●○◔↻✓]/g, "").replace(/\s+/g, " ").trim();
  for (const [tenMay, t, may] of [...MAY, ["điện thoại", "dien-thoai", devices["iPhone 15"]]]) for (const [gio, luc, chuaHoc, dong] of [
    ["10:00 20/12", "2026-12-20T10:00:00+07:00", ["TO02", "KH02"], "Lớp đã học 9 trạm: 1 đã vững · 1 đang luyện · 3 mới học · 1 cần ôn lại · 3 chưa có câu"],
    ["18:00 20/12", "2026-12-20T18:00:00+07:00", [], "Lớp đã học 11 trạm: 1 đã vững · 1 đang luyện · 3 mới học · 1 cần ôn lại · 5 chưa có câu"]]) {
    console.log(`9. Bản đồ hành trình, ${tenMay}, lúc ${gio}`);
    const hoc = (cd) => !/^(T[OAV]0[234]|TA22|TV22|KH0[34]|DL0[12]|XH02|MO02)$/.test(cd) && !chuaHoc.includes(cd) || (cd === "TO02" && !chuaHoc.includes(cd));
    for (const ai of ["co", "bame", "ma", "ma-bm"]) {
      const nguoi = { co: "cô", bame: "ba mẹ đăng nhập", ma: "học sinh", "ma-bm": "ba mẹ xem bằng mã" }[ai], React = ai === "co" || ai === "bame";
      const tr = await moBanDo(may, ai, luc); await tr.waitForSelector(React ? ".ban-do .tuan" : ".tuan-cd", { timeout: 8000 }).catch(() => {});
      const thay = await tr.evaluate((R) => [...document.querySelectorAll(R ? ".ban-do .tuan" : ".tuan-cd")].map((t) => ({ tuan: t.querySelector("h3").textContent,
        mon: [...t.querySelectorAll(".dong-mon")].map((d) => ({ ten: d.querySelector(R ? ".ten-mon" : "h4").textContent.trim(), o: [...d.querySelectorAll(R ? ".tram" : "[data-tram],[data-cd]")].map((o) => ({ ten: o.querySelector(".ten").innerText, ma: o.dataset.tram || o.dataset.cd, tt: o.dataset.tt || "bac", chu: o.innerText, dong: [...o.querySelectorAll(".dong")].map((x) => x.innerText) })) })) })), React);
      const sai = []; let o = 0, tong = 0;
      for (const tuan of [1, 2]) {
        const w = thay.find((x) => new RegExp(`^Tuần ${tuan}( |$)`).test(x.tuan));
        if (!w || JSON.stringify(w.mon.map((x) => x.ten)) !== JSON.stringify(MON5)) { sai.push([`tuần ${tuan}: các dòng môn`, w && w.mon.map((x) => x.ten)]); }
        XEP[tuan].forEach((ds, i) => {
          const co = (w && w.mon[i] && w.mon[i].o) || [];
          if (co.length !== ds.length) sai.push([`tuần ${tuan} ${MON5[i]}: số ô`, co.length, ds.length]);
          for (const cd of ds) {
            tong++; const x = co.find((y) => (React ? sach(y.ten) === sach(ten[cd]) : y.ma === cd)); if (!x) { sai.push([cd, "không thấy ô"]); continue; }
            const ngay = `${/^MO/.test(cd) ? "Tự học ngày" : "Lớp học ngày"} ${LICH[cd]}`; let dung;
            if (React) { const can = CO_BAI[cd] || (hoc(cd) ? ["Đã học, chưa có câu"] : ["Lớp chưa học", ngay]); dung = JSON.stringify(x.dong.map(sach)) === JSON.stringify(can); }
            else { const can = HS_HIEN[cd] || (hoc(cd) ? "trong" : "truoc"); dung = x.tt === can && x.chu.includes(ngay) && (can !== "trong" || x.chu.includes("Đã học, chưa xếp bậc")) && (cd !== "TO03" || x.chu.includes("Đã gặp ở Đề đầu vào")); }
            if (dung) o++; else sai.push([cd, React ? x.dong : [x.tt, x.chu]]);
          }
        });
      }
      kiem(!sai.length && o === tong && tong === 24, `${nguoi}: mỗi môn một dòng, đúng thứ tự; ${o} trên ${tong} ô hiện đúng chữ`, sai);
      if (React) { const x = sach(await chu(tr, `${PHAN_BD} .nguon`)); kiem(x.startsWith(dong), `${nguoi}: dòng đầu cộng đúng`, x); kiem(new RegExp(`Trạm đã vững\\s*1\\s*trên ${chuaHoc.length ? 9 : 11}`).test(await chu(tr)), `${nguoi}: ô Trạm đã vững cùng số`, (await chu(tr)).match(/Trạm đã vững[\s\S]{0,60}/)); }
      const khoi = React ? PHAN_BD : "#app"; await luat(tr, khoi, `${nguoi}, Bản đồ`, false);
      kiem(!/undefined|NaN|null/.test(await chu(tr, khoi)) && !tr.loi.length, `${nguoi}: không lỗi, không chữ lạ`, tr.loi);
      if (!chuaHoc.length) await chup(tr, `ban-do-${ai}-${t}`, React ? PHAN_BD : undefined);
      await tr.context().close();
    }
  }
}
await td.close(); mc.close();
console.log(`\nĐẠT ${dat} · HỎNG ${hong}`);
process.exit(hong ? 1 : 0);
