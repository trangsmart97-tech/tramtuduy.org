// Thử phiếu phản hồi (migration 20261218160001) trên Postgres cục bộ (PGlite). Đối số: thư mục cong-tramtuduy.
// Ca kiểm: bạn A không đọc, không sửa được phiếu bạn B; khách bị chặn đọc bảng và hàm của cô; các cô đọc được cả lớp.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const [, , REPO] = process.argv;
const BO_QUA = new Set(["20261205000003_trang_dich.sql"]);
const db = new PGlite({ extensions: { pgcrypto } });
let soLoi = 0, soDat = 0;
const kiem = (dk, ten, chi) => { if (dk) soDat++; else { soLoi++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 300)); } };
const mot = async (sql, p) => (await db.query(sql, p)).rows;
const goi = async (ham, ...args) => {
  const ph = args.map((_, i) => "$" + (i + 1)).join(",");
  try { return { kq: (await mot(`select public.${ham}(${ph}) as r`, args))[0].r }; } catch (e) { return { loi: e.message }; }
};
const khach = () => db.exec(`reset role; set role anon; select set_config('request.jwt.claims','{}',false); select set_config('request.headers','{}',false);`);
const vao = (email) => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false); select set_config('request.headers','{}',false);`);

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;`);   // như Supabase: bảng mới tự cấp quyền cho anon
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) if (!BO_QUA.has(f)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));

const hs = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, dich_diem, la_mau, dang_hoc)
  values ('HS-TA','Bạn Thử A','A','lop5',85,false,true), ('HS-TB','Bạn Thử B','B','lop5',85,false,true) returning id`)).map(r => r.id);
const A = "maa" + "0".repeat(25), B = "mab" + "0".repeat(25);
await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,'${A}'), ($2,'${B}')`, hs);
await mot(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.giaovu@vi-du.test','Cô giáo vụ thử','giao_vu',false)`);
const BUOI = "huong-dan-13-12";

console.log("1. Bạn A bấm là lưu, bấm lại là sửa, mở lại thấy phiếu cũ");
await khach();
let r = await goi("ph_doc", A, BUOI); kiem(r.kq?.ok && Object.keys(r.kq.traLoi).length === 0, "phiếu mới rỗng", r);
r = await goi("ph_ghi", A, BUOI, JSON.stringify({ "thiet-bi": "ipad" }), "[]"); kiem(r.kq?.traLoi?.["thiet-bi"] === "ipad", "lưu thiết bị", r);
r = await goi("ph_ghi", A, BUOI, JSON.stringify({ b1: "duoc", b4: "can-giup" }), "[]"); kiem(r.kq?.traLoi?.b1 === "duoc" && r.kq.traLoi["thiet-bi"] === "ipad", "gộp, không mất ô cũ", r);
r = await goi("ph_ghi", A, BUOI, JSON.stringify({ b4: "xem-lai" }), "[]"); kiem(r.kq?.traLoi?.b4 === "xem-lai", "sửa ô b4", r);
r = await goi("ph_ghi", A, BUOI, "{}", JSON.stringify(["b1"])); kiem(r.kq && !("b1" in r.kq.traLoi), "bỏ chọn b1", r);
r = await goi("ph_ghi", A, BUOI, JSON.stringify({ nhan: "  Mình chưa thấy nút Nộp bài  " }), "[]"); kiem(r.kq?.traLoi?.nhan === "Mình chưa thấy nút Nộp bài", "câu nhắn cô gọn", r);
r = await goi("ph_doc", A, BUOI); kiem(r.kq?.traLoi?.b4 === "xem-lai" && r.kq.ten === "A", "mở lại thấy phiếu", r);

console.log("2. Giá trị lạ bị bỏ, câu nhắn dài bị cắt, mã sai bị chặn");
r = await goi("ph_ghi", A, BUOI, JSON.stringify({ b2: "100%", lạ: "x", "thiet-bi": "dien-thoai", nhan: "a".repeat(500) }), "[]");
kiem(r.kq && !("b2" in r.kq.traLoi) && !("lạ" in r.kq.traLoi) && r.kq.traLoi["thiet-bi"] === "ipad" && r.kq.traLoi.nhan.length === 200, "lọc ô", r);
r = await goi("ph_ghi", "sai" + "0".repeat(25), BUOI, "{}", "[]"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai", r);
r = await goi("ph_ghi", A, "Buổi lạ!", "{}", "[]"); kiem(/chưa đúng/.test(r.loi || ""), "tên buổi lạ", r);

console.log("3. Bạn B không thấy, không sửa được phiếu bạn A");
r = await goi("ph_doc", B, BUOI); kiem(r.kq?.ok && Object.keys(r.kq.traLoi).length === 0, "B thấy phiếu rỗng của B", r);
r = await goi("ph_ghi", B, BUOI, JSON.stringify({ b4: "duoc" }), "[]"); kiem(r.kq?.ok, "B ghi phiếu B", r);
r = await goi("ph_doc", A, BUOI); kiem(r.kq?.traLoi?.b4 === "xem-lai", "phiếu A không đổi", r);

console.log("4. Khách bị chặn");
let loi = null; try { await mot(`select * from public.ph_phieu`); } catch (e) { loi = e.message; }
kiem(loi !== null && /permission denied/.test(loi), "khách đọc thẳng bảng bị chặn", loi);
loi = null; try { await mot(`insert into public.ph_phieu (hoc_sinh_id, buoi) values ($1, 'x-y-z')`, [hs[0]]); } catch (e) { loi = e.message; }
kiem(loi !== null, "khách ghi thẳng bị chặn", loi);
r = await goi("ph_co_xem", BUOI); kiem(/permission denied/.test(r.loi || ""), "khách gọi hàm của cô bị chặn", r);

console.log("5. Người đăng nhập không phải cô: không đọc được bảng");
await vao("ba.me@vi-du.test");
r = await mot(`select count(*)::int n from public.ph_phieu`); kiem(r[0].n === 0, "RLS: không thấy dòng nào", r);
r = await goi("ph_co_xem", BUOI); kiem(/permission denied/.test(r.loi || ""), "không gọi được hàm của cô", r);
loi = null; try { await mot(`update public.ph_phieu set tra_loi = '{}'`); } catch (e) { loi = e.message; }
kiem(loi !== null, "không sửa thẳng được", loi);

console.log("6. Các cô đọc được cả lớp");
await vao("co.giaovu@vi-du.test");
r = await mot(`select count(*)::int n from public.ph_phieu`); kiem(r[0].n === 2, "cô thấy 2 phiếu", r);
r = await goi("ph_co_xem", BUOI); kiem(Array.isArray(r.kq) && r.kq.length === 2 && r.kq[0].maHs === "HS-TA", "ph_co_xem", r);

console.log(`\nĐạt ${soDat}, sai ${soLoi}`);
process.exit(soLoi ? 1 : 0);
