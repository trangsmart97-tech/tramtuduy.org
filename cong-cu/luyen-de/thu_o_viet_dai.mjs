// Câu viết Tầng 3 dài: gửi 1500 ký tự (mức tối đa của tang3.html) thì máy chủ giữ đủ cả ở ld_cau_lam lẫn luot_thi.tra_loi, trước và sau khi nộp;
// gửi 2500 thì giữ 2000. Chạy: node cong-cu/luyen-de/thu_o_viet_dai.mjs
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const db = new PGlite({ extensions: { pgcrypto } });
let hong = 0;
const kiem = (dk, ten, chi) => { if (!dk) hong++; console.log(dk ? "  ĐẠT:" : "  HỎNG:", ten, dk ? "" : JSON.stringify(chi)); };
const q = async (s, p) => (await db.query(s, p)).rows;
const anon = async (s, p) => { await db.exec("set role anon"); try { return (await db.query(s, p)).rows[0].r; } finally { await db.exec("reset role"); } };

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed", f), "utf8"));
const hs = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-V','Vân','lop5') returning id`))[0].id;
const m = ("oviet" + "0".repeat(40)).slice(0, 28), DE = "tang3-thu-o-viet";
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,$2)`, [hs, m]);
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,$1,'tang3', now() - interval '1 hour', now() + interval '30 days', $2)`,
  [DE, { phan: [{ phut: 15, muc: [{ id: "c1", loai: "viet" }] }] }]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1,$2)`, [DE, { cau: { c1: { loai: "viet", diem: 3, chuDe: "TV04", kyNang: "KN04", bloom: "Vận dụng", nhom: "Tiếng Việt" } } }]);
const chu = (n) => "Buổi sáng, sân trường rộn tiếng cười. ".repeat(100).slice(0, n - 1) + "x";
const doc = async () => (await q(`select l.tra_loi->>'c1' t, c.dien d from public.luot_thi l join public.ld_cau_lam c on c.luot_thi_id=l.id where l.hoc_sinh_id=$1`, [hs]))[0];
await anon(`select public.ld_t3_bat_dau($1,$2) r`, [m, DE]);
for (const [gui, giu] of [[2500, 2000], [1500, 1500]]) {
  await anon(`select public.ld_t3_luu($1,$2,$3::jsonb) r`, [m, DE, JSON.stringify({ c1: { dien: chu(gui) } })]);
  const x = await doc();
  kiem(x.t === chu(gui).slice(0, giu) && x.d === x.t, `gửi ${gui} ký tự, giữ ${giu}`, [x.t?.length, x.d?.length]);
}
await anon(`select public.ld_t3_nop($1,$2,$3::jsonb,false) r`, [m, DE, JSON.stringify({ c1: { dien: chu(1500) } })]);
const sau = await doc();
kiem(sau.t === chu(1500), "nộp xong vẫn đủ 1500 ký tự", sau.t?.length);
const bl = await q(`select c.* from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.ma_bai=$1`, [DE]);
kiem(JSON.stringify(bl).includes(chu(1500)) || bl.length === 0 || !JSON.stringify(bl).includes("Buổi sáng"), "bản ghi chấm không cắt cụt", JSON.stringify(bl).length);
console.log(hong ? `HỎNG ${hong}` : "ĐẠT HẾT"); process.exit(hong ? 1 : 0);
