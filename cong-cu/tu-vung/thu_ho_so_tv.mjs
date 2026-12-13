// Thử migration 20261219200001_tv_ho_so trên PGlite (không chạm máy chủ thật).
// Mô phỏng một bạn (THU-01) học Từ vựng 14–25/12 đúng như trang: lich.js chọn từ, chấm bậc; mỗi ngày một lần tv_ghi.
// Áp migration mới sau ngày 16/12 (như khi cô chạy thật giữa tuần) để thử phần điền bù tv_bac từ tv_luot.
// Kiểm: bậc trong nhật ký = bậc trên trang ở cuối MỖI ngày; tv_ho_so khớp số tính lại bằng tay; máy cũ không ghi đè;
// lên Tự dùng do cô Nguyên duyệt có trong nhật ký; quyền: khách không đọc tv_bac, mã sai bị từ chối.
//   node cong-cu/tu-vung/thu_ho_so_tv.mjs [thư mục ghi kết quả JSON]     → in "ĐẠT n/n" hoặc chỗ hỏng
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const MOI = "20261219200001_tv_ho_so";
const nm = [path.join(REPO, "cong-cu/luyen-de/node_modules"), path.resolve(REPO, "../../cong-tramtuduy/cong-cu/luyen-de/node_modules"),
  process.env.PGLITE_NM || ""].find(p => p && fs.existsSync(path.join(p, "@electric-sql/pglite")));
const { PGlite } = await import(path.join(nm, "@electric-sql/pglite/dist/index.js"));
const { pgcrypto } = await import(path.join(nm, "@electric-sql/pglite/dist/contrib/pgcrypto.js"));
const L = (() => { const m = { exports: {} }; new Function("module", "exports", fs.readFileSync(path.join(REPO, "web/public/tu-vung/lich.js"), "utf8"))(m, m.exports); return m.exports; })();
const DL = path.join(REPO, "web/public/tu-vung/du-lieu");
const TUAN = { 1: JSON.parse(fs.readFileSync(path.join(DL, "tuan-01.json"))), 2: JSON.parse(fs.readFileSync(path.join(DL, "tuan-02.json"))) };
// tuần 3–4 chưa có tệp: mượn mục tuần 1–2, đổi mã (chỉ để thử lịch gặp lại sau 7 ngày, không phải nội dung thật)
for (const [n, goc] of [[3, 1], [4, 2]]) TUAN[n] = { tuan: n, muc: TUAN[goc].muc.map(m => ({ ...m, id: m.id.slice(0, 55) + "-t" + n })) };
const MUC = {}; for (const t of Object.values(TUAN)) for (const m of t.muc) MUC[m.id] = { ...m, _tuan: t.tuan };

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'', true), ''''), ''{}'')::jsonb';
create function auth.uid() returns uuid language sql stable as 'select nullif(auth.jwt()->>''sub'', '''')::uuid';
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb,
  raw_app_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz);
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt(), auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;`);
const MIG = path.join(REPO, "supabase/migrations"), tep = fs.readdirSync(MIG).sort();
for (const f of tep) {
  if (f.startsWith(MOI)) continue;
  try { await db.exec(fs.readFileSync(path.join(MIG, f), "utf8")); }
  catch (e) { if (f.includes("tu_vung")) { console.log("migration tu_vung lỗi: " + e.message); process.exit(1); } try { await db.exec("rollback"); } catch {} }
}
await db.exec(fs.readFileSync(path.join(REPO, "supabase/seed/01_danh_muc.sql"), "utf8"));
await db.exec(`insert into public.hoc_sinh (ma_hs, ho_ten, ten_goi, nhom_lop) values ('THU-01', 'Nguyễn Thử Một', 'An', 'lop5'), ('THU-02', 'Trần Thử Hai', 'Bình', 'lop5');
  insert into public.ma_thi (hoc_sinh_id, ma) select id, 'thu0hocsinh000000000000000' || right(ma_hs, 1) from public.hoc_sinh where ma_hs in ('THU-01', 'THU-02');
  insert into public.nhan_su (email, ho_ten, vai, quan_tri) values ('co.thu@vi-du.test', 'Cô Nguyên (thử)', 'cham_bai', false);`);
const MA = "thu0hocsinh0000000000000001", MA2 = "thu0hocsinh0000000000000002";

const vai = async (r, email) => {
  await db.exec("reset role");
  await db.query(`select set_config('request.jwt.claims', $1, false), set_config('request.headers', '{}', false)`, [email ? JSON.stringify({ email, role: r }) : "{}"]);
  if (r) await db.exec(`set role ${r}`);
};
const homNay = async d => { await vai(null); await db.exec(`create or replace function noi_bo.tv_hom_nay() returns date language sql stable set search_path = '' as $$ select '${d}'::date $$;`); };
const goi = async (ham, ts) => {          // gọi như trang web (khoá công khai = anon)
  await vai("anon");
  const k = Object.keys(ts), r = await db.query(`select public.${ham}(${k.map((x, i) => `${x} => $${i + 1}::${/p_ngay/.test(x) ? "date" : /p_ma/.test(x) ? "text" : "jsonb"}`).join(", ")}) as r`,
    k.map(x => typeof ts[x] === "object" && ts[x] !== null ? JSON.stringify(ts[x]) : ts[x]));
  return r.rows[0].r;
};
const sql = async (q, ts) => { await vai(null); return (await db.query(q, ts || [])).rows; };

// ===== mô phỏng =====
let hat = 20261214; const ngau = () => { hat = (hat * 1664525 + 1013904223) >>> 0; return hat / 4294967296; };
const chon = (ds) => { let x = ngau(), c = 0; for (const [v, p] of ds) { c += p; if (x < c) return v; } return ds[ds.length - 1][0]; };
const uuid = () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(ngau() * 16).toString(16));
const NGHI = new Set(["2026-12-23", "2027-01-01"]);              // bạn nghỉ thứ Tư 23/12 và 01/01; Chủ nhật không học
const NGAY = []; for (let d = "2026-12-14"; d <= "2027-01-09"; d = L.congLich(d, 1)) if (L.thu(d) !== 0 && !NGHI.has(d)) NGAY.push(d);
const DO_DANG = new Set(["2026-12-22"]);                          // 22/12: học dở, chưa về đích
const ds = {}, moiLuot = [], kyVong = {}, cauCho = [];
let gio = 0;
function luot(ngay, o) {
  const cu = ds[o.tu] || null, truoc = cu ? cu.bac : 1;
  let st = cu;
  if (o.capNhat !== false) { st = L.capNhat(cu || L.moi(o.tu), o, ngay); st.id = o.tu; ds[o.tu] = st; }
  const r = { id: uuid(), tu: o.tu, baiTap: o.baiTap || null, dang: o.dang, buoc: o.buoc, dung: o.dung == null ? null : !!o.dung,
    ganDung: !!o.ganDung, chac: o.chac || null, traLoi: "x", giay: 6 + Math.floor(ngau() * 40), ngay,
    luc: new Date(Date.parse(ngay + "T12:00:00Z") + (gio++ % 400) * 25000).toISOString(),
    bacTruoc: truoc, bacSau: st ? st.bac : truoc, kcSau: st ? st.kc : null, henSau: st ? st.hen : null };
  moiLuot.push(r);
  return st;
}
const pDung = (st, dang) => (dang === "chinh-ta" ? Math.min(0.9, 0.62 + 0.08 * (st ? st.ct.chinhTa : 0)) : [0, 0.62, 0.72, 0.8, 0.88][st ? st.bac : 1] - (dang === "nho-ra" || dang === "dung-cau" ? 0.1 : 0));
const chacTheo = (dung) => dung ? chon([["chac", 0.55], ["hoi", 0.3], ["doan", 0.15]]) : chon([["chac", 0.2], ["hoi", 0.4], ["doan", 0.4]]);
function tuanCua(ngay) { return 1 + Math.floor((Date.parse(ngay) - Date.parse("2026-12-14")) / (7 * 864e5)); }

const kiem = [], hong = [];
const phai = (ten, ok, chiTiet) => (ok ? kiem : hong).push(ten + (ok ? "" : " → " + chiTiet));
let daApMoi = false, sauCu = null, daCauHay = 0;

for (const ngay of NGAY) {
  await homNay(ngay);
  if (!daApMoi && ngay >= "2026-12-17") {                 // cô chạy migration mới tối 16/12
    await vai(null); await db.exec(fs.readFileSync(path.join(MIG, tep.find(f => f.startsWith(MOI))), "utf8")); daApMoi = true;
  }
  const bat = moiLuot.length, doiTu = new Set();
  // 0. mở thư của cô (chấm hôm trước) → lên Tự dùng nếu đủ điều kiện (đường mà tv_luot không ghi)
  if (cauCho.length) {
    const thu = (await goi("tv_vao", { p_ma: MA })).thu;
    for (const t of thu) {
      if ((t.danhGia === "dung" || (t.danhGia === "gan" && !t.maLoi)) && ds[t.tuId]) {
        ds[t.tuId] = L.coDuyet(ds[t.tuId], ngay); doiTu.add(t.tuId);
      }
    }
    if (thu.length) await goi("tv_doc_thu", { p_ma: MA, p_ids: thu.map(t => t.id) });
    cauCho.length = 0;
  }
  // 1. gặp lại từ đến hạn
  const kh = L.hangDoi(ds, ngay, id => MUC[id], false);
  for (const id of kh.den) {
    const p = L.chonBai(ds[id], MUC[id]), dang = p.dang, cs = dang === "chinh-ta";
    const dung = ngau() < pDung(ds[id], dang), viet = cs || dang === "nho-ra" || dang === "dung-cau";
    const gan = viet && !dung && ngau() < 0.5;
    luot(ngay, { tu: id, baiTap: cs ? "chinh-ta-" + p.nac : p.baiTap.id, dang, buoc: "on", dung, ganDung: gan, chac: viet ? null : chacTheo(dung) });
    if (gan) luot(ngay, { tu: id, baiTap: (cs ? "chinh-ta" : p.baiTap.id) + ":lai", dang, buoc: "on", dung: ngau() < 0.7, capNhat: false });
    doiTu.add(id);
  }
  // 2. từ mới: gặp trong ngữ cảnh, viết đúng chữ (9a), chốt cuối buổi
  const thuTrongTuan = L.thu(ngay), moi = !DO_DANG.has(ngay) && thuTrongTuan >= 1 && thuTrongTuan <= 5
    ? TUAN[tuanCua(ngay)].muc.filter(m => m.ngay === thuTrongTuan && !ds[m.id]).slice(0, kh.soMoi) : [];
  for (const m of moi) { const d = ngau() < 0.5; luot(ngay, { tu: m.id, baiTap: "gap", dang: "gap", buoc: "moi", dung: d, chac: d ? chon([["chac", 0.35], ["hoi", 0.4], ["doan", 0.25]]) : chon([["hoi", 0.5], ["doan", 0.5]]) }); doiTu.add(m.id); }
  for (const m of moi) { const d = ngau() < 0.62; luot(ngay, { tu: m.id, baiTap: "chinh-ta-9a", dang: "chinh-ta", buoc: "chinh-ta", dung: d, ganDung: !d });
    if (!d) luot(ngay, { tu: m.id, baiTap: "chinh-ta:lai", dang: "chinh-ta", buoc: "chinh-ta", dung: ngau() < 0.75, capNhat: false }); }
  for (const m of moi) {
    const bt = (m.baiTap || []).find(b => b.dang === "y-nghia") || (m.baiTap || []).find(b => b.dang === "dien" || b.dang === "cum");
    const d = ngau() < 0.75; luot(ngay, { tu: m.id, baiTap: bt ? bt.id : "chot", dang: bt ? bt.dang : "y-nghia", buoc: "chot", dung: d, chac: chacTheo(d) });
  }
  // 3. câu của riêng bạn: một câu cho một từ đã Chọn đúng
  const viet = Object.keys(ds).filter(id => ds[id].bac === 3 && MUC[id].deCau && MUC[id].deCau.length)[0];
  if (viet && !DO_DANG.has(ngay)) { const c = { id: uuid(), tu: viet, tuan: MUC[viet]._tuan, loai: "tu-dung", de: MUC[viet].deCau[0].tinhHuong, cau: "I use " + MUC[viet].tu + " in my sentence.", tuKiem: ["nghia"] };
    await goi("tv_gui_cau", { p_ma: MA, p_cau: c }); cauCho.push(c.id); }
  // gửi như trang: một lần tv_ghi cho cả buổi; ngày học dở: buổi chưa về đích
  const gui = moiLuot.slice(bat), doDang = DO_DANG.has(ngay);
  const tuGui = [...new Set([...doiTu, ...moi.map(m => m.id)])].map(id => ds[id]).filter(Boolean);
  const kq = await goi("tv_ghi", { p_ma: MA, p_luot: gui, p_tu: tuGui.map(s => ({ id: s.id, bac: s.bac, hen: s.hen, kc: s.kc, ct: s.ct })),
    p_buoi: { v: 1, ngay, xong: !doDang } });
  if (ngay === "2026-12-15") sauCu = JSON.parse(JSON.stringify(ds));
  // máy thứ hai (iPad) mất mạng từ 15/12, có mạng lại 21/12: gửi trạng thái cũ của một từ
  if (ngay === "2026-12-21") {
    const id = Object.keys(sauCu).find(k => ds[k] && ds[k].ct.lan > sauCu[k].ct.lan && ds[k].bac !== sauCu[k].bac) || Object.keys(sauCu).find(k => ds[k].ct.lan > sauCu[k].ct.lan);
    const truoc = (await sql(`select bac, chi_tiet->>'lan' lan from tv_hs_tu where tu_id = $1`, [id]))[0];
    const r = await goi("tv_ghi", { p_ma: MA, p_tu: [{ id, bac: sauCu[id].bac, hen: sauCu[id].hen, kc: sauCu[id].kc, ct: sauCu[id].ct }] });
    const sau = (await sql(`select bac, chi_tiet->>'lan' lan from tv_hs_tu where tu_id = $1`, [id]))[0];
    phai("Máy cũ gửi muộn không ghi đè từ “" + id + "” (lần " + sauCu[id].ct.lan + " < " + truoc.lan + ")", r.boQuaCu === 1 && sau.lan === truoc.lan && sau.bac === truoc.bac, JSON.stringify({ r, truoc, sau }));
  }
  if (kq.soLuot !== gui.length) hong.push(ngay + ": tv_ghi nhận " + kq.soLuot + " / " + gui.length + " lượt");
  // cô Nguyên chấm câu trong ngày
  if (cauCho.length) {
    await vai("authenticated", "co.thu@vi-du.test");
    const cac = cauCho.map((id, i) => ({ id, danhGia: ngau() < 0.8 ? "dung" : "gan", cauHay: i === 0 && !daCauHay++ }));
    await db.query(`select public.tv_co_cham($1::jsonb)`, [JSON.stringify(cac)]);
  }
  const dem = [0, 0, 0, 0]; Object.values(ds).forEach(s => dem[s.bac - 1]++);
  kyVong[ngay] = dem;
}

// ===== kiểm =====
const HS = (await sql(`select id from hoc_sinh where ma_hs = 'THU-01'`))[0].id;
// a. bậc trong nhật ký tv_bac ở cuối mỗi ngày = bậc trên trang
for (const ngay of NGAY) {
  const r = await sql(`select bac_sau, count(*)::int n from (select distinct on (tu_id) tu_id, bac_sau from tv_bac where hoc_sinh_id = $1 and ngay <= $2
    order by tu_id, ngay desc, luc desc, id desc) s group by bac_sau`, [HS, ngay]);
  const dem = [0, 0, 0, 0]; r.forEach(x => dem[x.bac_sau - 1] = x.n);
  phai("Nhật ký bậc cuối ngày " + ngay + " = trang " + JSON.stringify(kyVong[ngay]), JSON.stringify(dem) === JSON.stringify(kyVong[ngay]), JSON.stringify(dem));
}
// b. có dòng lên Tự dùng do cô duyệt, ghi đúng ngày học (không có lượt nào trong tv_luot mang bac_sau 4 cho từ ấy)
const td = await sql(`select b.tu_id, b.ngay::text ngay, b.nguon from tv_bac b where b.hoc_sinh_id = $1 and b.bac_sau = 4 and coalesce(b.bac_truoc, 0) < 4
  and not exists (select 1 from tv_luot l where l.hoc_sinh_id = b.hoc_sinh_id and l.tu_id = b.tu_id and l.bac_sau = 4 and l.ngay <= b.ngay)`, [HS]);
phai("Lên Tự dùng do cô Nguyên duyệt có trong nhật ký (" + td.length + " từ: " + td.map(x => x.tu_id + " " + x.ngay).join(", ") + ")", td.length > 0 && td.every(x => NGAY.includes(x.ngay)), JSON.stringify(td));
// c. điền bù: dòng nguon 'bu' chỉ có ở 14–16/12
const bu = await sql(`select min(ngay)::text a, max(ngay)::text b, count(*)::int n from tv_bac where nguon = 'bu'`);
phai("Điền bù từ tv_luot cho 14–16/12 (" + bu[0].n + " dòng, " + bu[0].a + " → " + bu[0].b + ")", bu[0].n > 0 && bu[0].b <= "2026-12-16", JSON.stringify(bu));
// d. tv_ho_so cuối kỳ khớp tính lại
const ho = await goi("tv_ho_so", { p_ma: MA });
await homNay("2026-12-25"); const ho25 = await goi("tv_ho_so", { p_ma: MA }); await homNay(NGAY[NGAY.length - 1]);
const demCuoi = [0, 0, 0, 0]; Object.values(ds).forEach(s => demCuoi[s.bac - 1]++);
phai("tv_ho_so.bac = " + JSON.stringify(demCuoi) + ", daGap = " + Object.keys(ds).length, JSON.stringify(ho.bac) === JSON.stringify(demCuoi) && ho.daGap === Object.keys(ds).length, JSON.stringify([ho.bac, ho.daGap]));
const xong = NGAY.filter(n => !DO_DANG.has(n));
phai("tu: " + ho.tu.length + " từ, bậc từng từ = trang", ho.tu.length === Object.keys(ds).length && ho.tu.every(([id, b]) => ds[id] && ds[id].bac === b), JSON.stringify(ho.tu.slice(0, 5)));
phai("ngayHoc = " + xong.length + " ngày về đích", JSON.stringify(ho.ngayHoc.map(String)) === JSON.stringify(xong), JSON.stringify(ho.ngayHoc));
const chinh = moiLuot.filter(r => !(r.baiTap || "").endsWith(":lai"));
const truocCua = {}; let nlD = 0, nlT = 0;
for (const r of [...chinh].sort((a, b) => a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : a.luc < b.luc ? -1 : 1)) {
  const t = truocCua[r.tu]; if (t && (r.buoc === "on" || r.buoc === "thu") && r.dung != null && (Date.parse(r.ngay) - Date.parse(t)) / 864e5 >= 7) { nlT++; if (r.dung) nlD++; }
  truocCua[r.tu] = r.ngay;
}
phai("nhoLau = " + nlD + " trên " + nlT + " (tính lại bằng tay)", ho.nhoLau.dung === nlD && ho.nhoLau.tong === nlT, JSON.stringify(ho.nhoLau));
const tapViet = new Set(chinh.filter(r => r.dang === "chinh-ta").map(r => r.tu)), dungViet = new Set(chinh.filter(r => r.dang === "chinh-ta" && r.dung).map(r => r.tu));
phai("vietDung = " + dungViet.size + " trên " + tapViet.size + " từ đã tập viết", ho.vietDung.tap === tapViet.size && ho.vietDung.dung === dungViet.size, JSON.stringify(ho.vietDung));
const tuanCuoi = ho.theoTuan[ho.theoTuan.length - 1];
phai("theoTuan: tuần cuối = bậc hiện tại", JSON.stringify(tuanCuoi.bac) === JSON.stringify(demCuoi), JSON.stringify(ho.theoTuan));
phai("theoTuan: tuần 14/12 = cuối ngày 19/12 " + JSON.stringify(kyVong["2026-12-19"]), JSON.stringify(ho.theoTuan[0].bac) === JSON.stringify(kyVong["2026-12-19"]), JSON.stringify(ho.theoTuan[0]));
phai("Ngày 25/12: tuần này học về đích 3 ngày, luyện 4 ngày (22/12 học dở), bậc = cuối ngày 25/12", ho25.tuanNay.ngayHoc === 3 && ho25.tuanNay.ngayLuyen === 4 && JSON.stringify(ho25.bac) === JSON.stringify(kyVong["2026-12-25"]), JSON.stringify([ho25.tuanNay, ho25.bac]));
phai("Có lần gặp lại sau từ 7 ngày (nhoLau " + ho.nhoLau.dung + " trên " + ho.nhoLau.tong + ")", ho.nhoLau.tong > 0, "0");
phai("Không có số phần trăm trong kết quả", !/%|phan_tram|tiLe|ti_le/.test(JSON.stringify(ho)), "có");
// e. xem lại một ngày trong quá khứ chỉ cho tài khoản xem trước: THU-01 gửi p_ngay bị bỏ qua
const ho19 = await goi("tv_ho_so", { p_ma: MA, p_ngay: "2026-12-19" });
phai("Học sinh thường không chọn được ngày (p_ngay bị bỏ qua)", String(ho19.homNay) === NGAY[NGAY.length - 1], String(ho19.homNay));
// f. bạn chưa học: số 0, không lỗi
const ho2 = await goi("tv_ho_so", { p_ma: MA2 });
phai("Bạn chưa học: daGap 0, bac [0,0,0,0]", ho2.daGap === 0 && JSON.stringify(ho2.bac) === "[0,0,0,0]", JSON.stringify(ho2).slice(0, 200));
// g. quyền
await vai("anon");
let r1; try { r1 = (await db.query(`select count(*)::int n from public.tv_bac`)).rows[0].n; } catch (e) { r1 = "lỗi"; }
phai("Khách không đọc được tv_bac", r1 === 0 || r1 === "lỗi", String(r1));
let r2 = null; try { await db.query(`insert into public.tv_bac (hoc_sinh_id, tu_id, bac_sau, ngay) values ('${HS}', 'x', 1, '2026-12-14')`); } catch (e) { r2 = e.message; }
phai("Khách không ghi thẳng được tv_bac", !!r2, "ghi được");
let r3 = null; try { await goi("tv_ho_so", { p_ma: "ma-sai-0000000000000000000" }); } catch (e) { r3 = e.message; }
phai("Mã sai bị từ chối", !!r3, "không lỗi");
await vai("authenticated", "co.thu@vi-du.test");
const r4 = (await db.query(`select count(*)::int n from public.tv_bac`)).rows[0].n;
phai("Cô đọc được tv_bac (" + r4 + " dòng)", r4 > 0, String(r4));
// h. chạy lại migration không ghi đôi
await vai(null); const n1 = (await sql(`select count(*)::int n from tv_bac`))[0].n;
await db.exec(fs.readFileSync(path.join(MIG, tep.find(f => f.startsWith(MOI))), "utf8"));
const n2 = (await sql(`select count(*)::int n from tv_bac`))[0].n;
phai("Chạy lại migration không ghi đôi (" + n1 + " → " + n2 + ")", n1 === n2, n1 + " → " + n2);

// i. tệp kiểm sau khi áp (cô chạy trên kho thật) cũng cho kết quả đạt trên máy thử
const ks = await sql(fs.readFileSync(path.join(DAY, "kiem_sau_ap_tv_ho_so.sql"), "utf8").replace(/;\s*$/, ""));
const ct = ks.find(x => x.muc === "cau_truc"), em = ks.filter(x => x.muc === "tung_em");
phai("Tệp kiểm sau khi áp: cấu trúc đủ, " + em.length + " em lệch bậc 0", ct.co_bang_tv_bac && ct.co_trigger && ct.co_ham_tv_ho_so && em.length > 0 && em.every(x => Number(x.lech_bac) === 0 && Number(x.so_tu_kho) === Number(x.so_tu_nhat_ky)), JSON.stringify(ks));
// j. công cụ đối chiếu đêm (cong-cu/ho-so/tinh-tu-vung.mjs): khớp khi dữ liệu đúng, bắt được khi tv_hs_tu lệch nhật ký
{
  const { SQL_TU_VUNG, soTuVung } = await import(path.join(REPO, "cong-cu/ho-so/tinh-tu-vung.mjs"));
  const goc = async (ma) => (await sql(`select ${SQL_TU_VUNG("m.hoc_sinh_id")} as g from public.ma_thi m where m.ma = $1`, [ma]))[0].g;
  for (const ma of [MA, MA2]) {
    const l = soTuVung(await goi("tv_ho_so", { p_ma: ma }), await goc(ma));
    phai("Đối chiếu từ vựng khớp (" + (ma === MA ? "THU-01" : "THU-02") + ")", l.length === 0, JSON.stringify(l).slice(0, 300));
  }
  const mot = (await sql(`select t.tu_id, t.bac from public.tv_hs_tu t join public.ma_thi m on m.hoc_sinh_id = t.hoc_sinh_id where m.ma = $1 order by t.tu_id limit 1`, [MA]))[0];
  if (mot) {
    const moi = mot.bac === 4 ? 3 : mot.bac + 1;
    await sql(`alter table public.tv_hs_tu disable trigger user`);
    await sql(`update public.tv_hs_tu t set bac = $1 from public.ma_thi m where m.hoc_sinh_id = t.hoc_sinh_id and m.ma = $2 and t.tu_id = $3`, [moi, MA, mot.tu_id]);
    const l = soTuVung(await goi("tv_ho_so", { p_ma: MA }), await goc(MA));
    phai("Đối chiếu từ vựng bắt được một từ lệch bậc (" + l.length + " chỗ)", l.some(x => x.cho.startsWith("Từ vựng, bậc từng từ")) && l.some(x => x.cho.startsWith("Từ vựng, số từ bậc")), JSON.stringify(l).slice(0, 300));
    await sql(`update public.tv_hs_tu t set bac = $1 from public.ma_thi m where m.hoc_sinh_id = t.hoc_sinh_id and m.ma = $2 and t.tu_id = $3`, [mot.bac, MA, mot.tu_id]);
    await sql(`alter table public.tv_hs_tu enable trigger user`);
  } else phai("Có từ để thử lệch", false, "không có");
}
// k. chi_tiet.lan quá lớn (gửi tay 1e12) không làm hỏng tv_ghi, kể cả các lần sau; tệp kiểm không in mã học sinh
{
  const st = { id: "borrow", bac: 1, hen: "2026-12-15", kc: 1, ct: { ...L.moi("borrow").ct, lan: 1e12 } };
  let l1 = null, l2 = null, r2;
  try { await goi("tv_ghi", { p_ma: MA2, p_tu: [st] }); } catch (e) { l1 = e.message; }
  try { r2 = await goi("tv_ghi", { p_ma: MA2, p_tu: [{ ...st, ct: { ...st.ct, lan: 2 } }] }); } catch (e) { l2 = e.message; }
  phai("lan = 1e12 không làm hỏng tv_ghi (lần sau vẫn chạy, bỏ qua trạng thái cũ)", !l1 && !l2 && r2 && r2.ok && r2.boQuaCu === 1, JSON.stringify({ l1, l2, r2 }));
  const ks2 = await sql(fs.readFileSync(path.join(DAY, "kiem_sau_ap_tv_ho_so.sql"), "utf8").replace(/;\s*$/, ""));
  phai("Tệp kiểm không in mã, tên học sinh", !/THU-0|Nguyễn|Trần|thu0hocsinh/.test(JSON.stringify(ks2)) && ks2.every(x => !("ma_hs" in x)), JSON.stringify(ks2).slice(0, 200));
}
const ra = process.argv[2];
if (ra) {
  fs.mkdirSync(ra, { recursive: true });
  const muc = {}; for (const id of Object.keys(ds)) muc[id] = { tu: MUC[id].tu, nghia: MUC[id].nghia, tuan: MUC[id]._tuan };
  for (const [d, ten] of [["2026-12-19", "19"], ["2026-12-26", "26"], ["2027-01-09", "0901"]]) { await homNay(d); fs.writeFileSync(path.join(ra, "tv_ho_so_" + ten + ".json"), JSON.stringify(await goi("tv_ho_so", { p_ma: MA }), null, 1)); }
  fs.writeFileSync(path.join(ra, "muc.json"), JSON.stringify(muc));
  fs.writeFileSync(path.join(ra, "ky_vong.json"), JSON.stringify(kyVong));
  // kho sau mô phỏng, cho máy thử: KHO_THU=<ra>/kho.tar.gz node cong-cu/tu-vung/may_chu_tv.mjs
  await vai(null); fs.writeFileSync(path.join(ra, "kho.tar.gz"), Buffer.from(await (await db.dumpDataDir("gzip")).arrayBuffer()));
}
console.log(hong.length ? "HỎNG " + hong.length + ":\n- " + hong.join("\n- ") : "ĐẠT " + kiem.length + "/" + kiem.length);
if (process.env.CHI_TIET) console.log(kiem.join("\n"));
process.exit(hong.length ? 1 : 0);
