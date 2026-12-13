#!/usr/bin/env node
// Sinh web/src/lib/lichBuoi.ts (các ngày có buổi học trên lớp, theo tuần) từ web/public/phong-hoc/lich-khung-v2.js
// (bản sinh từ KHUNG CHƯƠNG TRÌNH 18 TUẦN v2.xlsx). Dùng cho ô điểm danh trên Bàn làm việc (G7).
// Chạy lại khi lịch khung đổi: node cong-cu/ho-so/tao-lich-buoi.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const js = fs.readFileSync(path.join(KHO, "web/public/phong-hoc/lich-khung-v2.js"), "utf8");
const L = JSON.parse(js.slice(js.indexOf("{"), js.lastIndexOf("}") + 1));
const ngayVN = (iso) => new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(0, 10);
const gioVN = (iso) => new Date(Date.parse(iso) + 7 * 3600e3).toISOString().slice(11, 16);
const ngay = new Map();   // ngày → { tuan, ds: [{gio, ten}] }
const them = (iso, tuan, ten) => { const d = ngayVN(iso); if (!ngay.has(d)) ngay.set(d, { tuan, ds: [] }); const x = ngay.get(d); if (!x.ds.some((y) => y.ten === ten)) x.ds.push({ gio: gioVN(iso), ten }); };
for (const b of L.buoi) if (!b.tuHoc) them(b.mo, b.tuan, b.mon);
for (const m of L.moc) them(m.mo, m.tuan, m.ten);
for (const k of L.khac) if (/^Ôn trộn/.test(k.ten)) them(k.mo, "Sau Tết", k.ten);
const ds = [...ngay].sort(([a], [b]) => a.localeCompare(b)).map(([d, x]) => ({
  ngay: d, tuan: x.tuan, gio: x.ds.sort((a, b) => a.gio.localeCompare(b.gio))[0].gio, buoi: x.ds.map((y) => y.ten).join(", ") }));
const ra = `// SINH TỰ ĐỘNG bằng cong-cu/ho-so/tao-lich-buoi.mjs từ web/public/phong-hoc/lich-khung-v2.js (${L.nguon}). Không sửa tay.
// Mỗi ngày có buổi học trên lớp: tuần (số, hoặc "Sau Tết"), giờ bắt đầu, các môn của buổi. Không tính phiếu tự học ở nhà.
export type NgayHoc = { ngay: string; tuan: number | string; gio: string; buoi: string };
export const NGAY_HOC: NgayHoc[] = ${JSON.stringify(ds, null, 0).replace(/\},\{/g, "},\n  {").replace(/^\[/, "[\n  ").replace(/\]$/, ",\n]")};
`;
fs.writeFileSync(path.join(KHO, "web/src/lib/lichBuoi.ts"), ra);
console.log(`Đã ghi web/src/lib/lichBuoi.ts: ${ds.length} ngày học.`);
