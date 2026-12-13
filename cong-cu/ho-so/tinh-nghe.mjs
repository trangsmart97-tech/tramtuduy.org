// Đối chiếu các khoá mới của khối nghe (Luyện nghe câu 5–6 và G8, migration 20261219300001) với bảng gốc.
// Khối nghe đọc từ public.ln_doi_tai(p_ma) (trang Đôi tai, hồ sơ bằng mã) và ln_ho_so_hs (hồ sơ quản lý), cùng một hàm noi_bo.ln_khoi_nghe.
// Tính lại bằng JavaScript từ bai_lam, ln_lam, cau_tra_loi, ln_cau, dap_an_nghe, không dùng hàm ln_*:
//   1. sanSang {dung, tong, tuMoiPhut} tuần này và lichSu[].sanSang từng tuần: câu điền ở lần nộp đầu, nghe ≤ 2 lượt, không nghe chậm;
//   2. soDuHaiLuot: số lần nộp nghe ≥ 2 lượt;
//   3. chac {tong, dung}: câu bấm "Chắc" ở lần nộp đầu;
//   4. tuiTu: cụm điền đúng hoặc tự sửa đúng, 60 cụm mới nhất, bỏ trùng không phân biệt hoa thường;
//   5. G8 "đã nghe": ln_vao.daLam (bài và số lần nộp) = bảng bai_lam; bai[] của khối nghe = các bài có lần nộp đầu.
// Khối chưa có khoá mới (migration chưa áp) thì chỉ so phần 5. Chỉ đọc. Không in mã học sinh.

// Biểu thức SQL (một cột jsonb): mọi lần nộp nghe của một em. Cột tra, tu_sua_chu đọc qua to_jsonb để chạy được cả khi chưa áp migration.
export const SQL_NGHE = (hsId) => `(select coalesce(jsonb_agg(jsonb_build_object('ma', b.ma_bai, 'ngay', b.ngay, 'luc', b.tao_luc,
      'lan', l.lan, 'lanNghe', l.lan_nghe, 'cham', l.cham, 'tmp', l.tu_moi_phut,
      'cau', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_cau, 'dung', c.dung, 'chac', c.chac,
                'kieu', d.noi_dung->'cau'->c.ma_cau->>'loai', 'dapAn', d.noi_dung->'cau'->c.ma_cau->'dapAn',
                'doan', d.noi_dung->'cau'->c.ma_cau->'doan',
                'coQ', q.bai_lam_id is not null, 'tra', to_jsonb(q)->>'tra', 'suaChu', to_jsonb(q)->>'tu_sua_chu', 'suaLuc', q.tu_sua_luc)), '[]')
              from public.cau_tra_loi c left join public.ln_cau q on q.bai_lam_id = c.bai_lam_id and q.ma_cau = c.ma_cau
              where c.bai_lam_id = b.id))), '[]')
    from public.bai_lam b left join public.ln_lam l on l.bai_lam_id = b.id
    left join public.dap_an_nghe d on d.ma_bai = b.ma_bai
    where b.hoc_sinh_id = ${hsId} and b.loai = 'nghe')`;

// Tuần học của khoá (như noi_bo.ln_tuan_lich): tuần 1 từ 14/12/2026; nghỉ Tết 01/02–14/02/2027 gộp vào tuần 7.
const ngaySo = (iso) => Date.parse(String(iso).slice(0, 10) + "T00:00:00Z") / 864e5;
export function tuanLich(iso) {
  const d = ngaySo(iso);
  if (d < ngaySo("2027-02-01")) return Math.max(1, Math.trunc((d - ngaySo("2026-12-14")) / 7) + 1);
  if (d < ngaySo("2027-02-15")) return 7;
  return 8 + Math.trunc((d - ngaySo("2027-02-15")) / 7);
}
// Chuẩn hoá chữ như noi_bo.ld_chuan: chữ thường, bỏ dấu câu và khoảng trắng hai đầu, gộp khoảng trắng, "3,5" = "3.5".
const chuan = (s) => { const x = String(s ?? "").toLowerCase().replace(/[‘’]/g, "'").replace(/^[\s.,;:!?"'“”()]+|[\s.,;:!?"'“”()]+$/g, "").replace(/\s+/g, " ");
  return /^-?[0-9]+,[0-9]+$/.test(x) ? x.replace(",", ".") : x; };
const mang = (x) => Array.isArray(x) ? x.map(String) : typeof x === "string" ? [x] : typeof x === "number" ? [String(x)] : [];

function sanSang(goc, w) {
  const bai = goc.filter((b) => b.lan === 1 && (b.lanNghe ?? 0) <= 2 && b.cham === false && tuanLich(b.ngay) === w);
  let dung = 0, tong = 0; const tmp = [];
  for (const b of bai) {
    const cau = b.cau.filter((c) => c.kieu === "dien" && c.dung !== null);
    if (!cau.length) continue;
    tong += cau.length; dung += cau.filter((c) => c.dung).length;
    if (b.tmp !== null && b.tmp !== undefined) tmp.push(Number(b.tmp));
  }
  const tb = tmp.length ? tmp.reduce((a, x) => a + x, 0) / tmp.length : null;
  return { dung, tong, tuMoiPhut: tb === null ? null : Math.round(tb) };
}

export function tinhNghe(goc) {
  const soDuHaiLuot = goc.filter((b) => (b.lanNghe ?? 0) >= 2).length;
  const chacCau = goc.filter((b) => b.lan === 1).flatMap((b) => b.cau).filter((c) => c.chac === "chac" && c.dung !== null);
  const chac = { tong: chacCau.length, dung: chacCau.filter((c) => c.dung).length };
  // Túi từ
  const gap = new Map();
  for (const b of goc) for (const c of b.cau) {
    if (!c.coQ || c.kieu !== "dien" || !(c.dung === true || c.suaLuc)) continue;
    const da = mang(c.dapAn);
    const cum = String(c.dung === true ? (c.tra != null ? (da.find((x) => chuan(x) === chuan(c.tra)) ?? c.tra) : da[0] ?? "")
      : (c.suaChu ?? da[0] ?? "")).trim();
    if (!cum) continue;
    const luc = c.dung === true ? b.luc : c.suaLuc, k = cum.toLowerCase();
    const cu = gap.get(k);
    if (!cu || luc > cu.luc) gap.set(k, { cum, bai: b.ma, doan: c.doan ?? null, luc });
  }
  const tui = [...gap.values()].sort((a, b) => (a.luc < b.luc ? 1 : a.luc > b.luc ? -1 : 0));
  const lanBai = {};
  for (const b of goc) lanBai[b.ma] = (lanBai[b.ma] || 0) + 1;
  // bai[] của khối nghe: lần nộp đầu có dòng ln_lam (bài nộp trước 11/12 không có).
  const baiDau = [...new Set(goc.filter((b) => b.lan === 1).map((b) => b.ma))].sort();
  return { soDuHaiLuot, chac, tui, lanBai, baiDau };
}

// web: khối ln_doi_tai; vao: kết quả ln_vao (trang Luyện nghe đọc "đã nghe" và số lần từ daLam); goc: cột SQL_NGHE.
// Trả mảng chỗ lệch {cho, web, that}.
export function soNghe(web, goc, vao) {
  const lech = [], ghi = (cho, w, t) => lech.push({ cho, web: w, that: t }), s = JSON.stringify;
  const k = tinhNghe(goc);
  // jsonb tự xếp lại thứ tự khoá: so từng ô, không so cả chuỗi.
  const ss = (x) => s(x ? [x.dung ?? null, x.tong ?? null, x.tuMoiPhut ?? null] : null);
  // 5. G8: "đã nghe" và số lần của từng bài (ln_vao.daLam), bài trong bai[] của khối nghe
  if (vao) {
    const a = Object.keys(vao.daLam || {}).sort().map((m) => `${m}: ${vao.daLam[m].lan} lần`);
    const b = Object.keys(k.lanBai).sort().map((m) => `${m}: ${k.lanBai[m]} lần`);
    if (s(a) !== s(b)) ghi("Nghe, bài đã nghe (ln_vao)", a.join("; ") || "không có", b.join("; ") || "không có");
  }
  const baiWeb = [...new Set((web.bai || []).map((b) => b.ma))].sort();
  const thieu = k.baiDau.filter((m) => !baiWeb.includes(m)), thua = baiWeb.filter((m) => !k.baiDau.includes(m));
  if ((thieu.length && (web.bai || []).length < 60) || thua.length) ghi("Nghe, bài trong khối nghe (bai[])", baiWeb.join(", ") || "không có", k.baiDau.join(", ") || "không có");
  if (!("sanSang" in web)) return lech;   // migration 20261219300001 chưa áp
  // 1. Sẵn sàng cho đề thật
  const sNay = sanSang(goc, web.tuanNay);
  if (ss(web.sanSang) !== ss(sNay)) ghi(`Nghe, Sẵn sàng tuần ${web.tuanNay}`, s(web.sanSang), s(sNay));
  for (const d of web.lichSu || []) {
    const t = sanSang(goc, d.tuan);
    if (ss(d.sanSang) !== ss(t)) ghi(`Nghe, Sẵn sàng tuần ${d.tuan} (lichSu)`, s(d.sanSang), s(t));
  }
  // 2, 3
  if (web.soDuHaiLuot !== k.soDuHaiLuot) ghi("Nghe, số lần nghe đủ 2 lượt", String(web.soDuHaiLuot), String(k.soDuHaiLuot));
  if (ss(web.chac) !== ss(k.chac)) ghi("Nghe, câu bấm Chắc", `${web.chac?.dung} trên ${web.chac?.tong}`, `${k.chac.dung} trên ${k.chac.tong}`);
  // 4. Túi từ: 60 cụm mới nhất; các cụm cùng giờ với cụm thứ 60 thì cụm nào lọt vào cũng được.
  const wTui = web.tuiTu || [], nTui = Math.min(60, k.tui.length);
  const moc = nTui ? k.tui[nTui - 1].luc : null;
  const phai = k.tui.filter((x) => x.luc > moc), duoc = new Map(k.tui.filter((x) => x.luc >= moc).map((x) => [x.cum.toLowerCase(), x]));
  const wMap = new Map(wTui.map((x) => [String(x.cum).toLowerCase(), x]));
  const sai = [];
  if (wTui.length !== nTui || wMap.size !== wTui.length) sai.push(`${wTui.length} cụm (cần ${nTui}, không trùng)`);
  for (const x of phai) if (!wMap.has(x.cum.toLowerCase())) sai.push(`thiếu “${x.cum}”`);
  for (const [kk, x] of wMap) {
    const t = duoc.get(kk);
    if (!t) sai.push(`thừa “${x.cum}”`);
    else if (x.cum !== t.cum || x.bai !== t.bai || x.luc !== t.luc || s(x.doan ?? null) !== s(t.doan)) sai.push(`“${x.cum}” khác (${x.bai}, ${x.luc}) / (${t.bai}, ${t.luc})`);
  }
  if (wTui.some((x, i) => i > 0 && x.luc > wTui[i - 1].luc)) sai.push("chưa xếp mới nhất trước");
  if (sai.length) ghi(`Nghe, Túi từ (${sai.length} chỗ)`, sai.slice(0, 4).join("; ") + (sai.length > 4 ? "; …" : ""), `${nTui} cụm từ bảng ln_cau`);
  return lech;
}
