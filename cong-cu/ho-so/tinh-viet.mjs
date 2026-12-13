// Tính lại hai khối bài viết của hồ sơ (baiViet, kyNangViet; G9, QĐ-095) thẳng từ bảng gốc, bằng JavaScript riêng,
// không dùng hàm ld_*: doi-chieu.mjs gọi để so với hồ sơ; cong-cu/luyen-de/thu_ho_so_ky_nang_viet.mjs gọi để thử trên PGlite.
//
// SQL_VIET(hs) lấy dữ liệu gốc của một bạn (hs là biểu thức SQL cho id học sinh); tinhViet(goc) trả {baiViet, kyNangViet};
// soViet(hoSo, tinh) trả danh sách chỗ lệch [{cho, web, that}].

// Câu đoạn văn: câu tự luận của đề loại bai_viet, hoặc câu tự luận chủ đề viết TV21–TV33 (như noi_bo.kv_cau_viet).
export const SQL_VIET = (hs) => `jsonb_build_object(
  'bai', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'ma', b.ma_bai, 'ten', b.ten_bai, 'ngay', b.ngay, 'luc', b.tao_luc, 'duyet', b.duyet_luc is not null)), '[]')
          from public.bai_lam b where b.hoc_sinh_id = ${hs}),
  'luot', (select coalesce(jsonb_agg(jsonb_build_object('bai', l.bai_lam_id, 'nop', l.nop, 'muon', l.nop_muon, 'loaiDe', t.loai,
             'cau', (select coalesce(jsonb_agg(jsonb_build_object('loai', k.value->>'loai', 'cd', k.value->>'chuDe')), '[]')
                     from public.dap_an_de d, jsonb_each(d.noi_dung->'cau') k where d.ma_de = l.ma_de))), '[]')
           from public.luot_thi l join public.de_thi t on t.ma = l.ma_de where l.hoc_sinh_id = ${hs}),
  'vb', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.viet_bai v join public.bai_lam b on b.id = v.bai_lam_id where b.hoc_sinh_id = ${hs}),
  'vm', (select coalesce(jsonb_agg(jsonb_build_object('bai', m.bai_lam_id, 'lan', m.lan, 'kn', m.ma_kn, 'muc', m.muc)), '[]')
         from public.viet_muc m join public.bai_lam b on b.id = m.bai_lam_id where b.hoc_sinh_id = ${hs}),
  'ct', (select coalesce(jsonb_agg(jsonb_build_object('bai', c.bai_lam_id, 'cau', c.ma_cau, 'tc', c.tieu_chi, 'diem', c.diem, 'toi', c.diem_toi_da)), '[]')
         from public.cham_tay c join public.bai_lam b on b.id = c.bai_lam_id where b.hoc_sinh_id = ${hs}),
  'dm', (select coalesce(jsonb_agg(to_jsonb(k)), '[]') from public.viet_ky_nang k))`;

const laCauViet = (loaiDe, c) => c.loai === "tuluan" && (loaiDe === "bai_viet" || /^TV(2[1-9]|3[0-3])$/.test(c.cd ?? ""));
const tron05 = (x) => Math.round(x * 2 + 1e-9) / 2;
// Bản "con" của câu cô tự gõ: đổi chữ "bạn" xưng hô thành "con" (câu chọn từ kho thì lấy bản "con" trong kho).
// Không đổi "bạn bè" và "bạn" đứng trước tên riêng ("bạn Lan"): đó là người bạn, không phải lời xưng hô.
const HOA = "A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ";
const DUNG_SAU = `(?![a-zA-Z])(?! (bè|[${HOA}]))`;
export const sangCon = (s) => String(s ?? "").replace(new RegExp("bạn" + DUNG_SAU, "g"), "con").replace(new RegExp("Bạn" + DUNG_SAU, "g"), "Con");
const theoMoi = (a, b) => b.ngay.localeCompare(a.ngay) || b.luc.localeCompare(a.luc) || b.id.localeCompare(a.id);

export function tinhViet(g) {
  const baiById = new Map(g.bai.map((b) => [b.id, b]));
  const nop = new Set(g.luot.filter((l) => l.nop && l.bai && l.cau.some((c) => laCauViet(l.loaiDe, c))).map((l) => l.bai));
  // Bài đã duyệt có lần chấm; lần chốt = doc_lai nếu có, không thì cham
  const chot = new Map();
  for (const v of g.vb) {
    const b = baiById.get(v.bai_lam_id);
    if (!b || !b.duyet) continue;
    const cu = chot.get(b.id);
    if (!cu || v.lan === "doc_lai") chot.set(b.id, v);
  }
  const bais = [...chot.keys()].map((id) => baiById.get(id)).sort(theoMoi);
  const thuTu = new Map(); for (const k of g.dm) if (!thuTu.has(k.ten_nhom) || k.thu_tu < thuTu.get(k.ten_nhom)) thuTu.set(k.ten_nhom, k.thu_tu);
  const kho = (ma, kieu, cot) => g.dm.find((k) => k.ma === ma && (k.kieu === "chung" || k.kieu === kieu))?.[cot] ?? null;
  const muonCua = (id) => { const ls = g.luot.filter((l) => l.bai === id).sort((a, b) => String(b.nop ?? "").localeCompare(String(a.nop ?? ""))); return ls[0]?.muon ?? null; };
  const bai = bais.map((b) => {
    const v = chot.get(b.id);
    const ct = g.ct.filter((c) => c.bai === b.id && c.cau === v.ma_cau);
    const toiCau = ct.reduce((s, c) => s + Number(c.toi ?? 0), 0);
    const phan = ct.map((c) => ({ c, tt: thuTu.get(c.tc) ?? null }))
      .sort((x, y) => (x.tt ?? 1e9) - (y.tt ?? 1e9) || (x.c.tc < y.c.tc ? -1 : 1))
      .map(({ c }) => [c.tc, toiCau ? tron05(Number(c.diem ?? 0) * 12 / toiCau) : null, toiCau ? tron05(Number(c.toi ?? 0) * 12 / toiCau) : null]);
    return {
      id: b.id.slice(0, 8), ngay: b.ngay, kieu: v.kieu, lacDe: v.lac_de, danY: v.dan_y, tuSoat: v.tu_soat, kipGio: !muonCua(b.id),
      diem: phan.reduce((s, p) => s + (p[1] ?? 0), 0), toi: 12, phan,
      tot: v.nhan_xet_tot, tiep: v.nhan_xet_tiep,
      totCon: (v.tot_ma && kho(v.tot_ma, v.kieu, "tot_con")) || (sangCon(v.nhan_xet_tot) || null),
      tiepCon: (v.tiep_ma && kho(v.tiep_ma, v.kieu, "tiep_con")) || (sangCon(v.nhan_xet_tiep) || null),
    };
  });
  // Kỹ năng: ba bài gần nhất có mức của kỹ năng ấy
  const kn = [];
  for (let i = 1; i <= 12; i++) {
    const ma = "V" + i;
    const ds = bais.map((b) => ({ b, m: g.vm.find((m) => m.bai === b.id && m.lan === chot.get(b.id).lan && m.kn === ma) })).filter((x) => x.m).slice(0, 3);
    if (!ds.length) continue;
    const m1 = ds[0].m.muc, m2 = ds[1]?.m.muc;
    const kieu = chot.get(ds[0].b.id).kieu;
    const dm = g.dm.find((k) => k.ma === ma && k.kieu === (["V3", "V4", "V5"].includes(ma) ? kieu : "chung"));
    kn.push({ ma, ten: dm?.ten ?? null, nhom: dm?.ten_nhom ?? null, thuTu: dm?.thu_tu ?? i, muc: ds.map((x) => x.m.muc).reverse(),
      tt: m1 === 2 && m2 === 2 ? "vung" : m1 === 0 ? "chua" : "tap" });
  }
  kn.sort((a, b) => a.thuTu - b.thuTu);
  return {
    baiViet: { nop: nop.size, cham: bais.length, bai },
    kyNangViet: { vung: kn.filter((k) => k.tt === "vung").length, tong: 12, kn: kn.map(({ thuTu, ...k }) => k) },
  };
}

export function soViet(h, k) {
  const lech = [], ghi = (cho, web, that) => lech.push({ cho, web, that }), s = JSON.stringify;
  const bw = h.baiViet || {}, kw = h.kyNangViet || {};
  if (bw.nop !== k.baiViet.nop) ghi("Bài viết đã nộp", `${bw.nop ?? "không có"} bài`, `${k.baiViet.nop} bài`);
  if (bw.cham !== k.baiViet.cham) ghi("Bài viết cô đã chấm, đã duyệt", `${bw.cham ?? "không có"} bài`, `${k.baiViet.cham} bài`);
  const web = new Map((bw.bai || []).map((b) => [b.id, b]));
  k.baiViet.bai.forEach((b, i) => {
    const w = web.get(b.id);
    if (!w) { ghi(`Bài viết ${b.id}`, "không hiện", `${b.diem} trên 12 (đã duyệt)`); return; }
    if ((bw.bai || [])[i]?.id !== b.id) ghi(`Thứ tự bài viết ${b.id}`, `vị trí ${(bw.bai || []).indexOf(w) + 1}`, `vị trí ${i + 1}`);
    if (Number(w.diem) !== b.diem) ghi(`Điểm bài viết ${b.id}`, `${w.diem} trên ${w.toi}`, `${b.diem} trên 12`);
    if (s((w.phan || []).map((p) => [p[0], Number(p[1]), Number(p[2])])) !== s(b.phan)) ghi(`Năm phần điểm bài ${b.id}`, s(w.phan), s(b.phan));
    for (const f of ["danY", "tuSoat", "kipGio", "lacDe", "kieu", "tot", "tiep", "totCon", "tiepCon"])
      if ((w[f] ?? null) !== (b[f] ?? null)) ghi(`Bài viết ${b.id}: ${f}`, s(w[f] ?? null), s(b[f] ?? null));
    web.delete(b.id);
  });
  for (const w of web.values()) ghi(`Bài viết ${w.id}`, `${w.diem} trên ${w.toi}`, "chưa duyệt hoặc không có lần chấm");
  if (kw.vung !== k.kyNangViet.vung) ghi("Kỹ năng viết đã vững", `${kw.vung ?? "không có"} trên 12`, `${k.kyNangViet.vung} trên 12`);
  const a = (kw.kn || []).map((x) => `${x.ma} ${x.ten}: ${(x.muc || []).join(",")} ${x.tt}`), b = k.kyNangViet.kn.map((x) => `${x.ma} ${x.ten}: ${x.muc.join(",")} ${x.tt}`);
  if (s(a) !== s(b)) ghi("Mức từng kỹ năng viết", a.join("; ") || "không hiện", b.join("; ") || "chưa có bài đã duyệt");
  return lech;
}
