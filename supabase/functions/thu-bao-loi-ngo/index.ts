// Thư báo lời ngỏ (cô Trang 12/12/2026): ba mẹ gửi "Đăng ký đánh giá đầu vào" ở tramtuduy.org/dang-ky-danh-gia/
// thì một thư về Gmail của cô Trang, để cô biết sớm nhất và hẹn tư vấn. Cô Trang làm việc trực tiếp trước, xong mới chuyển cô Ngọc.
// Trigger bao_loi_ngo (migration 20261218140001) gọi hàm này với { id } mỗi khi có lời ngỏ mới.
// Hàm tự đọc dòng bằng khoá máy chủ, giữ chỗ bằng cột thu_bao_luc (mỗi lời ngỏ chỉ một thư), rồi gửi từ Gmail của cô Trang.
// Dùng lại bí mật của thư báo yêu cầu tài khoản (đã đặt trong Supabase, không nằm trong kho):
//   GMAIL_NGUOI_GUI   địa chỉ Gmail gửi thư (Gmail của cô Trang)
//   GMAIL_MAT_KHAU    mật khẩu ứng dụng 16 chữ của Gmail ấy
// Trần thư: 20 thư/giờ, 60 thư/24 giờ (trigger bao_loi_ngo), vì Gmail dùng chung với thư đăng nhập.
//   THU_LOI_NGO_NHAN  (không bắt buộc) địa chỉ nhận, cách nhau bằng dấu phẩy; bỏ trống thì gửi về chính GMAIL_NGUOI_GUI
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const BAN_LAM_VIEC = "https://tramtuduy.org/#/nhan-su/loi-ngo";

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
  const nhanRieng = (Deno.env.get("THU_LOI_NGO_NHAN") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const nhan = nhanRieng.length ? nhanRieng : [nguoiGui].filter(Boolean);
  if (!nguoiGui || !matKhau || nhan.length === 0) return tra(500, { ok: false, loi: "chua_cau_hinh" });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // Giữ chỗ: chỉ lời ngỏ chưa báo mới được gửi, nên gọi lặp hay gọi bừa cũng không ra thư thừa.
  const { data: d, error } = await db.from("loi_ngo")
    .update({ thu_bao_luc: new Date().toISOString() })
    .eq("id", id).is("thu_bao_luc", null).eq("thu_bao_bo_qua", false)
    .select("loai, ho_ten, dien_thoai, email, ten_con, lop_truong, loi_nhan, vai, to_chuc, tao_luc").maybeSingle();
  if (error) return tra(500, { ok: false, loi: "doc" });
  if (!d) return tra(200, { ok: true, daBao: true });

  // Trần thư lần hai (trigger đã chặn trước): quá 20 thư trong 1 giờ thì không gửi, đánh dấu bỏ qua, không thử lại.
  const motGio = new Date(Date.now() - 3600_000).toISOString();
  const { count: daGui } = await db.from("loi_ngo").select("id", { count: "exact", head: true })
    .gte("thu_bao_luc", motGio).eq("thu_bao_bo_qua", false).neq("id", id);
  if ((daGui ?? 0) >= 20) {
    await db.from("loi_ngo").update({ thu_bao_bo_qua: true }).eq("id", id);
    return tra(200, { ok: true, boQua: true });
  }

  // Ba mẹ gửi nhiều lần: báo cô số lần, để cô không gọi trùng.
  const { count } = await db.from("loi_ngo").select("id", { count: "exact", head: true }).eq("dien_thoai", d.dien_thoai);
  const danhGia = d.loai === "danh_gia";
  const dt = String(d.dien_thoai).replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3");
  const gio = new Date(d.tao_luc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  const dong: [string, string][] = danhGia
    ? [["Ba mẹ", d.ho_ten], ["Con", d.ten_con ?? ""], ["Lớp", d.lop_truong ?? "(ba mẹ không ghi)"], ["Số điện thoại (Zalo)", dt]]
    : [["Người gửi", d.ho_ten], ["Tổ chức", d.to_chuc ?? "(không ghi)"], ["Số điện thoại (Zalo)", dt]];
  if (d.email) dong.push(["Email", d.email]);
  if ((count ?? 0) > 1) dong.push(["Lưu ý", `số này đã gửi ${count} lần`]);
  dong.push(["Gửi lúc", gio]);
  const tieuDe = danhGia ? "Ba mẹ vừa đăng ký đánh giá đầu vào" : "Có lời ngỏ hợp tác mới";
  const viec = "Cô Trang liên hệ ba mẹ để hẹn tư vấn. Làm việc xong, cô chuyển cô Ngọc (giáo vụ học tập) đánh dấu ở Bàn làm việc.";

  const chu = [
    `${tieuDe}.`, "",
    ...dong.map(([k, v]) => `${k}: ${v}`),
    ...(d.loi_nhan ? ["", `Lời nhắn: ${d.loi_nhan}`] : []),
    "", viec, "",
    `Bàn làm việc, mục Lời ngỏ: ${BAN_LAM_VIEC}`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#2b1c47">
<p><b>${thoat(tieuDe)}.</b></p>
<p>${dong.map(([k, v]) => `<b>${thoat(k)}:</b> ${thoat(String(v))}`).join("<br>")}</p>
${d.loi_nhan ? `<p><b>Lời nhắn:</b><br><span style="white-space:pre-wrap">${thoat(d.loi_nhan)}</span></p>` : ""}
<p>${thoat(viec)}</p>
<p><a href="https://zalo.me/${thoat(String(d.dien_thoai))}" style="display:inline-block;background:#2b1c47;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;margin-right:8px">Nhắn Zalo ${thoat(dt)}</a>
<a href="${BAN_LAM_VIEC}" style="display:inline-block;border:1.5px solid #2b1c47;color:#2b1c47;padding:9px 18px;border-radius:8px;text-decoration:none">Mở Bàn làm việc</a></p>
</div>`;

  try {
    const may = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
    await may.sendMail({
      from: `"Trạm Tư Duy" <${nguoiGui}>`,
      to: nhan.join(", "),
      subject: danhGia ? `Đăng ký đánh giá đầu vào: ${d.ten_con ?? ""} (${d.ho_ten}) · ${dt}` : `Lời ngỏ hợp tác: ${d.ho_ten} · ${dt}`,
      text: chu,
      html,
    });
  } catch (e) {
    // Trả chỗ để lần gọi sau gửi lại được.
    await db.from("loi_ngo").update({ thu_bao_luc: null }).eq("id", id);
    console.error("gui_thu", String(e));
    return tra(502, { ok: false, loi: "gui_thu" });
  }
  return tra(200, { ok: true, daBao: false });
});
