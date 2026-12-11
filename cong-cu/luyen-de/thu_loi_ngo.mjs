// Thử bảng lời ngỏ (migration 20261218000101_loi_ngo.sql) trên Postgres cục bộ (PGlite). Đối số: thư mục cong-tramtuduy.
// Chạy: node cong-cu/luyen-de/thu_loi_ngo.mjs "$PWD"
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const [, , REPO] = process.argv;
const BO_QUA = new Set(["20261205000003_trang_dich.sql"]);
const db = new PGlite({ extensions: { pgcrypto } });
let soLoi = 0, soDat = 0;
const kiem = (dk, ten, chi) => { if (dk) soDat++; else { soLoi++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 300)); } };
const mot = async (sql, p) => (await db.query(sql, p)).rows;
const goc = async (sql, p) => { await db.exec("reset role"); return mot(sql, p); };
const goi = async (ham, ...args) => {
  const ph = args.map((_, i) => "$" + (i + 1)).join(",");
  try { return { kq: (await mot(`select public.${ham}(${ph}) as r`, args))[0].r }; } catch (e) { return { loi: e.message }; }
};
const thu = async (sql) => { try { return { kq: await mot(sql) }; } catch (e) { return { loi: e.message }; } };
const khach = () => db.exec(`reset role; set role anon; select set_config('request.jwt.claims','{}',false);`);
const la = (email) => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false);`);

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
// Supabase cấp sẵn quyền bảng cho anon, authenticated (default privileges): giả lập đúng như vậy trước khi chạy migration.
await db.exec(`alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;`);
for (const f of fs.readdirSync(mig).sort()) if (!BO_QUA.has(f)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await goc(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.giaovu@vi-du.test','Cô giáo vụ','giao_vu',false),
  ('co.day@vi-du.test','Cô dạy','giang_day',false)`);

console.log("1. Khách gửi được hai loại lời ngỏ");
await khach();
let r = await goi("loi_ngo_gui", "hop_tac", "  Nguyễn  Văn A ", "+84 901 234 567", true, "nha_dau_tu", "gop_von", "Quỹ Thử", "A@Vi-Du.Test", null, null, "Muốn trò chuyện", "hop-tac", null);
kiem(r.kq?.ok === true && !r.kq.id, "hợp tác: ok, không trả mã", r);
r = await goi("loi_ngo_gui", "danh_gia", "Mẹ Thử", "0912345678", true, null, null, null, null, "Bé Thử", "Lớp 5, trường Thử", null, "trai-nghiem", null);
kiem(r.kq?.ok === true, "đánh giá đầu vào: ok", r);
r = await goi("loi_ngo_gui", "danh_gia", "Mẹ Thử", "0912345678", true, null, null, null, null, "Bé Thử Sửa", null, null, "trai-nghiem", null);
kiem(r.kq?.ok === true, "gửi lại trong 24 giờ: ok", r);
console.log("2. Khách gửi sai thì được nhắc bằng lời dễ hiểu");
r = await goi("loi_ngo_gui", "hop_tac", "B", "0901234567", true, "nha_dau_tu", "gop_von"); kiem(/họ và tên/.test(r.loi || ""), "thiếu tên", r);
r = await goi("loi_ngo_gui", "hop_tac", "Bé Bê", "12345", true, "nha_dau_tu", "gop_von"); kiem(/10 chữ số/.test(r.loi || ""), "số điện thoại sai", r);
r = await goi("loi_ngo_gui", "hop_tac", "Bé Bê", "0901234567", false, "nha_dau_tu", "gop_von"); kiem(/đồng ý/.test(r.loi || ""), "chưa đồng ý", r);
r = await goi("loi_ngo_gui", "hop_tac", "Bé Bê", "0901234567", true, null, "gop_von"); kiem(/Anh chị là/.test(r.loi || ""), "hợp tác thiếu vai", r);
r = await goi("loi_ngo_gui", "danh_gia", "Bé Bê", "0901234567", true); kiem(/tên gọi của con/.test(r.loi || ""), "đánh giá thiếu tên con", r);
r = await goi("loi_ngo_gui", "khac", "Bé Bê", "0901234567", true); kiem(/loại/.test(r.loi || ""), "loại lạ bị chặn", r);
r = await goi("loi_ngo_gui", "hop_tac", "Bé Bê", "0901234567", true, "khac", "chua_ro", null, "sai-email"); kiem(/Email/.test(r.loi || ""), "email sai", r);
r = await goi("loi_ngo_gui", "hop_tac", "Máy Bẫy", "0900000000", true, "khac", "chua_ro", null, null, null, null, null, null, "http://spam");
kiem(r.kq?.ok === true, "ô bẫy: trả ok", r);
console.log("3. Khách KHÔNG đọc, sửa, xoá, thêm thẳng vào bảng; không gọi được hàm của cô");
r = await thu(`select * from public.loi_ngo`); kiem(/permission denied/.test(r.loi || "") || (r.kq && r.kq.length === 0), "khách không đọc được bảng", r);
r = await thu(`insert into public.loi_ngo (loai, ho_ten, dien_thoai, dong_y, ten_con) values ('danh_gia','Lách Luật','0909090909',true,'Con')`); kiem(!!r.loi, "khách không chèn thẳng", r);
r = await thu(`update public.loi_ngo set trang_thai='huy'`); kiem(!!r.loi || (await goc(`select count(*)::int n from public.loi_ngo where trang_thai='huy'`))[0].n === 0, "khách không sửa", r);
await khach(); r = await thu(`delete from public.loi_ngo`); await db.exec("reset role");
kiem((await goc(`select count(*)::int n from public.loi_ngo`))[0].n === 2, "khách không xoá; ô bẫy không ghi; gửi lại không nhân đôi");
await khach(); r = await goi("loi_ngo_co_ds"); kiem(!!r.loi, "khách không gọi được loi_ngo_co_ds", r);
await khach(); r = await goi("loi_ngo_co_sua", "00000000-0000-0000-0000-000000000000", "xong"); kiem(!!r.loi, "khách không gọi được loi_ngo_co_sua", r);
console.log("4. Phụ huynh đã đăng nhập (không phải nhân sự) cũng không đọc được");
await la("me.mot@vi-du.test"); r = await thu(`select * from public.loi_ngo`); kiem(r.loi || r.kq.length === 0, "phụ huynh: bảng rỗng", r);
r = await goi("loi_ngo_co_ds"); kiem(/permission denied/.test(r.loi || ""), "phụ huynh không gọi được danh sách", r);
console.log("5. Các cô xem; chỉ giáo vụ đổi trạng thái");
await la("co.day@vi-du.test"); r = await goi("loi_ngo_co_ds");
const ds = r.kq || [];
kiem(ds.length === 2, "cô dạy thấy 2 lời ngỏ", r);
const hop = ds.find(x => x.loai === "hop_tac"), dg = ds.find(x => x.loai === "danh_gia");
kiem(hop?.hoTen === "Nguyễn Văn A" && hop.dienThoai === "0901234567" && hop.email === "a@vi-du.test" && hop.nguon === "hop-tac", "chuẩn hoá tên, số, email", hop);
kiem(dg?.tenCon === "Bé Thử Sửa" && dg.lopTruong === "Lớp 5, trường Thử", "gửi lại thì cập nhật, giữ ô cũ", dg);
r = await goi("loi_ngo_co_sua", dg?.id, "da_lien_he", "Đã gọi"); kiem(/permission denied/.test(r.loi || ""), "cô dạy không đổi trạng thái", r);
await la("co.giaovu@vi-du.test"); r = await goi("loi_ngo_co_sua", dg?.id, "da_lien_he", "Đã gọi, hẹn thứ Bảy"); kiem(r.kq?.ok, "giáo vụ đổi trạng thái", r);
const sau = (await goc(`select trang_thai, xu_ly_boi from public.loi_ngo where id=$1`, [dg?.id]))[0];
kiem(sau?.trang_thai === "da_lien_he" && sau.xu_ly_boi === "co.giaovu@vi-du.test", "ghi người xử lý", sau);
kiem((await goc(`select count(*)::int n from public.nhat_ky where bang='loi_ngo'`))[0].n >= 3, "mọi lần đổi có trong nhật ký");
console.log(`\nKết quả: ${soDat} đạt, ${soLoi} sai`);
process.exit(soLoi ? 1 : 0);
