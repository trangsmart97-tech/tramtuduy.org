// Thử migration 20261216000001 (chấm và trả kết quả Đề đầu vào) trên PGlite. Đối số: thư mục cong-tramtuduy, thư mục dự án.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const [, , REPO, DA] = process.argv;
const db = new PGlite({ extensions: { pgcrypto } });
let soLoi = 0, soDat = 0;
const kiem = (dk, ten, chi) => { if (dk) { soDat++; console.log("  đạt:", ten); } else { soLoi++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 3000)); } };
const mot = async (sql, p) => (await db.query(sql, p)).rows;
const goi = async (ham, ...args) => { const ph = args.map((_, i) => "$" + (i + 1)).join(","); try { return { kq: (await mot(`select public.${ham}(${ph}) as r`, args))[0].r }; } catch (e) { return { loi: e.message }; } };
const vai = (email) => db.exec(email === null ? `set role anon; select set_config('request.jwt.claims','{}',false);` : `set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false);`);
const goc = () => db.exec(`reset role;`);
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));

const de = JSON.parse(fs.readFileSync(path.join(DA, "de-mau (1).json"), "utf8"));
const da = JSON.parse(fs.readFileSync(path.join(DA, "de-mau.dapan.json"), "utf8"));
const nhan = { "Toán": "TO04", "Tiếng Anh": "TA03", "Tiếng Việt": "TV02", "Khoa học": "KH01" };
for (const k of Object.values(da.cau)) { k.chuDe = nhan[k.nhom]; k.kyNang = "KN01"; k.bloom = "Hiểu"; }
da.cau.tl3.coChamTay = true; // câu điền Toán: sai khác đáp án thì cô chấm tay
await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, ma_phong, noi_dung) values ('dau-vao', 'Đề đầu vào', 'dau_vao', now() - interval '1 hour', now() + interval '1 hour', '1234', $1)`, [de]);
await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('dau-vao', $1)`, [da]);
const hs = (await mot(`select id, ma_hs from public.hoc_sinh order by ma_hs limit 2`));
await mot(`update public.hoc_sinh set la_mau=false where id = any($1)`, [hs.map(h => h.id)]);
await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1,'thu0an0000000000000000000001'), ($2,'thu0binh00000000000000000001')`, [hs[0].id, hs[1].id]);
await mot(`insert into public.gia_dinh (email, hoc_sinh_id) values ('me.an@vi-du.test', $1)`, [hs[0].id]);
await mot(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.nguyen@vi-du.test','Cô Nguyên thử','cham_bai',false), ('co.ngoc@vi-du.test','Cô Ngọc thử','giao_vu',false), ('co.yori@vi-du.test','Cô Yori thử','coach',false)`);
const MA = "thu0an0000000000000000000001";
await vai(null);
await goi("ld_bat_dau", MA, "dau-vao", "1234");
let r = await goi("ld_nop", MA, "dau-vao", { tn1: 1, tn2: 0, tn3: 1, tn4: 2, tl1: "Two  books.", tl2: "she visited her grandparents last weekend", tl3: "hai mươi chín", tl4: "Bài viết của con." }, []);
kiem(r.kq && r.kq.daNop, "An nộp bài", r);

console.log("1. Hồ sơ trước khi cô chấm");
r = await goi("ld_dau_vao", MA);
kiem(r.kq && r.kq.choCham === 2, "hồ sơ báo 2 câu cô còn chấm (tl3 điền, tl4 tự luận)", r.kq);
kiem(r.kq && r.kq.phanViet.length === 1 && r.kq.phanViet[0].maCau === "tl4" && r.kq.phanViet[0].diem === null, "phần cô chấm điểm từng phần: chỉ tl4 tự luận (tl2 máy đã chấm), chưa có điểm", r.kq && r.kq.phanViet);

console.log("2. Ai ghi được điểm");
await goc();
const ct = await mot(`select id, ma_cau from public.cham_tay order by ma_cau`);
const tl3 = ct.find(c => c.ma_cau === "tl3").id, tl4 = ct.find(c => c.ma_cau === "tl4").id;
await vai(null); r = await goi("ld_co_cham", tl4, 5, null); kiem(r.loi, "khách không ghi được điểm", r);
await vai("me.an@vi-du.test"); r = await goi("ld_co_cham", tl4, 5, null); kiem(/cô Nguyên, cô Ngọc/.test(r.loi || ""), "phụ huynh không ghi được điểm", r);
await vai("co.yori@vi-du.test"); r = await goi("ld_co_cham", tl4, 5, null); kiem(/cô Nguyên, cô Ngọc/.test(r.loi || ""), "cô coach không ghi được điểm", r);
await vai("co.ngoc@vi-du.test"); r = await goi("ld_co_cham", tl4, 6, "Bạn viết đủ ý, câu mở bài rõ."); kiem(r.kq && r.kq.ok, "cô Ngọc (giáo vụ) ghi được điểm", r);
await vai("co.nguyen@vi-du.test"); r = await goi("ld_co_cham", tl3, 9, null); kiem(/từ 0 đến 4/.test(r.loi || ""), "điểm quá tối đa bị chặn", r);
r = await goi("ld_co_cham", tl3, 4, "Đáp số đúng, viết bằng chữ."); kiem(r.kq && r.kq.ok, "cô Nguyên chấm câu điền đủ điểm", r);

console.log("3. Hồ sơ sau khi cô chấm");
await vai(null); r = await goi("ld_dau_vao", MA);
const toan = r.kq && r.kq.mon.find(m => m.mon === "Toán");
kiem(r.kq && r.kq.choCham === 0, "hết câu cô còn chấm", r.kq);
kiem(toan && toan.dung === 1 && toan.tong === 2, "Toán: tn2 (máy, sai) + tl3 (cô chấm đủ điểm, đúng) = 1/2; tự luận tl4 không vào số câu", r.kq && r.kq.mon);
const v4 = r.kq && r.kq.phanViet.find(v => v.maCau === "tl4");
kiem(v4 && Number(v4.diem) === 6 && Number(v4.toiDa) === 8 && /đủ ý/.test(v4.nhanXet), "phần viết có điểm và nhận xét của cô", v4);
kiem(!JSON.stringify(r.kq).includes("%"), "không có phần trăm");
await goc();
const b = (await mot(`select diem from public.bai_lam where hoc_sinh_id=$1`, [hs[0].id]))[0];
kiem(b && Number(b.diem) > 0, "điểm cô chấm vẫn cộng vào bài làm (ld_cong_diem)", b);

console.log("4. Bảng kết quả cho các cô");
await vai(null); r = await goi("ld_co_ket_qua", "dau-vao"); kiem(r.loi, "khách không gọi được", r);
await vai("me.an@vi-du.test"); r = await goi("ld_co_ket_qua", "dau-vao"); kiem(r.loi, "phụ huynh không gọi được", r);
await vai("co.ngoc@vi-du.test"); r = await goi("ld_co_ket_qua", "dau-vao");
kiem(r.kq && r.kq.length === 1 && r.kq[0].coGiaDinh === true && r.kq[0].choCham === 0 && r.kq[0].mon.length >= 3 && r.kq[0].phanViet.length === 1, "cô thấy kết quả của An (Bình chưa nộp nên không có)", r.kq);
console.log("5. Mốc vào thẳng hồ sơ, cùng cách đếm");
await goc();
await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, ma_phong, noi_dung) values ('moc-1', 'Mốc 1', 'moc', now() - interval '1 hour', now() + interval '1 hour', '1234', $1)`, [de]);
await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('moc-1', $1)`, [da]);
await vai(null); await goi("ld_bat_dau", MA, "moc-1", "1234");
await goi("ld_nop", MA, "moc-1", { tn1: 1, tn2: 0, tn3: 1, tn4: 2, tl1: "Two  books.", tl2: "x", tl3: "hai mươi chín", tl4: "Bài." }, []);
await goc(); await mot(`update public.de_thi set dong = now() - interval '1 minute' where ma = 'moc-1'`);
await vai(null); r = await goi("ld_moc", MA); kiem(r.kq && r.kq.some(x => x.choCham >= 2), "Mốc đã đóng hiện trong hồ sơ, còn câu cô chấm", r.kq);
await goc(); const ctm = await mot(`select t.id, t.diem_toi_da from public.cham_tay t join public.bai_lam b on b.id = t.bai_lam_id where b.ma_bai = 'moc-1'`);
await vai("co.nguyen@vi-du.test"); for (const c of ctm) await goi("ld_co_cham", c.id, Number(c.diem_toi_da), null);
await vai(null); r = await goi("ld_moc", MA); kiem(r.kq && r.kq.length >= 1 && r.kq.every(x => x.choCham === 0), "cô chấm xong thì Mốc hết câu còn chấm", r.kq);
console.log(`\nKết quả: ${soDat} đạt, ${soLoi} sai`);
process.exit(soLoi ? 1 : 0);
