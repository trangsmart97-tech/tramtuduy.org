import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { NhanSu } from "./hoSo";
import { datLoaiMay, docLoaiMay } from "./loaiMay";

type NguoiDung = {
  sanSang: boolean;
  email: string | null;
  vai: NhanSu | null;            // có giá trị nếu là một trong bốn cô
  con: { id: string; ho_ten: string }[]; // các con của phụ huynh
  daDatMatKhau: boolean;         // đã tự đặt mật khẩu (user_metadata.da_dat_mat_khau)
  loiDoc: boolean;               // đọc danh sách lớp (nhan_su, gia_dinh) hỏng sau 2 lần thử: báo mạng, không báo "chưa khai báo"
  dangXuat: () => Promise<void>;
};
const Ctx = createContext<NguoiDung>({ sanSang: false, email: null, vai: null, con: [], daDatMatKhau: false, loiDoc: false, dangXuat: async () => {} });
export const useNguoiDung = () => useContext(Ctx);

export function NguoiDungProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<Omit<NguoiDung, "dangXuat">>({ sanSang: false, email: null, vai: null, con: [], daDatMatKhau: false, loiDoc: false });
  useEffect(() => {
    // Thư viện Supabase nạp riêng sau khi trang đã hiện (09/12): trang chủ không phải chờ gói mã đăng nhập.
    // Ở trang chủ thì chờ trang tải xong (tối đa 3 giây) để ảnh đầu trang không phải chia đường truyền.
    let huy = false, don = () => {};
    const laTrangChu = /^#?\/?(\?.*)?$/.test(location.hash) && !location.search.includes("token_hash") && !location.search.includes("code=");
    const choTai = laTrangChu && document.readyState !== "complete"
      ? new Promise<void>((xong) => { addEventListener("load", () => xong(), { once: true }); setTimeout(xong, 3000); })
      : Promise.resolve();
    choTai.then(() => import("./supabase")).then(({ sb }) => {
    if (huy) return;
    const nap = async (email: string | null, daDat = false) => {
      if (!email) { setSt({ sanSang: true, email: null, vai: null, con: [], daDatMatKhau: false, loiDoc: false }); return; }
      const e = email.toLowerCase();
      // Mạng chập hay kho bận thì thử lại một lần sau 1 giây (thư viện tự thử thêm khi kho báo 503),
      // không coi là "thư chưa khai báo" (sửa lỗi 12/12, review #16).
      for (let lan = 0; lan < 2; lan++) {
        if (lan) await new Promise((x) => setTimeout(x, 1000));
        const [rNs, rGd] = await Promise.all([
          sb.from("nhan_su").select("*").eq("email", e).maybeSingle(),
          sb.from("gia_dinh").select("hoc_sinh_id, hoc_sinh(id, ho_ten)").eq("email", e),
        ]).catch(() => [null, null]);   // mất mạng hẳn: thư viện có thể ném lỗi thay vì trả error
        if (!rNs || !rGd || rNs.error || rGd.error) continue;
        const ns = rNs.data, con = (rGd.data ?? []).map((r: any) => ({ id: r.hoc_sinh?.id ?? r.hoc_sinh_id, ho_ten: r.hoc_sinh?.ho_ten ?? "Con" }));
        if (ns && !docLoaiMay()) datLoaiMay("co");   // máy của cô: nút vàng "Bàn làm việc" (lối vào ba nhóm 09/12)
        setSt({ sanSang: true, email: e, vai: (ns as NhanSu) ?? null, con, daDatMatKhau: daDat, loiDoc: false });
        return;
      }
      // Hai lần đều hỏng: giữ vai, con đã đọc được trước đó (cùng thư), đánh dấu lỗi để trang báo tải lại.
      setSt((cu) => cu.email === e ? { ...cu, sanSang: true, daDatMatKhau: daDat, loiDoc: !cu.vai && cu.con.length === 0 }
        : { sanSang: true, email: e, vai: null, con: [], daDatMatKhau: daDat, loiDoc: true });
    };
    // Thư "Lần đầu vào / Quên mật khẩu" (cô Trang 08/12: email + mật khẩu). Mẫu thư trỏ về
    // tramtuduy.org/?token_hash=…&type=email: xác minh tại đây nên mở thư trên máy nào cũng được.
    // Thư mẫu mặc định (?code=…, PKCE) vẫn được thư viện tự đổi. Vào xong thì tới "Máy này là máy nào" (lối vào ba nhóm 09/12): cô → Tài khoản, ba mẹ chọn máy học hay máy ba mẹ.
    const ts = new URLSearchParams(location.search);
    const tokenHash = ts.get("token_hash"), coMa = ts.has("code");
    // Đổi cả phần ?… nên trang nạp lại một lần, phiên đã lưu sẵn.
    const toi = (h: string) => location.replace(location.pathname + h);
    if (tokenHash) {
      sb.auth.verifyOtp({ token_hash: tokenHash, type: (ts.get("type") as "email" | "magiclink" | "recovery") || "email" })
        .then(({ error }) => toi(error ? "#/dang-nhap?het-han=1" : "#/may-nay"));
    }
    const daDat = (u: { user_metadata?: Record<string, unknown> } | undefined) => !!u?.user_metadata?.da_dat_mat_khau;
    sb.auth.getSession().then(({ data }) => nap(data.session?.user.email ?? null, daDat(data.session?.user)));
    const { data: sub } = sb.auth.onAuthStateChange((ev, s) => {
      nap(s?.user.email ?? null, daDat(s?.user));
      if (ev === "SIGNED_IN" && coMa) toi("#/may-nay");
    });
    // Phiên có thể hết ở thẻ khác hay trang khác cùng máy (cô Trang 09/12: phụ huynh bạn Tuệ Phương gặp "Auth session missing!").
    // Đọc lại phiên khi kho phiên đổi hoặc ba mẹ quay lại thẻ này, để trang không còn hiện "đang đăng nhập" khi phiên đã hết.
    const xemLai = () => { sb.auth.getSession().then(({ data }) => nap(data.session?.user.email ?? null, daDat(data.session?.user))); };
    const khiKhoDoi = (e: StorageEvent) => { if (!e.key || /^sb-.*-auth-token$/.test(e.key)) xemLai(); };
    const khiHien = () => { if (!document.hidden) xemLai(); };
    window.addEventListener("storage", khiKhoDoi);
    document.addEventListener("visibilitychange", khiHien);
    don = () => { sub.subscription.unsubscribe(); window.removeEventListener("storage", khiKhoDoi); document.removeEventListener("visibilitychange", khiHien); };
    });
    return () => { huy = true; don(); };
  }, []);
  const dangXuat = async () => { const { sb } = await import("./supabase"); await sb.auth.signOut(); location.hash = "#/"; };
  return <Ctx.Provider value={{ ...st, dangXuat }}>{children}</Ctx.Provider>;
}
