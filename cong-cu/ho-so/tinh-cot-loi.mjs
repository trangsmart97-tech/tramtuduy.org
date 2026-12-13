// Cốt lõi trên hồ sơ (G2, QĐ-102, QĐ-103): tính lại khối cotLoi của ld_ho_so (hàm noi_bo.cl_khoi, migration 20261220000001)
// thẳng từ bảng bài làm, bằng JavaScript riêng, rồi so. Dùng trong doi-chieu.mjs và bài thử PGlite.
//
// Luật (cùng migration): bài Cốt lõi = bài tu_kiem mã cot-loi-tuan-<n>-<môn>; lần đầu là số đo (cau_tra_loi), lần mới nhất là
// bai_lam.cac_lan[cuối].dungSai khi so_lan > 1. Thẻ mỗi mã (chủ đề) của tuần, không tính câu ôn (loaiCau = "on"):
// đúng hết = vung, đúng từ hai phần ba = gan, còn lại = go; daGo khi thẻ chưa Vững mà lần mới nhất đúng mọi câu của mã ấy.

export const RE_COT_LOI = /^cot-loi-tuan-\d+-(toan|tieng-anh|tieng-viet|khoa-hoc|ls-dl)$/;
const THU_MON = ["toan", "tieng-viet", "tieng-anh", "khoa-hoc", "ls-dl"];
export const laCotLoi = (b) => b.loai === "tu_kiem" && RE_COT_LOI.test(b.ma_bai || "");

// goc: mảng bài như sqlChinh của doi-chieu.mjs trả ({id, loai, ma_bai, luc, so_lan, cac_lan, cau: [{ma, cd, dung, loaiCau}]}).
export function tinhCotLoi(goc) {
  const bai = goc.filter(laCotLoi).map((b) => {
    const m = /^cot-loi-tuan-(\d+)-(.+)$/.exec(b.ma_bai);
    const soLan = b.so_lan ?? 1;
    const lanMoi = soLan > 1 && Array.isArray(b.cac_lan) && b.cac_lan.length ? b.cac_lan[b.cac_lan.length - 1] : null;
    const ds = (lanMoi && lanMoi.dungSai) || {};
    const cau = b.cau.filter((c) => c.dung === true || c.dung === false)
      .map((c) => ({ ...c, on: (c.loaiCau ?? "moi") === "on", moi: typeof ds[c.ma] === "boolean" ? ds[c.ma] : null }));
    const theoCd = new Map();
    for (const c of cau) if (!c.on && c.cd) { if (!theoCd.has(c.cd)) theoCd.set(c.cd, []); theoCd.get(c.cd).push(c); }
    const the = [...theoCd].sort(([a], [b2]) => (a < b2 ? -1 : a > b2 ? 1 : 0)).map(([cd, x]) => {
      const dung = x.filter((c) => c.dung).length, tong = x.length;
      return { cd, dung, tong, muc: dung === tong ? "vung" : 3 * dung >= 2 * tong ? "gan" : "go", daGo: dung < tong && x.every((c) => c.moi === true) };
    });
    const on = cau.filter((c) => c.on);
    const vals = Object.values(ds);
    return {
      id: b.id.slice(0, 8), ma: b.ma_bai, tuan: +m[1], mon: m[2], soLan, luc: b.luc,
      dung: cau.filter((c) => c.dung).length, tong: cau.length, on: [on.filter((c) => c.dung).length, on.length],
      cacLan: (Array.isArray(b.cac_lan) ? b.cac_lan : []).map((l) => { const v = Object.values((l && l.dungSai) || {});
        return { lan: l.lan, dung: v.filter((x) => x === true).length, tong: v.filter((x) => typeof x === "boolean").length }; }),
      moi: lanMoi ? { dung: vals.filter((v) => v === true).length, tong: vals.filter((v) => typeof v === "boolean").length } : null,
      the,
    };
  }).sort((a, b) => a.tuan - b.tuan || THU_MON.indexOf(a.mon) - THU_MON.indexOf(b.mon) || String(a.luc).localeCompare(String(b.luc)));
  const moiThe = bai.flatMap((b) => b.the);
  return {
    vung: moiThe.filter((t) => t.muc === "vung").length, gan: moiThe.filter((t) => t.muc === "gan").length,
    go: moiThe.filter((t) => t.muc === "go").length, daGo: moiThe.filter((t) => t.daGo).length, bai,
  };
}

// So khối cotLoi của hồ sơ (h.cotLoi) với số tính lại (k). Trả mảng chỗ lệch {cho, web, that}.
export function soCotLoi(h, k) {
  const lech = [], w = h.cotLoi || { vung: 0, gan: 0, go: 0, daGo: 0, bai: [] };
  const ten = { vung: "thẻ Vững", gan: "thẻ Gần vững", go: "thẻ Chỗ cần gỡ", daGo: "thẻ Đã gỡ" };
  for (const x of ["vung", "gan", "go", "daGo"]) if (Number(w[x]) !== k[x]) lech.push({ cho: `Cốt lõi: số ${ten[x]}`, web: String(w[x]), that: String(k[x]) });
  const tom = (b) => `${b.ma}: lần đầu ${b.dung} trên ${b.tong}, câu ôn ${b.on[0]} trên ${b.on[1]}, ${b.soLan} lần` +
    (b.moi ? `, lần mới nhất ${b.moi.dung} trên ${b.moi.tong}` : "") + `, các lần ${(b.cacLan || []).map((l) => `${l.lan}:${l.dung}/${l.tong}`).join(" ")}` + "; " + b.the.map((t) => `${t.cd} ${t.dung}/${t.tong} ${t.muc}${t.daGo ? " đã gỡ" : ""}`).join(", ");
  const a = (w.bai || []).map(tom), b = k.bai.map(tom);
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (a[i] !== b[i]) lech.push({ cho: `Cốt lõi: bài ${(w.bai[i] || k.bai[i]).ma}`, web: a[i] || "không hiện", that: b[i] || "không có bài" });
  return lech;
}
