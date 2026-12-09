// Lối vào ba nhóm (cô Trang duyệt 09/12/2026). Một hàm, ba việc, trang gọi thẳng (CORS):
//  - "gui-link" {email}: Đăng nhập bằng link. Hỏi tk_xin_link (khoá máy chủ): email có trong lớp hay đội ngũ thì tạo link
//    đăng nhập và gửi từ Gmail của Trạm. Email lạ: không gửi, không tạo tài khoản. Trang luôn nhận cùng một câu trả lời,
//    việc gửi chạy nền sau khi đã trả lời (EdgeRuntime.waitUntil) để thời gian chờ cũng như nhau.
//  - "moi" {hocSinhId, email, gui}: cô bấm "Thêm vào lớp" / "Gửi thư mời" / "Chép lời nhắn Zalo" ở Bàn làm việc.
//    Gọi tk_co_tao_moi BẰNG PHIÊN CỦA CÔ (hàm tự kiểm vai giáo vụ), gửi thư mời nếu gui = true, trả link cho cô chép.
//  - "bame" {moi}: ba mẹ mở link mời, chọn "Máy của ba mẹ". tk_moi_dung_bame (khoá máy chủ) đổi link lấy email trong thư,
//    rồi tạo phiên đăng nhập cho email ấy (token_hash; trang tự xác minh bằng verifyOtp).
// Bí mật dùng chung với thu-bao-*: GMAIL_NGUOI_GUI, GMAIL_MAT_KHAU. Không ghi email hay link vào nhật ký.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6";

const TRANG = "https://tramtuduy.org/";
const LOGO = "https://tramtuduy.org/trang-chu/hinh/logo-tram-tu-duy-ngang.png";
const ZALO = "070 3091 449";
const NGUON = new Set(["https://tramtuduy.org", "https://www.tramtuduy.org", "http://localhost:5173", "http://127.0.0.1:5173"]);
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

const thoat = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function cors(req: Request) {
  const o = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": NGUON.has(o) ? o : TRANG.slice(0, -1),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function nen(p: Promise<unknown>) {
  // deno-lint-ignore no-explicit-any
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(p); else p.catch(() => {});
}

const may = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// Tạo tài khoản nếu chưa có (đã xác nhận email), rồi tạo token_hash đăng nhập một lần
async function tokenDangNhap(db: SupabaseClient, email: string): Promise<string> {
  const { error: loiTao } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (loiTao && !/already|registered|exists/i.test(loiTao.message)) throw new Error("tao_tai_khoan");
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
  const h = data?.properties?.hashed_token;
  if (error || !h) throw new Error("tao_link");
  return h;
}

async function guiThu(den: string, tieuDe: string, chu: string, html: string) {
  const nguoiGui = Deno.env.get("GMAIL_NGUOI_GUI") ?? "";
  const matKhau = (Deno.env.get("GMAIL_MAT_KHAU") ?? "").replace(/\s+/g, "");
  if (!nguoiGui || !matKhau) throw new Error("chua_cau_hinh");
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: nguoiGui, pass: matKhau } });
  await t.sendMail({ from: `"Trạm Tư Duy" <${nguoiGui}>`, to: den, subject: tieuDe, text: chu, html });
}

const vo = (than: string) => `<div style="background:#f3f2f6;padding:24px 12px"><div style="max-width:520px;margin:auto;background:#fff;border:1px solid #e4e0ea;border-radius:18px;padding:28px 24px;font-family:Arial,sans-serif;font-size:17px;line-height:1.6;color:#2b2045">
<img src="${LOGO}" alt="Trạm Tư Duy" height="40" style="height:40px;width:auto">${than}</div></div>`;
const nut = (href: string, chu: string) =>
  `<p style="margin:22px 0"><a href="${href}" style="display:inline-block;background:#F3DDBE;color:#2b2045;font-weight:bold;font-size:18px;padding:14px 26px;border-radius:999px;text-decoration:none">${thoat(chu)}</a></p>`;
const phu = (s: string) => `<p style="background:#f6f2fb;border-radius:12px;padding:12px 14px;font-size:15px;color:#4a4260">${s}</p>`;

async function thuDangNhap(email: string, tokenHash: string) {
  const link = `${TRANG}?token_hash=${encodeURIComponent(tokenHash)}&type=magiclink`;
  const chu = ["Chào ba mẹ,", "", "Bấm link dưới để vào Trạm Tư Duy trên máy ba mẹ đang dùng:", link, "",
    "Link dùng một lần, trong 1 giờ. Ba mẹ không xin link này thì bỏ qua thư.", `Cần giúp, ba mẹ nhắn Zalo cô Trang: ${ZALO}.`].join("\n");
  const html = vo(`<p style="margin-top:18px">Chào ba mẹ,</p><p>Bấm nút dưới để vào Trạm Tư Duy trên máy ba mẹ đang dùng.</p>
${nut(link, "Vào Trạm Tư Duy")}${phu("Nút dùng một lần, trong 1 giờ. Ba mẹ không xin link này thì bỏ qua thư.")}
<p style="font-size:15px;color:#5d5670">Cần giúp, ba mẹ nhắn Zalo cô Trang: ${ZALO}.</p>`);
  await guiThu(email, "Link vào Trạm Tư Duy", chu, html);
}

// Thư mời theo nhóm (cô Trang 09/12): máy chủ tự chọn lời thư theo tk_nhom.
//   da_co_may: thư nâng cấp, máy con giữ nguyên · chua_co_may: thư nâng cấp + bấm nút trên máy con · moi: thư mời vào phòng học
type Nhom = "da_co_may" | "chua_co_may" | "moi";
async function thuMoi(email: string, tenGoi: string, link: string, nhom: Nhom) {
  const bay = Date.now();
  const truocBuoiDau = bay < Date.parse("2026-12-14T00:00:00+07:00");
  const toiNayDv = bay < Date.parse("2026-12-09T19:30:00+07:00");
  const nangCap = nhom !== "moi";
  const tieuDe = nangCap ? `Trạm Tư Duy nâng cấp phòng học của bạn ${tenGoi}` : `Mời ba mẹ vào phòng học của bạn ${tenGoi}`;
  const mo = nangCap
    ? "Trạm vừa nâng cấp lối vào phòng học để ba mẹ và con dùng nhẹ nhàng hơn, trên mọi máy."
    : `Bạn ${tenGoi} đã có chỗ ở lớp Chinh phục lớp 6. Phòng học của bạn đã sẵn sàng` + (truocBuoiDau ? ", buổi đầu là thứ Hai 14/12." : ".");
  const viec: string[] = nhom === "da_co_may"
    ? ["Máy con đang học vẫn giữ nguyên, ba mẹ không phải làm lại gì trên máy ấy.",
       "Ba mẹ chỉ cần một việc nhỏ: mở thư này trên điện thoại của ba mẹ, bấm nút dưới đây và chọn “Chỉ để ba mẹ xem”."]
    : ["Ba mẹ làm hai việc nhỏ, mỗi việc một lần:",
       `1. Trên iPad hoặc máy tính ${tenGoi} học: mở thư này, bấm nút dưới đây, chọn “Máy con dùng để học”.`,
       "2. Trên điện thoại của ba mẹ: mở thư này, bấm nút lần nữa, chọn “Chỉ để ba mẹ xem”."];
  const loi = [
    `Mở tramtuduy.org trên máy con là vào thẳng Phòng học của ${tenGoi}.`,
    `Trên điện thoại ba mẹ, nút vàng “Hồ sơ của ${tenGoi}” mở ngay hồ sơ học tập của con.`,
    nangCap ? "Không cần nhớ mật khẩu: gõ email, Trạm gửi link vào email. Mật khẩu cũ vẫn dùng được." : "Không cần tạo tài khoản, không cần mật khẩu.",
    "Cần thêm máy học thứ hai (tối đa 2 máy): quét mã QR ở “Trang ba mẹ”.",
  ];
  const dv = toiNayDv ? `Tối nay 19:45 có Đề đầu vào: ${tenGoi} mở Phòng học trên máy học, bấm “Vào phòng thi”.` : "";
  const chu = [`Chào ba mẹ bạn ${tenGoi},`, "", mo, "", ...viec, "", `Mở phòng học của ${tenGoi}:`, link, "",
    nangCap ? "Điều mới sau lần nâng cấp:" : "Từ đó:", ...loi.map((x) => "- " + x), "",
    ...(dv ? [dv, ""] : []), "Nút dùng được trong 7 ngày.", `Cần hỗ trợ, ba mẹ nhắn Zalo cô Trang: ${ZALO}.`].join("\n");
  const html = vo(`<p style="margin-top:18px">Chào ba mẹ bạn ${thoat(tenGoi)},</p><p>${thoat(mo).replace("Chinh phục lớp 6", "<b>Chinh phục lớp 6</b>")}</p>
${viec.map((x) => `<p style="margin:8px 0">${thoat(x)}</p>`).join("")}
${nut(link, `Mở phòng học của ${tenGoi}`)}
<p style="margin:0 0 6px;font-weight:bold">${nangCap ? "Điều mới sau lần nâng cấp" : "Từ đó"}</p>
<ul style="margin:0 0 14px;padding-left:20px">${loi.map((x) => `<li style="margin:4px 0">${thoat(x)}</li>`).join("")}</ul>
${dv ? phu(`<b>${thoat(dv)}</b>`) : ""}${phu("Nút dùng được trong 7 ngày, bấm trên điện thoại, iPad hay máy tính đều được.")}
<p style="font-size:15px;color:#5d5670">Cần hỗ trợ, ba mẹ nhắn Zalo cô Trang: ${ZALO}.</p>`);
  await guiThu(email, tieuDe, chu, html);
}

Deno.serve(async (req) => {
  const h = cors(req);
  const tra = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return tra(405, { ok: false });
  // deno-lint-ignore no-explicit-any
  let b: any = {};
  try { b = await req.json(); } catch { /* bỏ qua */ }

  if (b.viec === "gui-link") {
    const email = String(b.email ?? "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) return tra(400, { ok: false, loi: "email" });
    nen((async () => {
      const db = may();
      const { data, error } = await db.rpc("tk_xin_link", { p_email: email });
      if (error || !data?.gui) return;
      await thuDangNhap(email, await tokenDangNhap(db, email));
    })().catch((e) => console.error("gui_link", String(e?.message ?? e))));
    return tra(200, { ok: true });
  }

  if (b.viec === "moi") {
    const auth = req.headers.get("authorization") ?? "";
    if (!/^Bearer .+/.test(auth)) return tra(401, { ok: false, loi: "Cô đăng nhập trước nhé." });
    const khoa = Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "";
    const co = createClient(Deno.env.get("SUPABASE_URL")!, khoa, { auth: { persistSession: false }, global: { headers: { Authorization: auth } } });
    const { data, error } = await co.rpc("tk_co_tao_moi", { p_hoc_sinh: String(b.hocSinhId ?? ""), p_email: String(b.email ?? "") });
    if (error || !data?.moi) return tra(400, { ok: false, loi: error?.message ?? "Chưa tạo được link mời." });
    const link = `${TRANG}#/may-nay?moi=${data.moi}`;
    if (b.gui) {
      try { await thuMoi(data.email, data.tenGoi, link, (data.nhom ?? "moi") as Nhom); }
      catch (e) { console.error("thu_moi", String((e as Error)?.message ?? e)); return tra(502, { ok: false, loi: "Chưa gửi được thư mời. Cô thử lại sau ít phút." }); }
    }
    await co.rpc("tk_co_da_gui_moi", { p_id: data.id });
    return tra(200, { ok: true, link, tenGoi: data.tenGoi, hoTen: data.hoTen, hetHan: data.hetHan, nhom: data.nhom, daGui: !!b.gui });
  }

  if (b.viec === "bame") {
    const moi = String(b.moi ?? "");
    if (!/^[0-9a-f]{64}$/.test(moi)) return tra(200, { ok: false, loi: "khong_co" });
    const db = may();
    const { data, error } = await db.rpc("tk_moi_dung_bame", { p_moi: moi });
    if (error) return tra(500, { ok: false, loi: "may_chu" });
    if (!data?.ok) return tra(200, { ok: false, loi: data?.loi ?? "khong_co" });
    try {
      const tokenHash = await tokenDangNhap(db, data.email);
      return tra(200, { ok: true, tokenHash, tenGoi: data.tenGoi, hoTen: data.hoTen });
    } catch (e) {
      console.error("bame", String((e as Error)?.message ?? e));
      return tra(500, { ok: false, loi: "may_chu" });
    }
  }
  return tra(400, { ok: false, loi: "viec" });
});
