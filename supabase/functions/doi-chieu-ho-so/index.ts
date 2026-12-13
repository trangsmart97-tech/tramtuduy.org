// Đối chiếu hồ sơ trên máy chủ (G5, QĐ-099, cô Trang duyệt 13/12/2026): pg_cron gọi mỗi giờ (noi_bo.doi_chieu_goi,
// migration 20261220100001), máy cô tắt vẫn chạy. Cùng một mã với công cụ trên máy cô:
// supabase/functions/_shared/ho-so/doi-chieu-loi.mjs (tính lại từng số từ bảng gốc rồi so với gói số trang web nhận).
//  - Đọc dữ liệu: một kết nối Postgres (SUPABASE_DB_URL), mọi câu đọc trong giao dịch CHỈ ĐỌC.
//  - Gọi hồ sơ như trang web gọi: RPC tới SUPABASE_URL của dự án bằng khoá công khai SUPABASE_ANON_KEY (mỗi lần gọi tối đa 30 giây).
//  - Ghi kết quả: một dòng vào noi_bo.doi_chieu_lan (báo cáo, tóm tắt không có mã học sinh); giữ 30 ngày.
//    Máy cô kéo về BẢNG SỰ THẬT khi mở máy (cong-cu/ho-so/doi-chieu.mjs --tu-dong).
// Ai gọi được: chỉ người có bí mật DOI_CHIEU_KHOA (đặt bằng `supabase secrets set`, cùng giá trị trong Vault tên doi_chieu_khoa).
// Mã học sinh chỉ nằm trong bộ nhớ lúc gọi hàm, không ghi vào nhật ký hay bảng.
import postgres from "npm:postgres@3.4.5";
import { chayDoiChieu, baoCao, tomTat } from "../_shared/ho-so/doi-chieu-loi.mjs";

const tra = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

// So bí mật không để lộ độ dài khớp qua thời gian.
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

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  try {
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
    const kq = await chayDoiChieu({ docSql, goiRpc });
    const md = baoCao(kq, { nguon: "máy chủ (Edge Function doi-chieu-ho-so, mỗi giờ)" });
    const tt = tomTat(kq);
    await sql`insert into noi_bo.doi_chieu_lan (nguon, so_hs, so_lech, so_de_y, tom_tat, bao_cao)
              values ('may_chu', ${tt.soHs}, ${tt.soLech}, ${tt.soDeY}, ${sql.json(tt)}, ${md})`;
    await sql`delete from noi_bo.doi_chieu_lan where luc < now() - interval '30 days'`;
    return tra(200, { ok: true, soHs: tt.soHs, soLech: tt.soLech, soDeY: tt.soDeY });
  } catch (e) {
    const loi = String((e as Error)?.message ?? e).slice(0, 500);
    console.error("doi-chieu-ho-so:", loi);
    try { await sql`insert into noi_bo.doi_chieu_lan (nguon, loi) values ('may_chu', ${loi})`; } catch { /* bỏ qua */ }
    return tra(500, { ok: false, loi });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
