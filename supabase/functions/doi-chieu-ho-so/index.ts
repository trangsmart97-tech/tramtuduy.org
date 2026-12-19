// Đối chiếu hồ sơ trên máy chủ (G5, QĐ-099 câu 1, cô Trang duyệt 13–14/12/2026, QĐ-104): pg_cron gọi 23:00 mỗi đêm (noi_bo.doi_chieu_goi,
// migration 20261220100001), máy cô tắt vẫn chạy. Cùng một mã với công cụ trên máy cô:
// supabase/functions/_shared/ho-so/doi-chieu-loi.mjs (tính lại từng số từ bảng gốc rồi so với gói số trang web nhận).
//  - Đọc dữ liệu: một kết nối Postgres (SUPABASE_DB_URL), mọi câu đọc trong giao dịch CHỈ ĐỌC.
//  - Gọi hồ sơ như trang web gọi: RPC tới SUPABASE_URL của dự án bằng khoá công khai SUPABASE_ANON_KEY (mỗi lần gọi tối đa 30 giây).
//  - Ghi kết quả: một dòng vào noi_bo.doi_chieu_lan (báo cáo, tóm tắt không có mã học sinh); giữ 30 ngày.
//    Máy cô kéo về BẢNG SỰ THẬT khi mở máy (cong-cu/ho-so/doi-chieu.mjs --tu-dong).
//  - Lệch (học sinh thật HS-…) hoặc chạy hỏng: gửi thư từ Gmail của cô tới chính cô (DOI_CHIEU_NHAN nếu đặt, không thì GMAIL_NGUOI_GUI).
//    Bí mật thư dùng chung với thu-bao-yeu-cau: GMAIL_NGUOI_GUI, GMAIL_MAT_KHAU. Thân yêu cầu {"thu": true}: gửi một thư thử.
//    Thư chỉ ghi mã HS-xx, không ghi tên.
// Ai gọi được: chỉ người có bí mật DOI_CHIEU_KHOA (đặt bằng `supabase secrets set`, cùng giá trị trong Vault tên doi_chieu_khoa).
// Mã học sinh chỉ nằm trong bộ nhớ lúc gọi hàm, không ghi vào nhật ký hay bảng.
import postgres from "npm:postgres@3.4.5";
import nodemailer from "npm:nodemailer@6";
import { chayDoiChieu, baoCao, tomTat, thuBao, thuLoi, gioVN } from "../_shared/ho-so/doi-chieu-loi.mjs";

// Gửi thư cho cô. Trả "da_gui", "chua_cau_hinh" hoặc "loi_gui" (ghi vào tóm tắt, không làm hỏng lần đối chiếu).
async function guiThu(thu: { tieuDe: string; chu: string }) {
  const nguoiGui = Deno.env.get("GMAIL_NGUOI_GUI") ?? "";
  const matKhau = (Deno.env.get("GMAIL_MAT_KHAU") ?? "").replace(/\s+/g, "");
  const nhan = (Deno.env.get("DOI_CHIEU_NHAN") || nguoiGui).trim();
  if (!nguoiGui || !matKhau || !nhan) return "chua_cau_hinh";
  try {
    const may = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
    await may.sendMail({ from: `"Trạm Tư Duy · Đối chiếu hồ sơ" <${nguoiGui}>`, to: nhan, subject: thu.tieuDe, text: thu.chu });
    return "da_gui";
  } catch (e) {
    console.error("doi-chieu-ho-so gui_thu:", String(e).slice(0, 200));
    return "loi_gui";
  }
}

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

  let thuThu = false;
  try { thuThu = (await req.json())?.thu === true; } catch { /* thân rỗng: lần chạy thường */ }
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
    const md = baoCao(kq, { nguon: "máy chủ (Edge Function doi-chieu-ho-so, 23:00 mỗi đêm)" });
    const tt: Record<string, unknown> = tomTat(kq);
    const thu = thuBao(kq, { thu: thuThu });
    tt.thu = thu ? await guiThu(thu) : "khong_can";
    await sql`insert into noi_bo.doi_chieu_lan (nguon, so_hs, so_lech, so_de_y, tom_tat, bao_cao)
              values ('may_chu', ${tt.soHs}, ${tt.soLech}, ${tt.soDeY}, ${sql.json(tt)}, ${md})`;
    await sql`delete from noi_bo.doi_chieu_lan where luc < now() - interval '30 days'`;
    return tra(200, { ok: true, soHs: tt.soHs, soLech: tt.soLech, soDeY: tt.soDeY, thu: tt.thu });
  } catch (e) {
    const loi = String((e as Error)?.message ?? e).slice(0, 500);
    console.error("doi-chieu-ho-so:", loi);
    const daGui = await guiThu(thuLoi(loi, gioVN()));
    try { await sql`insert into noi_bo.doi_chieu_lan (nguon, loi, tom_tat) values ('may_chu', ${loi}, ${sql.json({ thu: daGui })})`; } catch { /* bỏ qua */ }
    return tra(500, { ok: false, loi, thu: daGui });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
