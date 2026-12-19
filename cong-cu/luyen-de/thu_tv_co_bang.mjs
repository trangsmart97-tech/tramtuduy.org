// Thử migration 20261223000001_tv_co_bang trên PGlite (không chạm kho thật): bảng từ vựng từng bạn của các cô.
// Kiểm: chỉ nhân sự đọc được; chỉ học sinh thật đang học; đủ mã từ, ngày gần nhất, số câu chờ; không ghi gì vào kho.
//   node cong-cu/luyen-de/thu_tv_co_bang.mjs   → in "ĐẠT n/n" hoặc chỗ hỏng
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const { PGlite } = await import(path.join(DAY, "node_modules/@electric-sql/pglite/dist/index.js"));
const { pgcrypto } = await import(path.join(DAY, "node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.js"));
const MOI = "20261223000001_tv_co_bang.sql";
let dat = 0, tong = 0;
const phai = (ten, ok, them = "") => { tong++; if (ok) dat++; else console.log("HỎNG: " + ten + " " + them); };

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
create function auth.uid() returns uuid language sql stable as 'select nullif(auth.jwt()->>''sub'', '''')::uuid';
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb,
  raw_app_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt(), auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;`);
const MIG = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(MIG).sort()) {
  if (f === MOI) continue;
  try { await db.exec(fs.readFileSync(path.join(MIG, f), "utf8")); } catch { try { await db.exec("rollback"); } catch {} } // tệp cần dịch vụ Supabase thì bỏ qua
}
await db.exec(fs.readFileSync(path.join(MIG, MOI), "utf8"));
await db.exec(fs.readFileSync(path.join(MIG, MOI), "utf8")); // chạy lại lần hai vẫn được
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));
await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, la_mau, dang_hoc) values
  ('HS-91', 'Bạn Một', 'Một', 'lop5', false, true), ('HS-92', 'Bạn Hai', 'Hai', 'lop5', false, true), ('HS-93', 'Bạn Nghỉ', 'Nghỉ', 'lop5', false, false),
  ('MAU-91', 'Bạn Mẫu', 'Mẫu', 'lop5', true, true), ('THU-91', 'Bạn Thử', 'Thử', 'lop5', false, true);
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô thử', 'cham_bai', false);`);

// Chèn theo đúng các cột bắt buộc của bảng thật, cột không khai ở đây thì lấy giá trị tối thiểu theo kiểu.
const them = async (bang, o) => {
  const cot = (await db.query(`select column_name c, data_type t from information_schema.columns where table_schema = 'public' and table_name = $1 and is_nullable = 'NO' and column_default is null`, [bang])).rows;
  const GT = { text: "'x'", date: "'2026-12-14'", uuid: "gen_random_uuid()", "timestamp with time zone": "now()", boolean: "false", jsonb: "'{}'" };
  const d = Object.fromEntries(cot.map(x => [x.c, GT[x.t] ?? "1"]));
  for (const k in o) d[k] = o[k];
  await db.exec(`insert into public.${bang} (${Object.keys(d).join(",")}) values (${Object.values(d).join(",")})`);
};
const id = ma => `(select id from public.hoc_sinh where ma_hs = '${ma}')`;
for (const ma of ["HS-91", "MAU-91", "THU-91", "HS-93"]) for (const tu of ["borrow", "lend"]) await them("tv_hs_tu", { hoc_sinh_id: id(ma), tu_id: `'${tu}'`, bac: 2 });
for (const ngay of ["2026-12-16", "2026-12-18", "2026-12-15"]) await them("tv_luot", { hoc_sinh_id: id("HS-91"), tu_id: "'borrow'", ngay: `'${ngay}'`, dang: "'y-nghia'" });
const rang = (await db.query("select pg_get_constraintdef(oid) d from pg_constraint where conrelid = 'public.tv_cau'::regclass and contype = 'c'")).rows.map(r => r.d);
const giaTri = cot => rang.find(d => new RegExp(`\\b${cot} = ANY`).test(d)).match(/'[^']+'/)[0]; // giá trị hợp lệ đầu tiên của cột
for (let i = 0; i < 3; i++) await them("tv_cau", { hoc_sinh_id: id("HS-91"), tu_id: "'borrow'", tuan: 1, cau: `'I borrow a book ${i}.'`, loai: giaTri("loai") });
await db.exec(`update public.tv_cau set danh_gia = ${giaTri("danh_gia")} where id = (select id from public.tv_cau limit 1)`);

const goi = async (r, email) => {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claims', $1, false)", [email ? JSON.stringify({ email, role: r }) : "{}"]);
  await db.exec("set role " + r);
  try { return (await db.query("select public.tv_co_bang() r")).rows[0].r; } catch (e) { return { loi: e.message }; } finally { await db.exec("reset role"); }
};
const dem = async () => JSON.stringify((await db.query("select (select count(*) from public.tv_hs_tu) a, (select count(*) from public.tv_luot) b, (select count(*) from public.tv_cau) c")).rows);
const truoc = await dem();
phai("khách không gọi được", /permission denied for function/.test((await goi("anon")).loi ?? ""));
phai("đã đăng nhập mà không phải nhân sự thì bị từ chối", /dành cho các cô/.test((await goi("authenticated", "phu.huynh@vi-du.test")).loi ?? ""));
const b = await goi("authenticated", "co.thu@vi-du.test"), [m, h] = b.ban ?? [];
phai("cô đọc được", !b.loi, b.loi);
phai("chỉ học sinh thật đang học, xếp theo mã", (b.ban ?? []).map(x => x.maHs).join() === "HS-91,HS-92", JSON.stringify(b.ban?.map(x => x.maHs)));
phai("đủ mã từ đã gặp", m?.tu.join() === "borrow,lend", JSON.stringify(m));
phai("ngày học gần nhất", m?.ngayGanNhat === "2026-12-18", m?.ngayGanNhat);
phai("chỉ đếm câu chưa chấm", m?.cauCho === 2, String(m?.cauCho));
phai("bạn chưa học: mảng rỗng, không ngày, 0 câu", h?.tu.length === 0 && h.ngayGanNhat === null && h.cauCho === 0, JSON.stringify(h));
phai("có ngày hôm nay", /^\d{4}-\d\d-\d\d$/.test(b.homNay ?? ""));
const tt = (await db.query("select prosecdef, proconfig, provolatile from pg_proc where proname = 'tv_co_bang'")).rows[0];
phai("security definer, search_path rỗng, chỉ đọc", tt.prosecdef && /search_path=(""|)$/.test(tt.proconfig?.[0] ?? "") && tt.provolatile === "s", JSON.stringify(tt));
phai("không đổi dữ liệu", truoc === await dem());
console.log(dat === tong ? `ĐẠT ${dat}/${tong}` : `CHƯA ĐẠT ${dat}/${tong}`);
process.exit(dat === tong ? 0 : 1);
