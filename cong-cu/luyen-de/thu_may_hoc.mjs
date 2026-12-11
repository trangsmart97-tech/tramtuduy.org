// Thử giới hạn 2 máy học (migration 20261212000001) trên Postgres cục bộ (PGlite). Đối số: thư mục cong-tramtuduy.
// Chỉ nạp các migration đã commit hoặc đã áp; bỏ những tệp đang dở của phiên khác bằng BO_QUA.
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
const khach = (the) => db.exec(`reset role; set role anon; select set_config('request.jwt.claims','{}',false);
  select set_config('request.headers', '${the ? JSON.stringify({ "x-may-hoc": the }) : "{}"}', false);`);
const co = (email) => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false); select set_config('request.headers','{}',false);`);

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) if (!BO_QUA.has(f)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;
  revoke all on public.may_hoc, public.may_hoc_chan from anon;`);   // như máy thật: khách không có quyền bảng

const hs = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, dich_diem, la_mau, dang_hoc)
  values ('HS-T1','Bạn Thử Một','Một','lop5',85,false,true), ('THU-CO','Cô Trang (thử)','Cô','lop5',85,false,true) returning id`)).map(r => r.id);
await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,'maban0000000000000000000001'), ($2,'maco00000000000000000000001')`, hs);
await mot(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.giaovu@vi-du.test','Cô giáo vụ','giao_vu',false), ('co.day@vi-du.test','Cô dạy','giang_day',false)`);
const MA = "maban0000000000000000000001", MC = "maco00000000000000000000001";
const M1 = "a".repeat(32), M2 = "b".repeat(32), M3 = "c".repeat(32), M1B = "d".repeat(32);
const D1 = "11112222aaaabbbb", D2 = "33334444ccccdddd", D3 = "55556666eeeeffff";

console.log("1. Máy 1, 2 vào được; máy 3 bị chặn");
await khach();
let r = await goi("ld_may_vao", MA, M1, D1, "iPad · Safari"); kiem(r.kq?.ok === true && r.kq.moi === true, "máy 1 vào", r);
r = await goi("ld_may_vao", MA, M2, D2, "Máy tính Mac · Chrome"); kiem(r.kq?.ok === true && r.kq.moi === true, "máy 2 vào", r);
r = await goi("ld_may_vao", MA, M1, D1, "iPad · Safari"); kiem(r.kq?.ok === true && !r.kq.moi, "máy 1 vào lại", r);
r = await goi("ld_may_vao", MA, M3, D3, "Máy tính Windows · Edge");
kiem(r.kq?.ok === false && r.kq.loi === "qua_hai_may" && r.kq.cacMay.length === 2 && /tối đa 2 máy/.test(r.kq.thongBao), "máy 3 bị chặn, lời nhẹ nhàng", r);
r = await goi("ld_may_vao", MA, M3, D3, "Máy tính Windows · Edge"); kiem(r.kq?.ok === false, "máy 3 thử lại vẫn chờ", r);
await db.exec("reset role");
let chan = await mot(`select so_lan from public.may_hoc_chan`); kiem(chan.length === 1 && chan[0].so_lan === 2, "một dòng chờ, đếm 2 lần (một thư)", chan);

console.log("2. Cùng máy, trang con khác (mã máy khác, cùng dấu) vẫn là một máy");
await khach();
r = await goi("ld_may_vao", MA, M1B, D1, "iPad · Safari"); kiem(r.kq?.ok === true, "cùng dấu vào được", r);
await db.exec("reset role");
kiem((await mot(`select count(*)::int n from public.may_hoc`))[0].n === 2, "vẫn 2 máy");

console.log("3. Chặn ở máy chủ theo tiêu đề x-may-hoc");
await khach(M3 + "~" + D3); r = await goi("ld_hom_nay", MA); kiem(/tối đa 2 máy/.test(r.loi || ""), "máy 3 gọi thẳng hàm học bị chặn", r);
await khach(M3 + "~" + D3); r = await goi("ld_danh_sach", MA); kiem(/tối đa 2 máy/.test(r.loi || ""), "máy 3 gọi danh sách bị chặn", r);
await khach(M2 + "~" + D2); r = await goi("ld_danh_sach", MA); kiem(!r.loi, "máy 2 gọi được", r);
await khach("e".repeat(32) + "~" + D1); r = await goi("ld_danh_sach", MA); kiem(!r.loi, "cookie mất, cùng dấu vẫn được", r);
await khach(M1 + "~" + "0000000000000000"); r = await goi("ld_danh_sach", MA); kiem(!r.loi, "đúng mã máy, dấu đổi (cập nhật hệ điều hành) vẫn được", r);
await khach(M1B + "~" + "0000000000000000"); r = await goi("ld_danh_sach", MA); kiem(!r.loi, "mã máy thứ hai của cùng máy, dấu đổi vẫn được", r);
await khach(); r = await goi("ld_may_vao", MA, M1B, "0000000000000000", "iPad · Safari"); kiem(r.kq?.ok === true, "cập nhật hệ điều hành: ld_may_vao nhận theo mã", r);
await khach(); r = await goi("ld_danh_sach", MA); kiem(!r.loi, "không tiêu đề (trang xem của ba mẹ, trang cũ) giữ như trước", r);
await khach(M1 + "~" + D1); r = await goi("ld_danh_sach", "sai-ma"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai vẫn chặn", r);
await khach(); r = await goi("ld_may_vao", "sai-ma", M1, D1, "x"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai ở ld_may_vao", r);
r = await goi("ld_may_vao", MA, "ngan", D1, "x"); kiem(/mã máy/.test(r.loi || ""), "mã máy hỏng bị từ chối", r);

console.log("3b. Ba mẹ xem trên máy thứ 3 (cô Trang 11/12): trang xem không gửi tiêu đề máy, nên không bị chặn, không bị ghi");
await db.exec("reset role"); const truoc = (await mot(`select (select count(*) from public.may_hoc)::int a, (select count(*) from public.may_hoc_chan)::int b`))[0];
await khach(); for (const h of ["ld_danh_sach", "ld_hom_nay", "ld_ho_so"]) { r = await goi(h, MA); kiem(!r.loi, "ba mẹ xem " + h + " trên máy thứ 3", r); }
r = await goi("ld_vao", MA, "khong-co-de"); kiem(!/tối đa 2 máy/.test(r.loi || ""), "ba mẹ mở trang đề trên máy thứ 3 không gặp lời máy", r);
await db.exec("reset role"); const sau = (await mot(`select (select count(*) from public.may_hoc)::int a, (select count(*) from public.may_hoc_chan)::int b`))[0];
kiem(sau.a === truoc.a && sau.b === truoc.b, "xem không ghi máy học, không ghi máy chờ", { truoc, sau });
await khach(M3 + "~" + D3); r = await goi("ld_t3_bat_dau", MA, "khong-co-de"); kiem(/tối đa 2 máy/.test(r.loi || ""), "máy thứ 3 bắt đầu làm bài vẫn bị chặn ở máy chủ", r);

console.log("4. Mã thử của cô không bị đếm");
for (const m of [M1, M2, M3, M1B]) { r = await goi("ld_may_vao", MC, m, null, "x"); kiem(r.kq?.ok === true && r.kq.mien === true, "THU-CO máy " + m[0], r); }
await khach(M3 + "~" + D3); r = await goi("ld_danh_sach", MC); kiem(!r.loi, "THU-CO máy lạ vẫn gọi được", r);

console.log("5. Quyền");
await khach();
for (const b of ["may_hoc", "may_hoc_chan"]) { r = await mot(`select count(*)::int n from public.${b}`).catch(e => ({ loi: e.message })); kiem(r.loi && /permission/.test(r.loi), "khách đọc " + b, r); }
r = await goi("ld_co_may_hoc"); kiem(/permission denied/.test(r.loi || ""), "khách không xem danh sách máy", r);
r = await goi("ld_co_go_may", "00000000-0000-0000-0000-000000000000"); kiem(/permission denied/.test(r.loi || ""), "khách không gỡ máy", r);

console.log("6. Bàn làm việc: xem và gỡ máy");
await co("co.day@vi-du.test"); r = await goi("ld_co_may_hoc");
kiem(r.kq?.length === 1 && r.kq[0].may.length === 2 && r.kq[0].choMo.length === 1 && r.kq[0].choMo[0].soLan === 2, "cô dạy xem được, THU-CO không hiện", r);
const id1 = r.kq[0].may.find(m => m.moTa.startsWith("iPad")).id;
r = await goi("ld_co_go_may", id1); kiem(/cô Ngọc/.test(r.loi || ""), "cô dạy không gỡ được", r);
await co("co.giaovu@vi-du.test"); r = await goi("ld_co_go_may", id1); kiem(r.kq?.[0].may.length === 1, "cô giáo vụ gỡ được", r);
await khach(); r = await goi("ld_may_vao", MA, M3, D3, "Máy tính Windows · Edge"); kiem(r.kq?.ok === true && r.kq.moi === true, "gỡ xong máy 3 vào được", r);
await co("co.giaovu@vi-du.test"); r = await goi("ld_co_may_hoc"); kiem(r.kq?.[0].choMo.length === 0 && r.kq[0].may.length === 2, "máy 3 hết chờ", r);
await khach(M1 + "~" + D1); r = await goi("ld_danh_sach", MA); kiem(/tối đa 2 máy/.test(r.loi || ""), "máy đã gỡ bị chặn ở máy chủ", r);
await khach(); r = await goi("ld_may_vao", MA, M1, D1, "iPad · Safari"); kiem(r.kq?.ok === false, "máy đã gỡ vào lại thì chờ (đã đủ 2)", r);

console.log("7. Xoá học sinh thì máy đi theo");
await db.exec("reset role"); await mot(`delete from public.hoc_sinh where id=$1`, [hs[0]]);
kiem((await mot(`select (select count(*) from public.may_hoc)::int a, (select count(*) from public.may_hoc_chan)::int b`))[0].a === 0, "máy xoá theo");

console.log(`\nKết quả: ${soDat} đạt, ${soLoi} sai`);
process.exit(soLoi ? 1 : 0);
