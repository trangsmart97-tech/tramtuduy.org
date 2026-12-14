// Kiểm đề Tầng 3 mỗi ngày 17:00 (QĐ-099 câu 2, cô Trang duyệt 14/12/2026). pg_cron gọi noi_bo.kiem_de_goi (migration 20261222000001).
// Đọc kết quả noi_bo.kiem_de_tang3(); có chỗ sai thì gửi thư về Gmail của cô; luôn ghi một dòng vào noi_bo.kiem_de_lan.
// Thư chỉ ghi tên đề, tuần, lỗi: không có đáp án, không có dữ liệu học sinh.
// Dùng lại bí mật đã có: DOI_CHIEU_KHOA (khoá gọi), GMAIL_NGUOI_GUI, GMAIL_MAT_KHAU. THU_KIEM_DE_NHAN (không bắt buộc): địa chỉ nhận.
import postgres from "npm:postgres@3.4.5";
import nodemailer from "npm:nodemailer@6";

const tra = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function bangNhau(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return tra(405, { ok: false });
  const bm = Deno.env.get("DOI_CHIEU_KHOA") ?? "";
  if (bm.length < 32 || !bangNhau(req.headers.get("x-doi-chieu-khoa") ?? "", bm)) return tra(401, { ok: false });
  let thuThu = false;
  try { thuThu = (await req.json()).thuThu === true; } catch { /* không có thân: chạy thường */ }

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  try {
    const dong = (await sql`select d from noi_bo.kiem_de_tang3() as d`).map((r: { d: string }) => r.d);
    let daGui = false;
    if (dong.length || thuThu) {
      const nguoiGui = Deno.env.get("GMAIL_NGUOI_GUI") ?? "";
      const matKhau = (Deno.env.get("GMAIL_MAT_KHAU") ?? "").replace(/\s+/g, "");
      if (!nguoiGui || !matKhau) throw new Error("chưa cấu hình Gmail");
      const tieuDe = dong.length ? `Tầng 3: ${dong.length} chỗ cần xem trước giờ làm bài` : "Thư thử: kiểm đề Tầng 3 đang chạy";
      const chu = [`${tieuDe}.`, "", ...(dong.length ? dong.map((d: string) => `- ${d}`) : ["Đề 7 ngày tới đủ câu hỏi, đáp án và giờ mở."]),
        "", "Cô chuyển thư này cho phiên soạn đề để sửa."].join("\n");
      const may = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
      await may.sendMail({ from: `"Trạm Tư Duy" <${nguoiGui}>`, to: Deno.env.get("THU_KIEM_DE_NHAN") || nguoiGui, subject: tieuDe, text: chu });
      daGui = true;
    }
    await sql`insert into noi_bo.kiem_de_lan (so_cho, chi_tiet, da_gui_thu) values (${dong.length}, ${dong.join("\n")}, ${daGui})`;
    await sql`delete from noi_bo.kiem_de_lan where luc < now() - interval '60 days'`;
    return tra(200, { ok: true, soCho: dong.length, daGui });
  } catch (e) {
    const loi = String((e as Error)?.message ?? e).slice(0, 500);
    console.error("kiem-de-tang3:", loi);
    try { await sql`insert into noi_bo.kiem_de_lan (loi) values (${loi})`; } catch { /* bỏ qua */ }
    return tra(500, { ok: false, loi });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
