// Thư báo máy học thứ 3 (cô Trang chốt 08/12/2026: mỗi bạn tối đa 2 máy học).
// Trigger bao_may_hoc_chan (migration 20261212000001) gọi hàm này với { id } khi một máy mới bị chặn lần đầu.
// Hàm đọc dòng may_hoc_chan bằng khoá máy chủ, giữ chỗ bằng thu_bao_luc (mỗi máy bị chặn đúng một thư),
// rồi gửi từ Gmail của cô Trang tới ba cô. Thư không chứa mã riêng hay đường dẫn riêng của học sinh.
// Bí mật dùng chung với thu-bao-yeu-cau: GMAIL_NGUOI_GUI, GMAIL_MAT_KHAU, THU_BAO_NHAN.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const BAN_LAM_VIEC = "https://tramtuduy.org/#/nhan-su/luyen-de?the=may-hoc";

const tra = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const thoat = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const gio = (s: string) =>
  new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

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

  const { data: dong, error } = await db.from("may_hoc_chan")
    .update({ thu_bao_luc: new Date().toISOString() })
    .eq("id", id).is("thu_bao_luc", null)
    .select("hoc_sinh_id, mo_ta, tao_luc").maybeSingle();
  if (error) return tra(500, { ok: false, loi: "doc" });
  if (!dong) return tra(200, { ok: true, daBao: true });

  const { data: hs } = await db.from("hoc_sinh").select("ho_ten").eq("id", dong.hoc_sinh_id).maybeSingle();
  const ten = hs?.ho_ten ?? "(chưa rõ tên)";
  const { data: cacMay } = await db.from("may_hoc").select("mo_ta, tao_luc, lan_cuoi")
    .eq("hoc_sinh_id", dong.hoc_sinh_id).order("lan_cuoi", { ascending: false });
  const dsMay = (cacMay ?? []).map((m, i) => `${i + 1}. ${m.mo_ta} (vào lần đầu ${gio(m.tao_luc)}, dùng gần nhất ${gio(m.lan_cuoi)})`);

  const chu = [
    `Bạn ${ten} vừa mở phòng học trên một máy mới: ${dong.mo_ta}, lúc ${gio(dong.tao_luc)}.`,
    "Mỗi bạn học trên tối đa 2 máy, nên máy mới đang chờ, chưa vào được bài.",
    "",
    "Hai máy bạn đang dùng:",
    ...dsMay,
    "",
    "Nếu gia đình đổi máy thật: cô Ngọc gỡ một máy cũ ở Bàn làm việc, mục Luyện đề, thẻ Máy học. Gỡ xong, bạn tải lại trang là vào học được.",
    "Nếu không rõ máy mới là của ai: cô gọi ba mẹ hỏi trước khi gỡ.",
    "",
    `Bàn làm việc: ${BAN_LAM_VIEC}`,
  ].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1f2a44">
<p>Bạn <b>${thoat(ten)}</b> vừa mở phòng học trên một máy mới: <b>${thoat(dong.mo_ta)}</b>, lúc ${thoat(gio(dong.tao_luc))}.<br>
Mỗi bạn học trên tối đa 2 máy, nên máy mới đang chờ, chưa vào được bài.</p>
<p><b>Hai máy bạn đang dùng:</b><br>${dsMay.map(thoat).join("<br>") || "(chưa có)"}</p>
<p>Nếu gia đình đổi máy thật: cô Ngọc gỡ một máy cũ ở Bàn làm việc, mục Luyện đề, thẻ Máy học. Gỡ xong, bạn tải lại trang là vào học được.<br>
<span style="color:#5a6478">Nếu không rõ máy mới là của ai: cô gọi ba mẹ hỏi trước khi gỡ.</span></p>
<p><a href="${BAN_LAM_VIEC}" style="display:inline-block;background:#2f4a8a;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Mở Bàn làm việc của cô</a></p>
</div>`;

  try {
    const may = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
    await may.sendMail({
      from: `"Trạm Tư Duy" <${nguoiGui}>`,
      to: nhan.join(", "),
      subject: `Máy học thứ 3: ${ten}`,
      text: chu,
      html,
    });
  } catch (e) {
    await db.from("may_hoc_chan").update({ thu_bao_luc: null }).eq("id", id);
    console.error("gui_thu", String(e));
    return tra(502, { ok: false, loi: "gui_thu" });
  }
  return tra(200, { ok: true, daBao: false });
});
