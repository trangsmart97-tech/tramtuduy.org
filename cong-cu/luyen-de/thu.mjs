// Thử migration luyện đề trên Postgres cục bộ (PGlite). Đối số: thư mục cong-tramtuduy, thư mục dự án.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import vm from "vm";
const [, , REPO, DA] = process.argv;
const db = new PGlite({ extensions: { pgcrypto } });
let soLoi = 0, soDat = 0;
const kiem = (dk, ten, chi) => { if (dk) { soDat++; } else { soLoi++; console.log("  SAI:", ten, chi === undefined ? "" : JSON.stringify(chi).slice(0, 400)); } };
const mot = async (sql, p) => (await db.query(sql, p)).rows;
const goi = async (ham, ...args) => {
  const ph = args.map((_, i) => "$" + (i + 1)).join(",");
  try { return { kq: (await mot(`select public.${ham}(${ph}) as r`, args))[0].r }; }
  catch (e) { return { loi: e.message }; }
};
const vaiKhach = () => db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`);
const vaiGoc = () => db.exec(`reset role;`);

await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) { await db.exec(fs.readFileSync(path.join(mig, f), "utf8")); console.log("nạp", f); }
// Kho thật chỉ còn ln_nop 6 tham số (kiểm pg_proc 12/12); bản 4 tham số của 20261123000001 không còn, nên bỏ cho giống, tránh "ln_nop is not unique".
await db.exec(`drop function if exists public.ln_nop(text, text, jsonb, int)`);
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));

// Đề mẫu, đáp án mẫu gắn thêm ba nhãn để thử
const de = JSON.parse(fs.readFileSync(path.join(DA, "de-mau (1).json"), "utf8"));
const daGoc = JSON.parse(fs.readFileSync(path.join(DA, "de-mau.dapan.json"), "utf8"));
const nhan = { "Toán": ["TO04", "Vận dụng"], "Tiếng Anh": ["TA03", "Hiểu"], "Tiếng Việt": ["TV02", "Hiểu"], "Khoa học": ["KH01", "Nhớ"] };
const da = JSON.parse(JSON.stringify(daGoc));
for (const k of Object.values(da.cau)) { k.chuDe = nhan[k.nhom][0]; k.kyNang = "KN01"; k.bloom = nhan[k.nhom][1]; }

console.log("\n1. Kiểm đề trước khi đăng");
const loiGoc = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [de, daGoc])).map(r => r.l);
kiem(loiGoc.length === 3 * Object.keys(daGoc.cau).length, "đề mẫu gốc thiếu ba nhãn ở mọi câu", loiGoc);
const loiMoi = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [de, da])).map(r => r.l);
kiem(loiMoi.length === 0, "đề mẫu đủ nhãn thì không lỗi", loiMoi);
const daHong = JSON.parse(JSON.stringify(da)); delete daHong.cau.tn1; daHong.cau.tn2.chuDe = "XX99"; daHong.cau.tn3.dung = undefined;
const loiHong = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [de, daHong])).map(r => r.l);
kiem(loiHong.length === 3, "bắt được thiếu đáp án, sai mã, thiếu dung", loiHong);

await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, ma_phong, noi_dung) values ('de-mau', $1, 'dau_vao', now() - interval '1 hour', now() + interval '1 hour', '1234', $2)`, [de.tieuDe, de]);
await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('de-mau', $1)`, [da]);
await mot(`insert into public.tep_de values ('de-mau','hinh.png','image/png', decode('89504e470d0a1a0a','hex'))`);
const hsAn = (await mot(`select id from public.hoc_sinh where ma_hs='MAU-02'`))[0].id;
const hsBinh = (await mot(`select id from public.hoc_sinh where ma_hs='MAU-03'`))[0].id;
await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0an0000000000000000000001'), ($2, default)`, [hsAn, hsBinh]);
const maBinh = (await mot(`select ma from public.ma_thi where hoc_sinh_id=$1`, [hsBinh]))[0].ma;
kiem(/^[0-9a-f]{32}$/.test(maBinh), "mã riêng tự sinh dài 32 ký tự", maBinh);
const MA = "thu0an0000000000000000000001";

console.log("2. Khách không đọc thẳng được bảng kín");
await vaiKhach();
for (const b of ["ma_thi", "de_thi", "dap_an_de", "tep_de", "luot_thi", "anh_nop"]) {
  const n = (await mot(`select count(*)::int n from public.${b}`))[0].n; kiem(n === 0, "khách đọc " + b, n);
}
let r = await goi("ld_vao", "sai-ma", "de-mau"); kiem(/Đường dẫn chưa đúng/.test(r.loi), "mã sai bị chặn", r);
r = await goi("ld_vao", MA, "de-mau"); kiem(r.kq && r.kq.ten === "An" && r.kq.coMaPhong === true && !r.kq.daBatDau, "chào đúng tên", r);
kiem(r.kq && !("de" in r.kq), "màn hình vào chưa phát đề");
r = await goi("ld_bat_dau", MA, "de-mau", "9999"); kiem(/Mã phòng thi chưa đúng/.test(r.loi), "sai mã phòng", r);
r = await goi("ld_tep", MA, "de-mau", "hinh.png"); kiem(/Không tìm thấy lượt thi/.test(r.loi), "chưa bắt đầu thì chưa phát hình", r);
r = await goi("ld_bat_dau", MA, "de-mau", "1234");
kiem(r.kq && r.kq.de.phan.length === 2 && r.kq.tiepTuc === false && r.kq.phan === 0, "bắt đầu được", r);
kiem(r.kq && !JSON.stringify(r.kq).includes("giaiThich"), "đề phát ra không lộ đáp án");
r = await goi("ld_tep", MA, "de-mau", "hinh.png"); kiem(r.kq && r.kq.duLieu === "iVBORw0KGgo=", "phát hình", r);
r = await goi("ld_luu", MA, "de-mau", { tn1: 1, tn2: 0 }, [{ loai: "roi", luc: 1 }], 1); kiem(r.kq && r.kq.ok, "lưu bài", r);
r = await goi("ld_bat_dau", MA, "de-mau", "1234");
kiem(r.kq && r.kq.tiepTuc === true && r.kq.traLoi.tn2 === 0 && r.kq.phan === 1, "vào lại thì làm tiếp", r.kq && { t: r.kq.tiepTuc, tl: r.kq.traLoi, p: r.kq.phan });
r = await goi("ld_tai_anh", MA, "de-mau", "tl4", "data:image/jpeg;base64,/9j/4AAQSkZJRg==");
kiem(r.kq && r.kq.id, "nộp ảnh", r);
r = await goi("ld_ket_qua", MA, "de-mau"); kiem(/chưa nộp/.test(r.loi), "chưa nộp thì chưa có kết quả", r);

const traLoi = { tn1: 1, tn2: 0, tn3: 1, tn4: 2, tl1: "Two  books.", tl2: "she visited her grandparents last weekend", tl3: " 29 ", tl4: "Bài viết của con." };
r = await goi("ld_nop", MA, "de-mau", traLoi, []);
const kqNop = r.kq;
kiem(kqNop && kqNop.diemMay === 15 && kqNop.toiDaMay === 17 && kqNop.soCauChoCham === 1 && kqNop.chiTiet === null, "nộp và chấm", r);
r = await goi("ld_nop", MA, "de-mau", traLoi, []); kiem(r.kq && r.kq.diemMay === 15, "bấm nộp lần hai không hỏng", r);
r = await goi("ld_luu", MA, "de-mau", {}, [], 0); kiem(r.kq && r.kq.daNop === true, "lưu sau khi nộp bị bỏ qua", r);
r = await goi("ld_tai_anh", MA, "de-mau", "tl4", "/9j/4AAQ"); kiem(/đã nộp bài/.test(r.loi), "nộp ảnh sau khi nộp bị chặn", r);
r = await goi("ld_bat_dau", MA, "de-mau", "1234"); kiem(/đã nộp/.test(r.loi), "không vào lại sau khi nộp", r);

console.log("3. Kết quả về hồ sơ");
await vaiGoc();
const bai = await mot(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai='de-mau'`, [hsAn]);
kiem(bai.length === 1 && Number(bai[0].diem) === 15 && Number(bai[0].diem_toi_da) === 25 && bai[0].do_tin_cay === 1 && bai[0].loai === "dau_vao", "một dòng bai_lam đúng điểm", bai);
const cau = await mot(`select * from public.cau_tra_loi where bai_lam_id=$1 order by ma_cau`, [bai[0].id]);
kiem(cau.length === 8 && cau.every(c => c.nhom_mon && c.ma_chu_de && c.ma_ky_nang && c.bloom), "tám câu đủ bốn nhãn", cau);
kiem(cau.find(c => c.ma_cau === "tn2").dung === false && cau.find(c => c.ma_cau === "tl1").dung === true && cau.find(c => c.ma_cau === "tl4").dung === null, "đúng sai từng câu");
const ct = await mot(`select * from public.cham_tay where bai_lam_id=$1`, [bai[0].id]);
kiem(ct.length === 1 && ct[0].ma_cau === "tl4" && Number(ct[0].diem_toi_da) === 8, "câu tự luận vào cham_tay", ct);
const lt = (await mot(`select * from public.luot_thi where hoc_sinh_id=$1`, [hsAn]))[0];
kiem(lt.nop && lt.nop_muon === false && lt.bai_lam_id === bai[0].id, "lượt thi đóng đúng", lt);

console.log("4. Phụ huynh không xem được bài của con nhà khác");
await mot(`update public.hoc_sinh set la_mau=false where id=$1`, [hsAn]);
await mot(`insert into public.gia_dinh (email, hoc_sinh_id) values ('ba.binh@vi-du.test', $1)`, [hsBinh]);
await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"ba.binh@vi-du.test"}',false);`);
kiem((await mot(`select count(*)::int n from public.bai_lam where hoc_sinh_id=$1`, [hsAn]))[0].n === 0, "ba của Bình không thấy bài của An");
kiem((await mot(`select count(*)::int n from public.cau_tra_loi`))[0].n >= 0, "đọc được bảng câu (bằng luật)");
await vaiGoc();
await mot(`insert into public.gia_dinh (email, hoc_sinh_id) values ('me.an@vi-du.test', $1)`, [hsAn]);
await db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"me.an@vi-du.test"}',false);`);
kiem((await mot(`select count(*)::int n from public.cau_tra_loi where bai_lam_id=$1`, [bai[0].id]))[0].n === 8, "mẹ của An thấy tám câu");
kiem((await mot(`select count(*)::int n from public.dap_an_de`))[0].n === 0, "phụ huynh không đọc được đáp án");
await vaiGoc();

console.log("5. Hết giờ");
await vaiKhach();
r = await goi("ld_bat_dau", maBinh, "de-mau", "1234"); kiem(r.kq && r.kq.de, "Bình bắt đầu khi đề còn mở", r.loi);
await goi("ld_luu", maBinh, "de-mau", { tn1: 1, tn3: 1 }, [], 0);
await vaiGoc();
const hsChi = (await mot(`select id from public.hoc_sinh where ma_hs='MAU-04'`))[0].id;
await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0chi000000000000000000004')`, [hsChi]);
await mot(`update public.de_thi set dong = now() - interval '3 minute', mo = now() - interval '2 hour'`);
await vaiKhach();
r = await goi("ld_ket_qua", MA, "de-mau"); kiem(r.kq && r.kq.chiTiet && r.kq.chiTiet.tn2.dung === false && r.kq.chiTiet.tn2.dapAn === 2, "hết giờ thì mở đáp án", r);
const deKq = r.kq && r.kq.de;
kiem(deKq && deKq.phan.length === 2 && deKq.phan[1].muc.length === 5 && deKq.phan[1].muc[0].loai === "doan" && JSON.stringify(deKq).includes("school library opens"),
  "đề gửi kèm kết quả còn bài đọc không đánh dấu (để con đọc lại khi xem lời giải)", deKq && deKq.phan.map(p => p.muc.map(m => m.loai)));
{
  const deAn = { ma: "x", tieuDe: "x", phan: [{ ten: "P", phut: 5, muc: [
    { loai: "doan", tieuDe: "Rùa biển", noiDung: "Bài đọc rùa biển", audio: "nghe.mp3", soLanNghe: 2 },
    { loai: "doan", tieuDe: "Trên gác xép", noiDung: "BÀI THƠ KÍN", anSauThi: true },
    { loai: "doan", tieuDe: "Thơ hai", noiDung: "BÀI THƠ KÍN HAI", anSauKetQua: true },
    { loai: "chon", id: "c1", cau: "?", luaChon: ["a", "b"] }] }] };
  await vaiGoc();
  const k = (await mot(`select noi_bo.ld_de_khong_doan($1) k`, [deAn]))[0].k;
  const s = JSON.stringify(k);
  const an2 = k.phan[0].muc.filter(m => m.anSauThi);
  kiem(k.phan[0].muc.length === 4 && s.includes("Bài đọc rùa biển") && !s.includes("BÀI THƠ KÍN") && !s.includes("nghe.mp3") && !s.includes("soLanNghe")
       && an2.length === 2 && an2.every(m => Object.keys(m).sort().join() === "anSauThi,loai,tieuDe") && an2[0].tieuDe === "Trên gác xép",
    "khối anSauThi/anSauKetQua chỉ còn tiêu đề (không nội dung); khối còn lại không kèm bản ghi nghe", k.phan[0].muc);
  const loiMoi2 = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [{ phan: [{ ten: "P1", phut: 5, dongLuc: "20:15", muc: [{ loai: "doan", tieuDe: "T", anSauThi: "co" }] }] }, { cau: {} }])).map(r => r.l);
  kiem(loiMoi2.length === 2 && loiMoi2.some(l => l.includes("dongLuc")) && loiMoi2.some(l => l.includes("anSauThi")), "kiểm đề bắt dongLuc sai dạng và anSauThi không phải true/false", loiMoi2);
  const loiDung = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [{ phan: [{ ten: "P1", phut: 5, dongLuc: "2026-12-09T20:15:00+07:00", muc: [{ loai: "doan", tieuDe: "T", anSauThi: true }] }] }, { cau: {} }])).map(r => r.l);
  kiem(loiDung.length === 0, "dongLuc và anSauThi đúng dạng thì không lỗi", loiDung);
  await vaiKhach();
}
r = await goi("ld_bat_dau", "thu0chi000000000000000000004", "de-mau", "1234"); kiem(/hết giờ/.test(r.loi || ""), "lượt mới sau giờ đóng bị chặn", r);
r = await goi("ld_bat_dau", maBinh, "de-mau", "1234");
kiem(r.kq && r.kq.hetGio === true && r.kq.daNop === true && r.kq.diemMay === 4 && !("batDauPhan" in r.kq) && !("traLoi" in r.kq) && !JSON.stringify(r.kq).includes("audio"), "Bình mở lại sau giờ đóng: máy nộp với phần đã lưu (4 điểm), không phát lại đề", r.kq && { hetGio: r.kq.hetGio, diem: r.kq.diemMay });
await vaiGoc();
kiem((await mot(`select nop_muon from public.luot_thi where hoc_sinh_id=$1`, [hsBinh]))[0].nop_muon === true, "bài của Bình ghi nộp muộn");

console.log("6. Hàm chấm SQL khớp hàm chấm cũ (chamBai) trên 500 bộ trả lời ngẫu nhiên");
const ctx = {}; vm.createContext(ctx);
// Mã chấm cũ (Apps Script) để so khớp; cô đã chuyển thư mục cũ vào "KỶ NIỆM GIẢNG DẠY".
const codeGs = [process.env.CODE_GS, "Desktop/KỶ NIỆM GIẢNG DẠY/luyende/kho-kin/Code.gs", "Desktop/luyende.tramtuduy.org/kho-kin/Code.gs", "Desktop/luyende/kho-kin/Code.gs"]
  .filter(Boolean).map((x) => path.isAbsolute(x) ? x : path.join(process.env.HOME, x)).find((x) => fs.existsSync(x));
if (!codeGs) throw new Error("Không tìm thấy kho-kin/Code.gs (đặt CODE_GS=đường dẫn)");
vm.runInContext(fs.readFileSync(codeGs, "utf8"), ctx);
const mau = { tn1: [0, 1, 2, 3, "", null], tn2: [0, 1, 2, 3], tn3: [1, "1", 3], tn4: [2, 0, ""], tl1: ["two books", "Two books!", "two  books ", "three books", "", "two books is the answer here"],
  tl2: ["She visited her grandparents last weekend.", "she visit her grandparents", "", "  "], tl3: ["29", " 29.", "28", "", "29 "], tl4: ["", "abc"] };
let lech = 0;
for (let i = 0; i < 500; i++) {
  const t = {}; for (const [k, ds] of Object.entries(mau)) { const v = ds[Math.floor(Math.random() * ds.length)]; if (v !== null) t[k] = v; }
  const js = ctx.chamBai(da, t), sq = (await mot(`select noi_bo.ld_cham($1,$2) k`, [da, t]))[0].k;
  const a = JSON.stringify([js.diemMay, js.toiDaMay, js.toiDaCoCham, Object.keys(js.theoNhom).sort().map(n => [n, js.theoNhom[n]])]);
  const b = JSON.stringify([sq.diemMay, sq.toiDaMay, sq.toiDaCoCham, Object.keys(sq.theoNhom).sort().map(n => [n, sq.theoNhom[n]])]);
  if (a !== b) { lech++; if (lech < 4) console.log("  lệch:", JSON.stringify(t), a, b); }
}
kiem(lech === 0, "500 bộ trả lời khớp", lech);

console.log("7. Chuẩn hoá chữ");
const chuan = async s => (await mot(`select noi_bo.ld_chuan($1) c`, [s]))[0].c;
kiem(await chuan("  “Hai QUYỂN sách”. ") === "hai quyển sách", "chữ hoa tiếng Việt, ngoặc kép, dấu chấm", await chuan("  “Hai QUYỂN sách”. "));
kiem(await chuan("7,5") === "7.5" && await chuan("7.5") === "7.5", "7,5 bằng 7.5");
kiem(await chuan("1 234,5 m") === "1 234,5 m", "không đụng chuỗi có chữ");
kiem(await chuan("It’s") === "it's", "nháy cong");
kiem(await chuan("(A)") === "a" && await chuan("A)") === "a" && await chuan(" (B). ") === "b", "ngoặc đơn ở hai đầu: (A), A) khớp A", [await chuan("(A)"), await chuan("A)")]);
{
  const kN = (await mot(`select noi_bo.ld_cham($1,$2) k`, [{ cau: { a9: { loai: "dien", dapAn: ["A", "a"], diem: 1, nhom: "Tiếng Anh" }, a10: { loai: "dien", dapAn: ["C"], diem: 1, nhom: "Tiếng Anh" } } }, { a9: "(A)", a10: "c)" }]))[0].k;
  kiem(kN.diemMay === 2, "câu điền chữ cái: con gõ “(A)” và “c)” đều được điểm", kN.chiTiet);
  kiem(await chuan("f(x)") === await chuan("f(x"), "ngoặc giữa chuỗi không đổi, hai phía chuẩn hoá như nhau");
}

console.log("5b. Bàn làm việc của cô: xem lượt thi, chấm câu tự luận, đường dẫn riêng");
await mot(`insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.cham@vi-du.test','Cô chấm thử','cham_bai',false), ('co.giaovu@vi-du.test','Cô giáo vụ thử','giao_vu',false)`);
const vaiCo = email => db.exec(`set role authenticated; select set_config('request.jwt.claims','{"email":"${email}"}',false);`);
await vaiKhach();
r = await goi("ld_co_de_thi"); kiem(/permission denied/.test(r.loi || ""), "khách không gọi được hàm của cô", r);
await vaiCo("me.an@vi-du.test");
r = await goi("ld_co_de_thi"); kiem(/dành cho các cô/.test(r.loi || ""), "phụ huynh không gọi được hàm của cô", r);
await vaiCo("co.cham@vi-du.test");
r = await goi("ld_co_de_thi"); kiem(r.kq && r.kq.length === 1 && r.kq[0].soNop === 2 && r.kq[0].soChoCham === 2, "cô thấy đề, số bài nộp (An, Bình), số câu chờ chấm", r);
r = await goi("ld_co_luot", "de-mau");
const dongCham = r.kq && r.kq.cham.find(c => c.hoTen === "Học sinh mẫu An");
const luotAn = r.kq && r.kq.luot.find(l => l.hoTen === "Học sinh mẫu An");
kiem(r.kq && r.kq.luot.length === 2 && luotAn && Number(luotAn.diemMay) === 15 && luotAn.choCham === 1, "cô thấy lượt thi của An", r.kq && r.kq.luot);
kiem(dongCham && dongCham.maCau === "tl4" && dongCham.baiLam === "Bài viết của con." && dongCham.anh.length === 1, "cô thấy bài gõ và ảnh của câu tự luận", dongCham);
r = await goi("ld_co_anh", dongCham.anh[0]); kiem(r.kq && r.kq.duLieu === "/9j/4AAQSkZJRg==", "cô xem được ảnh bài làm", r);
r = await goi("ld_co_cham", dongCham.id, 9, "x"); kiem(/từ 0 đến 8/.test(r.loi || ""), "điểm quá tối đa bị chặn", r);
r = await goi("ld_co_cham", dongCham.id, 6, "Con viết đủ ý."); kiem(r.kq && r.kq.ok, "cô chấm 6 trên 8", r);
await vaiGoc();
const baiSau = (await mot(`select diem, ghi_chu from public.bai_lam where id=$1`, [bai[0].id]))[0];
const cauSau = (await mot(`select diem, dung from public.cau_tra_loi where bai_lam_id=$1 and ma_cau='tl4'`, [bai[0].id]))[0];
kiem(Number(baiSau.diem) === 21 && !/còn/.test(baiSau.ghi_chu || ""), "bài làm thành 15 + 6 = 21 điểm, hết câu chờ chấm", baiSau);
kiem(Number(cauSau.diem) === 6 && cauSau.dung === null, "câu tự luận nhận 6 điểm, không tính vào tỉ lệ đúng", cauSau);
await vaiCo("co.cham@vi-du.test");
r = await goi("ld_co_tao_ma"); kiem(/giáo vụ/.test(r.loi || ""), "cô chấm bài không tạo được đường dẫn", r);
await vaiCo("co.giaovu@vi-du.test");
r = await goi("ld_co_cham", dongCham.id, 6, "Con viết đủ ý."); kiem(r.kq && r.kq.ok, "cô giáo vụ (cô Ngọc) cũng ghi được điểm (20261216000001)", r);
r = await goi("ld_co_tao_ma");
kiem(r.kq && r.kq.length === 6 && r.kq.every(h => /^[0-9a-z]{24,}$/.test(h.ma || "")), "tạo mã cho mọi bạn chưa có mã", r.kq && r.kq.map(h => h.ma));
r = await goi("ld_co_tao_ma", hsAn, true);
const maMoiAn = r.kq && r.kq.find(h => h.id === hsAn).ma;
kiem(maMoiAn && maMoiAn !== MA, "đổi mã của An", maMoiAn);
await vaiKhach();
r = await goi("ld_vao", MA, "de-mau"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã cũ của An hết dùng được", r);
r = await goi("ld_vao", maMoiAn, "de-mau"); kiem(r.kq && r.kq.daNop === true, "mã mới của An vào được, thấy đã nộp", r);
await vaiGoc();

console.log("5c. 5 phút gửi ảnh (QĐ-015) và cô nộp giúp lượt còn dở");
{
  await vaiGoc();
  const deA = { ma: "de-anh", tieuDe: "Đề thử gửi ảnh", phan: [
    { ten: "Trắc nghiệm", phut: 1, muc: [{ loai: "chon", id: "a1", luaChon: ["1", "2"] }] },
    { ten: "Tự luận", phut: 1, phutNopAnh: 5, muc: [{ loai: "dien", id: "d1", cau: "2 + 5 = ____" }, { loai: "tuluan", id: "t1", cau: "Viết đoạn văn." }] }] };
  const gocA = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", bloom: "Hiểu" };
  const daA = { cau: { a1: { ...gocA, loai: "chon", dung: 1, diem: 1 }, d1: { ...gocA, loai: "dien", dapAn: ["7"], diem: 2 }, t1: { ...gocA, loai: "tuluan", diem: 5 } } };
  kiem((await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deA, daA])).length === 0, "đề có phutNopAnh ở phần cuối: không lỗi");
  const deSai = JSON.parse(JSON.stringify(deA)); deSai.phan[0].phutNopAnh = 5; deSai.phan[1].phutNopAnh = 30; deSai.dongDe = "21:20";
  const loiA = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deSai, daA])).map(r => r.l);
  kiem(loiA.length === 3, "bắt phutNopAnh ngoài phần cuối, quá 15 phút, dongDe sai dạng", loiA);
  await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('de-anh', 'Đề thử gửi ảnh', 'dau_vao', now() - interval '1 hour', now() + interval '1 hour', $1)`, [deA]);
  await mot(`insert into public.dap_an_de values ('de-anh', $1)`, [daA]);
  const hsDung = (await mot(`select id from public.hoc_sinh where ma_hs='MAU-05'`))[0].id;
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0dung00000000000000000005') on conflict (hoc_sinh_id) do update set ma = excluded.ma`, [hsDung]);
  const MC = "thu0chi000000000000000000004", MD = "thu0dung00000000000000000005";
  await vaiKhach();
  r = await goi("ld_khoa", MC, "de-anh", {}, []); kiem(/lượt thi/.test(r.loi || ""), "chưa bắt đầu thì không khoá được", r);
  await goi("ld_bat_dau", MC, "de-anh", null); await goi("ld_bat_dau", MD, "de-anh", null);
  await goi("ld_luu", MC, "de-anh", { a1: 1, d1: "6" }, [], 1);
  r = await goi("ld_khoa", MC, "de-anh", { a1: 1, d1: "7", t1: "Con gõ một ít." }, [{ loai: "roi" }]);
  const khoa1 = r.kq && r.kq.khoaLuc;
  kiem(r.kq && r.kq.ok && khoa1 > 0, "hết giờ làm bài: khoá bài", r);
  r = await goi("ld_khoa", MC, "de-anh", { d1: "999" }, []); kiem(r.kq && r.kq.khoaLuc === khoa1, "khoá lần hai không đổi giờ khoá", r);
  r = await goi("ld_luu", MC, "de-anh", { a1: 0, d1: "999", t1: "sửa sau giờ" }, [{ loai: "roi" }, { loai: "roi" }], 1); kiem(r.kq && r.kq.khoa === true, "lưu sau khi khoá không đổi bài", r);
  r = await goi("ld_bat_dau", MC, "de-anh", null);
  kiem(r.kq && r.kq.khoaLuc === khoa1 && r.kq.traLoi.d1 === "7" && r.kq.phan === 1, "mở lại trong giờ gửi ảnh: biết đã khoá, bài giữ như lúc khoá", r.kq && { k: r.kq.khoaLuc, d1: r.kq.traLoi.d1, p: r.kq.phan });
  r = await goi("ld_tai_anh", MC, "de-anh", "t1", "/9j/4AAQSkZJRg=="); kiem(r.kq && r.kq.id, "trong 5 phút gửi ảnh được", r);
  await vaiGoc(); await mot(`update public.luot_thi set khoa_luc = now() - interval '7 minutes' where hoc_sinh_id = $1 and ma_de = 'de-anh'`, [hsChi]); await vaiKhach();
  r = await goi("ld_tai_anh", MC, "de-anh", "t1", "/9j/4AAQSkZJRg=="); kiem(/hết giờ gửi ảnh/.test(r.loi || ""), "quá 5 phút (thêm 1 phút) thì không nhận ảnh", r);
  r = await goi("ld_nop", MC, "de-anh", { a1: 0, d1: "999" }, []);
  kiem(r.kq && r.kq.diemMay === 3 && r.kq.soCauChoCham === 1, "nộp: chấm phần đã lưu lúc khoá (a1 đúng, d1 = 7), bỏ phần trang gửi sau", r.kq && { d: r.kq.diemMay, c: r.kq.soCauChoCham });
  await vaiGoc();
  const dongAnh = (await mot(`select l.tra_loi, (select count(*)::int from public.anh_nop a where a.luot_thi_id = l.id) anh from public.luot_thi l where hoc_sinh_id = $1 and ma_de = 'de-anh'`, [hsChi]))[0];
  kiem(dongAnh.tra_loi.t1 === "Con gõ một ít." && dongAnh.anh === 1, "bài gõ và ảnh còn nguyên cho cô chấm", dongAnh);
  // Dũng bỏ dở, không mở lại; cô nộp giúp sau giờ đóng
  await vaiCo("co.cham@vi-du.test");
  r = await goi("ld_co_nop_ho", "de-anh"); kiem(/chưa đóng/.test(r.loi || ""), "đề chưa đóng thì chưa nộp giúp", r);
  await vaiGoc(); await mot(`update public.de_thi set dong = now() - interval '3 minutes', mo = now() - interval '2 hours' where ma = 'de-anh'`);
  await vaiCo("co.giaovu@vi-du.test");
  r = await goi("ld_co_nop_ho", "de-anh"); kiem(/chấm bài/.test(r.loi || ""), "cô giáo vụ không nộp giúp được", r);
  await vaiCo("co.cham@vi-du.test");
  r = await goi("ld_co_nop_ho", "de-anh"); kiem(r.kq && r.kq.daNopGiup === 1, "cô chấm bài nộp giúp 1 lượt còn dở", r);
  r = await goi("ld_co_nop_ho", "de-anh"); kiem(r.kq && r.kq.daNopGiup === 0, "nộp giúp lần hai không còn gì", r);
  await vaiKhach();
  r = await goi("ld_tai_anh", MD, "de-anh", "t1", "/9j/4AAQSkZJRg=="); kiem(/đã nộp/.test(r.loi || ""), "sau khi nộp giúp, con không gửi thêm ảnh", r);
  await vaiGoc();
  kiem((await mot(`select count(*)::int n from public.bai_lam where hoc_sinh_id = $1 and ma_bai = 'de-anh'`, [hsDung]))[0].n === 1, "lượt của Dũng đã thành bài làm trong hồ sơ");
}

console.log("5d. Giờ riêng cho từng lượt (QĐ-018): giờ bắt đầu muộn nhất");
{
  await vaiGoc();
  const deM = { ma: "de-muon", tieuDe: "Đề thử giờ riêng", batDauMuonNhat: new Date(Date.now() + 60000).toISOString().replace(/\.\d+Z$/, "Z"),
    phan: [{ ten: "P", phut: 1, muc: [{ loai: "chon", id: "m1", luaChon: ["1", "2"] }] }] };
  const daM = { cau: { m1: { loai: "chon", dung: 1, diem: 1, nhom: "Toán", chuDe: "TO04", kyNang: "KN01", bloom: "Hiểu" } } };
  kiem((await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deM, daM])).length === 0, "batDauMuonNhat đúng dạng: không lỗi");
  kiem((await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [{ ...deM, batDauMuonNhat: "20:00" }, daM])).length === 1, "batDauMuonNhat sai dạng: bắt được");
  await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('de-muon', 'Đề thử giờ riêng', 'de', now() - interval '1 hour', now() + interval '1 hour', $1)`, [deM]);
  await mot(`insert into public.dap_an_de values ('de-muon', $1)`, [daM]);
  await vaiKhach();
  r = await goi("ld_vao", maMoiAn, "de-muon"); kiem(r.kq && r.kq.batDauMuonNhat === Date.parse(deM.batDauMuonNhat), "màn hình vào biết giờ bắt đầu muộn nhất", r.kq && r.kq.batDauMuonNhat);
  r = await goi("ld_bat_dau", maMoiAn, "de-muon", null); kiem(r.kq && r.kq.de, "trước giờ bắt đầu muộn nhất: vào được", r.loi);
  await vaiGoc();
  await mot(`update public.de_thi set noi_dung = jsonb_set(noi_dung, '{batDauMuonNhat}', to_jsonb(to_char((now() - interval '1 minute') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))) where ma = 'de-muon'`);
  await vaiKhach();
  r = await goi("ld_bat_dau", "thu0chi000000000000000000004", "de-muon", null); kiem(/quá giờ vào thi/.test(r.loi || ""), "sau giờ bắt đầu muộn nhất: lượt mới bị chặn", r);
  r = await goi("ld_bat_dau", maMoiAn, "de-muon", null); kiem(r.kq && r.kq.tiepTuc === true, "lượt đã bắt đầu vẫn vào lại được", r.loi);
  await vaiGoc();
  await mot(`update public.luot_thi set bat_dau = now() - interval '10 minutes' where ma_de = 'de-muon'`);
  await vaiKhach();
  r = await goi("ld_nop", maMoiAn, "de-muon", { m1: 1 }, []); kiem(r.kq && r.kq.diemMay === 1, "nộp được", r);
  await vaiGoc();
  kiem((await mot(`select nop_muon from public.luot_thi where ma_de = 'de-muon'`))[0].nop_muon === true, "nộp quá giờ riêng của lượt (1 phút + 2 phút): ghi nộp muộn dù đề chưa đóng");
}

console.log("8. coChamTay và mẹo");
const cham = async (dapAn, tl) => (await mot(`select noi_bo.ld_cham($1,$2) k`, [dapAn, tl]))[0].k;
const daCt = { cau: {
  d1: { loai: "dien", dapAn: ["247"], diem: 4, nhom: "Toán", coChamTay: true, meo: "Đếm theo nhóm." },
  d2: { loai: "dien", dapAn: ["247"], diem: 4, nhom: "Toán" },
  v1: { loai: "viet", chapNhan: ["I am here"], diem: 2, nhom: "Tiếng Anh", coChamTay: false },
  v2: { loai: "viet", chapNhan: ["I am here"], diem: 2, nhom: "Tiếng Anh" } } };
let k = await cham(daCt, { d1: "247 chữ số", d2: "247 chữ số", v1: "I here", v2: "I here" });
kiem(k.chiTiet.d1.choCham === true, "câu điền coChamTay, viết khác danh sách: chuyển cô", k.chiTiet.d1);
kiem(k.chiTiet.d2.dung === false, "câu điền không coChamTay: sai (chờ cô quyết việc nhận đơn vị)", k.chiTiet.d2);
kiem(k.chiTiet.v1.dung === false && k.chiTiet.v2.choCham === true, "câu viết coChamTay false thì sai; mặc định chuyển cô", k.chiTiet);
k = await cham(daCt, { d1: "", d2: "247" });
kiem(k.chiTiet.d1.dung === false && k.chiTiet.d2.dung === true, "bỏ trống thì sai, không chuyển cô", k.chiTiet.d1);
k = await cham(daCt, { d1: "247." });
kiem(k.chiTiet.d1.dung === true && k.chiTiet.d1.meo === "Đếm theo nhóm.", "mẹo đi kèm kết quả", k.chiTiet.d1);

console.log("8b. Câu dựng câu: bỏ dấu câu giữa câu");
const cc = async s => (await mot(`select noi_bo.ld_chuan_cau($1) c`, [s]))[0].c;
kiem(await cc("Look! The girls are wearing helmets.") === await cc("Look, the girls are wearing helmets") &&
     await cc("look the girls are wearing helmets") === await cc("Look, the girls are wearing helmets."), "Look! = Look, = Look", await cc("Look! The girls are wearing helmets."));
kiem(await cc("It costs 7.5 dollars, OK?") === "it costs 7.5 dollars ok", "giữ dấu chấm trong số", await cc("It costs 7.5 dollars, OK?"));
kiem(await cc("Mai’s father drives") === "mai's father drives", "giữ nháy trong từ");
const fAnh = path.join(DA, "03 TIẾNG ANH/NHÁP/tang3-tuan-1-tieng-anh-1.dapan.json");
if (fAnh && fs.existsSync(fAnh)) {
  const daAnh = JSON.parse(fs.readFileSync(fAnh, "utf8"));
  // Lấy câu được chấp nhận đầu tiên trong tệp hiện tại, rồi viết khác đi: chữ thường, bỏ dấu phẩy, “Look,” thành “LOOK!”.
  const bienThe = (c) => c.replace(/^Look,/, "LOOK!").replace(/,/g, "").replace(/\.$/, "").replace(/^[^L]/, (x) => x.toLowerCase());
  const thuCau = { t6: bienThe(daAnh.cau.t6.chapNhan[0]).toLowerCase(), t7: bienThe(daAnh.cau.t7.chapNhan[0]) };
  const kA = await cham({ cau: { t6: daAnh.cau.t6, t7: daAnh.cau.t7 } }, thuCau);
  kiem(kA.chiTiet.t6.dung === true && kA.chiTiet.t7.dung === true, "t6, t7 Tiếng Anh: viết thường, không phẩy, “Look!” vẫn đúng", kA.chiTiet);
  const kB = await cham({ cau: { t6: daAnh.cau.t6 } }, { t6: "Mai's father usually drive to work, but today he take the bus." });
  kiem(kB.chiTiet.t6.choCham === true, "t6 sai ngữ pháp: chuyển cô (coChamTay true)", kB.chiTiet);
}

console.log("8c. Xáo phương án: kiểm lời giải ghi cứng chữ cái");
{
  const deX = { phan: [{ ten: "P", phut: 5, muc: [
    { loai: "chon", id: "c1", luaChon: ["1", "2", "3", "4"] },
    { loai: "chon", id: "c2", luaChon: ["1", "2", "3", "4"] },
    { loai: "chon", id: "c3", luaChon: ["Mèo", "Chó", "Cả A và B", "Không con nào"] },
    { loai: "chon", id: "c4", luaChon: ["Mèo", "Chó", "Cả A và B", "Không con nào"], giuThuTu: true }] }] };
  const goc = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", bloom: "Hiểu", diem: 1, loai: "chon", dung: 1 };
  const daX = { cau: { c1: { ...goc, giaiThich: "Đáp án B. Vì 1 + 1 = 2. Vì sao sai: A. 1: con quên cộng." },
    c2: { ...goc, giaiThich: "Số 2 đúng vì 1 + 1 = 2. Số 1 sai vì con quên cộng." },
    c3: { ...goc, giaiThich: "Hai con đều là thú nuôi." }, c4: { ...goc, giaiThich: "Đáp án C vì cả hai." } } };
  const khongXao = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deX, daX])).map(r => r.l);
  kiem(khongXao.length === 0, "đề không xáo thì chữ cái trong lời giải không sao", khongXao);
  const coXao = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [{ ...deX, xaoPhuongAn: true }, daX])).map(r => r.l);
  kiem(coXao.length === 2 && coXao.some(l => l.startsWith("Câu c1")) && coXao.some(l => l.startsWith("Câu c3")), "đề xáo: bắt c1 (Đáp án B) và c3 (Cả A và B); bỏ qua c2, c4", coXao);
}

console.log("9. Kiểm các tệp đề nháp thật bằng ld_kiem_de (chỉ đọc, báo số lỗi)");
for (const [w, a] of [["07 ĐỀ THI VÀ MỐC/NHÁP/ĐỀ ĐẦU VÀO/de-dau-vao.json", "07 ĐỀ THI VÀ MỐC/NHÁP/ĐỀ ĐẦU VÀO/de-dau-vao.dapan.json"],
  ["02 TOÁN/NHÁP/tang3-tuan-1-toan-1.json", "02 TOÁN/NHÁP/tang3-tuan-1-toan-1.dapan.json"],
  ["03 TIẾNG ANH/NHÁP/tang3-tuan-1-tieng-anh-1.json", "03 TIẾNG ANH/NHÁP/tang3-tuan-1-tieng-anh-1.dapan.json"],
  ["04 TIẾNG VIỆT/NHÁP/tang3-tuan-1-tieng-viet-1.json", "04 TIẾNG VIỆT/NHÁP/tang3-tuan-1-tieng-viet-1.dapan.json"]]) {
  if (!fs.existsSync(path.join(DA, w))) { console.log("  (không có)", w); continue; }
  const loi = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [JSON.parse(fs.readFileSync(path.join(DA, w), "utf8")), JSON.parse(fs.readFileSync(path.join(DA, a), "utf8"))])).map(r => r.l);
  console.log(`  ${path.basename(w)}: ${loi.length} lỗi`); loi.slice(0, 6).forEach(l => console.log("    - " + l));
}

{
  const w = path.join(DA, "02 TOÁN/NHÁP/tang3-tuan-1-toan-1.json"), a = path.join(DA, "02 TOÁN/NHÁP/tang3-tuan-1-toan-1.dapan.json");
  if (fs.existsSync(w)) {
    const loi = (await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [{ ...JSON.parse(fs.readFileSync(w, "utf8")), xaoPhuongAn: true }, JSON.parse(fs.readFileSync(a, "utf8"))])).map(r => r.l);
    console.log(`  tang3-tuan-1-toan-1.json nếu bật xáo: ${loi.length} lỗi`); loi.slice(0, 2).forEach(l => console.log("    - " + l.slice(0, 120)));
  }
}

console.log("10. Luyện nghe vào hồ sơ (QĐ-032)");
{
  await vaiGoc();
  const nhanDT = { loai: "dien", diem: 1, nhom: "Tiếng Anh", chuDe: "TA21", kyNang: "KN09", bloom: "Hiểu", toiDaTu: 4 };
  const nhanTN = { loai: "chon", diem: 1, nhom: "Tiếng Anh", chuDe: "TA22", kyNang: "KN03", bloom: "Hiểu" };
  const daN = { tieuDe: "Thông báo ở trường", tuan: 1, banChepLoi: "Good morning, everyone.\nPlease bring two bottles of water.",
    cau: { dt1: { ...nhanDT, dapAn: ["two bottles of water"], kyNangNghe: "nghe số lượng", doan: [3, 8], giaiThich: "Câu thứ hai." },
           dt2: { ...nhanDT, dapAn: ["at half past three", "at 3.30"], kyNangNghe: "nghe giờ", doan: [8, 12] },
           tn1: { ...nhanTN, dung: 2, kyNangNghe: "hiểu ý chính", giaiThich: "Cả bài nói về chuyến đi." } } };
  let l = (await mot(`select noi_bo.ln_kiem_bai($1) l`, [daN])).map(r => r.l);
  kiem(l.length === 0, "tệp đáp án bài nghe đủ nhãn thì không lỗi", l);
  const hongN = JSON.parse(JSON.stringify(daN)); hongN.banChepLoi = ""; hongN.cau.dt1.toiDaTu = 5; hongN.cau.dt2.chuDe = "XX01"; hongN.cau.tn1.nhom = "Toán";
  l = (await mot(`select noi_bo.ln_kiem_bai($1) l`, [hongN])).map(r => r.l);
  kiem(l.length === 4 && l.some(x => /chép lời/.test(x)) && l.some(x => /toiDaTu/.test(x)) && l.some(x => /XX01/.test(x)) && l.some(x => /Tiếng Anh/.test(x)),
    "bắt thiếu bản chép lời, toiDaTu khác 4, mã chủ đề sai, nhóm môn khác", l);
  await mot(`insert into public.dap_an_nghe (ma_bai, noi_dung) values ('tuan-01-bai-1', $1)`, [daN]);
  const MA = (await mot(`select m.ma from public.ma_thi m join public.hoc_sinh h on h.id=m.hoc_sinh_id where h.dang_hoc and h.id=$1`, [hsAn]))[0]?.ma;
  kiem(!!MA, "học sinh An còn mã riêng");

  await vaiKhach();
  kiem((await mot(`select count(*)::int n from public.dap_an_nghe`))[0].n === 0, "khách không đọc thẳng được đáp án bài nghe");
  r = await goi("ln_vao", "sai-ma"); kiem(/Đường dẫn chưa đúng\. Bạn/.test(r.loi || ""), "mã sai bị chặn, lời gọi “bạn”", r);
  r = await goi("ln_vao", MA); kiem(r.kq && r.kq.ten === "An" && Object.keys(r.kq.daLam).length === 0, "chào đúng tên, chưa làm bài nào", r);
  r = await goi("ln_cham", "tuan-09-bai-9", {}); kiem(/Chưa có bài nghe/.test(r.loi || ""), "bài chưa có thì báo", r);
  const truocCham = (await (async () => { await vaiGoc(); const n = (await mot(`select count(*)::int n from public.bai_lam where loai='nghe'`))[0].n; await vaiKhach(); return n; })());
  r = await goi("ln_cham", "tuan-01-bai-1", { dt1: " Two Bottles of water.", dt2: "at half past three in the afternoon", tn1: 2 });
  kiem(r.kq && r.kq.diem == 2 && r.kq.toiDa == 3 && r.kq.vaoHoSo === false, "chấm không mã: 2/3, câu quá 4 từ bị tính sai", r);
  kiem(r.kq && r.kq.chiTiet.dt2.chapNhan.length === 2 && r.kq.chiTiet.dt1.doan[0] === 3 && /bottles/.test(r.kq.banChepLoi), "trả về mọi cách viết, đoạn bản ghi, bản chép lời", r.kq && r.kq.chiTiet);
  await vaiGoc();
  kiem((await mot(`select count(*)::int n from public.bai_lam where loai='nghe'`))[0].n === truocCham, "chấm không mã thì không ghi hồ sơ");
  await vaiKhach();
  r = await goi("ln_nop", MA, "tuan-01-bai-1", { dt1: "two bottles of water", dt2: "at 3.30", tn1: "1" }, 2);
  kiem(r.kq && r.kq.diem == 2 && r.kq.lan === 1 && r.kq.vaoHoSo === true, "nộp có mã: 2/3, lần 1", r);
  await vaiGoc();
  const bl = await mot(`select b.*, (select count(*)::int from public.cau_tra_loi c where c.bai_lam_id=b.id and c.nhom_mon='Tiếng Anh' and c.ma_chu_de is not null and c.ma_ky_nang is not null and c.bloom is not null) du_nhan
    from public.bai_lam b where loai='nghe' and hoc_sinh_id=$1`, [hsAn]);
  kiem(bl.length === 1 && bl[0].do_tin_cay === 2 && bl[0].tuan === 1 && bl[0].du_nhan === 3 && /lần 1/.test(bl[0].ten_bai) && /Nghe 2 lần/.test(bl[0].ghi_chu),
    "hồ sơ có một bài nghe, độ tin cậy 2, tuần 1, ba câu đủ bốn nhãn", bl);
  kiem((await mot(`select count(*)::int n from public.cau_tra_loi c join public.bai_lam b on b.id=c.bai_lam_id where b.loai='nghe' and c.ma_cau='tn1' and c.dung=false`))[0].n === 1, "câu chọn sai ghi dung = false");
  kiem(bl[0].thoi_gian_phut === null, "gọi 4 tham số (trang cũ): không ghi phút", bl[0].thoi_gian_phut);
  await vaiKhach();
  r = await goi("ln_nop", MA, "tuan-01-bai-1", { dt1: "two bottles of water", dt2: "at 3.30", tn1: 2 }, 2, 75);
  kiem(r.kq && r.kq.lan === 2, "nộp kèm số phút (5 tham số): lần 2", r);
  await vaiGoc();
  kiem(Number((await mot(`select thoi_gian_phut from public.bai_lam where loai='nghe' and hoc_sinh_id=$1 and ten_bai like '%(lần 2)'`, [hsAn]))[0]?.thoi_gian_phut) === 60, "số phút ghi vào hồ sơ, giới hạn 60");
  await vaiKhach();
  for (let i = 3; i <= 10; i++) await goi("ln_nop", MA, "tuan-01-bai-1", { dt1: "two bottles of water", dt2: "at 3.30", tn1: 2 }, 3);
  r = await goi("ln_nop", MA, "tuan-01-bai-1", {}, 2); kiem(/10 lần/.test(r.loi || ""), "lần nộp thứ 11 trong 24 giờ bị chặn", r);
  r = await goi("ln_vao", MA); kiem(r.kq && r.kq.daLam["tuan-01-bai-1"].lan === 10 && r.kq.daLam["tuan-01-bai-1"].diemCao == 3, "trang chào báo 10 lần, điểm cao nhất 3", r);
  r = await goi("ln_cham", "tuan-01-bai-1", { x: "a".repeat(6000) }); kiem(/dài quá/.test(r.loi || ""), "bài làm quá dài bị chặn", r);
  let loiQuyen = ""; try { await mot(`select noi_bo.ln_tra_ve('{}'::jsonb, '{}'::jsonb)`); } catch (e) { loiQuyen = e.message; }
  kiem(/permission|quyền/i.test(loiQuyen), "khách không gọi được hàm nội bộ", loiQuyen);
  // QĐ-060: bài có giờ mở (moLuc) không chấm, không nộp trước giờ; qua giờ thì chấm bình thường; moLuc sai dạng bị bắt.
  await vaiGoc();
  await mot(`insert into public.dap_an_nghe (ma_bai, noi_dung) values ('tuan-09-bai-1', $1), ('tuan-09-bai-2', $2)`,
    [{ ...daN, tuan: 9, moLuc: "2099-01-05T05:15:00+07:00" }, { ...daN, tuan: 9, moLuc: "2026-01-05T05:15:00+07:00" }]);
  l = (await mot(`select noi_bo.ln_kiem_bai_gio_mo($1) l`, [{ ...daN, moLuc: "05/01/2027 5:15" }])).map(r => r.l);
  kiem(l.length === 1 && /moLuc/.test(l[0]), "giờ mở sai dạng bị bắt", l);
  await vaiKhach();
  r = await goi("ln_cham", "tuan-09-bai-1", { dt1: "two bottles of water" });
  kiem(/mở lúc 05:15 ngày 05\/01\/2099/.test(r.loi || ""), "chưa tới giờ mở thì không chấm, báo giờ mở", r);
  r = await goi("ln_nop", MA, "tuan-09-bai-1", { dt1: "two bottles of water" }, 2);
  kiem(/mở lúc/.test(r.loi || ""), "chưa tới giờ mở thì không nộp vào hồ sơ được", r);
  r = await goi("ln_cham", "tuan-09-bai-2", { dt1: "two bottles of water" });
  kiem(r.kq && r.kq.diem == 1, "qua giờ mở thì chấm bình thường", r);
  await vaiGoc();
  await mot(`delete from public.dap_an_nghe where ma_bai like 'tuan-09-%'`);
  await mot(`delete from public.bai_lam where loai='nghe'`);
  // QĐ-029: không còn lời nào gọi học sinh là “con” trong các hàm trang thi và trang nghe.
  const conCon = (await mot(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','noi_bo') and (p.proname like 'ld\\_%' or p.proname like 'ln\\_%') and p.prosrc ~ '''[^'']*\\mCon\\M[^'']*'''`)).map(x => x.proname);
  kiem(conCon.length === 0, "lời báo trong hàm ld_*, ln_* không còn “Con”", conCon);
  r = await mot(`select public.ld_tep('x','y','z')`).then(() => "", (e) => e.message);
  kiem(/Bạn xin cô/.test(r), "lời báo của trang thi đã đổi sang “bạn”", r);
}

console.log("11. Hình câu Tầng 3 và bài viết ở nhà nộp ảnh (QĐ-048)");
{
  await vaiGoc();
  // 11a. Bài viết ở nhà: đề loại bai_viet, câu tuluan tối đa 2 ảnh; nộp vào hồ sơ như bài gõ.
  const deV = { ma: "bai-viet-tuan-3-thu", tieuDe: "Bài viết ở nhà tuần 3 (thử)", phan: [
    { ten: "Bài viết", phut: 60, muc: [{ loai: "tuluan", id: "v1", tenCau: "Đoạn văn", soAnhToiDa: 2, cau: "Viết đoạn văn." }, { loai: "chon", id: "c1", luaChon: ["a", "b"] }] }] };
  const gocV = { nhom: "Tiếng Việt", chuDe: "TV02", kyNang: "KN01", bloom: "Sáng tạo" };
  const daV = { cau: { v1: { ...gocV, loai: "tuluan", diem: 10 }, c1: { ...gocV, loai: "chon", dung: 0, diem: 1, bloom: "Hiểu" } } };
  kiem((await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deV, daV])).length === 0, "đề bài viết có soAnhToiDa: không lỗi");
  r = await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'bai_viet', 3, 3, now() - interval '1 hour', now() + interval '1 day', $3)`, [deV.ma, deV.tieuDe, deV]).then(() => "", (e) => e.message);
  kiem(r === "", "bảng de_thi nhận loại bai_viet", r);
  r = await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('x-loai', 'x', 'loai_la', now(), now() + interval '1 hour', '{}')`).then(() => "", (e) => e.message);
  kiem(/check/i.test(r), "loại đề lạ vẫn bị chặn", r);
  await mot(`insert into public.dap_an_de values ($1, $2)`, [deV.ma, daV]);
  const MV = "thu0chi000000000000000000004", MV2 = "thu0dung00000000000000000005", ANH = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  await vaiKhach();
  await goi("ld_bat_dau", MV, deV.ma, null); await goi("ld_bat_dau", MV2, deV.ma, null);
  const a1 = await goi("ld_tai_anh", MV, deV.ma, "v1", ANH), a2 = await goi("ld_tai_anh", MV, deV.ma, "v1", ANH);
  kiem(a1.kq?.id && a2.kq?.id, "gửi được 2 ảnh bài viết tay", [a1, a2]);
  r = await goi("ld_tai_anh", MV, deV.ma, "v1", ANH); kiem(/tối đa 2 ảnh/.test(r.loi || ""), "ảnh thứ 3 bị chặn (soAnhToiDa 2)", r);
  r = await goi("ld_tai_anh", MV, deV.ma, "c1", ANH); kiem(/không nhận ảnh/.test(r.loi || ""), "câu trắc nghiệm không nhận ảnh", r);
  r = await goi("ld_tai_anh", MV, deV.ma, "khong-co", ANH); kiem(/không nhận ảnh/.test(r.loi || ""), "câu không có trong đề không nhận ảnh", r);
  r = await goi("ld_tai_anh", MV2, deV.ma, "v1", "data:image/jpeg;base64," + Buffer.alloc(3000001, 1).toString("base64"));
  kiem(/quá lớn/.test(r.loi || ""), "ảnh quá 3 MB bị chặn", r);
  r = await goi("ld_xoa_anh", MV2, deV.ma, a1.kq.id); kiem(/Không tìm thấy ảnh/.test(r.loi || ""), "không xoá được ảnh của bạn khác", r);
  r = await goi("ld_xoa_anh", MV, deV.ma, a1.kq.id); kiem(r.kq?.ok, "xoá được ảnh chụp hỏng của mình", r);
  r = await goi("ld_tai_anh", MV, deV.ma, "v1", ANH); kiem(r.kq?.id, "xoá rồi gửi lại được", r);
  r = await goi("ld_bat_dau", MV, deV.ma, null); kiem(r.kq?.anh?.v1?.length === 2, "vào lại thấy đúng 2 ảnh đã gửi", r.kq?.anh);
  // Giới hạn 25 MB một lượt: chèn sẵn 24 MB rồi gửi thêm 2 MB.
  await vaiGoc();
  const luotV2 = (await mot(`select l.id from public.luot_thi l join public.ma_thi m on m.hoc_sinh_id = l.hoc_sinh_id where m.ma=$1 and l.ma_de=$2`, [MV2, deV.ma]))[0].id;
  await mot(`insert into public.anh_nop (luot_thi_id, ma_cau, du_lieu) values ($1, 'v0', decode(repeat('00', 24000000), 'hex'))`, [luotV2]);
  await vaiKhach();
  r = await goi("ld_tai_anh", MV2, deV.ma, "v1", "data:image/jpeg;base64," + Buffer.alloc(2000000, 1).toString("base64"));
  kiem(/quá 25 MB/.test(r.loi || ""), "tổng ảnh một lượt quá 25 MB bị chặn", r);
  r = await goi("ld_nop", MV, deV.ma, { c1: 0 }, []);
  kiem(r.kq && r.kq.soCauChoCham === 1, "nộp bài viết chỉ có ảnh: câu viết chờ cô chấm", r);
  r = await goi("ld_xoa_anh", MV, deV.ma, a2.kq.id); kiem(/đã nộp/.test(r.loi || ""), "nộp rồi không xoá ảnh được", r);
  await vaiGoc();
  const bv = (await mot(`select b.loai, b.do_tin_cay, b.tuan, b.diem_toi_da::float d, (select count(*)::int from public.cham_tay t where t.bai_lam_id=b.id and t.ma_cau='v1' and t.diem is null) cho,
      (select count(*)::int from public.anh_nop a join public.luot_thi l on l.id=a.luot_thi_id where l.bai_lam_id=b.id and a.ma_cau='v1') anh
    from public.bai_lam b join public.luot_thi l on l.bai_lam_id=b.id where l.ma_de=$1`, [deV.ma]))[0];
  kiem(bv && bv.loai === "bai_viet" && bv.do_tin_cay === 3 && bv.tuan === 3 && bv.d === 11 && bv.cho === 1 && bv.anh === 2,
    "hồ sơ: bài loại bai_viet, độ tin cậy 3, tuần 3, câu viết chờ cô chấm, kèm 2 ảnh", bv);
  const quyenXoa = (await mot(`select has_function_privilege('anon', 'public.ld_xoa_anh(text,text,uuid)', 'execute') a`))[0].a;
  kiem(quyenXoa === true, "trang thi gọi được ld_xoa_anh");

  // 11b. dang_de.mjs: hình Tầng 3 phải có tệp, rõ trên điện thoại; mã bai-viet- thành loại bai_viet.
  const { execFileSync } = await import("child_process"); const os = await import("os");
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), "thu-hinh-")); fs.mkdirSync(path.join(tam, "hinh"));
  const png = (rong) => { const b = Buffer.alloc(33); Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").copy(b); b.writeUInt32BE(rong, 16); b.writeUInt32BE(300, 20); return b; };
  fs.writeFileSync(path.join(tam, "hinh/c5.svg"), `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='300' viewBox='0 0 640 300'><rect width='640' height='300' fill='white'/></svg>`);
  fs.writeFileSync(path.join(tam, "hinh/c6.png"), png(1200));
  const deH = { ma: "tang3-tuan-3-thu-hinh", tieuDe: "Thử hình", moDe: "2026-12-14T06:00:00+07:00", dongDe: "2026-12-20T22:00:00+07:00", phan: [{ ten: "Tầng 3", phut: 20, muc: [
    { loai: "dien", id: "c5", cau: "Diện tích hình bên là ____ cm².", hinh: "hinh/c5.svg", moTaHinh: "Hình chữ nhật" },
    { loai: "dien", id: "c6", cau: "Chu vi là ____ cm.", hinh: "hinh/c6.png" }] }] };
  const gocH = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", bloom: "Vận dụng" };
  const daH = { cau: { c5: { ...gocH, loai: "dien", dapAn: ["12"], diem: 1 }, c6: { ...gocH, loai: "dien", dapAn: ["14"], diem: 1 } } };
  const chay = (d, a) => {
    fs.writeFileSync(path.join(tam, d.ma + ".json"), JSON.stringify(d)); fs.writeFileSync(path.join(tam, d.ma + ".dapan.json"), JSON.stringify(a));
    try { return { ra: execFileSync(process.execPath, [path.join(REPO, "cong-cu/luyen-de/dang_de.mjs"), "--de", path.join(tam, d.ma + ".json"), "--thu"], { encoding: "utf8", stdio: "pipe" }) }; }
    catch (e) { return { loi: String(e.stderr || e.message) }; }
  };
  r = chay(deH, daH); kiem(/đạt kiểm/.test(r.ra || "") && /2 tệp hình/.test(r.ra || ""), "đề Tầng 3 có 2 hình (SVG, PNG 1200) đăng được, nhúng đủ 2 tệp", r);
  const sqlH = path.join(REPO, "supabase/.temp/dang-de-" + deH.ma + ".sql");
  kiem(fs.existsSync(sqlH) && /insert into public\.tep_de .*'hinh\/c5\.svg'/.test(fs.readFileSync(sqlH, "utf8")), "tệp SQL có hình vào bảng tep_de");
  fs.rmSync(sqlH, { force: true });
  const thieu = JSON.parse(JSON.stringify(deH)); thieu.phan[0].muc[1].hinh = "hinh/khong-co.png";
  r = chay(thieu, daH); kiem(/thiếu tệp “hinh\/khong-co\.png”/.test(r.loi || ""), "thiếu tệp hình thì dừng", r);
  fs.writeFileSync(path.join(tam, "hinh/c6.png"), png(500));
  r = chay(deH, daH); kiem(/chỉ rộng 500 điểm ảnh/.test(r.loi || ""), "PNG hẹp dưới 800 điểm ảnh thì dừng", r);
  fs.writeFileSync(path.join(tam, "hinh/c6.png"), png(1200));
  fs.writeFileSync(path.join(tam, "hinh/c5.svg"), `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='300'><rect width='640' height='300'/></svg>`);
  r = chay(deH, daH); kiem(/thiếu viewBox/.test(r.loi || ""), "SVG thiếu viewBox thì dừng", r);
  fs.writeFileSync(path.join(tam, "hinh/c5.svg"), `<svg viewBox='0 0 10 10' onload='alert(1)'></svg>`);
  r = chay(deH, daH); kiem(/mã chạy/.test(r.loi || ""), "SVG có mã chạy thì dừng", r);
  const deV2 = { ...deV, ma: "bai-viet-tuan-3-thu-2", moDe: deH.moDe, dongDe: deH.dongDe };
  r = chay(deV2, daV); kiem(/loại bai_viet, độ tin cậy 3/.test(r.ra || ""), "mã bai-viet- đăng thành loại bai_viet, độ tin cậy 3", r);
  fs.rmSync(path.join(REPO, "supabase/.temp/dang-de-" + deV2.ma + ".sql"), { force: true });
  const deV3 = JSON.parse(JSON.stringify(deV2)); deV3.phan[0].muc[0].soAnhToiDa = 20;
  r = chay(deV3, daV); kiem(/từ 1 đến 10/.test(r.loi || ""), "soAnhToiDa ngoài 1–10 thì dừng", r);
  fs.rmSync(tam, { recursive: true, force: true });

  // 11c. Trang thi: hình rộng hết khung, chạm để phóng to; ô ảnh có xoá, giới hạn số ảnh và 25 MB ảnh gốc.
  const trang = fs.readFileSync(path.resolve(process.env.LUYENDE || path.join(DA, "..", "luyende.tramtuduy.org"), "thi.html"), "utf8");
  for (const [mau, ten] of [[/img\.hinh \{[^}]*width:100%/, "hình rộng hết khung"], [/id="phong-to"/, "lớp phóng to hình"], [/moTaHinh/, "lời tả hình"],
    [/xoaAnh: \["ld_xoa_anh", "id"\]/, "nút xoá ảnh gọi ld_xoa_anh"], [/soAnhToiDa/, "giới hạn số ảnh của câu"], [/25 \* 1024 \* 1024/, "giới hạn 25 MB ảnh gốc"],
    [/if \(m\.hinh && kq\.de\)/, "hình câu hiện lại ở màn hình kết quả"]])
    kiem(mau.test(trang), "thi.html: " + ten);
}

console.log("13. Theo dõi tuần và bài tự kiểm CỐT LÕI (QĐ-063, QĐ-065, QĐ-067)");
{
  await vaiGoc();
  // 13a. Tuần tính theo Chủ nhật cuối tuần, giờ Việt Nam.
  const tuan = async (luc) => (await mot(`select noi_bo.tn_tuan($1::timestamptz)::text t`, [luc]))[0].t;
  kiem(await tuan("2026-12-20T21:00:00+07:00") === "2026-12-20", "tối Chủ nhật 20/12 là tuần đến 20/12");
  kiem(await tuan("2026-12-19T09:00:00+07:00") === "2026-12-20", "thứ Bảy 19/12 tính vào tuần đến 20/12");
  kiem(await tuan("2026-12-20T17:30:00Z") === "2026-12-20", "0 giờ 30 thứ Hai 21/12 giờ Việt Nam (điền muộn) vẫn là tuần đến 20/12");
  kiem(await tuan("2026-12-25T21:00:00+07:00") === "2026-12-20", "thứ Sáu 25/12 điền muộn cho tuần đến 20/12");
  kiem(await tuan("2026-12-26T00:30:00+07:00") === "2026-12-27", "thứ Bảy 26/12 là tuần đến 27/12");

  // 13b. Ghi: mở từ 19/12, giá trị trong khoảng, mỗi bạn một dòng mỗi tuần.
  const ghi = async (hs, luc, g, p, n, ai = "hoc_sinh") => { try { return { kq: (await mot(`select noi_bo.tn_ghi($1,$2::timestamptz,$3,$4,$5,$6) r`, [hs, luc, g, p, n, ai]))[0].r }; } catch (e) { return { loi: e.message }; } };
  r = await ghi(hsAn, "2026-12-18T20:00:00+07:00", 9, 60, 4); kiem(/mở từ thứ Bảy 19\/12/.test(r.loi || ""), "trước 19/12 chưa điền được", r);
  r = await ghi(hsAn, "2026-12-20T20:00:00+07:00", 9.5, 45, 2); kiem(r.kq && r.kq.tuanNgay === "2026-12-20", "tối Chủ nhật 20/12 điền được", r);
  r = await ghi(hsAn, "2026-12-21T07:00:00+07:00", 9, 45, 2); kiem(r.kq && r.kq.tuanNgay === "2026-12-20", "điền lại sáng thứ Hai: vẫn tuần 20/12", r);
  const dongAn = await mot(`select * from public.theo_doi_tuan where hoc_sinh_id=$1`, [hsAn]);
  kiem(dongAn.length === 1 && Number(dongAn[0].gio_ngu) === 9, "điền lại thì bản mới thay bản cũ, không thêm dòng", dongAn);
  for (const [g, p, n, ten] of [[8.25, 30, 3, "giờ ngủ lẻ 15 phút"], [4, 30, 3, "giờ ngủ dưới 5"], [9, 700, 3, "quá 600 phút"], [9, 30, 6, "năng lượng 6"], [9, 30, 0, "năng lượng 0"]]) {
    r = await ghi(hsAn, "2026-12-27T20:00:00+07:00", g, p, n); kiem(r.loi, "chặn " + ten, r);
  }
  r = await ghi(hsAn, "2026-12-27T20:00:00+07:00", 8, 30, 1, "phu_huynh"); kiem(r.kq, "tuần 27/12 ba mẹ điền", r);
  const hsKhoe = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-TN1', 'Bạn Khoẻ', 'lop5') returning id`))[0].id;
  const hsCach = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-TN2', 'Bạn Cách Tuần', 'lop5') returning id`))[0].id;
  await ghi(hsKhoe, "2026-12-20T20:00:00+07:00", 9.5, 60, 2); await ghi(hsKhoe, "2026-12-27T20:00:00+07:00", 9.5, 60, 5);
  const MATN = "thu0tn0000000000000000000001";
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [hsKhoe, MATN]);
  await ghi(hsCach, "2026-12-20T20:00:00+07:00", 9, 60, 2); await ghi(hsCach, "2027-01-03T20:00:00+07:00", 8.5, 60, 1);

  // 13c. Bảng cho cô: đánh dấu đúng luật, không có học sinh mẫu.
  const bang = async (luc, n) => (await mot(`select noi_bo.tn_bang($1::timestamptz, $2) b`, [luc, n]))[0].b;
  let b = await bang("2026-12-27T21:00:00+07:00", 4);
  const timHs = (bg, id) => bg.lop.flatMap((l) => l.hocSinh).find((h) => h.id === id);
  kiem(b.tuan.length === 4 && b.tuan[0] === "2026-12-27" && b.tuan[3] === "2026-12-06", "bảng 4 tuần, tuần mới nhất trước", b.tuan);
  let x = timHs(b, hsAn); kiem(x && x.nangLuongThap && x.nguIt && x.tuan.length === 2 && x.tuan[0].nguoi === "phu_huynh", "An: năng lượng ≤ 2 hai tuần liền và ngủ 8 giờ: hai dấu", x);
  x = timHs(b, hsKhoe); kiem(x && !x.nangLuongThap && !x.nguIt, "bạn chỉ một tuần năng lượng thấp, ngủ 9 giờ 30: không dấu", x);
  x = timHs(b, hsCach); kiem(x && !x.nangLuongThap && !x.nguIt && x.tuan.length === 1, "bảng không lấy tuần sau ngày xem", x);
  b = await bang("2027-01-03T21:00:00+07:00", 6);
  x = timHs(b, hsCach); kiem(x && !x.nangLuongThap && !x.nguIt, "năng lượng thấp hai lần cách một tuần: không tính hai tuần liền; 8 giờ 30 không tính là dưới 8 giờ 30", x);
  kiem(!timHs(b, hsBinh), "bảng không có học sinh mẫu");

  // 13d. Quyền: khách, phụ huynh, cô.
  await vaiKhach();
  kiem((await mot(`select count(*)::int n from public.theo_doi_tuan`))[0].n === 0, "khách không đọc bảng theo dõi tuần");
  r = await goi("tn_vao", "sai-ma"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai bị chặn", r);
  r = await goi("tn_vao", MATN); kiem(r.kq && r.kq.ten === "Bạn Khoẻ" && "daDienLuc" in r.kq && Array.isArray(r.kq.tuKiem) && !("gioNgu" in r.kq), "bạn vào bằng mã riêng, trang không trả lại số đã điền", r);
  r = await goi("tn_ghi", MATN, 9, 60, 3);
  kiem(Date.now() < Date.parse("2026-12-19T00:00:00+07:00") ? /mở từ thứ Bảy/.test(r.loi || "") : !!r.kq, "bạn ghi qua mã riêng (trước 19/12 thì báo chưa mở)", r);
  r = await goi("tn_co_bang", 6); kiem(/permission denied/.test(r.loi || ""), "khách không xem bảng của cô", r);
  r = await goi("tn_ph_ghi", hsAn, 9, 60, 3); kiem(/permission denied/.test(r.loi || ""), "khách không gọi hàm của ba mẹ", r);
  await vaiCo("me.an@vi-du.test");
  r = await goi("tn_ph_vao", hsAn); kiem(r.kq && r.kq.tuanNgay, "mẹ của An mở ô của An", r);
  r = await goi("tn_ph_vao", hsBinh); kiem(/Chỉ ba mẹ/.test(r.loi || ""), "mẹ của An không mở ô của Bình", r);
  r = await goi("tn_ph_ghi", hsBinh, 9, 60, 3); kiem(/Chỉ ba mẹ/.test(r.loi || ""), "mẹ của An không ghi cho Bình", r);
  kiem((await mot(`select count(*)::int n from public.theo_doi_tuan`))[0].n === 0, "phụ huynh không đọc thẳng bảng theo dõi tuần");
  r = await goi("tn_co_bang", 6); kiem(/Chỉ các cô/.test(r.loi || ""), "phụ huynh không xem bảng của cô", r);
  await vaiCo("co.cham@vi-du.test");
  r = await goi("tn_co_bang", 6); kiem(r.kq && r.kq.tuan.length === 6 && Array.isArray(r.kq.lop), "cô xem bảng theo lớp", r);
  kiem((await mot(`select count(*)::int n from public.theo_doi_tuan`))[0].n >= 6, "cô đọc được bảng theo dõi tuần");
  await vaiGoc();
  const quyen = async (ham, vai) => (await mot(`select has_function_privilege($1, $2, 'execute') a`, [vai, ham]))[0].a;
  kiem(await quyen("public.tn_ghi(text,numeric,integer,integer)", "anon") && !(await quyen("public.tn_co_bang(integer)", "anon")) && !(await quyen("noi_bo.tn_ghi(uuid,timestamptz,numeric,integer,integer,text)", "authenticated")), "quyền gọi hàm đúng vai");

  // 13e. Bài tự kiểm: không bấm giờ, xem đáp án ngay khi nộp, điểm vào hồ sơ loại tu_kiem.
  const goc = { nhom: "Toán", chuDe: "TO04", kyNang: "KN01", bloom: "Nhớ", diem: 1, loai: "chon" };
  const deTk = { ma: "cot-loi-tuan-1", tieuDe: "Tự kiểm CỐT LÕI tuần 1", khongBamGio: true, phan: [{ ten: "Phần B", muc: [
    { id: "b1", loai: "chon", cau: "Câu một?", luaChon: ["Một", "Hai"] }, { id: "b2", loai: "chon", cau: "Câu hai?", luaChon: ["Ba", "Bốn"] }] }] };
  const daTk = { cau: { b1: { ...goc, dung: 0, giaiThich: "Vì một." }, b2: { ...goc, dung: 1, giaiThich: "Vì bốn." } } };
  const deTkDb = JSON.parse(JSON.stringify(deTk)); deTkDb.phan[0].phut = 7 * 24 * 60;
  kiem((await mot(`select noi_bo.ld_kiem_de($1,$2) l`, [deTkDb, daTk])).length === 0, "đề tự kiểm mẫu qua ld_kiem_de");
  await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ('cot-loi-tuan-1', $1, 'tu_kiem', 2, 1, now() - interval '1 hour', now() + interval '6 days', $2)`, [deTk.tieuDe, deTkDb]);
  await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('cot-loi-tuan-1', $1)`, [daTk]);
  await vaiKhach();
  r = await goi("tn_vao", MATN); kiem(r.kq && r.kq.tuKiem.length === 1 && r.kq.tuKiem[0].ma === "cot-loi-tuan-1" && r.kq.tuKiem[0].daNop === false, "trang tuần này liệt kê bài tự kiểm đang mở", r);
  r = await goi("ld_vao", MATN, "cot-loi-tuan-1"); kiem(r.kq && r.kq.khongBamGio === true, "ld_vao báo không bấm giờ", r);
  r = await goi("ld_vao", MATN, "de-mau"); kiem(r.kq && r.kq.khongBamGio === false, "đề thường vẫn bấm giờ", r);
  r = await goi("ld_bat_dau", MATN, "cot-loi-tuan-1", null); kiem(r.kq && r.kq.de.khongBamGio === true && !JSON.stringify(r.kq).includes("Vì bốn"), "bắt đầu bài tự kiểm, không lộ đáp án", r);
  r = await goi("ld_nop", MATN, "cot-loi-tuan-1", { b1: 0, b2: 0 }, []);
  kiem(r.kq && r.kq.diemMay === 1 && r.kq.toiDaMay === 2 && r.kq.chiTiet && r.kq.chiTiet.b2.dung === false && r.kq.de && r.kq.khongBamGio === true, "nộp xong xem đáp án từng câu ngay", r);
  r = await goi("tn_vao", MATN); kiem(r.kq && r.kq.tuKiem[0].daNop === true, "trang tuần này ghi bạn đã làm", r);
  await vaiGoc();
  const bTk = await mot(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai='cot-loi-tuan-1'`, [hsKhoe]);
  kiem(bTk.length === 1 && bTk[0].loai === "tu_kiem" && bTk[0].do_tin_cay === 2 && bTk[0].tuan === 1 && Number(bTk[0].diem) === 1 && !/sau giờ/.test(bTk[0].ghi_chu || ""), "điểm vào hồ sơ: loại tu_kiem, độ tin cậy 2, tuần 1, không ghi nộp muộn", bTk);
  kiem((await mot(`select count(*)::int n from public.cau_tra_loi where bai_lam_id=$1 and ma_chu_de='TO04'`, [bTk[0].id]))[0].n === 2, "câu tự kiểm đủ nhãn chủ đề");

  // 13f. dang_de.mjs với mã Cốt lõi cot-loi-tuan-n-<môn> (QĐ-103): mở 08:00 thứ Sáu, đóng 31/07/2027, đảo câu khi làm lại.
  const { execFileSync } = await import("child_process"); const os = await import("os");
  const tam = fs.mkdtempSync(path.join(os.tmpdir(), "thu-tu-kiem-"));
  const chay = (d, a) => {
    fs.writeFileSync(path.join(tam, d.ma + ".json"), JSON.stringify(d)); fs.writeFileSync(path.join(tam, d.ma + ".dapan.json"), JSON.stringify(a));
    try { return { ra: execFileSync(process.execPath, [path.join(REPO, "cong-cu/luyen-de/dang_de.mjs"), "--de", path.join(tam, d.ma + ".json"), "--thu"], { encoding: "utf8", stdio: "pipe" }) }; }
    catch (e) { return { loi: String(e.stderr || e.message) }; }
  };
  const deTk2 = { ...deTk, ma: "cot-loi-tuan-2-toan" };
  r = chay(deTk2, daTk); kiem(/loại tu_kiem, độ tin cậy 2, tuần 2\b/.test(r.ra || "") && /mở 2026-12-25T01:00:00.000Z, đóng 2027-07-31T16:59:00.000Z/.test(r.ra || ""),
    "mã cot-loi-tuan-2-toan đăng thành loại tu_kiem, độ tin cậy 2, tuần 2, mở 08:00 thứ Sáu 25/12, đóng 31/07/2027", r);
  const sqlTk = path.join(REPO, "supabase/.temp/dang-de-cot-loi-tuan-2-toan.sql");
  const phutTk = (Date.parse("2027-07-31T16:59:00Z") - Date.parse("2026-12-25T01:00:00Z")) / 60000;
  kiem(fs.existsSync(sqlTk) && fs.readFileSync(sqlTk, "utf8").includes(`"phut":${phutTk}`), `phần không ghi phút thì lấy trọn khoảng mở đề (${phutTk} phút)`);
  kiem(fs.existsSync(sqlTk) && fs.readFileSync(sqlTk, "utf8").includes(`"xaoCau":true`), "bài Cốt lõi tự ghi xaoCau: true (đảo câu khi làm lại)");
  fs.rmSync(sqlTk, { force: true });
  r = chay({ ...deTk2, ma: "cot-loi-tuan-92" }, daTk); kiem(/chưa đúng dạng cot-loi-tuan-n-<môn>/.test(r.loi || ""), "mã cũ cot-loi-tuan-n (không môn) thì dừng", r);
  r = chay({ ...deTk2, ma: "cot-loi-tuan-3-lich-su" }, daTk); kiem(/chưa đúng dạng cot-loi-tuan-n-<môn>/.test(r.loi || ""), "môn ngoài năm môn thì dừng", r);
  r = chay({ ...deTk2, ma: "cot-loi-tuan-8-ls-dl" }, daTk); kiem(/mở 2027-02-19T01:00:00.000Z/.test(r.ra || ""), "tuần 8 mở 08:00 thứ Sáu 19/02/2027 (lùi hai tuần Tết)", r);
  fs.rmSync(path.join(REPO, "supabase/.temp/dang-de-cot-loi-tuan-8-ls-dl.sql"), { force: true });
  r = chay({ ...deTk2, dongDe: "2027-01-03T22:00:00+07:00" }, daTk); kiem(/sớm hơn 2027-07-31/.test(r.loi || ""), "Cốt lõi đóng sớm hơn 31/07/2027 thì dừng", r);
  r = chay({ ...deTk2, khongBamGio: undefined }, daTk); kiem(/phải ghi "khongBamGio": true/.test(r.loi || ""), "thiếu khongBamGio thì dừng", r);
  const deTl = JSON.parse(JSON.stringify(deTk2)); deTl.phan[0].muc[1].loai = "tuluan";
  r = chay(deTl, { cau: { b1: daTk.cau.b1, b2: { ...goc, loai: "tuluan" } } }); kiem(/chỉ có câu máy chấm/.test(r.loi || ""), "câu tự luận trong bài tự kiểm thì dừng", r);
  r = chay({ ...deTk2, ma: "tang3-tuan-2-thu-kbg", phan: [{ ...deTk2.phan[0], phut: 20 }] }, daTk); kiem(/chỉ bài Cốt lõi/.test(r.loi || ""), "đề thường ghi khongBamGio thì dừng", r);
  fs.rmSync(tam, { recursive: true, force: true });

  // 13g. Trang web: luyende không bấm giờ; luyennghe gắn ✚ và cữ sáng tự chọn; cổng gắn ✚ cho Trạm kiến thức mới.
  const thi = fs.readFileSync(path.resolve(process.env.LUYENDE || path.join(DA, "..", "luyende.tramtuduy.org"), "thi.html"), "utf8");
  for (const [mau, ten] of [[/khongBamGio = d\.khongBamGio === true/, "đọc cờ không bấm giờ"], [/khongBamGio \? Promise\.resolve\(\)/, "không bật toàn màn hình"],
    [/\$\("dong-ho"\)\.hidden = !!tt\.khongBamGio/, "ẩn đồng hồ"], [/\(tt && tt\.khongBamGio\)\) return;/, "không ghi lần rời trang"], [/tramtuduy\.org\/#\/tuan\?ma=/, "dẫn tới ô theo dõi tuần"]])
    kiem(mau.test(thi), "thi.html: " + ten);
  const ln = path.resolve(process.env.LUYENNGHE || path.join(DA, "..", "luyennghechatluongcao"));
  const lnTrang = fs.readFileSync(path.join(ln, "index.html"), "utf8"), ht = JSON.parse(fs.readFileSync(path.join(ln, "bai/hanh-trinh.json"), "utf8"));
  kiem(/✚ MỞ RỘNG, tự chọn/.test(lnTrang) && /3 bài nghe ✚ mở rộng tự chọn/.test(lnTrang), "luyennghe: nhãn ✚ cho nghe mở rộng");
  kiem(ht.lichNgay.length === 7 && ht.lichNgay.every((d) => /^Tự chọn: 5:15/.test(d.sang)) && /Cữ sáng 5:15 là tự chọn/.test(lnTrang) && /, tự chọn\): /.test(lnTrang), "luyennghe: cữ sáng 5:15 ghi tự chọn ở cả bảy ngày");
  const web = (f) => fs.readFileSync(path.join(REPO, "web/src", f), "utf8");
  kiem(/✚ MỞ RỘNG · tự chọn/.test(web("pages/HoSo.tsx")) && /laMoRong/.test(web("pages/HoSo.tsx")), "hồ sơ: nhãn ✚ cho Trạm kiến thức mới");
  kiem((await mot(`select count(*)::int n from public.chu_de where ma ~ '^MO[0-9]+$' and ten_day_du like 'Trạm kiến thức mới%'`))[0].n === 18, "18 Trạm kiến thức mới mang mã MO");
  const tdt = web("pages/TheoDoiTuan.tsx").replace(/\/\/.*$/gm, "");
  kiem(!/[^\p{L}](con|cháu|em)[^\p{L}]/u.test(tdt.match(/"[^"]*"|`[^`]*`|>[^<{]+</g).join(" ")), "trang theo dõi tuần gọi “bạn”");
  kiem(/path="\/tuan"/.test(web("App.tsx")) && /path="\/nhan-su\/theo-doi-tuan"/.test(web("App.tsx")), "cổng có trang tuần này và bảng của cô");
  await mot(`delete from public.hoc_sinh where ma_hs like 'THU-TN%'`);
}

console.log("14. Tầng 3 mở cả tuần, làm lại không giới hạn, ghi từng lần vào hồ sơ (cô Trang 05/12)");
{
  await vaiGoc();
  // 14a. Trigger đặt giờ theo tuần: tuần 1 mở 00:00 thứ Hai 14/12/2026 giờ Việt Nam, mở tới 31/07/2027, dù tệp SQL ghi giờ buổi học.
  for (const [ma, tuan] of [["tang3-tuan-1-toan-9", 1], ["tang3-tuan-1-tieng-anh-9", 1], ["tang3-tuan-3-khoa-hoc-9", 3], ["tang3-tuan-9-toan-9", 9]]) {
    await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $1, 'tang3', 2, $2, '2026-12-19T14:30+07', '2026-12-19T16:30+07', $3)`, [ma, tuan, de]);
    await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [ma, da]);
  }
  let g = (await mot(`select mo, dong from public.de_thi where ma='tang3-tuan-1-toan-9'`))[0];
  kiem(g.mo.toISOString() === "2026-12-13T17:00:00.000Z" && g.dong.toISOString() === "2027-07-31T16:59:00.000Z", "tuần 1 mở 00:00 thứ Hai 14/12, mở tới 31/07/2027", g);
  g = (await mot(`select mo from public.de_thi where ma='tang3-tuan-3-khoa-hoc-9'`))[0];
  kiem(g.mo.toISOString() === "2026-12-27T17:00:00.000Z", "tuần 3 mở thứ Hai 28/12", g);
  const hsL = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-L1', 'Bạn Làm Lại', 'Lại', 'lop5') returning id`))[0].id;
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0lamlai000000000000000001')`, [hsL]);
  const ML = "thu0lamlai000000000000000001";
  await vaiKhach();
  // 14b. Hôm nay (trước 14/12): tuần chưa tới thì chưa mở; danh sách vẫn hiện tuần sắp mở, chưa hiện tuần còn xa.
  r = await goi("ld_bat_dau", ML, "tang3-tuan-1-toan-9", null);
  kiem(/Tuần 1 chưa mở\. Bài mở từ thứ Hai 14\/12\/2026/.test(r.loi || ""), "tuần chưa tới thì chưa làm được", r);
  r = await goi("ld_danh_sach", ML);
  const t1 = r.kq && r.kq.tuan.find((t) => t.tuan === 1);
  kiem(t1 && t1.daMo === false && t1.phieu.length === 2 && t1.phieu[0].ten === "Toán · Phiếu 9" && t1.phieu[1].ten === "Tiếng Anh · Phiếu 9", "danh sách: tuần 1 chưa mở, phiếu xếp Toán trước Tiếng Anh", r.kq);
  kiem(r.kq && !r.kq.tuan.some((t) => t.tuan === 9) && r.kq.xemTruoc === false, "tuần còn xa (tuần 9) chưa hiện; bạn thường không xem trước", r.kq && r.kq.tuan.map((t) => t.tuan));
  kiem(r.kq && !JSON.stringify(r.kq).includes("giaiThich") && !JSON.stringify(r.kq).includes("\"dung\""), "danh sách không lộ đáp án");
  r = await goi("ld_danh_sach", "sai-ma"); kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai bị chặn ở danh sách", r);
  // THU-CO và học sinh mẫu (các cô) xem trước được.
  await vaiGoc();
  const hsCo = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-CO', 'Cô Thử', 'lop5') returning id`))[0].id;
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0cothu0000000000000000001')`, [hsCo]);
  await vaiKhach();
  const MC = "thu0cothu0000000000000000001";
  r = await goi("ld_danh_sach", MC); kiem(r.kq && r.kq.xemTruoc === true && r.kq.tuan.some((t) => t.tuan === 9), "học sinh mẫu xem trước mọi tuần đã đăng", r.kq && r.kq.tuan.map((t) => t.tuan));
  r = await goi("ld_bat_dau", MC, "tang3-tuan-9-toan-9", null); kiem(r.kq && r.kq.lan === 1, "THU-CO làm thử được trước giờ mở", r);
  // 14c. Đổi “hôm nay” sang tuần 1 (hàm ld_tuan_1 lùi 8 ngày): tuần 1, 2 mở, tuần 3 chưa.
  await vaiGoc();
  await db.exec(`create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date - 8 $$;
                 update public.de_thi set tuan = tuan where loai = 'tang3';`);
  await vaiKhach();
  r = await goi("ld_danh_sach", ML);
  kiem(r.kq && r.kq.tuan.find((t) => t.tuan === 1).daMo === true && r.kq.tuan.find((t) => t.tuan === 3).daMo === false, "tuần đã tới thì mở cả tuần; tuần sau chưa", r.kq && r.kq.tuan.map((t) => [t.tuan, t.daMo]));
  r = await goi("ld_vao", ML, "tang3-tuan-1-toan-9"); kiem(r.kq && r.kq.lamLai === true && r.kq.soLanDaNop === 0 && !r.kq.daBatDau, "ld_vao báo đề làm lại được", r);
  // 14d. Lần 1: sai một ít. Kết quả hiện ngay: điểm, đúng/sai từng câu, lời giải (đề xuất: mở sau lần nộp đầu).
  r = await goi("ld_bat_dau", ML, "tang3-tuan-1-toan-9", null); kiem(r.kq && r.kq.lan === 1, "bắt đầu lần 1", r);
  r = await goi("ld_nop", ML, "tang3-tuan-1-toan-9", { ...traLoi, tn1: 0, tn2: 1 }, []);
  const lan1 = r.kq;
  kiem(lan1 && lan1.lan === 1 && lan1.lamLai === true && lan1.cacLan.length === 1 && lan1.chiTiet && lan1.chiTiet.tn1.dung === false && lan1.chiTiet.tn3.dung === true, "lần 1: điểm và đúng/sai từng câu hiện ngay", lan1);
  kiem(lan1 && lan1.moLoiGiai === true && lan1.chiTiet.tn1.dapAn !== undefined && lan1.de, "lời giải mở sau lần nộp đầu (đề xuất)", lan1 && lan1.chiTiet.tn1);
  // 14e. Lần 2: đúng hết; lần 3: sai nhiều. Mỗi lần một dòng luot_thi.
  r = await goi("ld_vao", ML, "tang3-tuan-1-toan-9"); kiem(r.kq && r.kq.daNop === true && r.kq.soLanDaNop === 1, "vào lại sau lần 1: đã nộp 1 lần", r);
  r = await goi("ld_bat_dau", ML, "tang3-tuan-1-toan-9", null); kiem(r.kq && r.kq.lan === 2 && Object.keys(r.kq.traLoi).length === 0, "bấm làm lại: mở lần 2, bài trắng", r);
  r = await goi("ld_luu", ML, "tang3-tuan-1-toan-9", { tn1: 1 }, [], 0); kiem(r.kq && r.kq.ok, "lưu lần 2", r);
  r = await goi("ld_bat_dau", ML, "tang3-tuan-1-toan-9", null); kiem(r.kq && r.kq.lan === 2 && r.kq.traLoi.tn1 === 1, "tải lại trang giữa lần 2: làm tiếp đúng lần 2", r);
  r = await goi("ld_ket_qua", ML, "tang3-tuan-1-toan-9"); kiem(r.kq && r.kq.lan === 1, "đang làm lần 2 vẫn xem được kết quả lần 1", r);
  r = await goi("ld_nop", ML, "tang3-tuan-1-toan-9", traLoi, []); kiem(r.kq && r.kq.lan === 2 && r.kq.diemMay === 15 && r.kq.cacLan.length === 2, "lần 2 đúng hết: 15 điểm", r);
  r = await goi("ld_nop", ML, "tang3-tuan-1-toan-9", {}, []); kiem(r.kq && r.kq.lan === 2 && r.kq.cacLan.length === 2, "bấm nộp hai lần không ghi thêm lần", r);
  await goi("ld_bat_dau", ML, "tang3-tuan-1-toan-9", null);
  r = await goi("ld_nop", ML, "tang3-tuan-1-toan-9", { tn1: 1 }, []);
  kiem(r.kq && r.kq.lan === 3 && r.kq.cacLan.map((x) => x.lan).join() === "1,2,3" && r.kq.cacLan[1].diem === 15, "lần 3 ghi tiếp; bảng các lần đủ 1, 2, 3", r.kq && r.kq.cacLan);
  kiem(r.kq && r.kq.cacLan[2].dungSai.tn1 === true && r.kq.cacLan[2].dungSai.tn2 === false, "mỗi lần ghi đúng/sai từng câu", r.kq && r.kq.cacLan[2]);
  // 14f. Hồ sơ: một dòng bai_lam (điểm lần đầu), số lần, lần tốt nhất, điểm từng lần; cau_tra_loi chỉ của lần đầu.
  await vaiGoc();
  const bl = await mot(`select * from public.bai_lam where hoc_sinh_id=$1 and ma_bai='tang3-tuan-1-toan-9'`, [hsL]);
  kiem(bl.length === 1 && Number(bl[0].diem) === Number(lan1.diemMay) && bl[0].so_lan === 3 && Number(bl[0].diem_tot_nhat) === 15 && bl[0].cac_lan.length === 3,
    "hồ sơ: lần đầu, lần tốt nhất, số lần, điểm từng lần", bl[0] && { diem: bl[0].diem, so: bl[0].so_lan, tot: bl[0].diem_tot_nhat, n: bl[0].cac_lan.length });
  kiem(bl.length === 1 && bl[0].cac_lan[0].luc > 0 && bl[0].cac_lan[0].dungSai.tn1 === false, "hồ sơ ghi ngày giờ và đúng/sai từng câu mỗi lần", bl[0] && bl[0].cac_lan[0]);
  kiem((await mot(`select count(*)::int n from public.cau_tra_loi where bai_lam_id=$1`, [bl[0].id]))[0].n === Object.keys(da.cau).length, "thống kê kỹ năng chỉ lấy lần đầu (không nhân câu)");
  kiem((await mot(`select count(*)::int n from public.luot_thi where hoc_sinh_id=$1 and ma_de='tang3-tuan-1-toan-9'`, [hsL]))[0].n === 3, "ba lượt, ba dòng luot_thi");
  await vaiKhach();
  r = await goi("ld_danh_sach", ML);
  const p1 = r.kq && r.kq.tuan.find((t) => t.tuan === 1).phieu.find((p) => p.ma === "tang3-tuan-1-toan-9");
  kiem(p1 && p1.soLan === 3 && p1.lanDau === Number(lan1.diemMay) && p1.totNhat === 15 && p1.toiDa === 25 && p1.dangLam === false, "danh sách hiện số lần, lần đầu, tốt nhất", p1);
  // 14g. Luật lời giải 'het_tuan': chỉ đúng/sai, chưa có đáp án và giải thích tới hết tuần.
  await vaiGoc();
  await db.exec(`create or replace function noi_bo.ld_t3_loi_giai() returns text language sql immutable set search_path = '' as $$ select 'het_tuan'::text $$;`);
  await vaiKhach();
  r = await goi("ld_ket_qua", ML, "tang3-tuan-1-toan-9");
  kiem(r.kq && r.kq.moLoiGiai === true, "tuần 1 đã qua 7 ngày: lời giải mở", r.kq && r.kq.moLoiGiai);
  await vaiGoc(); await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ('tang3-tuan-2-toan-9', 'x', 'tang3', 2, 2, now(), now() + interval '1 day', $1)`, [de]);
  await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('tang3-tuan-2-toan-9', $1)`, [da]); await vaiKhach();
  await goi("ld_bat_dau", ML, "tang3-tuan-2-toan-9", null); r = await goi("ld_nop", ML, "tang3-tuan-2-toan-9", traLoi, []);
  kiem(r.kq && r.kq.moLoiGiai === false && r.kq.chiTiet.tn1.dung === true && r.kq.chiTiet.tn1.dapAn === undefined && !JSON.stringify(r.kq.chiTiet).includes("giaiThich") && r.kq.moLoiGiaiLuc > 0,
    "luật 'het_tuan': đúng/sai hiện ngay, đáp án và giải thích chờ hết tuần", r.kq && r.kq.chiTiet.tn1);
  // 14h. Đề có giờ (đầu vào) vẫn một lượt.
  await vaiGoc();
  await db.exec(`create or replace function noi_bo.ld_t3_loi_giai() returns text language sql immutable set search_path = '' as $$ select 'sau_lan_dau'::text $$;
                 create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select date '2026-12-14' $$;`);
  await mot(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('dau-vao-thu-l', 'Đầu vào thử', 'dau_vao', now() - interval '5 min', now() + interval '2 hours', $1)`, [de]);
  await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ('dau-vao-thu-l', $1)`, [da]);
  await vaiKhach();
  await goi("ld_bat_dau", ML, "dau-vao-thu-l", null); await goi("ld_nop", ML, "dau-vao-thu-l", traLoi, []);
  r = await goi("ld_bat_dau", ML, "dau-vao-thu-l", null); kiem(/đã nộp bài của đề này rồi/.test(r.loi || ""), "đề thi có giờ vẫn chỉ một lượt", r);
  r = await goi("ld_danh_sach", ML); kiem(r.kq && r.kq.deThi.some((d) => d.ma === "dau-vao-thu-l" && d.daNop && d.loai === "dau_vao"), "danh sách có đề thi sắp tới / vừa thi", r.kq && r.kq.deThi);
  await vaiGoc();
  await mot(`delete from public.hoc_sinh where ma_hs in ('THU-L1', 'THU-CO')`);
  await mot(`delete from public.de_thi where ma in ('tang3-tuan-1-toan-9','tang3-tuan-1-tieng-anh-9','tang3-tuan-3-khoa-hoc-9','tang3-tuan-9-toan-9','tang3-tuan-2-toan-9','dau-vao-thu-l')`);

  // 14i. Trang web: danh sách tuần, nút làm lại, màn trước giờ thi, màn nộp xong, logo và đường về Trạm, không còn chữ “luyện thi”.
  const LD = path.resolve(process.env.LUYENDE || path.join(DA, "..", "luyende.tramtuduy.org"));
  const thi = fs.readFileSync(path.join(LD, "thi.html"), "utf8"), ds = fs.readFileSync(path.join(LD, "index.html"), "utf8");
  for (const [mau, ten] of [[/ld_danh_sach/, "gọi ld_danh_sach"], [/Tuần /, "nhóm theo tuần"], [/thi\.html[")+ ]*\?de=/, "bấm là làm"]]) kiem(mau.test(ds), "index.html: " + ten);
  for (const [mau, ten] of [[/id="nut-lam-lai"/, "nút làm lại"], [/id="kq-cac-lan"/, "bảng các lần"], [/id="man-truoc-gio"/, "màn trước giờ thi"], [/id="man-nop-xong"/, "màn nộp xong"]]) kiem(mau.test(thi), "thi.html: " + ten);
  for (const [f, t] of [["thi.html", thi], ["index.html", ds]]) {
    kiem(/logo-tram/.test(t) && /href="https:\/\/tramtuduy\.org\/?"/.test(t), f + ": có logo và đường về tramtuduy.org");
    kiem(!/luyện thi/i.test(t), f + ": không còn chữ “luyện thi”");
  }
}

console.log("15. Đề đầu vào bổ sung mở xuyên suốt sau buổi thi chung (cô Trang 05/12)");
{
  await vaiGoc();
  await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, mo, dong, noi_dung) values ('dv-goc', 'Đề đầu vào', 'dau_vao', 1, now() - interval '3 hours', now() - interval '1 hour', $1)`, [de]);
  await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, mo, dong, noi_dung) values ('dv-bo-sung', 'Đề đầu vào (đợt bổ sung)', 'dau_vao', 1, now() - interval '30 minutes', now() + interval '200 days', $1)`, [{ ...de, thayCho: "dv-goc" }]);
  for (const m of ["dv-goc", "dv-bo-sung"]) await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [m, da]);
  const hsDa = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-BS1', 'Bạn Đã Thi', 'lop5') returning id`))[0].id;
  const hsMoi = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-BS2', 'Bạn Mới', 'lop5') returning id`))[0].id;
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0bosung000000000000000001'), ($2, 'thu0bosung000000000000000002')`, [hsDa, hsMoi]);
  await mot(`insert into public.luot_thi (hoc_sinh_id, ma_de, bat_dau, bat_dau_phan, nop) values ($1, 'dv-goc', now() - interval '3 hours', now() - interval '3 hours', now() - interval '2 hours')`, [hsDa]);
  const MDA = "thu0bosung000000000000000001", MMOI = "thu0bosung000000000000000002";
  await vaiKhach();
  r = await goi("ld_danh_sach", MMOI); const bs = r.kq && r.kq.deThi.find((x) => x.ma === "dv-bo-sung");
  kiem(bs && bs.tuLam === true && !r.kq.deThi.some((x) => x.ma === "dv-goc" && x.tuLam), "bạn mới thấy đề bổ sung, ghi là tự làm", r.kq && r.kq.deThi);
  r = await goi("ld_danh_sach", MDA); kiem(r.kq && !r.kq.deThi.some((x) => x.ma === "dv-bo-sung"), "bạn đã thi buổi chung không thấy đề bổ sung", r.kq && r.kq.deThi);
  r = await goi("ld_bat_dau", MDA, "dv-bo-sung", null); kiem(/buổi thi chính thức/.test(r.loi || ""), "bạn đã thi buổi chung không vào được đề bổ sung", r);
  r = await goi("ld_vao", MMOI, "dv-bo-sung"); kiem(r.kq && r.kq.tuLam === true && r.kq.batDauMuonNhat === null, "ld_vao báo tự làm, không có giờ bắt đầu muộn nhất", r);
  r = await goi("ld_bat_dau", MMOI, "dv-bo-sung", null); kiem(r.kq && r.kq.lan === 1, "bạn mới bắt đầu đề bổ sung lúc nào cũng được", r);
  r = await goi("ld_nop", MMOI, "dv-bo-sung", traLoi, []);
  kiem(r.kq && r.kq.coCham === true && !r.kq.chiTiet && r.kq.moChiTiet === null, "nộp xong: cô chấm, học sinh không xem đáp án", r.kq);
  r = await goi("ld_bat_dau", MMOI, "dv-bo-sung", null); kiem(/đã nộp bài/.test(r.loi || ""), "đề bổ sung chỉ làm một lần", r);
  r = await goi("ld_ket_qua", MDA, "dv-goc"); kiem(r.kq && r.kq.chiTiet && r.kq.coCham === false, "bạn thi buổi chung vẫn xem đáp án đề gốc sau giờ đóng", r.kq && r.kq.coCham);
  await vaiGoc(); await mot(`update public.de_thi set mo = now() + interval '1 hour' where ma = 'dv-bo-sung'`);
  await vaiKhach(); r = await goi("ld_danh_sach", MMOI); kiem(r.kq && !r.kq.deThi.some((x) => x.ma === "dv-bo-sung"), "chưa tới giờ mở thì đề bổ sung chưa hiện", r.kq && r.kq.deThi);
  await vaiGoc();
  await mot(`delete from public.hoc_sinh where ma_hs like 'THU-BS%'`); await mot(`delete from public.de_thi where ma in ('dv-goc','dv-bo-sung')`);
  const thi = fs.readFileSync(path.join(process.env.LUYENDE, "thi.html"), "utf8"), ds = fs.readFileSync(path.join(process.env.LUYENDE, "index.html"), "utf8");
  kiem((thi.match(/class="chi-meet"/g) || []).length === 3 && /d\.tuLam/.test(thi) && /kq\.coCham/.test(thi), "thi.html: đề tự làm ẩn dòng nhắc Meet, báo cô chấm");
  kiem(/x\.tuLam/.test(ds), "index.html: thẻ đề bổ sung ghi làm lúc nào cũng được");
}

console.log("16. Tầng 3 mới: lưu từng câu, chờ cả lớp, Soi lại, sổ lỗi, bậc chủ đề (cô Trang duyệt 06/12)");
{
  await vaiGoc();
  const T3 = path.join(DA, "08 CHỜ ĐĂNG WEB/TUẦN 3");
  const de3 = JSON.parse(fs.readFileSync(path.join(T3, "tang3-tuan-3-toan-1.json"), "utf8"));
  const da3 = JSON.parse(fs.readFileSync(path.join(T3, "tang3-tuan-3-toan-1.dapan.json"), "utf8"));
  const MD = "tang3-tuan-1-toan-7", MD2 = "tang3-tuan-1-toan-6";
  // 16a. Trigger giữ giờ buổi học (giờ làm bài của lớp) trước khi đè giờ mở cả tuần; tuần 1–3 đã đăng có sẵn giờ lớp.
  await db.exec(`create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date - 3 $$;`);
  await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tang3', 2, 1, '2026-12-19T14:30+07', '2026-12-19T16:30+07', $3)`, [MD, de3.tieuDe, de3]);
  let g = (await mot(`select mo, dong, lop_mo, lop_dong from public.de_thi where ma=$1`, [MD]))[0];
  kiem(g.lop_mo.toISOString() === "2026-12-19T07:30:00.000Z" && g.lop_dong.toISOString() === "2026-12-19T09:30:00.000Z" && g.dong.toISOString() === "2027-07-31T16:59:00.000Z",
    "giờ buổi học vào lop_mo, lop_dong; đề vẫn mở cả tuần", g);
  await mot(`update public.de_thi set tuan = tuan where ma = $1`, [MD]);
  g = (await mot(`select lop_dong from public.de_thi where ma=$1`, [MD]))[0];
  kiem(g.lop_dong.toISOString() === "2026-12-19T09:30:00.000Z", "sửa đề không làm mất giờ lớp", g);
  const sqlMig = fs.readFileSync(path.join(mig, "20261206000001_tang3_phong_lam_bai.sql"), "utf8");
  kiem((sqlMig.match(/\('tang3-tuan-[123]-[a-z-]+-[12]','20[0-9-]+','[0-9:]+','[0-9:]+'\)/g) || []).length === 24, "giờ lớp của 24 đề tuần 1–3 có trong migration");
  // Giờ lớp: hết sau 1 giờ nữa (đang trong buổi học).
  await mot(`update public.de_thi set lop_mo = now() - interval '30 minutes', lop_dong = now() + interval '1 hour' where ma = $1`, [MD]);
  await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [MD, da3]);
  const hs = {};
  for (const [k, ten] of [["T1", "An"], ["T2", "Bình"], ["T3", "Chi"]]) {
    hs[k] = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ($1, $2, $2, 'lop5') returning id`, ["THU-" + k, "Bạn " + ten]))[0].id;
    await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [hs[k], ("thu0t3moi" + k).toLowerCase().padEnd(28, "0")]);
  }
  const M = (k) => ("thu0t3moi" + k).toLowerCase().padEnd(28, "0");
  await vaiKhach();
  // 16b. Vào trang: số câu, số phút; chưa có câu hỏi, chưa có đáp án.
  r = await goi("ld_t3_vao", M("T1"), MD);
  kiem(r.kq && r.kq.soCau === 7 && r.kq.soDien === 2 && Number(r.kq.phut) === 12 && r.kq.daMo && r.kq.soLanDaNop === 0 && r.kq.dangLam === null && r.kq.lop.tong === 3, "ld_t3_vao: 7 câu, 12 phút, lớp 3 bạn", r);
  kiem(r.kq && !JSON.stringify(r.kq).includes("luaChon") && !JSON.stringify(r.kq).includes("giaiThich"), "ld_t3_vao không phát đề, không lộ đáp án");
  r = await goi("ld_t3_vao", M("T1"), "de-mau"); kiem(/không phải Tầng 3/.test(r.loi || ""), "hàm Tầng 3 chỉ nhận đề Tầng 3", r);
  // 16c. Bắt đầu, lưu từng câu sau mỗi thao tác, tải lại trang thì làm tiếp đủ trạng thái.
  r = await goi("ld_t3_bat_dau", M("T1"), MD);
  kiem(r.kq && r.kq.lan === 1 && r.kq.het - r.kq.batDau === 12 * 60000 && JSON.stringify(r.kq.cau) === "{}" && !JSON.stringify(r.kq).includes("giaiThich"), "bắt đầu lần 1: hạn 12 phút, chưa lộ đáp án", r.kq && { lan: r.kq.lan, het: r.kq.het - r.kq.batDau });
  r = await goi("ld_t3_luu", M("T1"), MD, { t3c1: { chon: 0, gach: [1, 3], chac: "chac", giay: 40 }, t3c2: { chon: 1, chac: "chac", giay: 55, dau: true }, xx: { chon: 1 } });
  kiem(r.kq && r.kq.ok, "lưu câu 1, 2", r);
  r = await goi("ld_t3_luu", M("T1"), MD, { t3c3: { chon: 2, chac: "hoi", giay: 70 }, t3c4: { chon: 3, giay: 30 }, t3c5: { chon: 1, chac: "doan" }, t3c6: { dien: " 10 phiếu ", chac: "chac", giay: 90 }, t3c7: { dien: "150", giay: 100 } });
  r = await goi("ld_t3_luu", M("T1"), MD, { t3c1: { chon: 0, gach: [1, 3], chac: "chac", giay: 12 } });
  r = await goi("ld_t3_bat_dau", M("T1"), MD);
  const c1 = r.kq && r.kq.cau.t3c1;
  kiem(r.kq && r.kq.tiepTuc && c1 && c1.chon === 0 && c1.gach.join() === "1,3" && c1.chac === "chac" && c1.giay === 40 && r.kq.cau.t3c2.dau === true && r.kq.cau.t3c6.dien === " 10 phiếu ",
    "tải lại: làm tiếp đủ chọn, gạch, độ chắc, đánh dấu; số giây không lùi", r.kq && r.kq.cau);
  kiem(r.kq && r.kq.traLoi.t3c1 === 0 && r.kq.traLoi.t3c6 === " 10 phiếu " && !("xx" in r.kq.cau) && !("xx" in r.kq.traLoi), "câu trả lời vào luot_thi.tra_loi để chấm; mã câu lạ bị bỏ", r.kq && r.kq.traLoi);
  r = await goi("ld_t3_luu", M("T1"), MD, { t3c5: { chon: null, chac: null } });
  r = await goi("ld_t3_bat_dau", M("T1"), MD); kiem(r.kq && !("t3c5" in r.kq.traLoi) && r.kq.cau.t3c5.chon === null, "bỏ chọn thì câu trống lại", r.kq && r.kq.traLoi);
  // 16d. Nộp lần 1: chờ cả lớp, chưa có kết quả, chưa có đáp án.
  r = await goi("ld_t3_nop", M("T1"), MD, { t3c5: { chon: 1, chac: "doan", giay: 20 } }, false);
  kiem(r.kq && r.kq.moSoi === false && r.kq.lan === 1 && r.kq.tuNop === false && r.kq.lop.tong === 3 && r.kq.lop.daNop === 1 && !("diem" in r.kq) && !JSON.stringify(r.kq).includes("giaiThich"),
    "nộp lần 1: chờ cả lớp (1/3), chưa có điểm, chưa lộ lời giải", r.kq);
  r = await goi("ld_t3_nop", M("T1"), MD, {}, false); kiem(r.kq && r.kq.moSoi === false && r.kq.lan === 1, "bấm nộp hai lần không hỏng", r);
  r = await goi("ld_ket_qua", M("T1"), MD); kiem(r.kq && r.kq.chiTiet === null && r.kq.de === null && r.kq.moLoiGiai === false, "trang thi cũ cũng chờ cả lớp", r.kq);
  r = await goi("ld_t3_ket_qua", M("T1"), MD, null); kiem(r.kq && r.kq.moSoi === false && !r.kq.chiTiet, "ld_t3_ket_qua chưa mở", r.kq);
  r = await goi("ld_t3_bat_dau", M("T1"), MD); kiem(/Cả lớp chưa nộp xong/.test(r.loi || ""), "chưa mở Soi lại thì chưa làm lại được", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c7", "Tính nhầm", false); kiem(/chưa mở/.test(r.loi || ""), "chưa mở thì chưa ghi lý do", r);
  r = await goi("ld_t3_vao", M("T1"), MD); kiem(r.kq && r.kq.soLanDaNop === 1 && r.kq.moSoi === false && r.kq.dangLam === null, "vào lại trang: màn chờ", r.kq);
  // 16e. Bạn vắng (chuyen_can) không tính; bạn cuối cùng nộp thì Soi lại tự mở cho cả lớp.
  await vaiGoc();
  await mot(`insert into public.chuyen_can (hoc_sinh_id, ngay, co_mat) values ($1, (now() at time zone 'Asia/Ho_Chi_Minh')::date, false)`, [hs.T3]);
  await vaiKhach();
  r = await goi("ld_t3_lop", M("T1"), MD); kiem(r.kq && r.kq.tong === 2 && r.kq.daNop === 1 && r.kq.moSoi === false, "bạn ghi vắng hôm ấy không tính vào lớp", r.kq);
  await goi("ld_t3_bat_dau", M("T2"), MD);
  r = await goi("ld_t3_nop", M("T2"), MD, { t3c1: { chon: 1, chac: "chac", giay: 30 }, t3c2: { chon: 0 }, t3c3: { chon: 2 } }, true);
  kiem(r.kq && r.kq.moSoi === true && r.kq.tuNop === true && r.kq.lan === 1, "bạn cuối nộp (máy tự nộp khi hết giờ): Soi lại mở ngay", r.kq && { mo: r.kq.moSoi, tu: r.kq.tuNop });
  r = await goi("ld_t3_lop", M("T1"), MD); kiem(r.kq && r.kq.moSoi === true && r.kq.daNop === 2, "màn chờ của bạn nộp trước thấy Soi lại đã mở", r.kq);
  // 16f. Soi lại: đúng/sai, đáp án, gợi mở, giải thích, mẹo, tên chủ đề và kỹ năng, trạng thái từng câu, các lần.
  r = await goi("ld_t3_ket_qua", M("T1"), MD, null);
  const k1 = r.kq;
  kiem(k1 && k1.moSoi && k1.lan === 1 && k1.chiTiet.t3c1.dung === true && k1.chiTiet.t3c2.dung === false && k1.chiTiet.t3c6.dung === true && k1.chiTiet.t3c7.dung === false && k1.diem === 12 && k1.toiDa === 18,
    "Soi lại: đúng/sai từng câu và điểm (5/7 câu, 12/18)", k1 && { d: k1.diem, t: k1.toiDa });
  kiem(k1 && k1.chiTiet.t3c2.goiMo && k1.chiTiet.t3c2.giaiThich && k1.chiTiet.t3c2.meo && k1.chiTiet.t3c2.bloom === "Vận dụng" && k1.chiTiet.t3c7.dapAn[0] === "140", "Soi lại có gợi mở, giải thích, mẹo, mức câu, đáp án câu điền", k1 && k1.chiTiet.t3c7);
  kiem(k1 && k1.chuDe.TO05 && k1.chuDe.TO05.ten && k1.kyNang.KN04 && k1.cau.t3c1.gach.join() === "1,3" && k1.cau.t3c2.chac === "chac" && k1.de.phan[1].muc[0].loai === "doan",
    "Soi lại có tên chủ đề, kỹ năng, gạch và độ chắc từng câu, bài đọc", k1 && { cd: k1.chuDe, kn: k1.kyNang });
  // Gỡ điểm (27/12): mỗi câu kèm mã điểm kiến thức như trong đáp án; câu không gắn điểm thì mảng trống.
  kiem(k1 && Object.keys(da3.cau).every((c) => JSON.stringify(k1.chiTiet[c].diemKT) === JSON.stringify([].concat(da3.cau[c].diemKT || []))),
    "Soi lại có mã điểm kiến thức từng câu", k1 && Object.values(k1.chiTiet).map((c) => c.diemKT));
  kiem(k1 && k1.cacLan.length === 1 && k1.cacLan[0].dung === 5 && k1.cacLan[0].tong === 7, "bảng các lần: lần 1 đúng 5/7", k1 && k1.cacLan);
  // 16g. Bậc: lần 1 đúng quá nửa → Hiểu; dưới nửa → còn Nhớ. Độ chắc và số giây của lần 1 vào hồ sơ.
  kiem(k1 && k1.chuDe.TO05.bac === 2 && k1.chuDe.TO05.vuaLenHieu === true, "An đúng 5/7 lần 1: chủ đề lên bậc Hiểu", k1 && k1.chuDe);
  r = await goi("ld_t3_ket_qua", M("T2"), MD, null); kiem(r.kq && r.kq.chuDe.TO05.bac === 1 && r.kq.chuDe.TO05.vuaLenHieu === false, "Bình đúng 1/7: còn bậc Nhớ", r.kq && r.kq.chuDe);
  await vaiGoc();
  const bai1 = (await mot(`select id from public.bai_lam where hoc_sinh_id=$1 and ma_bai=$2`, [hs.T1, MD]))[0].id;
  const ctl = await mot(`select ma_cau, chac, giay from public.cau_tra_loi where bai_lam_id=$1 order by ma_cau`, [bai1]);
  kiem(ctl.length === 7 && ctl[0].chac === "chac" && Number(ctl[0].giay) === 40 && ctl[4].chac === "doan", "hồ sơ: độ chắc, số giây từng câu của lần 1", ctl);
  await vaiKhach();
  for (const b of ["ld_cau_lam", "ld_so_loi"]) { const n = (await mot(`select count(*)::int n from public.${b}`))[0].n; kiem(n === 0, "khách không đọc thẳng " + b, n); }
  // Bậc: khách chỉ thấy của học sinh mẫu (la_mau, để trình diễn), không thấy của bạn thật.
  const nBac = (await mot(`select count(*)::int n from public.ld_bac_chu_de where hoc_sinh_id = any($1::uuid[])`, [[hs.T1, hs.T2, hs.T3]]))[0].n;
  kiem(nBac === 0, "khách không đọc bậc của bạn thật", nBac);
  // 16h. Lý do sai và sổ lỗi.
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c1", "Bị bẫy", false); kiem(/đã làm đúng/.test(r.loi || ""), "câu đúng không ghi lý do sai", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c7", "Nhầm", false); kiem(/Lý do chưa đúng/.test(r.loi || ""), "lý do ngoài năm lựa chọn bị chặn", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c7", null, true); kiem(/chọn lý do trước/.test(r.loi || ""), "chép sổ lỗi cần lý do", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c7", "Tính nhầm", false); kiem(r.kq && r.kq.lyDo === "Tính nhầm" && r.kq.daChep === false, "chọn lý do", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c7", "Tính nhầm", true); kiem(r.kq && r.kq.daChep === true, "chép vào sổ lỗi", r);
  r = await goi("ld_t3_ly_do", M("T1"), MD, 1, "t3c2", "Bị bẫy", false);
  r = await goi("ld_t3_ket_qua", M("T1"), MD, 1); kiem(r.kq && r.kq.soLoi.t3c7.lyDo === "Tính nhầm" && r.kq.soLoi.t3c7.daChep && r.kq.soLoi.t3c2.daChep === false, "Soi lại nhớ lý do và sổ lỗi", r.kq && r.kq.soLoi);
  await vaiGoc();
  const ll = await mot(`select ma_cau, loai_loi, ly_do from public.cau_tra_loi where bai_lam_id=$1 and ma_cau in ('t3c2','t3c7') order by ma_cau`, [bai1]);
  kiem(ll[0].loai_loi === "hieu_sai_de" && ll[0].ly_do === "Bị bẫy" && ll[1].loai_loi === "tinh_sai", "lý do lần 1 vào hồ sơ (loai_loi)", ll);
  await vaiKhach();
  // 16i. Lần 2: luyện thêm, vào thẳng Soi lại, không nâng bậc, không thêm cau_tra_loi.
  r = await goi("ld_t3_bat_dau", M("T2"), MD); kiem(r.kq && r.kq.lan === 2 && JSON.stringify(r.kq.cau) === "{}", "làm lại: lần 2, bài trắng", r.kq && r.kq.lan);
  const dungHet = { t3c1: { chon: 0, chac: "chac" }, t3c2: { chon: 2 }, t3c3: { chon: 2 }, t3c4: { chon: 3 }, t3c5: { chon: 1 }, t3c6: { dien: "10" }, t3c7: { dien: "140" } };
  r = await goi("ld_t3_nop", M("T2"), MD, dungHet, false);
  kiem(r.kq && r.kq.moSoi && r.kq.lan === 2 && r.kq.diem === 18 && r.kq.cacLan.length === 2 && r.kq.chuDe.TO05.bac === 1, "lần 2 đúng hết: vào thẳng Soi lại, vẫn bậc Nhớ", r.kq && { lan: r.kq.lan, d: r.kq.diem, bac: r.kq.chuDe.TO05 });
  r = await goi("ld_t3_ly_do", M("T2"), MD, 2, "t3c1", "Hết giờ", false); kiem(/đã làm đúng/.test(r.loi || ""), "lý do theo đúng lần", r);
  r = await goi("ld_t3_ly_do", M("T2"), MD, 1, "t3c4", "Hết giờ", true); kiem(r.kq && r.kq.daChep, "vẫn chép sổ lỗi cho lần 1 được", r);
  r = await goi("ld_t3_ket_qua", M("T2"), MD, 1); kiem(r.kq && r.kq.lan === 1 && r.kq.diem === 2, "xem lại lần 1", r.kq && r.kq.diem);
  await vaiGoc();
  const bl2 = (await mot(`select so_lan, (select count(*)::int from public.cau_tra_loi c where c.bai_lam_id = b.id) n from public.bai_lam b where hoc_sinh_id=$1 and ma_bai=$2`, [hs.T2, MD]))[0];
  kiem(bl2.so_lan === 2 && bl2.n === 7, "hồ sơ: số lần 2, cau_tra_loi vẫn chỉ của lần 1", bl2);
  // 16j. Hết giờ của lớp: bạn làm sau buổi học thấy Soi lại ngay; THU-CO xem ngay.
  await mot(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tang3', 2, 1, now() - interval '3 hours', now() - interval '1 hour', $3)`, [MD2, de3.tieuDe, de3]);
  await mot(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [MD2, da3]);
  await vaiKhach();
  await goi("ld_t3_bat_dau", M("T3"), MD2);
  r = await goi("ld_t3_nop", M("T3"), MD2, dungHet, false); kiem(r.kq && r.kq.moSoi === true, "đã hết giờ lớp: nộp là Soi lại mở", r.kq && r.kq.lop);
  await vaiGoc();
  const hsCo2 = (await mot(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-CO', 'Cô Thử', 'lop5') returning id`))[0].id;
  await mot(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, 'thu0cothu0000000000000000002')`, [hsCo2]);
  await mot(`update public.de_thi set lop_dong = now() + interval '1 hour' where ma = $1`, [MD2]);
  await vaiKhach();
  await goi("ld_t3_bat_dau", "thu0cothu0000000000000000002", MD2);
  r = await goi("ld_t3_nop", "thu0cothu0000000000000000002", MD2, {}, false); kiem(r.kq && r.kq.moSoi === true, "THU-CO xem Soi lại ngay", r.kq && r.kq.lop);
  r = await goi("ld_t3_lop", M("T1"), MD2); kiem(r.kq && r.kq.tong === 2, "THU-CO và bạn vắng không tính vào lớp", r.kq);
  // 16j2. Nút “Bắt đầu” ở Phòng học (?hom-nay=1): đề Tầng 3 đang trong giờ buổi học, ưu tiên đề chưa nộp.
  r = await goi("ld_hom_nay", "thu0cothu0000000000000000002"); kiem(r.kq && r.kq.de === MD, "ld_hom_nay: đề đang trong giờ buổi học, bỏ đề đã nộp", r.kq);
  await vaiGoc();
  await mot(`update public.de_thi set lop_mo = now() - interval '3 hours', lop_dong = now() - interval '2 hours' where ma in ($1, $2)`, [MD, MD2]);
  await vaiKhach();
  r = await goi("ld_hom_nay", "thu0cothu0000000000000000002"); kiem(r.kq && r.kq.de === null, "ld_hom_nay: ngoài giờ buổi học thì không có đề", r.kq);
  // 16k. Bậc Vận dụng (ôn lặp từ 1 tuần sau) và Vận dụng cao (Mốc, câu Phân tích trở lên, chọn Chắc).
  await vaiGoc();
  const ganBai = async (loai, ngayCong, cau) => {
    const id = (await mot(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ngay, do_tin_cay, diem) values ($1, $2, 'thu-on', (now() at time zone 'Asia/Ho_Chi_Minh')::date + $3::int, 1, 0) returning id`, [hs.T1, loai, ngayCong]))[0].id;
    for (const [ma, bloom, dung, chac] of cau) await mot(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, bloom, dung, chac) values ($1, $2, 'Toán', 'TO05', $3, $4, $5)`, [id, ma, bloom, dung, chac]);
    await mot(`select noi_bo.ld_xet_bac($1)`, [id]);
    return (await mot(`select bac from public.ld_bac_chu_de where hoc_sinh_id=$1 and ma_chu_de='TO05'`, [hs.T1]))[0].bac;
  };
  kiem(await ganBai("dau_vao", 8, [["a", "Vận dụng", true, "chac"]]) === 2, "Đề đầu vào không xét bậc (QĐ-082)");
  kiem(await ganBai("de", 8, [["a", "Vận dụng", true, "chac"]]) === 2, "đề thử (loại de) không xét bậc");
  kiem(await ganBai("tang3", 3, [["a", "Vận dụng", true, "chac"]]) === 2, "ôn sau 3 ngày: chưa lên Vận dụng");
  kiem(await ganBai("tang3", 8, [["a", "Vận dụng", true, null]]) === 3, "ôn sau 8 ngày, đúng câu mức Vận dụng: lên Vận dụng");
  kiem(await ganBai("tang3", 25, [["a", "Phân tích", true, "hoi"]]) === 3, "Phân tích đúng nhưng chỉ “Hơi chắc”: chưa lên Vận dụng cao");
  kiem(await ganBai("moc", 10, [["a", "Đánh giá", true, "chac"]]) === 4, "Mốc: câu Đánh giá đúng, chọn Chắc: lên Vận dụng cao");
  kiem(await ganBai("tang3", 0, [["a", "Nhớ", false, null], ["b", "Nhớ", false, null]]) === 4, "bậc không tụt");
  await mot(`delete from public.hoc_sinh where ma_hs in ('THU-T1','THU-T2','THU-T3','THU-CO')`);
  await mot(`delete from public.de_thi where ma in ($1, $2)`, [MD, MD2]);
  await db.exec(`create or replace function noi_bo.ld_tuan_1() returns date language sql immutable set search_path = '' as $$ select date '2026-12-14' $$;`);

  // 16l. Trang web tang3.html: gọi đúng các hàm, đủ ba nhịp, không lộ đáp án trong mã trang, gọi “bạn”.
  const LD = path.resolve(process.env.LUYENDE || path.join(DA, "..", "luyende.tramtuduy.org"));
  const t3 = fs.readFileSync(path.join(LD, "tang3.html"), "utf8");
  for (const h of ["ld_t3_vao", "ld_t3_bat_dau", "ld_t3_luu", "ld_t3_nop", "ld_t3_ket_qua", "ld_t3_lop", "ld_t3_ly_do", "ld_tep"]) kiem(new RegExp("['\"]" + h + "['\"]").test(t3), "tang3.html gọi " + h);
  for (const id of ["man-nguong", "man-phong", "man-ra-soat", "man-cho", "man-soi"]) kiem(t3.includes('id="' + id + '"'), "tang3.html có màn " + id);
  for (const [mau, ten] of [[/Chắc/, "độ chắc"], [/Hơi chắc/, "Hơi chắc"], [/Đoán/, "Đoán"], [/Chưa hiểu/, "lý do Chưa hiểu"], [/Bị bẫy/, "lý do Bị bẫy"], [/Chép vào sổ lỗi/, "sổ lỗi"],
    [/Vận dụng cao/, "bốn bậc"], [/luyện thêm/, "lần 2 luyện thêm"], [/Gạch bỏ/, "gạch phương án"], [/Đánh dấu/, "đánh dấu xem lại"], [/cau-hinh\.js/, "cấu hình Supabase"], [/luyende-ma/, "nhớ mã riêng"]])
    kiem(mau.test(t3), "tang3.html: " + ten);
  kiem(!/giaiThich"\s*:|"dung"\s*:\s*\d/.test(t3) && !/DE_TANG3|du-lieu\/de\.js/.test(t3), "tang3.html không chứa đề hay đáp án");
  kiem(!/luyện thi/i.test(t3) && !/[^\p{L}](con|em)[^\p{L}]/u.test((t3.match(/'[^']*'|"[^"]*"|>[^<{]+</g) || []).join(" ")), "tang3.html gọi “bạn”, không có chữ “luyện thi”");
  kiem(/Bản thử: cả lớp đã nộp xong/.test(t3) === false, "tang3.html không còn nút giả “cả lớp đã nộp xong”");
  const ds2 = fs.readFileSync(path.join(LD, "index.html"), "utf8"), thi2 = fs.readFileSync(path.join(LD, "thi.html"), "utf8");
  kiem(/tang3\.html/.test(ds2), "index.html: phiếu Tầng 3 mở tang3.html");
  kiem(!/tang3\.html/.test(thi2), "thi.html giữ nguyên cho đề đầu vào 09/12 (Tầng 3 mới là trang riêng)");
  kiem(/ld_hom_nay/.test(ds2) && /hom-nay/.test(ds2) && /Hôm nay chưa có bài Tầng 3/.test(ds2), "index.html: ?hom-nay=1 mở thẳng đề Tầng 3 đang mở");
  const ph = fs.readFileSync(path.join(REPO, "web/public/phong-hoc/index.html"), "utf8");
  kiem(/href="https:\/\/luyende\.tramtuduy\.org\/\?hom-nay=1">Bắt đầu/.test(ph), "Phòng học: nút Bắt đầu trỏ ?hom-nay=1");
  for (const f of ["kien-vay-tay.webp", "ong-tram-tu-duy-256.webp", "logo-tram-tu-duy-ngang.png"]) kiem(fs.existsSync(path.join(LD, "hinh", f)) && t3.includes("hinh/" + f), "tang3.html dùng hình " + f);
}

console.log(`\nKết quả: ${soDat} đạt, ${soLoi} sai.`);
process.exit(soLoi ? 1 : 0);
