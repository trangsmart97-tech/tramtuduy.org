// Ảnh chụp tiến trình trên máy chủ (G11, QĐ-097, QĐ-102; QĐ-099: máy cô tắt vẫn chụp). pg_cron gọi theo bảng noi_bo.lich_chup
// (noi_bo.chup_theo_lich, migration 20261221000005). Cùng một mã với công cụ trên máy cô: supabase/functions/_shared/ho-so/chup-loi.mjs.
//  - Đọc dữ liệu: một kết nối Postgres (SUPABASE_DB_URL), câu đọc trong giao dịch CHỈ ĐỌC.
//  - Gọi hồ sơ như trang web gọi: RPC tới SUPABASE_URL của dự án bằng khoá công khai SUPABASE_ANON_KEY (mỗi lần gọi tối đa 30 giây).
//  - Ghi kết quả: một dòng vào noi_bo.anh_tien_trinh (số liệu và bản đọc; không có mã riêng của em). Máy cô kéo về BẢNG SỰ THẬT
//    bằng `node cong-cu/ho-so/chup-tien-trinh.mjs --keo`.
// Ai gọi được: chỉ người có bí mật DOI_CHIEU_KHOA (dùng chung với Edge Function doi-chieu-ho-so, đầu x-doi-chieu-khoa).
// Thân yêu cầu: {lich: id dòng noi_bo.lich_chup} hoặc {chi: "THU-CO"} (chụp tay một em).
import postgres from "npm:postgres@3.4.5";
import { chup, viet } from "../_shared/ho-so/chup-loi.mjs";

const tra = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function bangNhau(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

// Gọi hồ sơ đúng như trang web gọi, nhưng chỉ tới địa chỉ của chính dự án (SUPABASE_URL có sẵn trong Edge Function),
// không lấy địa chỉ từ trang công khai: mã của các em không bao giờ đi đâu khác. Khoá công khai: SUPABASE_ANON_KEY.
function cauHinh() {
  const url = Deno.env.get("SUPABASE_URL"), khoa = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !khoa) throw new Error("Edge Function thiếu SUPABASE_URL hoặc SUPABASE_ANON_KEY");
  return { url, khoa };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return tra(405, { ok: false });
  const bm = Deno.env.get("DOI_CHIEU_KHOA") ?? "";
  if (bm.length < 32 || !bangNhau(req.headers.get("x-doi-chieu-khoa") ?? "", bm)) return tra(401, { ok: false });
  // deno-lint-ignore no-explicit-any
  const than: any = await req.json().catch(() => ({}));

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  let lich: number | null = null, chi: string | null = null;
  try {
    if (Number.isInteger(than?.lich)) {
      const r = await sql`select id, chi from noi_bo.lich_chup where id = ${than.lich}`;
      if (!r.length) return tra(404, { ok: false });
      lich = Number(r[0].id); chi = r[0].chi;
    } else if (typeof than?.chi === "string" && /^[A-Za-z0-9_-]+$/.test(than.chi)) chi = than.chi;
    const ch = cauHinh();
    // deno-lint-ignore no-explicit-any
    const docSql = (q: string) => sql.begin("read only", (t: any) => t.unsafe(q)) as Promise<any[]>;
    const goiRpc = async (ham: string, ma: string) => {
      const r = await fetch(`${ch.url}/rest/v1/rpc/${ham}`, { method: "POST",
        headers: { "Content-Type": "application/json", apikey: ch.khoa, Authorization: "Bearer " + ch.khoa }, body: JSON.stringify({ p_ma: ma }),
        signal: AbortSignal.timeout(30_000) });
      const j = await r.json();
      if (!r.ok) throw new Error(`${ham}: ${j && j.message ? j.message : r.status}`);
      return j;
    };
    const kq = await chup({ docSql, goiRpc, chi });
    await sql`insert into noi_bo.anh_tien_trinh (lich_id, ngay, chi, so_em, noi_dung, bao_cao)
              values (${lich}, ${kq.luc.slice(0, 10)}, ${chi}, ${kq.em.length}, ${sql.json(kq)}, ${viet(kq) + "\n"})`;
    return tra(200, { ok: true, soEm: kq.em.length });
  } catch (e) {
    const loi = String((e as Error)?.message ?? e).slice(0, 500);
    console.error("chup-tien-trinh:", loi);
    try { await sql`insert into noi_bo.anh_tien_trinh (lich_id, chi, loi) values (${lich}, ${chi}, ${loi})`; } catch { /* bỏ qua */ }
    return tra(500, { ok: false, loi });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
