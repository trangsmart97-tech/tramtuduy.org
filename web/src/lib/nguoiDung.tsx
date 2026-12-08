import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { sb } from "./supabase";
import type { NhanSu } from "./hoSo";

type NguoiDung = {
  sanSang: boolean;
  email: string | null;
  vai: NhanSu | null;            // có giá trị nếu là một trong bốn cô
  con: { id: string; ho_ten: string }[]; // các con của phụ huynh
  daDatMatKhau: boolean;         // đã tự đặt mật khẩu (user_metadata.da_dat_mat_khau)
  dangXuat: () => Promise<void>;
};
const Ctx = createContext<NguoiDung>({ sanSang: false, email: null, vai: null, con: [], daDatMatKhau: false, dangXuat: async () => {} });
export const useNguoiDung = () => useContext(Ctx);

export function NguoiDungProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<Omit<NguoiDung, "dangXuat">>({ sanSang: false, email: null, vai: null, con: [], daDatMatKhau: false });
  useEffect(() => {
    const nap = async (email: string | null, daDat = false) => {
      if (!email) { setSt({ sanSang: true, email: null, vai: null, con: [], daDatMatKhau: false }); return; }
      const e = email.toLowerCase();
      const [{ data: ns }, { data: gd }] = await Promise.all([
        sb.from("nhan_su").select("*").eq("email", e).maybeSingle(),
        sb.from("gia_dinh").select("hoc_sinh_id, hoc_sinh(id, ho_ten)").eq("email", e),
      ]);
      const con = (gd ?? []).map((r: any) => ({ id: r.hoc_sinh?.id ?? r.hoc_sinh_id, ho_ten: r.hoc_sinh?.ho_ten ?? "Con" }));
      setSt({ sanSang: true, email: e, vai: (ns as NhanSu) ?? null, con, daDatMatKhau: daDat });
    };
    // Thư "Lần đầu vào / Quên mật khẩu" (cô Trang 08/12: email + mật khẩu). Mẫu thư trỏ về
    // tramtuduy.org/?token_hash=…&type=email: xác minh tại đây nên mở thư trên máy nào cũng được.
    // Thư mẫu mặc định (?code=…, PKCE) vẫn được thư viện tự đổi. Vào xong thì tới trang Tài khoản để đặt mật khẩu.
    const ts = new URLSearchParams(location.search);
    const tokenHash = ts.get("token_hash"), coMa = ts.has("code");
    // Đổi cả phần ?… nên trang nạp lại một lần, phiên đã lưu sẵn.
    const toi = (h: string) => location.replace(location.pathname + h);
    if (tokenHash) {
      sb.auth.verifyOtp({ token_hash: tokenHash, type: (ts.get("type") as "email" | "magiclink" | "recovery") || "email" })
        .then(({ error }) => toi(error ? "#/dang-nhap?het-han=1" : "#/tai-khoan"));
    }
    const daDat = (u: { user_metadata?: Record<string, unknown> } | undefined) => !!u?.user_metadata?.da_dat_mat_khau;
    sb.auth.getSession().then(({ data }) => nap(data.session?.user.email ?? null, daDat(data.session?.user)));
    const { data: sub } = sb.auth.onAuthStateChange((ev, s) => {
      nap(s?.user.email ?? null, daDat(s?.user));
      if (ev === "SIGNED_IN" && coMa) toi("#/tai-khoan");
    });
    return () => sub.subscription.unsubscribe();
  }, []);
  const dangXuat = async () => { await sb.auth.signOut(); location.hash = "#/"; };
  return <Ctx.Provider value={{ ...st, dangXuat }}>{children}</Ctx.Provider>;
}
