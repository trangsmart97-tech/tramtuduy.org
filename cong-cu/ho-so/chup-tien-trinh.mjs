#!/usr/bin/env node
// Ảnh chụp tiến trình học của từng em giữa tuần học cuối mỗi chặng (G11, QĐ-097; cô Trang duyệt 13/12/2026, QĐ-102).
// Tuần tổng ôn soạn từ bản này. Lần đầu: giữa tuần 3 — thử bằng THU-CO ngày 23/12, chụp thật ngày 30/12/2026.
//
// Mỗi khối ghi nguồn (hàm trang web gọi, hoặc bảng gốc) và giờ chụp:
//   Tầng 3 theo chủ đề, chỗ cần gỡ ........ public.ld_ho_so (bac, cdBai, nghen) + bảng chu_de (tên chủ đề)
//   Điểm kiến thức, kỹ năng phòng thi ...... public.ld_ho_so_diem (G12; chưa áp thì ghi "chưa có")
//   Cốt lõi ................................ bảng luot_thi, de_thi (bài tu_kiem mã cot-loi-tuan-n-<môn>): lần đầu và lần gần nhất
//   Mốc .................................... public.ld_moc
//   Luyện nghe ............................. public.ln_doi_tai
//   Từ vựng ................................ public.tv_ho_so
// Chỉ đọc. Mã riêng của em (đường dẫn) chỉ dùng để gọi hàm như trang web gọi, không in, không ghi ra tệp.
//
// Chạy:  node cong-cu/ho-so/chup-tien-trinh.mjs                 (mọi em đang học, không gồm học sinh mẫu, THU-…)
//        node cong-cu/ho-so/chup-tien-trinh.mjs --chi THU-CO     (một em; bản thử)
//        node cong-cu/ho-so/chup-tien-trinh.mjs --theo-lich       (launchd gọi: chụp các lần trong lich-chup.json đã tới ngày mà chưa có tệp)
// Ra: 00 ĐIỀU PHỐI/BẢNG SỰ THẬT/ANH TIEN TRINH <yyyy-mm-dd>[ THU-CO].md và .json (đủ số liệu cho phiên soạn tổng ôn).

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const DU_AN = "pqildzyhzpudfkjinhyx";
const DAY = dirname(fileURLToPath(import.meta.url));
const KHO = resolve(DAY, "../..");
const argv = process.argv.slice(2);
const chiIdx = argv.indexOf("--chi");
const CHI = chiIdx >= 0 ? argv[chiIdx + 1] : null;
const THEO_LICH = argv.includes("--theo-lich");

function timThuMucGoc() {
  let d = KHO;
  for (let i = 0; i < 6; i++) { if (existsSync(join(d, "00 ĐIỀU PHỐI"))) return d; d = dirname(d); }
  throw new Error("Không tìm thấy thư mục 00 ĐIỀU PHỐI phía trên " + KHO);
}
const THU_MUC = process.env.CHUP_RA || join(timThuMucGoc(), "00 ĐIỀU PHỐI", "BẢNG SỰ THẬT");   // CHUP_RA: thư mục khác khi chạy thử
const ngayVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const gioVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(11, 16);
const tenTep = (ngay, chi) => join(THU_MUC, `ANH TIEN TRINH ${ngay}${chi ? " " + chi : ""}`);

function chayDoc(sql) {
  const tm = mkdtempSync(join(tmpdir(), "chup-"));
  const f = join(tm, "q.sql");
  writeFileSync(f, sql);
  try {
    let ra;
    try { ra = execFileSync("supabase", ["db", "query", `--remote=${DU_AN}`, "--read-only", "-o", "json", "-f", f],
      { cwd: KHO, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { ra = String(e.stdout || ""); if (!ra.includes("{")) throw new Error("Không chạy được supabase db query: " + String(e.stderr || e.message).slice(0, 300)); }
    const i = ra.search(/[[{]/);
    const j = JSON.parse(ra.slice(i));
    if (Array.isArray(j)) return j;
    if (j.error) throw new Error(j.error.message);
    return j.rows;
  } finally { rmSync(tm, { recursive: true, force: true }); }
}

let CH = null;
async function cauHinh() {
  if (CH) return CH;
  const js = await (await fetch("https://luyende.tramtuduy.org/cau-hinh.js")).text();
  const url = /supabase:\s*"([^"]+)"/.exec(js), khoa = /khoaCongKhai:\s*"([^"]+)"/.exec(js);
  if (!url || !khoa) throw new Error("Không đọc được cau-hinh.js của luyende.");
  return (CH = { url: url[1], khoa: khoa[1] });
}
// Gọi một hàm như trang web gọi; lỗi (hàm chưa áp, …) thì trả {loi} để khối ấy ghi "chưa có", không hỏng cả bản chụp.
async function goi(ham, ma) {
  const ch = await cauHinh();
  try {
    const r = await fetch(`${ch.url}/rest/v1/rpc/${ham}`, { method: "POST",
      headers: { "Content-Type": "application/json", apikey: ch.khoa, Authorization: "Bearer " + ch.khoa }, body: JSON.stringify({ p_ma: ma }) });
    const j = await r.json();
    if (!r.ok) return { loi: j && j.message ? j.message : String(r.status), luc: gioVN() };
    return { du: j, luc: gioVN() };
  } catch (e) { return { loi: e.message, luc: gioVN() }; }
}

async function chup(chi) {
  const dieuKien = chi ? `hs.ma_hs = '${chi.replace(/'/g, "")}'` : "not hs.la_mau and hs.dang_hoc and hs.ma_hs not like 'THU-%'";
  const rows = chayDoc(`
with ds as (select distinct on (hs.id) hs.*, m.ma from public.hoc_sinh hs join public.ma_thi m on m.hoc_sinh_id = hs.id
            where ${dieuKien} order by hs.id, m.ma)
select hs.ma_hs, hs.ho_ten, hs.ma,
  (select coalesce(jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'lan', l.lan, 'ngay', (l.nop at time zone 'Asia/Ho_Chi_Minh')::date,
       'dung', (select count(*) from jsonb_each(coalesce(l.dung_sai, '{}')) e where e.value = 'true'::jsonb),
       'tong', (select count(*) from jsonb_each(coalesce(l.dung_sai, '{}')))) order by d.ma, l.lan), '[]')
   from public.luot_thi l join public.de_thi d on d.ma = l.ma_de
   where l.hoc_sinh_id = hs.id and l.nop is not null and d.loai = 'tu_kiem' and d.ma ~ '^cot-loi-tuan-[0-9]+-.') as cot_loi,
  to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') as luc
from ds hs order by hs.ma_hs`);
  const chuDe = Object.fromEntries(chayDoc("select ma, ten_tre, nhom_mon from public.chu_de").map((c) => [c.ma, { ten: c.ten_tre, mon: c.nhom_mon }]));
  const em = [];
  for (const r of rows) {
    const x = { maHs: r.ma_hs, hoTen: r.ho_ten, lucDoc: r.luc };
    x.hoSo = await goi("ld_ho_so", r.ma);
    x.diem = await goi("ld_ho_so_diem", r.ma);
    x.moc = await goi("ld_moc", r.ma);
    x.nghe = await goi("ln_doi_tai", r.ma);
    x.tuVung = await goi("tv_ho_so", r.ma);
    x.cotLoi = { du: r.cot_loi, luc: r.luc.slice(11) };
    em.push(x);
  }
  return { em, chuDe, luc: rows[0]?.luc ?? `${ngayVN()} ${gioVN()}` };
}

const TEN_BAC = ["", "Nhớ", "Hiểu", "Vận dụng", "Vận dụng cao"];
const TEN_TT = { nam: "Đã nắm", dang: "Đang nắm", can: "Cần gỡ" };
function viet(kq, chi) {
  const d = [];
  const [ngay, gio] = kq.luc.split(" ");
  d.push(`# Ảnh chụp tiến trình${chi ? " (bản thử " + chi + ")" : ""} · ${ngay.slice(8, 10)}/${ngay.slice(5, 7)}/${ngay.slice(0, 4)} ${gio}`, "");
  d.push("- Việc: G11 (QĐ-097, QĐ-102). Tuần tổng ôn soạn từ bản này. Số đếm thô, không phần trăm.");
  d.push("- Nguồn: Supabase dự án tramtuduy; mỗi khối ghi tên hàm hay bảng và giờ đọc. Công cụ: `cong-tramtuduy/cong-cu/ho-so/chup-tien-trinh.mjs`. Đủ số liệu trong tệp .json cùng tên.");
  d.push(`- Số em: ${kq.em.length}.`, "");
  for (const x of kq.em) {
    d.push(`## ${x.hoTen} (${x.maHs})`, "");
    const h = x.hoSo.du;
    if (h) {
      const dem = [0, 0, 0, 0, 0]; for (const b of Object.values(h.bac || {})) dem[b]++;
      d.push(`- **Tầng 3 theo chủ đề** (ld_ho_so, ${x.hoSo.luc}): ${Object.keys(h.bac || {}).length} chủ đề đã học; ` +
        [1, 2, 3, 4].map((b) => `${TEN_BAC[b]} ${dem[b]}`).join(", ") + ".");
      const ng = Object.entries(h.nghen || {});
      d.push(`- **Chỗ cần gỡ** (ld_ho_so.nghen): ${ng.length ? ng.map(([cd, v]) => `${kq.chuDe[cd]?.ten || cd} (${cd}, ${v.dung} trên ${v.tong} câu ở ${v.bai}${v.loai === "cs" ? ", chắc mà sai" : ""})`).join("; ") : "không có"}.`);
    } else d.push(`- Tầng 3: chưa đọc được (${x.hoSo.loi}).`);
    const g = x.diem.du;
    if (g) {
      const phieu = (g.diemKT || []).map((p) => {
        const canGo = p.diem.filter((e) => e.trongTam && e.tt === "can" && !e.go).map((e) => e.ma);
        return `${p.ten}: ${p.nam} trên ${p.tong} điểm Đã nắm${canGo.length ? "; trọng tâm còn Cần gỡ " + canGo.join(", ") : ""}`;
      });
      d.push(`- **Điểm kiến thức** (ld_ho_so_diem, ${x.diem.luc}): ${phieu.length ? phieu.join(" · ") : "chưa có phiếu có mã điểm"}.`);
      const pt = Object.entries(g.phongThi || {});
      d.push(`- **Kỹ năng phòng thi**: ${pt.length ? pt.map(([k, v]) => `${k} đạt ${v[0]} trên ${v[1]} lần`).join(", ") : "chưa có lần quan sát"}.`);
      const cl = Object.entries(g.cacLan || {});
      if (cl.length) d.push(`- **Làm lại Tầng 3, Mốc**: ${cl.map(([ma, c]) => `${c.ten}: ${c.soDo ? `lần đầu ${c.soDo.dung} trên ${c.soDo.tong}` : "chưa có số đo"}, lần ${c.ganNhat.lan}: ${c.ganNhat.dung} trên ${c.ganNhat.tong}`).join(" · ")}.`);
    } else d.push(`- Điểm kiến thức, kỹ năng phòng thi: chưa có (${x.diem.loi}).`);
    const cot = new Map();
    for (const l of x.cotLoi.du) { if (!cot.has(l.ma)) cot.set(l.ma, []); cot.get(l.ma).push(l); }
    d.push(`- **Cốt lõi** (bảng luot_thi, ${x.cotLoi.luc}): ${cot.size ? [...cot].map(([ma, ls]) => `${ma}: lần đầu ${ls[0].dung} trên ${ls[0].tong}` + (ls.length > 1 ? `, lần ${ls.at(-1).lan}: ${ls.at(-1).dung} trên ${ls.at(-1).tong}` : "")).join(" · ") : "chưa làm bài nào"}.`);
    const m = x.moc.du;
    d.push(`- **Mốc** (ld_moc, ${x.moc.luc}): ${m ? (m.length ? m.map((b) => `${b.ten}${b.chinhThuc === false ? " (làm sau giờ thi)" : ""}: ` + b.mon.map((y) => `${y.mon} ${y.dung} trên ${y.tong}`).join(", ") + (b.luyenThem && b.luyenThem.length ? `; luyện thêm ${b.luyenThem.length} lần` : "")).join(" · ") : "chưa có bài đã hết giờ thi") : "chưa đọc được (" + x.moc.loi + ")"}.`);
    const n = x.nghe.du;
    d.push(`- **Luyện nghe** (ln_doi_tai, ${x.nghe.luc}): ${n ? (n.viec ? Object.entries(n.viec).map(([k, v]) => `${k} bậc ${v.bac ?? v}`).join(", ") : "xem .json") + (n.soBai !== undefined ? `; ${n.soBai} bài` : "") : "chưa đọc được (" + x.nghe.loi + ")"}.`);
    const t = x.tuVung.du;
    d.push(`- **Từ vựng** (tv_ho_so, ${x.tuVung.luc}): ${t ? `Gặp ${t.bac?.[0] ?? 0}, Hiểu ${t.bac?.[1] ?? 0}, Chọn đúng ${t.bac?.[2] ?? 0}, Tự dùng ${t.bac?.[3] ?? 0}` : "chưa đọc được (" + x.tuVung.loi + ")"}.`);
    d.push("");
  }
  return d.join("\n");
}

async function chayMot(chi) {
  const kq = await chup(chi);
  const ngay = kq.luc.slice(0, 10);
  mkdirSync(THU_MUC, { recursive: true });
  const goc = tenTep(ngay, chi);
  writeFileSync(goc + ".json", JSON.stringify(kq, null, 1));
  writeFileSync(goc + ".md", viet(kq, chi) + "\n");
  console.log("Đã ghi: " + goc + ".md và .json");
}

if (THEO_LICH) {
  // Lịch: lich-chup.json [{ngay, chi?}]. Chụp lần đã tới ngày (trễ tối đa 2 ngày, khi máy tắt đúng ngày) mà chưa có tệp.
  const lich = JSON.parse(readFileSync(process.env.CHUP_LICH || join(DAY, "lich-chup.json"), "utf8"));   // CHUP_LICH: lịch khác khi thử
  const nay = ngayVN();
  for (const l of lich) {
    const tre = (Date.parse(nay) - Date.parse(l.ngay)) / 864e5;
    if (tre < 0 || tre > 2) continue;
    const coRoi = [0, 1, 2].some((k) => existsSync(tenTep(new Date(Date.parse(l.ngay) + k * 864e5).toISOString().slice(0, 10), l.chi) + ".md"));
    if (coRoi) { console.log(`Lần ${l.ngay}${l.chi ? " " + l.chi : ""}: đã có tệp.`); continue; }
    if (gioVN() < (l.tuGio || "12:00") && tre === 0) { console.log(`Lần ${l.ngay}: chưa tới ${l.tuGio || "12:00"}.`); continue; }
    await chayMot(l.chi || null);
  }
} else await chayMot(CHI);
