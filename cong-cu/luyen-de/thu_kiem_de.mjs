// Bài thử kiểm đề Tầng 3 (migration 20261222000001 + Edge Function kiem-de-tang3) trên PGlite, không chạm kho thật.
// Chạy: node cong-cu/luyen-de/thu_kiem_de.mjs
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const KHO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
let dat = 0, hong = 0;
const kiem = (ten, ok, them = "") => { ok ? dat++ : hong++; console.log(`${ok ? "ĐẠT " : "HỎNG"} ${ten}${ok ? "" : " " + them}`); };

const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create schema noi_bo;
  create table public.de_thi (ma text primary key, loai text, tuan int, mo timestamptz, dong timestamptz, lop_mo timestamptz, lop_dong timestamptz, noi_dung jsonb);
  create table public.dap_an_de (ma_de text primary key, noi_dung jsonb);`);
const mig = readFileSync(join(KHO, "supabase/migrations/20261222000001_kiem_de_tang3.sql"), "utf8");
await db.exec(mig);
await db.exec(mig);
kiem("chạy migration hai lần không lỗi", true);

const de = async (ma, tuan, mo, { da = ["t1", "t2"], cau = ["t1", "t2"], dong = "2027-07-31T23:59+07:00" } = {}) => {
  await db.query(`insert into public.de_thi values ($1,'tang3',$2,$3,$4,$3,$3::timestamptz + interval '105 min',$5)`,
    [ma, tuan, mo, dong, { phan: [{ muc: [{ loai: "doan", noiDung: "đoạn đọc" }, ...cau.map((id) => ({ id, loai: "chon" }))] }] }]);
  if (da) await db.query(`insert into public.dap_an_de values ($1,$2)`, [ma, { cau: Object.fromEntries(da.map((k) => [k, {}])) }]);
};
const chay = async (luc) => (await db.query(`select d from noi_bo.kiem_de_tang3($1) d`, [luc])).rows.map((r) => r.d);
const T14 = "2026-12-14T17:00+07:00";

kiem("tuần 1 chưa có đề thì báo", (await chay(T14)).some((d) => d.startsWith("Tuần 1 ")));
await de("tot", 1, "2026-12-14T19:45+07:00");
kiem("đề đủ thì im", (await chay(T14)).length === 0, JSON.stringify(await chay(T14)));
await de("khong-da", 1, "2026-12-15T18:00+07:00", { da: null });
await de("thieu-cau", 1, "2026-12-16T19:45+07:00", { da: ["t1"] });
await de("rong", 1, "2026-12-17T18:00+07:00", { cau: [] });
await de("lech", 2, "2026-12-19T14:30+07:00");
await de("dong-sai", 1, "2026-12-20T14:30+07:00", { dong: "2026-12-20T10:00+07:00" });
const l = await chay(T14), co = (ma, chu) => l.some((d) => d.startsWith(ma + " (") && d.includes(chu));
kiem("thiếu đáp án", co("khong-da", "chưa có đáp án"));
kiem("thiếu một câu", co("thieu-cau", "1 câu chưa có đáp án"));
kiem("đề rỗng", co("rong", "không có câu hỏi"));
kiem("mở lệch tuần", co("lech", "lệch tuần 2"));
kiem("giờ đóng sai", co("dong-sai", "giờ đóng"));
kiem("không báo đề tốt", !l.some((d) => d.startsWith("tot ")));
kiem("chỉ 5 chỗ", l.length === 5, JSON.stringify(l));
kiem("đề đã qua ngày không báo lại", !(await chay("2026-12-16T17:00+07:00")).some((d) => d.startsWith("khong-da ")));
kiem("thứ Sáu 18/12: tuần 2 đã có đề thì im", !(await chay("2026-12-18T17:00+07:00")).some((d) => d.startsWith("Tuần 2 "))); // đã có đề "lech" thuộc tuần 2
kiem("thứ Sáu 25/12 báo tuần 3 trống", (await chay("2026-12-25T17:00+07:00")).some((d) => d.startsWith("Tuần 3 ")));
kiem("thứ Tư 23/12 chưa báo tuần 3", !(await chay("2026-12-23T17:00+07:00")).some((d) => d.startsWith("Tuần 3 ")));
kiem("nghỉ Tết không báo", !(await chay("2027-02-05T17:00+07:00")).some((d) => d.startsWith("Tuần ")));
kiem("tuần 8 từ 15/02", (await chay("2027-02-13T17:00+07:00")).some((d) => d.startsWith("Tuần 8 (từ 15/02)")));

// Edge Function: thay postgres, nodemailer, Deno bằng bản giả; Node tự bỏ kiểu TypeScript.
const tm = mkdtempSync(join(tmpdir(), "kiem-de-"));
let dong = [], thu = [], ghi = [], xuLy;
globalThis.__sql = () => Object.assign(async (s, ...v) => {
  const q = s.join("?");
  if (q.includes("kiem_de_tang3")) return dong.map((d) => ({ d }));
  if (q.includes("insert")) ghi.push(v);
  return [];
}, { end: async () => {} });
globalThis.__mail = { createTransport: () => ({ sendMail: async (m) => thu.push(m) }) };
const env = { DOI_CHIEU_KHOA: "k".repeat(64), GMAIL_NGUOI_GUI: "co@vi.du", GMAIL_MAT_KHAU: "abcd", SUPABASE_DB_URL: "x" };
globalThis.Deno = { env: { get: (k) => env[k] }, serve: (f) => { xuLy = f; } };
const ma = readFileSync(join(KHO, "supabase/functions/kiem-de-tang3/index.ts"), "utf8")
  .replace(/^import postgres .*$/m, "const postgres = globalThis.__sql;")
  .replace(/^import nodemailer .*$/m, "const nodemailer = globalThis.__mail;");
writeFileSync(join(tm, "f.ts"), ma);
writeFileSync(join(tm, "thu.mjs"), readFileSync(join(KHO, "supabase/functions/kiem-de-tang3/thu.mjs"), "utf8"));
await import(pathToFileURL(join(tm, "f.ts")));
const goi = async (khoa, than = {}) => (await xuLy(new Request("http://x", { method: "POST", headers: { "x-doi-chieu-khoa": khoa }, body: JSON.stringify(than) }))).status;

kiem("sai khoá bị từ chối", (await goi("sai")) === 401 && thu.length === 0);
kiem("đề đủ: không gửi thư, vẫn ghi lần chạy", (await goi(env.DOI_CHIEU_KHOA)) === 200 && thu.length === 0 && ghi.length === 1);
dong = ["a (mở 15/12 18:00): chưa có đáp án"];
kiem("có lỗi: gửi đúng một thư cho cô", (await goi(env.DOI_CHIEU_KHOA)) === 200 && thu.length === 1 && thu[0].to === "co@vi.du" && thu[0].text.includes("chưa có đáp án"));
dong = [];
kiem("thư thử", (await goi(env.DOI_CHIEU_KHOA, { thuThu: true })) === 200 && thu.length === 2 && thu[1].subject.startsWith("[Thư thử]"));
kiem("thư do Ong Vàng báo, mở bằng \"Cô Trang ơi\", không để \"máy\" làm chủ ngữ (cô dặn 10/12)",
  thu.every((m) => m.text.startsWith("Cô Trang ơi, Ong Vàng báo cô") && !/[Mm]áy/.test(m.subject + m.text)));
rmSync(tm, { recursive: true, force: true });
console.log(`\n${dat} đạt, ${hong} hỏng`);
process.exit(hong ? 1 : 0);
