#!/usr/bin/env node
// Đo độ chính xác Bản đồ hành trình trạm kiến thức (QĐ-113, cô Trang 20/12/2026): từng ô đang hiện so với bài làm trên kho thật và lịch dạy.
// Chỉ đọc kho (supabase db query --read-only). Không in, không ghi tên hay mã học sinh: chỉ ghi “em 1”, “em 2”…
//   node cong-cu/ho-so/do-ban-do.mjs                  đo bản trước sửa và bản sau sửa, in kết quả
//   node cong-cu/ho-so/do-ban-do.mjs --ghi <tệp.md>   ghi thêm báo cáo ra tệp
//   node cong-cu/ho-so/do-ban-do.mjs --luc 2026-12-24T08:00:00+07:00   thử với giờ xét khác
// Cách đo: “sự thật” tính lại ở đây từ ĐIỂM từng câu (cau_tra_loi.diem) và giờ lớp học xong trong KHUNG CHƯƠNG TRÌNH, không dùng mã của trang.
// Cách trang hiện: gọi đúng mã trang dùng (web/src/lib/hoSo.ts, banDo.ts; web/public/hoc-sinh/ho-so/ban-do-tram.js).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";

const KHO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const co = (t) => { const i = process.argv.indexOf(t); return i > 0 ? process.argv[i + 1] : null; };
// Nạp mã TypeScript của trang: thêm đuôi .ts, thay kết nối kho bằng đối tượng rỗng (công cụ tự đọc kho ở dưới).
registerHooks({ resolve(s, c, n) {
  if (s === "./supabase") return { url: "data:text/javascript,export const sb={}", shortCircuit: true };
  return n(/^\.\/\w+$/.test(s) ? s + ".ts" : s, c);
} });
const nap = (p) => import(pathToFileURL(join(KHO, p)));
const { tinhChuDe, tuanTheoNgay } = await nap("web/src/lib/hoSo.ts");
const { banDoTram, demTram } = await nap("web/src/lib/banDo.ts");
const hop = { window: {} }; vm.createContext(hop);
for (const t of ["lich-tram.js", "ban-do-tram.js"]) vm.runInContext(readFileSync(join(KHO, "web/public/hoc-sinh/ho-so", t), "utf8"), hop);
const LICH = vm.runInContext("LICH_TRAM", hop), oTram = vm.runInContext("oTram", hop);

const SQL = `with h as (select id, ma_hs, row_number() over (order by ma_hs) em from hoc_sinh where not la_mau
  and not exists (select 1 from bai_lam b where b.hoc_sinh_id = hoc_sinh.id and b.ma_bai like '%-thu-%'))
select json_build_object('gio', to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY'), 'luc', extract(epoch from now()) * 1000,
 'hs', (select json_agg(json_build_object('em', em, 'bac', (select json_object_agg(v.ma_chu_de, v.bac) from ld_bac_chu_de v where v.hoc_sinh_id = h.id)) order by em) from h),
 'cd', (select json_agg(json_build_object('ma', ma, 'ten_tre', ten_tre, 'nhom_mon', nhom_mon, 'tuan', tuan)) from chu_de),
 'bai', (select json_agg(json_build_object('id', b.id, 'em', em, 'loai', loai, 'ngay', ngay, 'do_tin_cay', do_tin_cay,
   'cot_loi', b.loai = 'tu_kiem' and b.ma_bai ~ '^cot-loi-tuan-[0-9]+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$')) from bai_lam b join h on h.id = b.hoc_sinh_id),
 'cau', (select json_agg(json_build_object('bai_lam_id', c.bai_lam_id, 'ma_chu_de', c.ma_chu_de, 'dung', c.dung, 'diem', c.diem, 'diem_toi_da', c.diem_toi_da))
   from cau_tra_loi c join bai_lam b on b.id = c.bai_lam_id join h on h.id = b.hoc_sinh_id)) x`;
const tam = mkdtempSync(join(tmpdir(), "do-ban-do-"));
let x;
try {
  writeFileSync(join(tam, "q.sql"), SQL);
  x = JSON.parse(execFileSync("supabase", ["db", "query", "--remote=pqildzyhzpudfkjinhyx", "--read-only", "--output-format", "json", "-f", join(tam, "q.sql")],
    { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] })).rows[0].x;
} finally { rmSync(tam, { recursive: true, force: true }); }
if (typeof x === "string") x = JSON.parse(x);
// Khối bac, cdBai của trang học sinh: dựng lại từ bảng gốc theo đúng phạm vi của hàm ld_ho_so (migration 20261220000001, G2).
// doi-chieu.mjs so hàm ấy với bảng gốc mỗi đêm nên ở đây không cần mở hồ sơ bằng đường dẫn riêng của các em.
for (const h of x.hs) {
  const bai = new Map((x.bai ?? []).filter((b) => b.em === h.em).map((b) => [b.id, b])), hoc = new Set(), goc = h.bac ?? {};
  h.cdBai = {};
  for (const c of x.cau ?? []) {
    const b = bai.get(c.bai_lam_id); if (!b || !c.ma_chu_de) continue;
    if (["tang3", "moc", "thuc_chien"].includes(b.loai) || b.cot_loi) hoc.add(c.ma_chu_de);
    if ((["tang3", "moc", "thuc_chien", "dau_vao"].includes(b.loai) || b.cot_loi) && c.dung !== null) (h.cdBai[c.ma_chu_de] ??= []).push(b.id);
  }
  h.bac = Object.fromEntries(Object.entries(goc).filter(([k]) => hoc.has(k)));
}

const luc = co("--luc") ? Date.parse(co("--luc")) : Number(x.luc);
const ngayXet = new Date(luc + 7 * 3600000).toISOString().slice(0, 10), tuanNay = tuanTheoNgay(ngayXet);
const ngay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// ---------- Sự thật: tính lại từ điểm từng câu ----------
function suThat(ma, baiEm, cauEm) {
  const ds = cauEm.filter((c) => c.ma_chu_de === ma && baiEm.get(c.bai_lam_id).loai !== "nghe" && baiEm.get(c.bai_lam_id).do_tin_cay !== 4);
  const cham = ds.filter((c) => c.dung === null), mc = ds.filter((c) => c.dung !== null);
  const so = mc.length, dung = mc.filter((c) => Number(c.diem) === Number(c.diem_toi_da)).length;
  const ngayLam = [...new Set(mc.map((c) => baiEm.get(c.bai_lam_id).ngay))].sort(), cuoi = ngayLam.at(-1);
  const daDay = Date.parse(LICH[ma][0]) <= luc;
  let tt = "truoc";
  if (daDay) {
    if (!ds.length) tt = "trong";
    else if (so < 4) tt = "moi";
    else if (so >= 6 && ngay(ngayLam[0], cuoi) >= 7 && dung * 10 >= so * 8) tt = ngay(cuoi, ngayXet) > 28 ? "on" : "vung";
    else tt = "luyen";
  }
  return { tt, so, dung, cham: cham.length, diem: cham.reduce((s, c) => s + Number(c.diem ?? 0), 0), coBai: ds.length > 0, daDay };
}
const NHAN = { truoc: "Lớp chưa học", trong: "Đã học, chưa có câu", moi: "Mới học", luyen: "Đang luyện", vung: "Đã vững", on: "Cần ôn lại" };
const NHAN_CU = { chua: "Chưa học", moi: "Mới học", luyen: "Đang luyện", vung: "Đã vững", on: "Cần ôn lại" };
const truoc = { dung: 0, sai: [] }, sau = { dung: 0, sai: [] }, hs = { dung: 0, sai: [], thieu: [] }, dau = { cu: 0, moi: 0, n: 0, saiCu: [] };
const cd = x.cd.filter((c) => c.tuan && c.tuan <= tuanNay + 1);
for (const h of x.hs) {
  const bai = (x.bai ?? []).filter((b) => b.em === h.em), baiEm = new Map(bai.map((b) => [b.id, b]));
  const cau = (x.cau ?? []).filter((c) => baiEm.has(c.bai_lam_id)), khongNghe = cau.filter((c) => baiEm.get(c.bai_lam_id).loai !== "nghe");
  const kq = tinhChuDe(x.cd, bai, khongNghe, ngayXet), moi = new Map(banDoTram(kq, bai, khongNghe, luc).map((t) => [t.cd.ma, t]));
  const cu = new Map(kq.map((k) => [k.cd.ma, k])), that = new Map(x.cd.filter((c) => LICH[c.ma]).map((c) => [c.ma, suThat(c.ma, baiEm, cau)]));
  for (const c of cd) {
    const t = that.get(c.ma), a = cu.get(c.ma), b = moi.get(c.ma), o = `em ${h.em} · tuần ${c.tuan} · ${c.nhom_mon} · ${c.ma}`;
    // Bản trước sửa: “Chưa học” chỉ đúng khi lớp chưa học và chưa có câu; “Chưa có câu” chỉ đúng khi thật không có câu nào.
    const loiCu = [];
    if (a.so_cau !== t.so || a.dung !== t.dung) loiCu.push("số câu");
    if (!t.daDay && a.tt !== "chua") loiCu.push(`ghi “${NHAN_CU[a.tt]}” khi lớp chưa học`);
    if (t.daDay && a.tt === "chua") loiCu.push("ghi “Chưa học” khi lớp đã học");
    if (t.daDay && a.tt !== "chua" && a.tt !== t.tt) loiCu.push("trạng thái");
    if (t.cham && !a.so_cau) loiCu.push("ghi “Chưa có câu” khi có câu cô chấm");
    if (loiCu.length) truoc.sai.push({ o, loi: loiCu }); else truoc.dung++;
    const loiMoi = [];
    if (b.so_cau !== t.so || b.dung !== t.dung) loiMoi.push(`số câu: hiện ${b.dung}/${b.so_cau}, đúng ra ${t.dung}/${t.so}`);
    if (b.ttTram !== t.tt) loiMoi.push(`hiện “${NHAN[b.ttTram]}”, đúng ra “${NHAN[t.tt]}”`);
    if ((b.coCham?.diem ?? 0) !== t.diem || b.gapTruoc !== (!t.daDay && t.coBai)) loiMoi.push("điểm cô chấm hoặc câu gặp trước");
    if (loiMoi.length) sau.sai.push({ o, loi: loiMoi }); else sau.dung++;
    // Trang học sinh (bản sau sửa): trạng thái dạy/chưa dạy, có bài/chưa có bài.
    const bacHs = (h.bac ?? {})[c.ma] ?? 0, s = oTram(c.ma, bacHs, (h.cdBai ?? {})[c.ma], luc), loiHs = [];
    if ((s.tt === "truoc") === t.daDay) loiHs.push(t.daDay ? "ghi chưa học khi lớp đã học" : "ghi đã học khi lớp chưa học");
    if ((s.gap || bacHs >= 1) && !t.coBai) loiHs.push("ghi có bài khi chưa có câu nào");
    if (s.tt === "trong" && bacHs >= 1) loiHs.push("ghi chưa xếp bậc khi đã có bậc");
    if (loiHs.length) hs.sai.push({ o, loi: loiHs }); else hs.dung++;
    if (t.coBai && !s.gap && bacHs < 1) hs.thieu.push(o);
  }
  // Dòng đầu khối: số trạm đã học và tổng các trạng thái.
  const hoc = x.cd.filter((c) => LICH[c.ma] && !/^MO\d/.test(c.ma) && that.get(c.ma).daDay).length, d = demTram([...moi.values()]);
  const cuHoc = kq.filter((k) => (k.cd.tuan ?? 99) <= tuanNay && !/^MO\d/.test(k.cd.ma)), cuCong = cuHoc.filter((k) => k.tt !== "chua").length;
  dau.n++; if (d.tong === hoc && d.vung + d.luyen + d.moi + d.on + d.trong === hoc) dau.moi++;
  if (cuHoc.length === hoc && cuCong === hoc) dau.cu++; else dau.saiCu.push(`em ${h.em}: hiện “đã học ${cuHoc.length} trạm”, các số sau cộng lại ${cuCong}; lớp đã học ${hoc}`);
}
const gomLoi = (ds) => { const m = {}; for (const s of ds) for (const l of s.loi) m[l] = (m[l] ?? 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]); };
const tong = cd.length * x.hs.length, D = [];
D.push(`# Đo độ chính xác Bản đồ hành trình (QĐ-113)`, ``,
  `- Giờ kiểm: ${x.gio} (giờ kho thật, Việt Nam)${co("--luc") ? `; giờ xét thử ${co("--luc")}` : ""}. Tuần ${tuanNay}.`,
  `- Nguồn: kho thật tramtuduy, bảng bai_lam và cau_tra_loi (${(x.bai ?? []).length} bài, ${(x.cau ?? []).length} câu), bảng ld_bac_chu_de; lịch dạy: KHUNG CHƯƠNG TRÌNH 18 TUẦN v2.xlsx.`,
  `- Phạm vi: ${x.hs.length} em thật × ${cd.length} trạm đang hiện (tuần 1–${tuanNay + 1}) = ${tong} ô. Mỗi ô kiểm môn, tuần, trạng thái, số câu đúng, số câu.`, ``,
  `| Trang | Ô đúng | Ô sai |`, `|---|---|---|`,
  `| Cô và ba mẹ, trước khi sửa | ${truoc.dung} trên ${tong} | ${truoc.sai.length} |`,
  `| Cô và ba mẹ, sau khi sửa | ${sau.dung} trên ${tong} | ${sau.sai.length} |`,
  `| Học sinh, sau khi sửa (lớp đã học hay chưa, có bậc hay chưa) | ${hs.dung} trên ${tong} | ${hs.sai.length} |`,
  `| Dòng đếm đầu khối, trước khi sửa | ${dau.cu} trên ${dau.n} em | ${dau.n - dau.cu} |`,
  `| Dòng đếm đầu khối, sau khi sửa | ${dau.moi} trên ${dau.n} em | ${dau.n - dau.moi} |`, ``,
  `Phép đo này không kiểm ghi chú “Đã gặp ở bài nào” trên trang học sinh. ${hs.thieu.length} ô có bài viết, câu tự kiểm hoặc câu cô chấm cần xem bằng phép đo số trên màn (cong-cu/luyen-de/do_tren_trang.mjs)${hs.thieu.length ? `: ${hs.thieu.join("; ")}` : ""}.`, ``,
  `## Vì sao bản trước sai`, ...gomLoi(truoc.sai).map(([l, n]) => `- ${l}: ${n} ô`), ...dau.saiCu.slice(0, 1).map((l) => `- Dòng đầu khối, ví dụ ${l}`), ``,
  `## Từng ô sai của bản trước`, ...truoc.sai.map((s) => `- ${s.o}: ${s.loi.join("; ")}`));
if (sau.sai.length + hs.sai.length) D.push(``, `## Ô còn sai sau khi sửa`, ...sau.sai.concat(hs.sai).map((s) => `- ${s.o}: ${s.loi.join("; ")}`));
const ra = D.join("\n") + "\n";
if (co("--ghi")) writeFileSync(co("--ghi"), ra);
console.log(ra.split("## Từng ô sai")[0] + (ra.split("## Ô còn sai sau khi sửa")[1] ?? "").slice(0, 3000));
process.exit(sau.sai.length + hs.sai.length + (dau.n - dau.moi) ? 1 : 0);
