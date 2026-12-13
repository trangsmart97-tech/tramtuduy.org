// Thử migration 20261219000003 (Kỹ năng viết giữ điểm đã chấm theo cách cũ) trên PGlite. Chạy: node thu_kv_giu_diem_cu.mjs <thư mục cong-tramtuduy>
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = process.argv[2];
const MOI = "20261219000003_kv_giu_diem_cu.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort().filter((f) => f <= MOI)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));
await db.exec("grant select, update on public.bai_lam to authenticated; grant select on public.cham_tay to authenticated;");

// Đề đầu vào hai phần; câu 21 là đoạn văn kể tiếp, thang 12. Bạn CŨ: cô đã chấm 9 điểm ở Luyện đề. Bạn MỚI: chưa chấm.
await db.exec(`delete from public.nhan_su;
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true),('ngoc@thu','Cô Ngọc','giao_vu',false);`);
const DE = "dau-vao-thu";
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,'Đề đầu vào thử','dau_vao','2026-12-09','2026-12-10','{"phan":[{"phut":30},{"phut":40}]}')`, [DE]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [DE, { cau: { c21: { loai: "tuluan", diem: 12, nhom: "Tiếng Việt", chuDe: "TV23" } } }]);
const lam = async (ma, cu) => {
  const hs = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ($1,$1,$1,'lop5') returning id`, [ma]))[0].id;
  await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ($1,$2)`, [`bame-${ma.toLowerCase()}@thu`, hs]);
  const bai = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ngay, do_tin_cay, diem, diem_toi_da) values ($1,'dau_vao',$2,'2026-12-09',1,0,12) returning id`, [hs, DE]))[0].id;
  await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, diem_toi_da) values ($1,'c21','Tiếng Việt','TV23',12)`, [bai]);
  await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bai_lam_id, tra_loi, nop) values ($1,$2,$3,'{"c21":"Bỗng tớ thấy chân nhột nhột."}', now())`, [hs, DE, bai]);
  await q(cu ? `insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da, nhan_xet) values ($1,'c21','Cả câu',9,12,'Con kể tiếp có lời thoại.')`
             : `insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem_toi_da) values ($1,'c21','Cả câu (chưa chấm)',12)`, [bai]);
  return bai;
};
const CU = await lam("THU-CU", true), MOI_ = await lam("THU-MOI", false);
const la = async (email) => { await db.exec(`reset role; set request.jwt.claims = '${JSON.stringify({ email })}'; set role authenticated;`); };
const goi = async (sql, p) => { try { return { kq: (await q(sql, p))[0] }; } catch (e) { return { loi: e.message }; } };
const MUC = { V1: 2, V2: 2, V3: 2, V4: 1, V5: 1, V6: 2, V7: 2, V8: 2, V9: 1, V10: 2, V11: 0, V12: 1 };
const ghi = (bai) => goi(`select public.kv_co_ghi($1,'cham','c21','ke_tiep',$2) x`, [bai, MUC]);
const cham = async (bai) => { await db.exec("reset role"); return q(`select tieu_chi, diem::float d, nhan_xet from public.cham_tay where bai_lam_id=$1 order by tieu_chi`, [bai]); };
const diemBai = async (bai) => { await db.exec("reset role"); return +(await q(`select diem::float d from public.bai_lam where id=$1`, [bai]))[0].d; };
const ok = (ct) => ct.length === 1 && ct[0].tieu_chi === "Cả câu" && ct[0].d === 9 && ct[0].nhan_xet === "Con kể tiếp có lời thoại.";

console.log("1. Màn chấm biết bài nào đã có điểm cũ");
await la("ngoc@thu");
kiem(!(await ghi(CU)).loi && !(await ghi(MOI_)).loi, "cô Ngọc ghi mức cho cả hai bài", null);
const ds = (await goi(`select public.kv_co_bai($1) x`, [DE])).kq?.x?.bai ?? [];
kiem(ds.find((b) => b.maHs === "THU-CU")?.diemCu === true && ds.find((b) => b.maHs === "THU-MOI")?.diemCu === false, "kv_co_bai: diemCu đúng từng bài", ds.map((b) => [b.maHs, b.diemCu]));
kiem(ok(await cham(CU)) && (await diemBai(CU)) === 9, "chưa duyệt: điểm cũ 9 giữ nguyên", await cham(CU));

console.log("2. Duyệt: bài cũ giữ điểm, bài mới vào năm phần");
await la("trang@thu");
kiem((await goi(`select public.kv_co_duyet($1) x`, [[CU, MOI_]])).kq?.x?.so === 2, "cô Trang duyệt 2 bài", null);
kiem(ok(await cham(CU)) && (await diemBai(CU)) === 9, "bài cũ: cham_tay và bai_lam.diem giữ 9", await cham(CU));
const ctMoi = await cham(MOI_);
kiem(ctMoi.length === 5 && Math.abs((await diemBai(MOI_)) - 8) < 0.01, "bài mới: năm phần, 8 trên 12", ctMoi);
await la("bame-thu-cu@thu");
kiem((await q(`select count(*)::int n from public.viet_muc`))[0].n === 12, "ba mẹ bài cũ thấy 12 mức kỹ năng sau duyệt", null);

console.log("3. Bỏ duyệt và đổi mức: bài cũ vẫn giữ điểm");
await la("trang@thu"); await goi(`select public.kv_co_duyet($1, false) x`, [[CU, MOI_]]);
kiem(ok(await cham(CU)) && (await diemBai(CU)) === 9, "bỏ duyệt: bài cũ giữ 9", await cham(CU));
const ctMoi2 = await cham(MOI_);
kiem(ctMoi2.length === 1 && ctMoi2[0].tieu_chi === "Cả câu (chưa chấm)" && ctMoi2[0].d === null, "bỏ duyệt: bài mới về chưa chấm", ctMoi2);
await la("trang@thu"); await goi(`select public.kv_co_duyet($1) x`, [[CU]]);
await la("ngoc@thu"); await goi(`select public.kv_co_ghi($1,'cham','c21','ke_tiep',$2) x`, [CU, { ...MUC, V11: 2 }]);
kiem(ok(await cham(CU)) && (await diemBai(CU)) === 9, "đổi mức sau duyệt: bài cũ vẫn giữ 9", await cham(CU));
await db.exec("reset role");
kiem((await q(`select duyet_luc from public.bai_lam where id=$1`, [CU]))[0].duyet_luc === null, "đổi mức sau duyệt: bài cũ chờ duyệt lại", null);

console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
