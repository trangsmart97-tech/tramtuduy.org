// Thư báo yêu cầu tài khoản (cô Trang 08/12/2026).
// Trigger báo_yeu_cau_tai_khoan (migration 20261210000001) gọi hàm này với { id } mỗi khi phụ huynh gửi yêu cầu ở /dang-ky/.
// Hàm tự đọc dòng yêu cầu bằng khoá máy chủ, giữ chỗ bằng cột thu_bao_luc (mỗi yêu cầu chỉ một thư),
// rồi gửi từ Gmail của cô Trang (mật khẩu ứng dụng) tới các cô.
// Thư có: tên phụ huynh, tên con, số điện thoại (cô Trang 08/12: để gọi hoặc nhắn Zalo), đã khớp lớp chưa,
// máy đã tự mở tài khoản hay cần cô gọi, lối vào Bàn làm việc. Không ghi email phụ huynh.
// Bí mật (đặt trong Supabase, không nằm trong kho):
//   GMAIL_NGUOI_GUI   địa chỉ Gmail gửi thư
//   GMAIL_MAT_KHAU    mật khẩu ứng dụng 16 chữ của Gmail ấy
//   THU_BAO_NHAN      các địa chỉ nhận, cách nhau bằng dấu phẩy
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const BAN_LAM_VIEC = "https://tramtuduy.org/#/nhan-su";

const tra = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const thoat = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method !== "POST") return tra(405, { ok: false });
  let id = "";
  try { id = String((await req.json()).id ?? ""); } catch { /* bỏ qua */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return tra(400, { ok: false, loi: "id" });

  const nguoiGui = Deno.env.get("GMAIL_NGUOI_GUI") ?? "";
  const matKhau = (Deno.env.get("GMAIL_MAT_KHAU") ?? "").replace(/\s+/g, "");
  const nhan = (Deno.env.get("THU_BAO_NHAN") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!nguoiGui || !matKhau || nhan.length === 0) return tra(500, { ok: false, loi: "chua_cau_hinh" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Giữ chỗ: chỉ yêu cầu chưa báo mới được gửi, nên gọi lặp hay gọi bừa cũng không ra thư thừa.
  const { data: dong, error } = await db.from("yeu_cau_tai_khoan")
    .update({ thu_bao_luc: new Date().toISOString() })
    .eq("id", id).is("thu_bao_luc", null)
    .select("ten_phu_huynh, ten_con, dien_thoai, hoc_sinh_id, trang_thai, tao_luc").maybeSingle();
  if (error) return tra(500, { ok: false, loi: "doc" });
  if (!dong) return tra(200, { ok: true, daBao: true });

  let tenLop = "";
  if (dong.hoc_sinh_id) {
    const { data: hs } = await db.from("hoc_sinh").select("ho_ten").eq("id", dong.hoc_sinh_id).maybeSingle();
    tenLop = hs?.ho_ten ?? "";
  }
  const khop = dong.hoc_sinh_id
    ? `Đã khớp danh sách lớp${tenLop ? `: ${tenLop}` : ""}.`
    : "Chưa khớp danh sách lớp. Cô kiểm lại tên con trước khi cấp mật khẩu.";
  const tuMo = dong.trang_thai === "da_cap";
  const viec = tuMo
    ? "Email này đã có trong danh sách lớp: phụ huynh tự đăng nhập được ngay, cô không cần làm gì."
    : "Email này chưa có trong danh sách lớp: cô gọi hoặc nhắn Zalo phụ huynh, rồi thêm email vào danh sách lớp.";
  const dt = dong.dien_thoai ? dong.dien_thoai.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3") : "(phụ huynh không ghi)";
  const gio = new Date(dong.tao_luc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

  const chu = [
    "Trạm Tư Duy vừa nhận một yêu cầu tài khoản.",
    "",
    `Phụ huynh: ${dong.ten_phu_huynh}`,
    `Con: ${dong.ten_con}`,
    `Số điện thoại: ${dt}`,
    khop,
    viec,
    `Gửi lúc: ${gio}`,
    "",
    `Xem và cấp mật khẩu ở Bàn làm việc của cô: ${BAN_LAM_VIEC}`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1f2a44">
<p>Trạm Tư Duy vừa nhận một yêu cầu tài khoản.</p>
<p><b>Phụ huynh:</b> ${thoat(dong.ten_phu_huynh)}<br><b>Con:</b> ${thoat(dong.ten_con)}<br><b>Số điện thoại:</b> ${thoat(dt)}<br>${thoat(khop)}<br>
<b>${thoat(viec)}</b><br>
<span style="color:#5a6478">Gửi lúc: ${thoat(gio)}</span></p>
<p><a href="${BAN_LAM_VIEC}" style="display:inline-block;background:#2f4a8a;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Mở Bàn làm việc của cô</a></p>
</div>`;

  try {
    const may = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
    await may.sendMail({
      from: `"Trạm Tư Duy" <${nguoiGui}>`,
      to: nhan.join(", "),
      subject: `${tuMo ? "Phụ huynh đã vào" : "Cần cô gọi"}: ${dong.ten_con} (${dong.ten_phu_huynh})`,
      text: chu,
      html,
    });
  } catch (e) {
    // Trả chỗ để lần gọi sau gửi lại được.
    await db.from("yeu_cau_tai_khoan").update({ thu_bao_luc: null }).eq("id", id);
    console.error("gui_thu", String(e));
    return tra(502, { ok: false, loi: "gui_thu" });
  }
  return tra(200, { ok: true, daBao: false });
});
