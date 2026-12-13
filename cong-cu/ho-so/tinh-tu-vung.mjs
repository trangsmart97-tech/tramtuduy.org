// Đối chiếu khối Từ vựng của hồ sơ (G3, hàm public.tv_ho_so, migration 20261219200001) với bảng gốc.
// Ba phép so (phiên "Từ vựng vào hồ sơ" đề nghị, 13/12/2026):
//   1. bac [Gặp, Hiểu, Chọn đúng, Tự dùng] của hồ sơ = đếm tv_hs_tu theo bậc;
//   2. tu [[mã, bậc]] từng từ = tv_hs_tu từng từ;
//   3. ngayHoc (42 ngày gần nhất) = các ngày tv_buoi có xong_luc.
// tv_ho_so tính bậc từ nhật ký tv_bac; tv_hs_tu là trạng thái hiện tại do tv_ghi viết. Hai nguồn phải trùng nhau.
// Chỉ đọc. Không in mã học sinh.

const TEN_BAC = ["Gặp", "Hiểu", "Chọn đúng", "Tự dùng"];

// Biểu thức SQL (một cột jsonb) lấy dữ liệu gốc của một em; hsId là biểu thức SQL trỏ tới id học sinh.
export const SQL_TU_VUNG = (hsId) => `jsonb_build_object(
    'tu', (select coalesce(jsonb_agg(jsonb_build_array(t.tu_id, t.bac) order by t.tu_id), '[]') from public.tv_hs_tu t where t.hoc_sinh_id = ${hsId}),
    'buoi', (select coalesce(jsonb_agg(b.ngay order by b.ngay), '[]') from public.tv_buoi b where b.hoc_sinh_id = ${hsId} and b.xong_luc is not null))`;

const ngayCong = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

// web: kết quả tv_ho_so(p_ma); goc: cột SQL_TU_VUNG. Trả mảng chỗ lệch {cho, web, that}.
export function soTuVung(web, goc) {
  const lech = [], ghi = (cho, w, t) => lech.push({ cho, web: w, that: t });
  const homNay = String(web.homNay);
  // 1. Số từ ở mỗi bậc
  const dem = [0, 0, 0, 0];
  for (const [, bac] of goc.tu) if (bac >= 1 && bac <= 4) dem[bac - 1]++;
  const bWeb = Array.isArray(web.bac) ? web.bac : [0, 0, 0, 0];
  TEN_BAC.forEach((ten, i) => { if ((bWeb[i] ?? 0) !== dem[i]) ghi(`Từ vựng, số từ bậc ${ten}`, `${bWeb[i] ?? 0} từ`, `${dem[i]} từ`); });
  // 2. Từng từ
  const tWeb = new Map((web.tu || []).map(([ma, bac]) => [ma, bac])), tThat = new Map(goc.tu);
  const khac = [];
  for (const [ma, bac] of tThat) if (tWeb.get(ma) !== bac) khac.push(`${ma}: hồ sơ ${tWeb.has(ma) ? "bậc " + tWeb.get(ma) : "không có"}, bảng bậc ${bac}`);
  for (const [ma, bac] of tWeb) if (!tThat.has(ma)) khac.push(`${ma}: hồ sơ bậc ${bac}, bảng không có`);
  if (khac.length) ghi(`Từ vựng, bậc từng từ (${khac.length} từ)`, khac.slice(0, 5).join("; ") + (khac.length > 5 ? "; …" : ""), "xem tv_hs_tu");
  // 3. Ngày học trong 42 ngày
  const tu = ngayCong(homNay, -42);
  const nWeb = (web.ngayHoc || []).map(String).sort(), nThat = goc.buoi.map(String).filter((d) => d > tu && d <= homNay).sort();
  if (JSON.stringify(nWeb) !== JSON.stringify(nThat)) ghi("Từ vựng, ngày học (42 ngày)", nWeb.join(", ") || "không có", nThat.join(", ") || "không có");
  return lech;
}
