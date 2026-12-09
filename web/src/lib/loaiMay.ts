// Máy này là máy nào (lối vào ba nhóm, cô Trang duyệt 09/12/2026). Nhớ ở cookie chung *.tramtuduy.org để thanh công cụ
// trên mọi trang con (luyende, luyennghe) đổi nút vàng theo máy:
//   ttd-loai = hoc (máy bạn học) | bame (máy ba mẹ) | co (máy của cô); ttd-ten = tên gọi của bạn (mã hoá URL).
// Mã riêng của bạn (máy học) giữ như cũ: localStorage "luyende-ma" + cookie "ttd-ma" (thanh-cong-cu.js, may-hoc.js đọc).
// Cookie "ttd-may" là mã máy của giới hạn 2 máy (may-hoc.js), không đụng tới.
export type LoaiMay = "hoc" | "bame" | "co";
const HOP = /^[a-z0-9]{24,64}$/;
const NAM = 34560000;
const mien = () => (/(^|\.)tramtuduy\.org$/.test(location.hostname) ? "; domain=.tramtuduy.org" : "");
const an = () => (location.protocol === "https:" ? "; Secure" : "");
const datCookie = (ten: string, gt: string, tuoi = NAM) => { document.cookie = `${ten}=${gt}; path=/; max-age=${tuoi}; SameSite=Lax${an()}${mien()}`; };
const docCookie = (ten: string) => { const m = document.cookie.match(new RegExp("(?:^|;\\s*)" + ten + "=([^;]*)")); return m ? m[1] : ""; };

export function docLoaiMay(): LoaiMay | "" {
  const v = docCookie("ttd-loai");
  return v === "hoc" || v === "bame" || v === "co" ? v : "";
}
export function docTen(): string { try { return decodeURIComponent(docCookie("ttd-ten")); } catch { return ""; } }

export function datLoaiMay(loai: LoaiMay, ten?: string) {
  datCookie("ttd-loai", loai);
  if (ten) datCookie("ttd-ten", encodeURIComponent(ten.slice(0, 40)));
  else datCookie("ttd-ten", "", 0);
  // máy ba mẹ, máy cô: không giữ mã riêng của bạn trong cookie chung (để trang con không tính đây là máy học)
  if (loai !== "hoc") datCookie("ttd-ma", "", 0);
}

export function ghiMaHoc(ma: string) {
  if (!HOP.test(ma)) return;
  try { localStorage.setItem("luyende-ma", ma); } catch { /* trình duyệt chặn lưu: vẫn còn cookie */ }
  datCookie("ttd-ma", ma);
}

export function docMaHoc(): string {
  let m = "";
  try { m = localStorage.getItem("luyende-ma") || ""; } catch { /* bỏ qua */ }
  if (HOP.test(m)) return m;
  const c = docCookie("ttd-ma");
  return HOP.test(c) ? c : "";
}

// Gọi edge function loi-vao (gui-link, moi, bame)
export async function goiLoiVao(body: Record<string, unknown>, coPhien = false): Promise<{ ok: boolean; loi?: string; [k: string]: unknown }> {
  const khoa = "sb_publishable_A_TxFkSIx-evT5vTUEzp3w_vUIOH3l_";
  const h: Record<string, string> = { "Content-Type": "application/json", apikey: khoa };
  const { SUPABASE_URL, sb } = await import("./supabase");   // thư viện Supabase nạp riêng, trang chủ không phải chờ (09/12)
  if (coPhien) { const { data } = await sb.auth.getSession(); if (data.session) h.Authorization = "Bearer " + data.session.access_token; }
  try {
    const r = await fetch(`${SUPABASE_URL}/functions/v1/loi-vao`, { method: "POST", headers: h, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return { ok: false, ...j };
  } catch {
    return { ok: false, loi: "mang" };
  }
}
