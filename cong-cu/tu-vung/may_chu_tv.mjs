// Máy chủ thử cho Luyện từ vựng: phát web/public (tu-vung, phong-hoc, thanh-cong-cu) và đóng vai Supabase cho
// /rest/v1/rpc/tv_* và ld_may_vao, dữ liệu trong PGlite (không cần Docker, không chạm máy chủ thật).
//   node cong-cu/tu-vung/may_chu_tv.mjs            (cổng 8790; CONG=… để đổi)
// Bạn thử: THU-01 mã thu0hocsinh0000000000000001, THU-02 thu0hocsinh0000000000000002, THU-CO (xem trước) thu0cothu0000000000000000001.
// Lời gọi tv_co_* đóng vai "Cô thử" (co.thu@vi-du.test, có trong nhan_su).
// NGAY_THU=YYYY-MM-DD: coi hôm nay là ngày ấy (thử thứ Hai 14/12 trước giờ).
// KHO_THU=<tệp kho.tar.gz>: nạp kho PGlite đã có lịch sử học (bộ thử thu_ho_so_tv.mjs <thư mục> ghi ra), để thử Hồ sơ "Vốn từ".
// Mọi lời gọi /rest/v1/rpc/<hàm> chạy với vai khách (anon) như trang thật; tv_co_*, ld_co_* chạy với vai "Cô thử".
import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
// node_modules: của nhánh này, hoặc của thư mục cong-tramtuduy chính khi chạy trong worktree (PGLITE_NM=… để chỉ rõ)
const nm = [path.join(REPO, "cong-cu/luyen-de/node_modules"), path.resolve(REPO, "../../cong-tramtuduy/cong-cu/luyen-de/node_modules"),
  process.env.PGLITE_NM || ""].find(p => p && fs.existsSync(path.join(p, "@electric-sql/pglite")));
const { PGlite } = await import(path.join(nm, "@electric-sql/pglite/dist/index.js"));
const { pgcrypto } = await import(path.join(nm, "@electric-sql/pglite/dist/contrib/pgcrypto.js"));
const CONG = Number(process.env.CONG || 8790), WEB = process.env.WEB_THU ? path.resolve(process.env.WEB_THU) : path.join(REPO, "web/public");
const KHO = process.env.KHO_THU ? path.resolve(process.env.KHO_THU) : "";
const db = KHO ? new PGlite({ loadDataDir: new Blob([fs.readFileSync(KHO)]), extensions: { pgcrypto } }) : new PGlite({ extensions: { pgcrypto } });
if (KHO) await db.exec("reset role");
if (!KHO) {
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
create function auth.uid() returns uuid language sql stable as 'select nullif(auth.jwt()->>''sub'', '''')::uuid';
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb,
  raw_app_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt(), auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
const bo = (process.env.BO_MIG || "").split(",").filter(Boolean);
for (const f of fs.readdirSync(mig).sort()) {
  if (bo.some(b => f.startsWith(b))) continue;
  try { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); }
  catch (e) { console.log("migration lỗi " + f + ": " + e.message.split("\n")[0]); try { await db.exec("rollback"); } catch {} }
}
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
}
await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-01', 'Nguyễn Thử Một', 'An', 'lop5'),
    ('THU-02', 'Trần Thử Hai', 'Bình', 'lop5') on conflict do nothing;
  insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) select 'THU-CO', 'Cô Trang (thử)', 'Cô Trang', 'lop5'
    where not exists (select 1 from public.hoc_sinh where ma_hs = 'THU-CO');
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh000000000000000' || right(ma_hs, 1) from public.hoc_sinh where ma_hs in ('THU-01', 'THU-02') on conflict do nothing;
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0cothu0000000000000000001' from public.hoc_sinh where ma_hs = 'THU-CO' on conflict do nothing;
  insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô Nguyên (thử)', 'cham_bai', true) on conflict do nothing;`);
if (process.env.NGAY_THU) await db.exec(`create or replace function noi_bo.tv_hom_nay() returns date language sql stable set search_path = '' as $$ select '${process.env.NGAY_THU.replace(/[^0-9-]/g, "")}'::date $$;`);
await db.exec(`set role anon;`);
const KIEU = { p_luot: "jsonb", p_tu: "jsonb", p_buoi: "jsonb", p_cau: "jsonb", p_cac: "jsonb", p_ids: "jsonb", p_ngay: "date",
  p_may: "text", p_dau: "text", p_mo_ta: "text" };
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
let hang = Promise.resolve();
export const may = { db };
http.createServer((q, a) => {
  const u = decodeURIComponent(q.url.split("?")[0]);
  if (q.method === "OPTIONS") { a.writeHead(204, CORS); return a.end(); }
  if (q.method === "POST" && /^\/rest\/v1\/rpc\/[a-z0-9_]+$/.test(u)) {
    let than = ""; q.on("data", c => than += c); q.on("end", () => { hang = hang.then(async () => {
      const ham = u.slice(13).replace(/[^a-z0-9_]/g, ""), d = JSON.parse(than || "{}"), ts = [], gt = [];
      for (const [k, v] of Object.entries(d)) { gt.push(typeof v === "object" && v !== null ? JSON.stringify(v) : v); ts.push(`${k.replace(/[^a-z_]/g, "")} => $${gt.length}::${KIEU[k] || "text"}`); }
      const laCo = /^(tv_co_|ld_co_)/.test(ham), the = q.headers["x-may-hoc"] || "";
      try {
        if (laCo) await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"co.thu@vi-du.test"}',false);`);
        await db.query(`select set_config('request.headers', $1, false)`, [JSON.stringify(the ? { "x-may-hoc": the } : {})]);
        const r = await db.query(`select public.${ham}(${ts.join(", ")}) as r`, gt);
        a.writeHead(200, { "Content-Type": "application/json", ...CORS }); a.end(JSON.stringify(r.rows[0].r));
      } catch (e) { a.writeHead(400, { "Content-Type": "application/json", ...CORS }); a.end(JSON.stringify({ message: e.message })); }
      finally { if (laCo) await db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`); }
    }); }); return;
  }
  if (q.method === "GET" && u === "/__sql") {   // chỉ máy thử: xem bảng
    const sql = new URL(q.url, "http://x").searchParams.get("q") || "";
    hang = hang.then(async () => { try { await db.exec("reset role"); const r = await db.query(sql); a.writeHead(200, { "Content-Type": "application/json" }); a.end(JSON.stringify(r.rows)); }
      catch (e) { a.writeHead(400); a.end(e.message); } finally { await db.exec("set role anon"); } }); return;
  }
  if (q.method === "GET" && u === "/__ngay") {   // chỉ máy thử: đổi "hôm nay" của máy chủ
    const d = (new URL(q.url, "http://x").searchParams.get("d") || "").replace(/[^0-9-]/g, "");
    hang = hang.then(async () => { await db.exec("reset role"); await db.exec(`create or replace function noi_bo.tv_hom_nay() returns date language sql stable set search_path = '' as $$ select '${d}'::date $$;`);
      await db.exec("set role anon"); a.writeHead(200); a.end(d); }); return;
  }
  if (/\/cau-hinh\.js$/.test(u)) { a.writeHead(200, { "Content-Type": "text/javascript" }); return a.end(`var CAU_HINH = { supabase: "", khoaCongKhai: "thu" };`); }
  const DL = process.env.DL_THU;   // dữ liệu thử: phát du-lieu/ và am/ từ thư mục khác, không đặt vào web/public
  if (DL && /^\/tu-vung\/(du-lieu|am)\//.test(u)) { const t = path.join(DL, u.slice(9)); if (!fs.existsSync(t)) { a.writeHead(404); return a.end(); }
    a.writeHead(200, { "Content-Type": /json$/.test(t) ? "application/json; charset=utf-8" : /mp3$/.test(t) ? "audio/mpeg" : "image/webp", "Cache-Control": "no-store" }); return a.end(fs.readFileSync(t)); }
  let tep = path.join(WEB, u.endsWith("/") ? u + "index.html" : u);
  if (!tep.startsWith(WEB)) { a.writeHead(404); return a.end(); }
  if (fs.existsSync(tep) && fs.statSync(tep).isDirectory()) tep = path.join(tep, "index.html");
  if (!fs.existsSync(tep)) { a.writeHead(404); return a.end(); }
  const KIEU_TEP = { webp: "image/webp", html: "text/html; charset=utf-8", json: "application/json; charset=utf-8", js: "text/javascript", css: "text/css; charset=utf-8", png: "image/png", mp3: "audio/mpeg", svg: "image/svg+xml" };
  a.writeHead(200, { "Content-Type": KIEU_TEP[tep.split(".").pop()] || "text/plain; charset=utf-8", "Cache-Control": "no-store" }); a.end(fs.readFileSync(tep));
}).listen(CONG, () => console.log("san sang " + CONG));
