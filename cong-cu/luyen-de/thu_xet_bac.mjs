// Thử migration 20261218120002 (bậc chỉ từ bài học thật) trên PGlite. Chạy: node thu_xet_bac.mjs <thư mục cong-tramtuduy>
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = process.argv[2];
const MOI = "20261218120002_xet_bac_chi_bai_hoc.sql";
const db = new PGlite({ extensions: { pgcrypto } });
let loi = 0, dat = 0;
const kiem = (dk, ten, chi) => { if (dk) { dat++; console.log("  ĐẠT:", ten); } else { loi++; console.log("  SAI:", ten, JSON.stringify(chi)); } };
const q = async (s, p) => (await db.query(s, p)).rows;
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;`);
await db.exec(`grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated; grant usage on schema public to anon, authenticated;`);
const mig = path.join(REPO, "supabase/migrations");
const tat = fs.readdirSync(mig).sort();
for (const f of tat.filter(f => f < MOI)) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
for (const f of ["01_danh_muc.sql", "02_hoc_sinh_mau.sql"]) await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed", f), "utf8"));

const HS = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop, dich_diem, la_mau)
  values ('THU-XB','Bạn thử','Thử','lop5',90,false) returning id`))[0].id;
const bai = async (loai, ngay, tao, caus) => {
  const id = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ngay, do_tin_cay, tao_luc) values ($1,$2,$3,$4,1,$5) returning id`,
    [HS, loai, loai + "-" + Math.random().toString(36).slice(2, 7), ngay, tao]))[0].id;
  for (const [ma, cd, bloom, dung] of caus)
    await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, bloom, dung) values ($1,$2,'Toán',$3,$4,$5)`, [id, ma, cd, bloom, dung]);
  return id;
};
const bac = async () => Object.fromEntries((await q(`select ma_chu_de, bac, nho_luc from public.ld_bac_chu_de where hoc_sinh_id=$1`, [HS]))
  .map(r => [r.ma_chu_de, { bac: r.bac, nho: r.nho_luc.toISOString().slice(0, 10) }]));

console.log("1. Trước migration (hàm cũ): Đề đầu vào gắn bậc Nhớ");
const dv = await bai("dau_vao", "2026-12-09", "2026-12-09T03:00:00Z", [["c1", "TO01", "Vận dụng", true], ["c2", "TO02", "Nhớ", true]]);
await q(`select noi_bo.ld_xet_bac($1)`, [dv]);
const t3cu = await bai("tang3", "2026-12-10", "2026-12-10T05:00:00Z", [["c1", "TO01", "Nhớ", true], ["c2", "TO03", "Nhớ", false]]);
await q(`select noi_bo.ld_xet_bac($1)`, [t3cu]);
await q(`update public.ld_bac_chu_de set nho_luc = $$2026-12-09T03:00:00Z$$`);
let b = await bac();
kiem(Object.keys(b).length === 3 && b.TO02?.bac === 1, "hàm cũ: 3 dòng, TO02 bậc Nhớ từ Đề đầu vào", b);
const truoc = (await q(`select count(*)::int n from public.ld_bac_chu_de`))[0].n;

console.log("2. Áp migration");
await db.exec(fs.readFileSync(path.join(mig, MOI), "utf8"));
b = await bac();
const sau = (await q(`select count(*)::int n from public.ld_bac_chu_de`))[0].n;
console.log("   số dòng trước/sau:", truoc, "→", sau);
kiem(!b.TO02, "TO02 (chỉ có trong Đề đầu vào) bị xoá", b);
kiem(b.TO01 && b.TO03, "TO01, TO03 (có trong Tầng 3) được giữ", b);
kiem(b.TO01?.nho === "2026-12-10", "ngày Nhớ TO01 đưa về ngày Tầng 3 (10/12), không còn 09/12", b.TO01);
const conGia = (await q(`select count(*)::int n from public.ld_bac_chu_de d where not exists (select 1 from public.bai_lam x
  join public.cau_tra_loi c on c.bai_lam_id = x.id where x.hoc_sinh_id = d.hoc_sinh_id and c.ma_chu_de = d.ma_chu_de
  and x.loai in ('tang3','moc','thuc_chien'))`))[0].n;
kiem(conGia === 0, "câu đếm sau: không còn dòng bậc nào ngoài bài học thật", conGia);

console.log("3. Hàm mới: Đề đầu vào, đề thử không gắn bậc");
for (const loai of ["dau_vao", "de"]) {
  const x = await bai(loai, "2026-12-11", "2026-12-11T03:00:00Z", [["c1", "TO04", "Vận dụng", true]]);
  await q(`select noi_bo.ld_xet_bac($1)`, [x]);
}
kiem(!(await bac()).TO04, "TO04 từ dau_vao và de: không có dòng bậc", await bac());

console.log("4. Tầng 3 tuần 1 (14/12): câu Vận dụng đúng không nhảy lên Vận dụng ngay lần đầu");
await db.exec(`delete from public.ld_bac_chu_de`);
await q(`insert into public.ld_bac_chu_de (hoc_sinh_id, ma_chu_de, bac, nho_luc) values ($1,'TO05',1,'2026-12-14T02:00:00Z')`, [HS]);
const t3 = await bai("tang3", "2026-12-14", "2026-12-14T11:00:00Z", [["c1", "TO05", "Vận dụng", true], ["c2", "TO05", "Hiểu", true]]);
await q(`select noi_bo.ld_xet_bac($1)`, [t3]);
kiem((await bac()).TO05?.bac === 2, "TO05 lên Hiểu (2), không lên Vận dụng (3)", await bac());

console.log("5. Câu tự luận chưa chấm không tính là sai (#7)");
const t3b = await bai("tang3", "2026-12-14", "2026-12-14T11:00:00Z", [["c1", "TO06", "Hiểu", true], ["c2", "TO06", "Hiểu", null], ["c3", "TO06", "Hiểu", null]]);
await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da) values ($1,'c2','Cả câu',null,1),($1,'c3','Cả câu',null,1)`, [t3b]);
await q(`select noi_bo.ld_xet_bac($1)`, [t3b]);
kiem((await bac()).TO06?.bac === 2, "1 câu đúng, 2 câu chờ chấm: quá nửa tính trên câu đã chấm → Hiểu", await bac());

console.log("6. Cô chấm xong câu cuối thì xét bậc lại");
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('t3-thu','Thử','tang3','2026-12-14','2026-12-21','{}')`);
const t3c = await bai("tang3", "2026-12-14", "2026-12-14T11:00:00Z", [["c1", "TO07", "Hiểu", false], ["c2", "TO07", "Hiểu", null]]);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bai_lam_id) values ($1,'t3-thu',$2)`, [HS, t3c]);
const ct = (await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da) values ($1,'c2','Cả câu',null,1) returning id`, [t3c]))[0].id;
await q(`update public.cau_tra_loi set diem_toi_da = 1 where bai_lam_id = $1 and ma_cau = 'c2'`, [t3c]);
await q(`select noi_bo.ld_xet_bac($1)`, [t3c]);
kiem((await bac()).TO07?.bac === 1, "trước khi chấm: 0 đúng trên 1 câu đã chấm → Nhớ", await bac());
await q(`update public.cham_tay set diem = 1 where id = $1`, [ct]);
kiem((await bac()).TO07?.bac === 1, "chấm đủ điểm: 1 trên 2 câu, chưa quá nửa → vẫn Nhớ", await bac());
const t3d = await bai("tang3", "2026-12-14", "2026-12-14T11:00:00Z", [["c1", "TO08", "Hiểu", true], ["c2", "TO08", "Hiểu", null], ["c3", "TO08", "Hiểu", false]]);
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('t3-thu2','Thử','tang3','2026-12-14','2026-12-21','{}')`);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bai_lam_id) values ($1,'t3-thu2',$2)`, [HS, t3d]);
const ct2 = (await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem, diem_toi_da) values ($1,'c2','Cả câu',null,1) returning id`, [t3d]))[0].id;
await q(`update public.cau_tra_loi set diem_toi_da = 1 where bai_lam_id = $1 and ma_cau = 'c2'`, [t3d]);
await q(`select noi_bo.ld_xet_bac($1)`, [t3d]);
kiem((await bac()).TO08?.bac === 1, "TO08 trước khi chấm: 1 trên 2 câu → Nhớ", await bac());
await q(`update public.cham_tay set diem = 1 where id = $1`, [ct2]);
kiem((await bac()).TO08?.bac === 2, "TO08 cô chấm câu cuối đủ điểm: 2 trên 3 → tự lên Hiểu", await bac());

console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
