// Lõi ảnh chụp tiến trình (G11, QĐ-097; cô Trang duyệt 13/12/2026, QĐ-102; chạy trên máy chủ theo QĐ-099).
// Một bản mã, hai nơi chạy: Edge Function chup-tien-trinh (pg_cron gọi theo bảng noi_bo.lich_chup, máy cô tắt vẫn chụp)
// và công cụ trên máy cô cong-cu/ho-so/chup-tien-trinh.mjs. Không dùng API riêng của Node hay Deno.
//
// Mỗi khối ghi nguồn (hàm trang web gọi, hoặc bảng gốc) và giờ đọc:
//   Tầng 3 theo chủ đề, chỗ cần gỡ ........ public.ld_ho_so (bac, cdBai, nghen) + bảng chu_de (tên chủ đề)
//   Điểm kiến thức, kỹ năng phòng thi ...... public.ld_ho_so_diem (G12; chưa áp thì ghi "chưa có")
//   Cốt lõi ................................ bảng luot_thi, de_thi (bài tu_kiem mã cot-loi-tuan-n-<môn>): lần đầu và lần gần nhất
//   Mốc .................................... public.ld_moc
//   Luyện nghe ............................. public.ln_doi_tai
//   Từ vựng ................................ public.tv_ho_so
// Chỉ đọc. Mã riêng của em (đường dẫn) chỉ dùng để gọi hàm như trang web gọi; không có trong kết quả.
//
// chup({ docSql, goiRpc, chi }): docSql(câu SQL) → Promise<dòng[]> (giao dịch chỉ đọc); goiRpc(tên hàm, mã) → Promise<json>, lỗi thì ném.
// chi: một mã học sinh (bản thử, ví dụ THU-CO); không có thì mọi em đang học, không gồm học sinh mẫu và THU-….

export const ngayVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
export const gioVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(11, 16);

export function sqlDanhSach(chi) {
  const dieuKien = chi ? `hs.ma_hs = '${String(chi).replace(/[^A-Za-z0-9_-]/g, "")}'` : "not hs.la_mau and hs.dang_hoc and hs.ma_hs not like 'THU-%'";
  return `
with ds as (select distinct on (hs.id) hs.*, m.ma from public.hoc_sinh hs join public.ma_thi m on m.hoc_sinh_id = hs.id
            where ${dieuKien} order by hs.id, m.ma)
select hs.ma_hs, hs.ho_ten, hs.ma,
  (select coalesce(jsonb_agg(jsonb_build_object('ma', d.ma, 'tieuDe', d.tieu_de, 'lan', l.lan, 'ngay', (l.nop at time zone 'Asia/Ho_Chi_Minh')::date,
       'dung', (select count(*) from jsonb_each(coalesce(l.dung_sai, '{}')) e where e.value = 'true'::jsonb),
       'tong', (select count(*) from jsonb_each(coalesce(l.dung_sai, '{}')))) order by d.ma, l.lan), '[]')
   from public.luot_thi l join public.de_thi d on d.ma = l.ma_de
   where l.hoc_sinh_id = hs.id and l.nop is not null and d.loai = 'tu_kiem' and d.ma ~ '^cot-loi-tuan-[0-9]+-.') as cot_loi,
  to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') as luc
from ds hs order by hs.ma_hs`;
}

export async function chup({ docSql, goiRpc, chi = null }) {
  // Gọi một hàm như trang web gọi; lỗi (hàm chưa áp, …) thì ghi {loi} cho khối ấy, không hỏng cả bản chụp.
  const goi = async (ham, ma) => {
    try { return { du: await goiRpc(ham, ma), luc: gioVN() }; }
    catch (e) { return { loi: String(e && e.message ? e.message : e).slice(0, 200), luc: gioVN() }; }
  };
  const rows = await docSql(sqlDanhSach(chi));
  const chuDe = Object.fromEntries((await docSql("select ma, ten_tre, nhom_mon from public.chu_de")).map((c) => [c.ma, { ten: c.ten_tre, mon: c.nhom_mon }]));
  const em = [];
  for (const r of rows) {
    const x = { maHs: r.ma_hs, hoTen: r.ho_ten, lucDoc: r.luc };
    x.hoSo = await goi("ld_ho_so", r.ma);
    x.diem = await goi("ld_ho_so_diem", r.ma);
    x.moc = await goi("ld_moc", r.ma);
    x.nghe = await goi("ln_doi_tai", r.ma);
    x.tuVung = await goi("tv_ho_so", r.ma);
    x.cotLoi = { du: typeof r.cot_loi === "string" ? JSON.parse(r.cot_loi) : r.cot_loi, luc: r.luc.slice(11) };
    em.push(x);
  }
  return { chi, em, chuDe, luc: rows[0]?.luc ?? `${ngayVN()} ${gioVN()}` };
}

export const TEN_BAC = ["", "Nhớ", "Hiểu", "Vận dụng", "Vận dụng cao"];
export const TEN_TT = { nam: "Đã nắm", dang: "Đang nắm", can: "Cần gỡ" };
export function viet(kq, chi = kq.chi) {
  const d = [];
  const [ngay, gio] = kq.luc.split(" ");
  d.push(`# Ảnh chụp tiến trình${chi ? " (bản thử " + chi + ")" : ""} · ${ngay.slice(8, 10)}/${ngay.slice(5, 7)}/${ngay.slice(0, 4)} ${gio}`, "");
  d.push("- Việc: G11 (QĐ-097, QĐ-102). Tuần tổng ôn soạn từ bản này. Số đếm thô, không phần trăm.");
  d.push("- Nguồn: Supabase dự án tramtuduy; mỗi khối ghi tên hàm hay bảng và giờ đọc. Công cụ: `supabase/functions/_shared/ho-so/chup-loi.mjs` (máy chủ: Edge Function chup-tien-trinh; máy cô: `cong-cu/ho-so/chup-tien-trinh.mjs`). Đủ số liệu trong tệp .json cùng tên.");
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
