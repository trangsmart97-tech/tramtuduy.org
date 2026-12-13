// Thử migration 20261219000001 (Sổ kỹ năng viết, QĐ-095) trên PGlite. Chạy: node thu_ky_nang_viet.mjs <thư mục cong-tramtuduy>
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path";
const REPO = process.argv[2];
const MOI = "20261219000001_ky_nang_viet.sql";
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

// Bốn cô, một bạn thử, một gia đình khác, đề bài viết tuần 3 (thang 4 như đề đang có trên kho)
await db.exec(`delete from public.nhan_su;
insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('trang@thu','Cô Trang','giang_day',true),('ngoc@thu','Cô Ngọc','giao_vu',false),
 ('nguyen@thu','Cô Nguyên','cham_bai',false),('yori@thu','Cô Yori','coach',false);`);
const HS = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-KV','Bạn thử viết','Thử','lop5') returning id`))[0].id;
const HS2 = (await q(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-KV2','Bạn khác','Khác','lop5') returning id`))[0].id;
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame2@thu',$1)`, [HS2]);
await q(`insert into public.gia_dinh (email, hoc_sinh_id) values ('bame@thu',$1)`, [HS]);
const DE = "bai-viet-tuan-3-tieng-viet-2";
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ($1,'Tiếng Việt tuần 3, phiếu 2: Bài viết ở nhà','bai_viet','2026-12-31T12:30:00Z','2027-07-31T16:59:00Z','{"phan":[]}')`, [DE]);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [DE, { cau: { v1: { loai: "tuluan", diem: 4, nhom: "Tiếng Việt", chuDe: "TV23" } } }]);
await q(`insert into public.de_thi (ma, tieu_de, loai, mo, dong, noi_dung) values ('tang3-thu','Tầng 3 thử','tang3','2026-12-14','2027-07-31','{"phan":[]}')`);
await q(`insert into public.dap_an_de (ma_de, noi_dung) values ('tang3-thu', $1)`, [{ cau: { t1: { loai: "tuluan", diem: 2, chuDe: "TV02" } } }]);
const BAI = (await q(`insert into public.bai_lam (hoc_sinh_id, loai, ma_bai, ngay, do_tin_cay, diem, diem_toi_da) values ($1,'bai_viet',$2,'2026-12-31',1,0,4) returning id`, [HS, DE]))[0].id;
await q(`insert into public.cau_tra_loi (bai_lam_id, ma_cau, nhom_mon, ma_chu_de, diem_toi_da) values ($1,'v1','Tiếng Việt','TV23',4)`, [BAI]);
await q(`insert into public.luot_thi (hoc_sinh_id, ma_de, bai_lam_id, tra_loi, nop) values ($1,$2,$3,'{"v1":"Em rất tán thành việc nói lời cảm ơn."}', now())`, [HS, DE, BAI]);
await q(`insert into public.cham_tay (bai_lam_id, ma_cau, tieu_chi, diem_toi_da) values ($1,'v1','Cả câu (chưa chấm)',4)`, [BAI]);

// Kho thật cấp sẵn quyền bảng cho authenticated (RLS mới là hàng rào); PGlite thì cấp tay cho giống.
await db.exec("grant select, update on public.bai_lam to authenticated; grant select on public.cham_tay to authenticated;");
const la = async (email) => { await db.exec(`reset role; set request.jwt.claims = '${JSON.stringify({ email })}'; set role authenticated;`); };
const goi = async (sql, p) => { try { return { kq: (await q(sql, p))[0] }; } catch (e) { return { loi: e.message }; } };
const MUC = { V1: 2, V2: 2, V3: 2, V4: 1, V5: 1, V6: 2, V7: 2, V8: 2, V9: 1, V10: 2, V11: 0, V12: 1 };
const ghi = (lan, muc, them = {}) => goi(`select public.kv_co_ghi($1,$2,'v1',$3,$4,$5,$6,$7,$8,$9,null,$10,$11) x`,
  [BAI, lan, them.kieu ?? "y_kien", muc, them.lacDe ?? false, true, false, "bạn nêu ý kiến rõ ngay câu đầu.", "mỗi dẫn chứng thêm một kết quả thấy được.", "V3", "V5"]);
// Trước duyệt (và sau bỏ duyệt): câu viết ở dạng chưa chấm, ba mẹ không thấy điểm hay nhận xét ở đâu cả.
const truocDuyet = async (nhan) => {
  await db.exec("reset role");
  const ct = await q(`select tieu_chi, diem, nhan_xet from public.cham_tay where bai_lam_id=$1 and ma_cau='v1'`, [BAI]);
  const bl = (await q(`select diem::float d from public.bai_lam where id=$1`, [BAI]))[0];
  const pv = (await q(`select noi_bo.ld_goi_ket_qua($1)->'phanViet' x`, [BAI]))[0].x;
  await la("bame@thu");
  const ph = (await q(`select count(*)::int n from public.cham_tay where ma_cau='v1' and (diem is not null or nhan_xet is not null)`))[0].n;
  await db.exec("reset role");
  kiem(ct.length === 1 && ct[0].tieu_chi === "Cả câu (chưa chấm)" && ct[0].diem === null && ct[0].nhan_xet === null, `${nhan}: câu viết ở dạng chưa chấm (một dòng, điểm trống)`, ct);
  kiem(bl.d === 0, `${nhan}: bai_lam.diem chưa cộng điểm viết`, bl);
  kiem(pv?.length === 1 && pv[0].daCham === false && pv[0].diem == null && pv[0].nhanXet == null, `${nhan}: phanViet (ld_moc, ld_dau_vao) không có điểm, nhận xét`, pv);
  kiem(ph === 0, `${nhan}: ba mẹ đọc cham_tay câu viết: 0 dòng có điểm hay nhận xét`, ph);
};
// Sau duyệt: năm phần đúng như barem.
const sauDuyet = async (diem, nhan) => {
  const ct = await diemCham();
  const tong = +ct.reduce((s, r) => s + r.d, 0).toFixed(2);
  kiem(ct.length === 5 && !ct.some((r) => r.tieu_chi.startsWith("Cả câu")), `${nhan}: năm dòng điểm thay dòng 'Cả câu (chưa chấm)'`, ct);
  kiem(tong === diem, `${nhan}: năm phần cộng ${diem}`, { tong, ct });
  kiem(+ct.reduce((s, r) => s + r.t, 0).toFixed(2) === 4, `${nhan}: tổng điểm tối đa năm phần = 4`, ct);
  const bl = (await q(`select diem::float d from public.bai_lam where id=$1`, [BAI]))[0];
  kiem(Math.abs(bl.d - diem) < 0.01, `${nhan}: bai_lam.diem tự cộng theo cham_tay`, bl);
  return ct;
};
const diemCham = async () => { await db.exec("reset role"); return q(`select tieu_chi, diem::float d, diem_toi_da::float t from public.cham_tay where bai_lam_id=$1 order by tieu_chi`, [BAI]); };

console.log("1. Danh mục");
await la("");
await db.exec("reset role; set role anon;");
const dm = await goi(`select count(*)::int n from public.viet_ky_nang`);
kiem(dm.kq?.n === 15, "khách đọc được danh mục: 15 dòng (12 kỹ năng, V3–V5 hai kiểu)", dm);

console.log("2. Cô Ngọc chấm lần 1 (đề thang 4)");
await la("ngoc@thu");
const g1 = await ghi("cham", MUC);
kiem(!g1.loi, "cô Ngọc ghi được", g1);
kiem(g1.kq?.x?.diem == 2.67 && g1.kq?.x?.diemToiDa == 4 && g1.kq?.x?.duyet === false, "màn chấm nhận điểm tự cộng 8 trên 12 = 2,67 trên 4", g1);
let ct;
await truocDuyet("chấm xong, chưa duyệt");

console.log("3. Chặn ghi sai");
await la("yori@thu");
kiem(!!(await ghi("cham", MUC)).loi, "cô Yori (coach) không ghi được", null);
await la("ngoc@thu");
const thieu = { ...MUC }; delete thieu.V7;
kiem(/còn thiếu V7/.test((await ghi("cham", thieu)).loi ?? ""), "thiếu V7 thì báo rõ", null);
kiem(!!(await ghi("cham", { ...MUC, V2: 3 })).loi, "mức 3 bị từ chối", null);
kiem(!!(await goi(`select public.kv_co_ghi($1,'cham','t9','y_kien',$2) x`, [BAI, MUC])).loi, "câu không phải đoạn văn bị từ chối", null);
await db.exec("reset role");
const t3 = (await q(`select count(*)::int n from noi_bo.kv_cau_viet('tang3-thu')`))[0].n;
kiem(t3 === 0, "câu tự luận TV02 của Tầng 3 không tính là đoạn văn", t3);

console.log("4. Cô Trang duyệt; chấm lại cùng mức giữ duyệt, đổi mức thì bỏ duyệt");
await la("ngoc@thu");
kiem(!!(await goi(`select public.kv_co_duyet($1) x`, [[BAI]])).loi, "cô Ngọc không duyệt được", null);
await la("trang@thu");
const d1 = await goi(`select public.kv_co_duyet($1) x`, [[BAI]]);
kiem(d1.kq?.x?.so === 1, "cô Trang duyệt 1 bài", d1);
await sauDuyet(2.67, "duyệt xong");
const nx = (await q(`select nhan_xet from public.cham_tay where bai_lam_id=$1 and tieu_chi='Đúng đề'`, [BAI]))[0];
kiem(/^Điều bạn làm tốt: .*Việc bạn làm tiếp:/.test(nx?.nhan_xet ?? ""), "nhận xét hai câu nằm ở dòng Đúng đề", nx);
await la("ngoc@thu"); await ghi("cham", MUC);
await db.exec("reset role");
kiem((await q(`select duyet_luc from public.bai_lam where id=$1`, [BAI]))[0].duyet_luc !== null, "ghi lại đúng mức cũ: vẫn đã duyệt", null);
kiem((await diemCham()).length === 5, "ghi lại đúng mức cũ: năm phần giữ nguyên", null);
await la("ngoc@thu"); await ghi("cham", { ...MUC, V11: 1 });
await db.exec("reset role");
kiem((await q(`select duyet_luc from public.bai_lam where id=$1`, [BAI]))[0].duyet_luc === null, "đổi V11: bỏ duyệt, chờ cô Trang duyệt lại", null);
await truocDuyet("đổi mức sau khi duyệt");

console.log("5. Cô Nguyên đọc lại, lệch 3 kỹ năng; chốt theo lần đọc lại");
await la("nguyen@thu");
const g2 = await ghi("doc_lai", { ...MUC, V11: 1, V4: 2, V5: 2, V12: 2 });
kiem(g2.kq?.x?.lech === 3, "báo lệch 3 kỹ năng", g2);
kiem(g2.kq?.x?.diem == 3.67, "điểm theo lần đọc lại: 11 trên 12 = 3,67 trên 4", g2);
kiem((await q(`select count(*)::int n from public.viet_muc where bai_lam_id=$1`, [BAI]))[0].n === 24, "giữ cả hai lần: 24 dòng mức", null);

console.log("6. Lạc đề: phần Nội dung về 0");
await la("nguyen@thu");
await ghi("doc_lai", { ...MUC, V11: 1, V4: 2, V5: 2, V12: 2 }, { lacDe: true });
await la("trang@thu"); await goi(`select public.kv_co_duyet($1) x`, [[BAI]]);
await db.exec("reset role");
ct = await diemCham();
kiem(ct.find((r) => r.tieu_chi === "Nội dung")?.d === 0, "duyệt bài lạc đề: Nội dung = 0", ct);
await la("trang@thu");
const bo = await goi(`select public.kv_co_duyet($1, false) x`, [[BAI]]);
kiem(bo.kq?.x?.so === 1, "cô Trang bỏ duyệt", bo);
await truocDuyet("bỏ duyệt");

console.log("7. Ai xem được mức");
await la("bame2@thu");
kiem((await q(`select count(*)::int n from public.viet_muc`))[0].n === 0, "ba mẹ bạn khác không thấy mức của bạn thử", null);
await la("yori@thu");
kiem((await q(`select count(*)::int n from public.viet_muc`))[0].n === 24, "các cô thấy", null);
await db.exec("reset role; set role anon;");
kiem(!!(await goi(`select count(*) from public.viet_muc`)).loi, "khách không đọc được bảng mức", null);

console.log("7b. Bài chưa duyệt: ba mẹ chưa thấy; cô chấm không tự duyệt được");
await la("bame@thu");
const chuaDuyet = async () => (await q(`select (select count(*) from public.viet_muc)::int m, (select count(*) from public.viet_bai)::int b`))[0];
let xem = await chuaDuyet();
kiem(xem.m === 0 && xem.b === 0, "ba mẹ của bạn thử chưa thấy mức, nhận xét khi bài chưa duyệt", xem);
await la("nguyen@thu");
const tuDuyet = await goi(`update public.bai_lam set duyet_luc = now(), duyet_boi = 'nguyen@thu' where id = $1 returning id`, [BAI]);
kiem(/Chỉ cô Trang duyệt/.test(tuDuyet.loi ?? ""), "cô Nguyên (cham_bai) không tự đặt cờ duyệt được", tuDuyet);
const tuGhi = await goi(`update public.bai_lam set duyet_boi = 'nguyen@thu' where id = $1 returning id`, [BAI]);
kiem(/Chỉ cô Trang duyệt/.test(tuGhi.loi ?? ""), "cô Nguyên không tự ghi người duyệt được", tuGhi);
kiem(!(await goi(`update public.bai_lam set duyet_luc = null, duyet_boi = null where id = $1 returning id`, [BAI])).loi, "đặt cờ về trống thì vẫn được", null);
await la("trang@thu"); await goi(`select public.kv_co_duyet($1) x`, [[BAI]]);
await la("bame@thu");
xem = await chuaDuyet();
kiem(xem.m === 24 && xem.b === 2, "cô Trang duyệt xong: ba mẹ thấy 24 dòng mức, 2 lần chấm", xem);
kiem((await q(`select count(*)::int n from public.cham_tay where ma_cau='v1' and diem is not null`))[0].n === 5, "duyệt xong: ba mẹ thấy năm phần điểm", null);

console.log("8. Bàn làm việc");
await la("nguyen@thu");
const ds = (await goi(`select public.kv_co_de() x`)).kq?.x;
kiem(ds?.length === 1 && ds[0].ma === DE && ds[0].soNop === 1 && ds[0].soCham === 1, "kv_co_de: chỉ đề có đoạn văn, 1 nộp, 1 đã chấm", ds);
const bai = (await goi(`select public.kv_co_bai($1) x`, [DE])).kq?.x;
kiem(bai?.bai?.length === 1 && bai.bai[0].lan.cham && bai.bai[0].lan.doc_lai && bai.bai[0].traLoi.v1, "kv_co_bai: bài có chữ, có cả hai lần", bai?.bai?.[0]?.lan);
kiem(bai?.cau?.[0]?.maCau === "v1" && bai.bai[0].lan.cham.totMa === "V3", "kv_co_bai: câu v1, mã câu nhận xét V3", bai?.cau);
await db.exec("reset role; set role anon;");
kiem(!!(await goi(`select public.kv_co_de() x`)).loi, "khách không gọi được", null);

console.log(`\nKết quả: ${dat} đạt, ${loi} sai`);
process.exit(loi ? 1 : 0);
