// Thử migration 20261219300001 (Luyện nghe câu 5–6, G8: sanSang, soDuHaiLuot, chac, tuiTu, ln_cau.tra, ln_tu_sua 4 tham số)
// trên PGlite. Nạp mọi migration TRƯỚC tệp mới, nộp một bài như kho thật hôm nay (chưa có cột tra), rồi mới nạp tệp mới.
// Chạy: node thu_nghe_san_sang.mjs <thư mục cong-tramtuduy>
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
import { SQL_NGHE, soNghe } from "../ho-so/tinh-nghe.mjs";
const REPO = process.argv[2];
const MOI = "20261219300001_ln_san_sang_tui_tu.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)?.slice(0, 600)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
const khach = () => db.exec(`set role anon; select set_config('request.jwt.claims','{}',false);`);
const goc = () => db.exec("reset role;");
const goi = async (sql, p) => { try { return { kq: (await q(sql, p))[0]?.r }; } catch (e) { return { loi: e.message }; } };

await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
const ds = fs.readdirSync(mig).sort();
if (!ds.includes(MOI)) { console.log("Thiếu", MOI); process.exit(1); }
for (const f of ds.filter((f) => f < MOI)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
// Kho thật chỉ còn ln_nop 6 tham số (thu.mjs, kiểm 12/12).
await db.exec(`drop function if exists public.ln_nop(text, text, jsonb, int)`);
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));

const DT = { loai: "dien", diem: 1, nhom: "Tiếng Anh", chuDe: "TA21", kyNang: "KN09", bloom: "Hiểu", toiDaTu: 4 };
const TN = { loai: "chon", diem: 1, nhom: "Tiếng Anh", chuDe: "TA22", kyNang: "KN03", bloom: "Hiểu" };
const chep = (n) => Array.from({ length: n }, (_, i) => "word" + i).join(" ");
const baiA = { tieuDe: "Bài A", tuan: 1, banChepLoi: chep(60),
  cau: { dt1: { ...DT, dapAn: ["two bottles of water", "2 bottles of water"], kyNangNghe: "nghe số lượng", doan: [3, 8] },
         dt2: { ...DT, dapAn: ["at half past three", "at 3.30"], kyNangNghe: "nghe giờ", doan: [8, 12] },
         tn1: { ...TN, dung: 2, kyNangNghe: "hiểu ý chính" } } };
const baiB = { tieuDe: "Bài B", tuan: 1, banChepLoi: chep(100),
  cau: { dt1: { ...DT, dapAn: ["a red kite"], kyNangNghe: "nghe màu", doan: [1, 4] },
         dt2: { ...DT, dapAn: ["Two Bottles of Water"], kyNangNghe: "nghe số lượng", doan: [5, 9] } } };
const baiC = { tieuDe: "Bài C", tuan: 1, banChepLoi: chep(80), cau: { dt1: { ...DT, dapAn: ["the library"], kyNangNghe: "nơi chốn", doan: [0, 3] } } };
for (const [m, d] of [["bai-a", baiA], ["bai-b", baiB], ["bai-c", baiC]]) await q(`insert into public.dap_an_nghe (ma_bai, noi_dung) values ($1,$2)`, [m, d]);
const hs = (await q(`select id from public.hoc_sinh where ma_hs='MAU-02'`))[0].id;
const MA = "thu0an0000000000000000000001";
await q(`insert into public.ma_thi (hoc_sinh_id, ma) values ($1, $2)`, [hs, MA]);
const nop = (bai, tl, lanNghe, ct) => goi(`select public.ln_nop($1,$2,$3,$4,$5,$6) r`, [MA, bai, tl, lanNghe, 10, ct]);

console.log("1. Kho như hôm nay: nộp bài C khi chưa có cột tra (đúng câu dt1)");
await khach();
let r = await nop("bai-c", { dt1: "The Library" }, 2, { cham: false, doDai: 30, cau: {} });
kiem(r.kq?.diem == 1, "bài C trước migration: 1 trên 1", r);
await goc();

console.log("2. Nạp migration mới");
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
await db.exec(`grant select, insert, update, delete on all tables in schema public to anon, authenticated;`);
const cot = (await q(`select column_name c from information_schema.columns where table_name='ln_cau' and column_name in ('tra','tu_sua_chu') order by 1`)).map((x) => x.c);
kiem(cot.join() === "tra,tu_sua_chu", "ln_cau có cột tra và tu_sua_chu", cot);
const ban = (await q(`select p.oid::regprocedure::text s from pg_proc p where p.proname='ln_tu_sua'`)).map((x) => x.s);
kiem(ban.length === 1 && /ln_tu_sua\(text,text,text,text\)/.test(ban[0]), "ln_tu_sua chỉ còn một bản 4 tham số", ban);

console.log("3. Nộp bài A (nghe 2 lượt, không chậm, dài 30 giây → 120 từ/phút)");
await khach();
r = await nop("bai-a", { dt1: "  Two Bottles of water ", dt2: "at 3.13", tn1: 2 }, 2,
  { cham: false, doDai: 30, cau: { dt1: { chac: "chac" }, dt2: { chac: "chac" }, tn1: { chac: "hoi" } } });
kiem(r.kq?.diem == 2, "bài A lần 1: 2 trên 3", r);
await goc();
let cau = await q(`select q.ma_cau, q.tra from public.ln_cau q join public.bai_lam b on b.id=q.bai_lam_id where b.ma_bai='bai-a' order by 1`);
kiem(cau.find((c) => c.ma_cau === "dt1")?.tra === "Two Bottles of water" && cau.find((c) => c.ma_cau === "dt2")?.tra === "at 3.13"
  && cau.find((c) => c.ma_cau === "tn1")?.tra === null, "ln_cau.tra ghi chữ câu điền (đã cắt khoảng trắng), câu chọn để trống", cau);

console.log("4. ln_tu_sua gọi 3 tham số (trang cũ) và 4 tham số (p_viet), kể cả gọi theo tên như PostgREST");
await khach();
r = await goi(`select public.ln_tu_sua($1,$2,$3) r`, [MA, "bai-a", "dt2"]);
kiem(r.kq === true, "gọi 3 tham số: ghi được chỗ tự sửa", r);
r = await goi(`select public.ln_tu_sua(p_ma => $1, p_bai => $2, p_cau => $3, p_viet => $4) r`, [MA, "bai-a", "dt2", "  at 3.30 "]);
kiem(r.kq === true, "gọi 4 tham số theo tên: ghi được chữ tự sửa", r);
r = await goi(`select public.ln_tu_sua(p_ma => $1, p_bai => $2, p_cau => $3) r`, [MA, "bai-a", "dt1"]);
kiem(r.kq === false, "câu đã đúng thì không tính tự sửa", r);
r = await goi(`select public.ln_tu_sua($1,$2,$3,$4) r`, [MA, "bai-a", "dt2", "x".repeat(500)]);
await goc();
cau = await q(`select q.tu_sua_chu, q.tu_sua_luc from public.ln_cau q join public.bai_lam b on b.id=q.bai_lam_id where b.ma_bai='bai-a' and q.ma_cau='dt2'`);
kiem(r.kq === true && cau[0]?.tu_sua_chu?.length === 200 && cau[0]?.tu_sua_luc, "chữ tự sửa quá dài bị cắt còn 200 ký tự, không lỗi", cau);
await khach(); await goi(`select public.ln_tu_sua($1,$2,$3,$4) r`, [MA, "bai-a", "dt2", "at 3.30"]); await goc();
r = await goi(`select public.ln_tu_sua($1,$2,$3,$4) r`, ["sai-ma", "bai-a", "dt2", "x"]);
kiem(/Đường dẫn chưa đúng/.test(r.loi || ""), "mã sai bị chặn", r);

console.log("5. Bài B: nghe 3 lượt (không vào Sẵn sàng); làm lại bài A (lần 2); bài A lần 2 chữ hoa khác");
await khach();
r = await nop("bai-b", { dt1: "a red kite", dt2: "two bottles of water" }, 3, { cham: false, doDai: 50, cau: { dt1: { chac: "chac" } } });
kiem(r.kq?.diem == 2, "bài B: 2 trên 2", r);
r = await nop("bai-a", { dt1: "TWO BOTTLES OF WATER", dt2: "at half past three", tn1: 1 }, 1, { cham: true, doDai: 30, cau: { dt1: { chac: "chac" } } });
kiem(r.kq?.lan === 2, "bài A lần 2", r);
r = await goi(`select public.ln_doi_tai($1) r`, [MA]);
await goc();
const k = r.kq || {};

console.log("6. Khối nghe chung");
const cu = ["tuanNay", "viec", "truot", "tuSua", "soBai", "tuan", "lichSu", "bai"];
kiem(cu.every((x) => x in k), "giữ đủ khoá cũ", Object.keys(k));
// Sẵn sàng tuần này: lần đầu, ≤2 lượt, không chậm, câu điền: bài A lần 1 (dt1 đúng, dt2 sai) + bài C (đúng). Bài B 3 lượt: loại.
// Tốc độ: bài A 60 từ / 30 giây = 120, bài C 80 từ / 30 giây = 160; trung bình 140.
kiem(k.sanSang?.dung === 2 && k.sanSang?.tong === 3 && k.sanSang?.tuMoiPhut === 140, "sanSang tuần này: 2 trên 3, 140 từ mỗi phút", k.sanSang);
kiem(k.lichSu?.at(-1)?.sanSang?.tong === 3 && k.lichSu?.at(-1)?.tuan === k.tuanNay, "lichSu tuần này có sanSang", k.lichSu?.at(-1));
// Đủ hai lượt: C (2), A lần 1 (2), B (3) = 3; A lần 2 (1 lượt) không tính.
kiem(k.soDuHaiLuot === 3, "soDuHaiLuot = 3", k.soDuHaiLuot);
// Chắc ở lần đầu: A dt1 (đúng), A dt2 (sai), B dt1 (đúng); A lần 2 dt1 không tính.
kiem(k.chac?.tong === 3 && k.chac?.dung === 2, "chac: 3 câu, đúng 2", k.chac);
const tui = k.tuiTu || [];
const tim = (s) => tui.filter((x) => x.cum.toLowerCase() === s.toLowerCase());
kiem(tim("two bottles of water").length === 1, "Túi từ bỏ trùng không phân biệt hoa thường", tui.map((x) => x.cum));
kiem(tim("two bottles of water")[0]?.cum === "two bottles of water" && tim("two bottles of water")[0]?.bai === "bai-a",
  "cụm lấy cách viết của đáp án, giữ lần gần nhất (bài A lần 2)", tim("two bottles of water"));
kiem(tim("the library")[0]?.cum === "the library" && JSON.stringify(tim("the library")[0]?.doan) === "[0,3]",
  "bài nộp trước migration (chưa có tra): lấy cách viết đầu của đáp án, kèm đoạn bản ghi", tim("the library"));
kiem(tim("at 3.30").length === 1 || tim("at half past three").length === 1, "cụm tự sửa / làm lại đúng có trong Túi từ", tui.map((x) => x.cum));
kiem(tim("at 3.13").length === 0 && !tui.some((x) => /^x+$/.test(x.cum)), "chữ sai không vào Túi từ", tui.map((x) => x.cum));
kiem(tui.every((x) => x.cum && x.bai && x.luc && "doan" in x), "mỗi mục đủ cum, bai, doan, luc", tui[0]);
kiem(tui.every((x, i) => i === 0 || x.luc <= tui[i - 1].luc), "Túi từ xếp mới nhất trước", tui.map((x) => x.luc));

console.log("7. Túi từ chỉ 60 cụm mới nhất");
await q(`insert into public.dap_an_nghe (ma_bai, noi_dung) values ('bai-nhieu', $1)`,
  [{ tieuDe: "Nhiều", tuan: 1, banChepLoi: "x", cau: Object.fromEntries(Array.from({ length: 70 }, (_, i) => ["d" + i, { ...DT, dapAn: ["cum " + i] }])) }]);
await db.exec(`do $$ declare b uuid; begin
  insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da, tao_luc)
  values ('${hs}', 'nghe', 'bai-nhieu', 'Nhiều (lần 1)', current_date, 1, 2, 70, 70, now() - interval '1 day') returning id into b;
  insert into public.ln_lam (bai_lam_id, lan, lan_nghe, cham) values (b, 1, 5, false);
  insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, dung, diem, diem_toi_da) select b, 'd' || i, 'Tiếng Anh', true, 1, 1 from generate_series(0, 69) i;
  insert into public.ln_cau (bai_lam_id, ma_cau, viec, tra) select b, 'd' || i, 'NG2', 'cum ' || i from generate_series(0, 69) i;
end $$;`);
await khach(); r = await goi(`select public.ln_doi_tai($1) r`, [MA]); await goc();
const tui2 = r.kq?.tuiTu || [];
kiem(tui2.length === 60, "đúng 60 cụm", tui2.length);
kiem(tim.call(null, "two bottles of water") && tui2.some((x) => x.cum === "two bottles of water") && tui2.some((x) => x.cum === "the library"),
  "cụm mới hơn (hôm nay) vẫn có, cụm cũ (hôm qua) bị đẩy ra trước", tui2.slice(0, 6).map((x) => x.cum));
kiem(r.kq?.sanSang?.tong === 3, "bài nghe 5 lượt không vào Sẵn sàng", r.kq?.sanSang);

console.log("8. Hai cửa đọc cùng một khối; quyền");
await db.exec(`delete from public.nhan_su; insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true);`);
await db.exec(`set request.jwt.claims = '{"email":"trang@thu"}'; set role authenticated;`);
const h = await goi(`select public.ln_ho_so_hs($1) r`, [hs]);
await goc();
kiem(h.kq && JSON.stringify(h.kq.sanSang) === JSON.stringify(r.kq.sanSang) && h.kq.tuiTu.length === 60 && h.kq.soDuHaiLuot === r.kq.soDuHaiLuot,
  "ln_ho_so_hs trả cùng sanSang, tuiTu, soDuHaiLuot", h);
await khach();
for (const f of ["noi_bo.ln_san_sang($1::uuid, 1)", "noi_bo.ln_tui_tu($1::uuid)"]) {
  const x = await goi(`select ${f} r`, [hs]);
  kiem(/permission denied/.test(x.loi || ""), "khách không gọi thẳng " + f.split("(")[0], x);
}
await goc();

console.log("8b. ln_bac đếm câu chọn bấm Chắc mà sai (không có kiểu lỗi)");
// Bạn Bình: 3 bài khó (100 giây), nghe 2 lượt, không chậm; 12 câu chọn NG3, đều bấm Chắc; 10 đúng, 2 sai (16,7% > 15%) → bậc 3, không phải 4.
const hsB = (await q(`select id from public.hoc_sinh where ma_hs='MAU-03'`))[0].id;
await db.exec(`do $$ declare b uuid; i int; j int; begin
  for i in 1..3 loop
    insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ten_bai, ngay, tuan, do_tin_cay, diem, diem_toi_da)
    values ('${hsB}', 'nghe', 'bai-b' || i, 'B' || i, current_date, 1, 2, 4, 4) returning id into b;
    insert into public.ln_lam (bai_lam_id, lan, lan_nghe, cham, do_dai_giay) values (b, 1, 2, false, 100);
    for j in 1..4 loop
      insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, dung, diem, diem_toi_da, chac)
      values (b, 'tn' || j, 'Tiếng Anh', not (i = 1 and j <= 2), 1, 1, 'chac');
      insert into public.ln_cau (bai_lam_id, ma_cau, viec) values (b, 'tn' || j, 'NG3');
    end loop;
  end loop;
end $$;`);
const bacB = (await q(`select noi_bo.ln_khoi_nghe($1::uuid) r`, [hsB]))[0].r.viec.NG3;
kiem(bacB?.bac === 3 && bacB?.dung === 10 && bacB?.tong === 12, "NG3: 10 trên 12, Chắc mà sai 2 trên 12 → bậc 3", bacB);

console.log("9. Công cụ đối chiếu (tinh-nghe.mjs) tính lại từ bảng gốc khớp hàm mới");
const gocN = (await q(`select ${SQL_NGHE("$1::uuid")} g`, [hs]))[0].g;
await khach();
const webN = (await goi(`select public.ln_doi_tai($1) r`, [MA])).kq, vaoN = (await goi(`select public.ln_vao($1) r`, [MA])).kq;
await goc();
let lechN = soNghe(webN, gocN, vaoN);
kiem(lechN.length === 0, "khớp 0 chỗ lệch", lechN);
const hong = JSON.parse(JSON.stringify(webN));
hong.sanSang.dung += 1; hong.soDuHaiLuot += 1; hong.chac.tong += 1; hong.tuiTu[0].cum = "khác hẳn"; hong.lichSu.at(-1).sanSang.tong = 0;
delete vaoN.daLam["bai-b"];
lechN = soNghe(hong, gocN, vaoN).map((x) => x.cho);
kiem(lechN.length === 6, "bắt được 6 chỗ cố ý làm lệch (sanSang, lichSu, soDuHaiLuot, chac, tuiTu, daLam)", lechN);

console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
