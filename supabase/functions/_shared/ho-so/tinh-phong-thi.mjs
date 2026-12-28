// Đối chiếu khối G12 của hồ sơ (hàm public.ld_ho_so_diem, migration 20261221000001) với bảng gốc.
// Tính lại bằng JavaScript riêng, không dùng hàm ld_*:
//   1. phongThi: bốn kỹ năng phòng thi KN03, KN06, KN07, KN08 từ luot_thi (lần 1, Tầng 3), ld_cau_lam, de_thi, dap_an_de;
//   2. khongCan: số lượt KN08 "không cần";
//   4. cacLan (G10): mỗi bài Tầng 3, Mốc có lần làm lại: số đo (Tầng 3 lần 1; Mốc lần 1 trong giờ thi chính thức), lần gần nhất,
//      số lần luyện thêm, đếm câu máy chấm theo luot_thi.dung_sai;
//   3. diemKT: mỗi phiếu Tầng 3, trạng thái từng điểm (nam, dang, can), số câu, số câu đúng, lần gỡ (ma, lan) từ cau_tra_loi.ma_diem_kt,
//      cham_tay, dap_an_de, de_thi.noi_dung.diemKT và các lần làm sau (luot_thi.dung_sai).
// Chỉ đọc. Không in mã học sinh.

// Biểu thức SQL (một cột jsonb) lấy dữ liệu gốc của một em; hsId là biểu thức SQL trỏ tới id học sinh.
// coGoDiem: kho đã có bảng go_diem_dot (gỡ điểm bằng câu mới, QĐ-119) thì đọc thêm các đợt gỡ.
export const SQL_PHONG_THI = (hsId, coGoDiem = false) => `jsonb_build_object(
  'luot', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'tuNop', l.tu_nop, 'raSoat', l.ra_soat,
      'tra', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(coalesce(l.tra_loi, '{}')) k),
      'dungSai', coalesce(l.dung_sai, '{}'),
      'phan', (select coalesce(jsonb_agg(jsonb_build_object('phut', p->'phut', 'muc', (select coalesce(jsonb_agg(jsonb_build_object('id', m->>'id', 'loai', m->>'loai')), '[]')
                 from jsonb_array_elements(p->'muc') m))), '[]') from jsonb_array_elements(d.noi_dung->'phan') p),
      'dap', (select coalesce(jsonb_object_agg(t.k, t.v->'dung'), '{}') from jsonb_each(coalesce(a.noi_dung->'cau', '{}')) t(k, v) where t.v->>'loai' = 'chon'),
      'cau', (select coalesce(jsonb_object_agg(x.ma_cau, jsonb_build_object('giay', x.giay, 'ghe', x.ghe, 'gach', to_jsonb(x.gach), 'dau', x.dau, 'qua', x.lan_dau_qua)), '{}')
              from public.ld_cau_lam x where x.luot_thi_id = l.id))), '[]')
    from public.luot_thi l join public.de_thi d on d.ma = l.ma_de left join public.dap_an_de a on a.ma_de = l.ma_de
    where l.hoc_sinh_id = ${hsId} and l.lan = 1 and l.nop is not null and l.bai_lam_id is not null and d.loai = 'tang3'),
  'bai', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'ma', b.ma_bai, 'dm', coalesce(d.noi_dung->'diemKT', '[]'),
      'nop1', (select extract(epoch from min(l.nop)) * 1000 from public.luot_thi l where l.bai_lam_id = b.id and l.lan = 1),
      'cau', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_cau, 'kt', to_jsonb(c.ma_diem_kt), 'dung', c.dung, 'diem', c.diem, 'toi', c.diem_toi_da,
                'bloom', c.bloom, 'chac', c.chac, 'kieu', a.noi_dung->'cau'->c.ma_cau->>'loai',
                'tay', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau),
                'cho', (select count(*) from public.cham_tay t where t.bai_lam_id = b.id and t.ma_cau = c.ma_cau and t.diem is null))), '[]')
              from public.cau_tra_loi c where c.bai_lam_id = b.id))), '[]')
    from public.bai_lam b join public.de_thi d on d.ma = b.ma_bai left join public.dap_an_de a on a.ma_de = b.ma_bai
    where b.hoc_sinh_id = ${hsId} and b.loai = 'tang3'),
  'lan', (select coalesce(jsonb_agg(jsonb_build_object('ma', l.ma_de, 'loai', d.loai, 'ten', d.tieu_de, 'lan', l.lan, 'nop', extract(epoch from l.nop) * 1000,
      'batDau', extract(epoch from l.bat_dau) * 1000, 'het', extract(epoch from coalesce(d.lop_dong, d.dong)) * 1000, 'dungSai', coalesce(l.dung_sai, '{}'),
      'may', (select coalesce(jsonb_agg(t.k), '[]') from jsonb_each(coalesce(a.noi_dung->'cau', '{}')) t(k, v)
              where coalesce(t.v->>'loai', '') not in ('viet', 'tuluan') and coalesce(t.v->'coChamTay', 'false'::jsonb) <> 'true'::jsonb))), '[]')
    from public.luot_thi l join public.de_thi d on d.ma = l.ma_de left join public.dap_an_de a on a.ma_de = l.ma_de
    where l.hoc_sinh_id = ${hsId} and l.nop is not null and d.loai in ('tang3', 'moc')
      and (d.loai = 'tang3' or now() >= coalesce(d.lop_dong, d.dong))),
  'sau', (select coalesce(jsonb_agg(jsonb_build_object('ma', l.ma_de, 'lan', l.lan, 'loai', d.loai, 'nop', extract(epoch from l.nop) * 1000,
      'dungSai', l.dung_sai,
      'kt', (select coalesce(jsonb_object_agg(t.k, t.v->'diemKT'), '{}') from jsonb_each(coalesce(a.noi_dung->'cau', '{}')) t(k, v) where t.v ? 'diemKT'))), '[]')
    from public.luot_thi l join public.de_thi d on d.ma = l.ma_de join public.dap_an_de a on a.ma_de = l.ma_de
    where l.hoc_sinh_id = ${hsId} and l.nop is not null and l.dung_sai is not null
      and ((d.loai = 'tang3' and l.lan >= 2) or (d.loai = 'tu_kiem' and d.ma ~ '^cot-loi-tuan-[0-9]+-.') or d.loai = 'moc')),
  'goDiem', ${coGoDiem ? `(select coalesce(jsonb_agg(jsonb_build_object('diem', g.diem, 'dot', g.dot, 'batDau', extract(epoch from g.bat_dau) * 1000,
      'xong', extract(epoch from g.xong_luc) * 1000, 'gapCo', extract(epoch from g.gap_co_luc) * 1000,
      'hoiLuc', extract(epoch from g.hoi_luc) * 1000, 'hoiDung', g.hoi_dung)), '[]')
    from public.go_diem_dot g where g.hoc_sinh_id = ${hsId})` : "'[]'::jsonb"})`;

const mangKt = (v) => Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : (typeof v === "string" && v.trim() ? [v.trim()] : []);
function dungSauCham(c) {
  if (c.dung !== null && c.dung !== undefined) return c.dung;
  if (c.tay > 0 && c.cho === 0 && !["viet", "tuluan"].includes(c.kieu || "")) return Number(c.diem ?? 0) >= Number(c.toi ?? 0);
  return null;
}

// Một lượt lần 1: như noi_bo.ld_kn_luot.
export function knLuot(l) {
  const cau = [];
  for (const p of l.phan) {
    const muc = p.muc.filter((m) => m.loai !== "doan");
    for (const m of muc) {
      const x = l.cau[m.id] || {}, dapV = l.dap[m.id];
      cau.push({ tt: cau.length, dm: muc.length ? Number(p.phut) * 60 / muc.length : null, giay: x.giay ?? 0, ghe: x.ghe ?? 0, gach: x.gach || [],
        dau: !!x.dau, qua: !!x.qua, tra: l.tra.includes(m.id), dung: l.dungSai[m.id] === true,
        dap: /^[0-9]+$/.test(String(dapV ?? "")) ? Number(dapV) : null });
    }
  }
  const quaGio = (c) => c.dm > 0 && c.giay > 2.5 * c.dm;
  const coMoi = cau.some((c) => c.ghe > 0);
  const k03 = cau.filter((c) => c.dap !== null && c.gach.length > 0);
  const r = { KN03: [k03.filter((c) => !c.gach.includes(c.dap)).length, k03.length], KN06: null, KN07: null, KN08: null, khongCan: false };
  if (coMoi) {
    if (!cau.some(quaGio) && !(l.tuNop && cau.some((c) => !c.tra))) r.KN06 = true;
    else if (cau.some((o) => quaGio(o) && cau.some((b) => b.tt > o.tt && !b.tra))) r.KN06 = false;
    if (cau.some((c) => (c.dau || c.qua) && c.ghe >= 2 && c.tra)) r.KN08 = true;
    else if (!cau.some((c) => c.dau || c.qua) && cau.every((c) => c.dung)) r.khongCan = true;
    else r.KN08 = false;
  }
  if (!l.tuNop && l.raSoat !== null && l.raSoat !== undefined) r.KN07 = l.raSoat >= 20 || (l.raSoat > 0 && cau.some((c) => c.ghe >= 2));
  return r;
}

export function tinhPhongThi(goc) {
  const phongThi = {}; let khongCan = 0;
  const cong = (kn, d, t) => { if (!phongThi[kn]) phongThi[kn] = [0, 0]; phongThi[kn][0] += d; phongThi[kn][1] += t; };
  for (const l of goc.luot) {
    const k = knLuot(l);
    cong("KN03", k.KN03[0], k.KN03[1]);
    for (const kn of ["KN06", "KN07", "KN08"]) if (k[kn] !== null) cong(kn, k[kn] ? 1 : 0, 1);
    if (k.khongCan) khongCan++;
  }
  for (const kn of Object.keys(phongThi)) if (phongThi[kn][1] === 0) delete phongThi[kn];
  const diemKT = {};
  for (const b of goc.bai) {
    const theoMa = new Map();
    for (const c of b.cau) {
      const d = dungSauCham(c);
      if (d === null) continue;
      for (const ma of mangKt(c.kt)) { if (!theoMa.has(ma)) theoMa.set(ma, []); theoMa.get(ma).push({ ...c, d }); }
    }
    if (!theoMa.size) continue;
    const ds = {};
    for (const [ma, cs] of theoMa) {
      const dung = cs.filter((c) => c.d).length, so = cs.length;
      const tTam = !!(b.dm.find((e) => e.ma === ma) || {}).trongTam, nhe = !!(b.dm.find((e) => e.ma === ma) || {}).nheTay;
      const vdChac = cs.some((c) => c.d && ["Vận dụng", "Phân tích", "Đánh giá", "Sáng tạo"].includes(c.bloom) && c.chac === "chac");
      const tt = dung === 0 ? (nhe ? "dang" : "can") : dung === so ? "nam" : (tTam && so >= 2 && vdChac) ? "nam" : "dang";
      let go = null;
      if (tt !== "nam") {
        // Gỡ bằng câu mới: đợt đã xong mà chưa hỏi lại sai. Lần hỏi lại sai gần nhất xoá mọi lần gỡ trước nó.
        const dot = (goc.goDiem || []).filter((g) => g.diem === ma && (g.xong ?? g.gapCo ?? g.batDau) > b.nop1);
        const hoiSai = Math.max(-Infinity, ...dot.filter((g) => g.hoiDung === false).map((g) => g.hoiLuc));
        const baiSau = goc.sau.filter((l) => {
          const cau = Object.entries(l.kt).filter(([, v]) => mangKt(v).includes(ma)).map(([k]) => k);
          return cau.length > 0 && cau.every((k) => l.dungSai[k] === true);
        });
        const ung = [...baiSau, ...dot.filter((g) => g.xong && g.hoiDung !== false).map((g) => ({ ma: "go-diem", lan: g.dot, nop: g.xong }))]
          .filter((l) => l.nop > b.nop1 && l.nop > hoiSai).sort((x, y) => x.nop - y.nop)[0];
        if (ung) go = { ma: ung.ma, lan: ung.lan };
      }
      ds[ma] = { tt, dung, so, go };
    }
    diemKT[b.ma] = ds;
  }
  // Các lần làm (G10)
  const ngay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
  const cacLan = {};
  const theoDe = new Map();
  for (const l of goc.lan || []) { if (!theoDe.has(l.ma)) theoDe.set(l.ma, []); theoDe.get(l.ma).push(l); }
  for (const [ma, ds] of theoDe) {
    const x = ds.map((l) => ({ ...l, dung: l.may.filter((k) => l.dungSai[k] === true).length, tong: l.may.length,
      chinh: l.loai === "moc" ? l.lan === 1 && l.batDau < l.het : l.lan === 1 }));
    const them = x.filter((l) => !l.chinh);
    if (!them.length) continue;
    const doi = (l) => l ? { lan: l.lan, dung: l.dung, tong: l.tong, ngay: ngay(l.nop) } : null;
    cacLan[ma] = { soLan: x.length, luyenThem: them.length, soDo: doi(x.find((l) => l.chinh)), ganNhat: doi(them.sort((a, b) => b.lan - a.lan)[0]) };
  }
  return { phongThi, khongCan, diemKT, cacLan };
}

// web: kết quả ld_ho_so_diem(p_ma); goc: cột SQL_PHONG_THI. Trả mảng chỗ lệch {cho, web, that}.
export function soPhongThi(web, goc) {
  const lech = [], ghi = (cho, w, t) => lech.push({ cho, web: w, that: t });
  const k = tinhPhongThi(goc), s = JSON.stringify;
  const pWeb = web.phongThi || {};
  for (const kn of new Set([...Object.keys(pWeb), ...Object.keys(k.phongThi)]))
    if (s(pWeb[kn] ?? null) !== s(k.phongThi[kn] ?? null))
      ghi(`Kỹ năng phòng thi ${kn}`, pWeb[kn] ? `${pWeb[kn][0]} đạt trên ${pWeb[kn][1]} lần` : "không hiện", k.phongThi[kn] ? `${k.phongThi[kn][0]} đạt trên ${k.phongThi[kn][1]} lần` : "chưa có lần quan sát");
  if ((web.khongCan ?? 0) !== k.khongCan) ghi("Lượt KN08 'không cần'", String(web.khongCan ?? 0), String(k.khongCan));
  const dWeb = Object.fromEntries((web.diemKT || []).map((b) => [b.ma, b]));
  for (const ma of new Set([...Object.keys(dWeb), ...Object.keys(k.diemKT)])) {
    const w = dWeb[ma], t = k.diemKT[ma] || {};
    if (!w) { ghi(`Điểm kiến thức phiếu ${ma}`, "không hiện", `${Object.keys(t).length} điểm`); continue; }
    const wd = Object.fromEntries(w.diem.map((d) => [d.ma, d]));
    const khac = [];
    for (const m of new Set([...Object.keys(wd), ...Object.keys(t)])) {
      const a = wd[m] ? `${wd[m].tt} ${wd[m].dung}/${wd[m].so}${wd[m].go ? " gỡ " + wd[m].go.ma + " lần " + wd[m].go.lan : ""}` : "không có";
      const b = t[m] ? `${t[m].tt} ${t[m].dung}/${t[m].so}${t[m].go ? " gỡ " + t[m].go.ma + " lần " + t[m].go.lan : ""}` : "không có";
      if (a !== b) khac.push(`${m}: hồ sơ ${a}, bảng ${b}`);
    }
    const namThat = Object.values(t).filter((d) => d.tt === "nam").length;
    if (w.nam !== namThat || w.tong !== Object.keys(t).length) khac.push(`số Đã nắm: hồ sơ ${w.nam} trên ${w.tong}, bảng ${namThat} trên ${Object.keys(t).length}`);
    if (khac.length) ghi(`Điểm kiến thức phiếu ${ma} (${khac.length} chỗ)`, khac.slice(0, 4).join("; ") + (khac.length > 4 ? "; …" : ""), "xem cau_tra_loi, luot_thi");
  }
  // Các lần làm (G10)
  const cWeb = web.cacLan || {};
  const ta = (c) => c ? `${c.soLan} lần, luyện thêm ${c.luyenThem}; số đo ${c.soDo ? `lần ${c.soDo.lan} ${c.soDo.dung} trên ${c.soDo.tong}` : "không có"}; gần nhất ${c.ganNhat ? `lần ${c.ganNhat.lan} ${c.ganNhat.dung} trên ${c.ganNhat.tong} (${c.ganNhat.ngay})` : "không có"}` : "không có lần làm lại";
  for (const ma of new Set([...Object.keys(cWeb), ...Object.keys(k.cacLan)]))
    if (ta(cWeb[ma]) !== ta(k.cacLan[ma])) ghi(`Các lần làm ${ma}`, ta(cWeb[ma]), ta(k.cacLan[ma]));
  return lech;
}
