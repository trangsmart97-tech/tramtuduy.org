import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { sb } from "../lib/supabase";
import {
  LOAI_LOI, NHOM_MON, gomTheo, ngayVN, phanTram, tinhChuDe, NGAY_XET_MAU, homNayVN,
  type BaiLam, type BaoCao, type Cau, type ChamTay, type ChuDe, type ChuyenCan, type GhiChuCoach, type HocSinh, type NhanSu,
} from "../lib/hoSo";
import { DU_BAN, DU_CAU, canOnLai, tramConYeu } from "../lib/tramConYeu";
import { useNguoiDung } from "../lib/nguoiDung";
import { BangXemThu } from "../components/Khung";
import { NGAY_HOC, type NgayHoc } from "../lib/lichBuoi";
import { NutXemNhuHocSinh } from "./LuyenDe";

type DuLieuLop = { hs: HocSinh[]; bai: BaiLam[]; cau: Cau[]; cham: ChamTay[]; cc: ChuyenCan[]; coach: GhiChuCoach[]; bc: BaoCao[]; chuDe: ChuDe[]; doiNgu: NhanSu[] };

async function tatCa<T>(bang: string, chon = "*"): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(bang).select(chon).range(from, from + 999);
    if (error) throw error;
    out.push(...(data as T[]));
    if (!data || data.length < 1000) return out;
  }
}

const VAI = [
  { ma: "giang_day", nhan: "Cô Trang · Giảng dạy" },
  { ma: "cham_bai", nhan: "Cô Nguyên · Chấm bài" },
  { ma: "giao_vu", nhan: "Cô Ngọc · Giáo vụ" },
  { ma: "coach", nhan: "Cô Yori · Coach" },
];

export default function NhanSuTrang() {
  const { vai, email, sanSang } = useNguoiDung();
  if (sanSang && email && !vai) return <Navigate to="/tai-khoan" replace />;   // phụ huynh không vào Bàn làm việc (cô Trang 09/12)
  return <BanLamViec />;
}

function BanLamViec() {
  const { vai } = useNguoiDung();
  const [tab, setTab] = useState<string>(vai?.vai ?? "giang_day");
  const [d, setD] = useState<DuLieuLop | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  useEffect(() => { if (vai?.vai) setTab(vai.vai); }, [vai]);
  useEffect(() => {
    Promise.all([
      tatCa<HocSinh>("hoc_sinh"), tatCa<BaiLam>("bai_lam"), tatCa<Cau>("cau_tra_loi"), tatCa<ChamTay>("cham_tay"),
      tatCa<ChuyenCan>("chuyen_can"), tatCa<GhiChuCoach>("ghi_chu_coach"), tatCa<BaoCao>("bao_cao_tuan"), tatCa<ChuDe>("chu_de"), tatCa<NhanSu>("nhan_su"),
    ]).then(([hs, bai, cau, cham, cc, coach, bc, chuDe, doiNgu]) => setD({ hs: hs.sort((a, b) => a.ma_hs.localeCompare(b.ma_hs)), bai, cau, cham, cc, coach, bc, chuDe, doiNgu })).catch((e) => setLoi(String(e.message ?? e)));
  }, []);
  if (loi) return <div className="dang-tai">Không tải được dữ liệu lớp: {loi}</div>;
  if (!d) return <div className="dang-tai">Đang tải dữ liệu lớp…</div>;
  return (
    <main>
      {!vai && <BangXemThu noi="Cô đang xem bằng 6 học sinh mẫu. Khi đăng nhập bằng thư của mình, mỗi cô thấy dữ liệu thật và làm được phần việc của mình." />}
      <section className="ho-so-dau"><div className="khung">
        <h1 style={{ marginBottom: 4 }}>Bàn làm việc của cô</h1>
        <p className="nho" style={{ margin: 0 }}>Bốn cô cùng xem toàn bộ dữ liệu. Mỗi loại dữ liệu có một cô làm chủ; mọi lần sửa đều ghi vào nhật ký.</p>
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/theo-doi-tuan">Theo dõi tuần: giờ ngủ, phút học ở nhà, năng lượng của từng bạn theo lớp</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/luyen-de">Luyện đề: lượt thi, chấm câu tự luận, đường dẫn riêng của từng con</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/ky-nang-viet">Kỹ năng viết: cô Ngọc chấm 12 kỹ năng mỗi bài viết, cô Nguyên đọc lại, cô Trang duyệt</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/cham-phieu">Chấm phiếu giấy: cô ghi điểm từng mục, cô Trang duyệt thì phiếu lên hồ sơ của bạn nhỏ</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/tu-vung">Khay câu Từ vựng: câu các bạn tự viết, cô Nguyên trả lời theo từ</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/loi-ngo">Lời ngỏ từ khách: đăng ký đánh giá đầu vào, lời ngỏ hợp tác</Link></p>}
        {vai && <p className="nho" style={{ margin: "6px 0 0" }}><Link to="/nhan-su/gia-dinh">Gia đình và thư mời: thêm vào lớp, gửi link vào phòng học, xem ai đã vào</Link></p>}
        {vai && <NutXemNhuHocSinh />}
        <div className="the-vai" role="tablist">
          {VAI.map((v) => <button key={v.ma} role="tab" aria-selected={tab === v.ma} className={tab === v.ma ? "dang" : ""} onClick={() => setTab(v.ma)}>{v.nhan}</button>)}
        </div>
      </div></section>
      {tab === "giang_day" && <TongQuan d={d} />}
      {tab === "cham_bai" && <ChamBai d={d} />}
      {tab === "giao_vu" && <GiaoVu d={d} />}
      {tab === "coach" && <Coach d={d} />}
    </main>
  );
}

const soVN = (x: number) => String(+x.toFixed(2)).replace(".", ",");
// Học sinh thật đang học: bỏ học sinh mẫu và tài khoản thử.
const hocThat = (h: HocSinh) => !h.la_mau && !h.ma_hs.startsWith("THU-") && (h as HocSinh & { dang_hoc?: boolean }).dang_hoc !== false;

function useTongHop(d: DuLieuLop) {
  return useMemo(() => {
    const baiById = new Map(d.bai.map((b) => [b.id, b]));
    return d.hs.map((h) => {
      // QĐ-092 (13/12): "Thực chiến" là tinh thần của khoá, không phải loại bài; bỏ bài loại thuc_chien như hồ sơ (hoSo.ts).
      const bai = d.bai.filter((b) => b.hoc_sinh_id === h.id && b.loai !== "thuc_chien");
      const ids = new Set(bai.map((b) => b.id));
      // Như hồ sơ ba mẹ (HoSo.tsx): câu Luyện nghe không vào môn, chủ đề; lần làm lại bài nghe đã thấy đáp án (review 12/12 #20).
      const cau = d.cau.filter((c) => ids.has(c.bai_lam_id) && baiById.get(c.bai_lam_id)?.loai !== "nghe");
      const xep = cau.filter((c) => (baiById.get(c.bai_lam_id)?.do_tin_cay ?? 4) <= 2);
      // Tầng 3 theo tuần: cộng điểm lần đầu của mọi phiếu trong tuần (diem là lần đầu).
      const t3 = new Map<number, { diem: number; toiDa: number }>();
      for (const b of bai) if (b.loai === "tang3" && b.tuan != null && b.diem != null && b.diem_toi_da) {
        const g = t3.get(b.tuan) ?? { diem: 0, toiDa: 0 }; g.diem += b.diem; g.toiDa += b.diem_toi_da; t3.set(b.tuan, g);
      }
      const tc = [...t3].sort((a, b) => a[0] - b[0]).map(([tuan, g]) => ({ tuan, p: Math.round((100 * g.diem) / g.toiDa) }));
      const moc = bai.find((b) => b.loai === "moc");
      const nhom = gomTheo(xep, (c) => c.nhom_mon);
      const kq = tinhChuDe(d.chuDe, bai, cau, h.la_mau ? NGAY_XET_MAU : homNayVN());
      const giam2 = tc.length >= 3 && tc[tc.length - 1].p < tc[tc.length - 2].p && tc[tc.length - 2].p < tc[tc.length - 3].p;
      return { h, tc, moc: moc ? Math.round((100 * (moc.diem ?? 0)) / (moc.diem_toi_da ?? 1)) : null, nhom, vung: kq.filter((k) => k.tt === "vung").length, giam2, cau: xep };
    });
  }, [d]);
}

// Giờ của lượt làm (mốc thời gian có giờ) theo giờ Việt Nam; bài cũ chỉ có ngày thì ghi ngày.
const gioLuot = (s: string) => s.length <= 10 ? ngayVN(s)
  : new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

function TramConYeu({ d }: { d: DuLieuLop }) {
  const { vai } = useNguoiDung();
  const [tuan, setTuan] = useState<number | null>(null);
  const [xemHet, setXemHet] = useState(false);
  // Khách xem thử chỉ có học sinh mẫu; các cô thì chỉ tính học sinh thật đang học.
  const ids = useMemo(() => (vai ? d.hs.filter(hocThat) : d.hs).map((h) => h.id), [d.hs, vai]);
  const b = useMemo(() => tramConYeu(ids, d.bai, d.cau, d.chuDe, tuan), [ids, d.bai, d.cau, d.chuDe, tuan]);
  const hien = xemHet ? b.tram : b.tram.slice(0, 8);
  const chon = (t: number | null) => { setTuan(t); setXemHet(false); };
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Trạm cả lớp còn yếu</h2>{b.moiNhat && <span className="nguon">Tính đến lượt làm lúc {gioLuot(b.moiNhat)}</span>}</div>
      {b.tuanCo.length > 0 && (
        <div className="the-vai" role="group" aria-label="Chọn tuần" style={{ margin: "0 0 14px" }}>
          {[null, ...b.tuanCo].map((t) => <button key={t ?? "tat"} type="button" style={{ minHeight: 44 }} aria-pressed={tuan === t} className={tuan === t ? "dang" : ""} onClick={() => chon(t)}>{t === null ? "Tất cả các tuần đã học" : `Tuần ${t}`}</button>)}
        </div>
      )}
      {b.tram.length === 0 ? (
        <p>{b.chuaDu > 0 ? `Chưa đủ câu trả lời để xếp: ${b.chuaDu} Trạm đã có bạn làm, nhưng mỗi Trạm cần ít nhất ${DU_BAN} bạn và ${DU_CAU} câu.` : "Lớp chưa có câu trả lời nào của các Trạm đã học. Khi các bạn nộp phiếu Tầng 3, bảng tự hiện."}</p>
      ) : (<>
        <p style={{ margin: "0 0 12px" }}>{b.canOn > 0 ? `${b.canOn} Trạm dưới 7 trên 10 câu đúng, nên đưa vào câu Khởi động hai tuần tới.` : "Chưa Trạm nào dưới 7 trên 10 câu đúng. Bảng xếp từ Trạm đúng ít nhất."}</p>
        <div className="bang-bao"><table>
          <thead><tr><th>Trạm</th><th>Cả lớp làm được</th></tr></thead>
          <tbody>{hien.map((t) => <tr key={t.ma}><td><strong>{t.ten}</strong><div className="rat-nho">{t.nhomMon}{t.tuan ? ` · Tuần ${t.tuan}` : ""}</div>{canOnLai(t) && <div className="rat-nho" style={{ color: "var(--tt-on)" }}>Cần ôn lại</div>}</td><td>{t.dung} trên {t.n} câu đúng, {t.soBan} bạn đã làm</td></tr>)}</tbody>
        </table></div>
        {b.tram.length > 8 && <button type="button" className="nut phu" style={{ marginTop: 10 }} onClick={() => setXemHet(!xemHet)}>{xemHet ? "Thu gọn" : `Xem đủ ${b.tram.length} Trạm`}</button>}
        {b.chuaDu > 0 && <p className="nho" style={{ margin: "10px 0 0" }}>Còn {b.chuaDu} Trạm mới có ít câu trả lời nên chưa xếp.</p>}
      </>)}
      <p className="rat-nho" style={{ marginTop: 8 }}>{vai ? "Chỉ tính học sinh thật đang học. " : ""}Không tính Đề đầu vào, bài Luyện nghe, câu thực chiến, câu cô chưa chấm và Trạm chưa dạy.</p>
    </div></section>
  );
}

function TongQuan({ d }: { d: DuLieuLop }) {
  const { vai } = useNguoiDung();
  const thHet = useTongHop(d);
  const th = vai ? thHet.filter((t) => hocThat(t.h)) : thHet;
  const choDuyet = d.bc.filter((b) => b.trang_thai === "nhap");
  return (
    <>
      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Cả lớp</h2><span className="nguon">{th.length} bạn · {choDuyet.length} báo cáo tuần chờ cô duyệt</span></div>
        <div className="bang-bao"><table>
          <thead><tr><th>Học sinh</th>{NHOM_MON.map((n) => <th key={n} className="so">{n}</th>)}<th className="so">Mốc 1</th><th>Tầng 3 các tuần</th><th className="so">Trạm vững</th><th>Báo cáo</th></tr></thead>
          <tbody>{th.map((t) => {
            const nhap = choDuyet.find((b) => b.hoc_sinh_id === t.h.id);
            return (
              <tr key={t.h.id}>
                <td><Link to={`/ho-so/${t.h.id}`}><strong>{t.h.ho_ten}</strong></Link>{t.giam2 && <div className="rat-nho" style={{ fontWeight: 700 }}>↓ Tầng 3 giảm hai tuần liền</div>}</td>
                {NHOM_MON.map((n) => { const g = t.nhom.get(n); if (!g) return <td key={n} className="so rat-nho">Chưa có câu</td>; return <td key={n} className="so" style={{ fontWeight: g.dung * 10 < g.n * 7 ? 700 : 400 }}>{g.dung} trên {g.n}</td>; })}
                <td className="so">{t.moc ?? "–"}</td>
                <td className="nho">{t.tc.map((g) => `T${g.tuan}: ${g.p}`).join(" · ")}</td>
                <td className="so">{t.vung}</td>
                <td>{nhap ? <Link to={`/ho-so/${t.h.id}/bao-cao/${nhap.tuan}`}>Duyệt tuần {nhap.tuan}</Link> : <span className="rat-nho">Đã gửi</span>}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <p className="rat-nho" style={{ marginTop: 8 }}>Mỗi ô là số câu đúng trên số câu đã làm có giám sát. Ô in đậm: bạn đúng chưa tới 7 trên 10 câu. Nhóm môn mà cả lớp đúng chưa tới 7 trên 10 câu thì được tăng phần ở câu Khởi động, Tầng 3 và phần ở nhà của chu kỳ sau. Tầng 3 các tuần: điểm lần đầu của các phiếu trong tuần, tính trên thang 100.</p>
      </div></section>
      <TramConYeu d={d} />
    </>
  );
}

function ChamBai({ d }: { d: DuLieuLop }) {
  const baiById = new Map(d.bai.map((b) => [b.id, b]));
  const tieuChi = (loai: string) => {
    const ct = d.cham.filter((c) => baiById.get(c.bai_lam_id)?.loai === loai);
    return [...new Set(ct.map((c) => c.tieu_chi))].map((t) => {
      const xs = ct.filter((c) => c.tieu_chi === t);
      const co = xs.reduce((s, c) => s + (c.diem ?? 0), 0), toi = xs.reduce((s, c) => s + (c.diem_toi_da ?? 0), 0);
      return { t, co, toi, tb: phanTram(co, toi), hong: xs.filter((c) => c.diem_hong).length, n: xs.length, mau: xs.find((c) => c.diem_hong)?.diem_hong };
    }).sort((a, b) => a.tb - b.tb);
  };
  const loiTheoNhom = NHOM_MON.map((n) => ({ n, g: gomTheo(d.cau.filter((c) => c.nhom_mon === n && c.loai_loi), (c) => c.loai_loi) }));
  const tuanCuoi = Math.max(...d.bai.map((b) => b.tuan ?? 0));
  const tuLuan = d.bai.filter((b) => b.loai === "bai_viet" || b.loai === "loi_giai");
  return (
    <>
      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Bài tự luận cả lớp, từ tuần 1 đến tuần {tuanCuoi}</h2><span className="nguon">{tuLuan.filter((b) => b.loai === "bai_viet").length} bài viết và {tuLuan.filter((b) => b.loai === "loi_giai").length} lời giải Toán đã chấm</span></div>
        <p className="gt nho">Cô Nguyên chấm theo từng tiêu chí của barem, chấm cả lớp một tiêu chí rồi mới sang tiêu chí sau. Mỗi điểm trừ ghi một “điểm hỏng” để tạo dữ liệu cho tuần ôn khắc phục.</p>
        <div className="hai-cot">
          {[{ ten: "Bài viết đoạn", ds: tieuChi("bai_viet") }, { ten: "Lời giải Toán", ds: tieuChi("loi_giai") }].map((x) => (
            <div key={x.ten}><h3>{x.ten}: tiêu chí cả lớp còn hụt</h3>
              <div className="bang-bao"><table><thead><tr><th>Tiêu chí</th><th className="so">Đạt</th><th className="so">Số lần có điểm hỏng</th><th>Điểm hỏng hay gặp</th></tr></thead>
                <tbody>{x.ds.map((r) => <tr key={r.t}><td><strong>{r.t}</strong></td><td className="so">{soVN(r.co)} trên {soVN(r.toi)} điểm</td><td className="so">{r.hong} trên {r.n}</td><td className="nho">{r.mau ?? "Không có"}</td></tr>)}</tbody></table></div>
            </div>
          ))}
        </div>
      </div></section>
      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Loại lỗi theo nhóm môn, cả lớp</h2><span className="nguon">Từ mọi câu có đáp án sẵn</span></div>
        <div className="bang-bao"><table><thead><tr><th>Nhóm môn</th>{Object.values(LOAI_LOI).map((l) => <th key={l.ten} className="so">{l.ten}</th>)}</tr></thead>
          <tbody>{loiTheoNhom.map(({ n, g }) => <tr key={n}><td>{n}</td>{Object.keys(LOAI_LOI).map((k) => <td key={k} className="so">{g.get(k)?.n ?? 0}</td>)}</tr>)}</tbody></table></div>
        <p className="rat-nho" style={{ marginTop: 8 }}>Nhiều lỗi “Hiểu sai đề”: tăng bài tập gạch từ khoá. Nhiều lỗi “Tính sai hoặc ẩu”: tăng bước kiểm tra lại đáp số.</p>
      </div></section>
    </>
  );
}

// Điểm danh một chạm (G7, cô Trang duyệt 13/12, QĐ-102). Mỗi bạn mỗi ngày học một dòng chuyen_can (khoá hoc_sinh_id, ngay,
// migration 20261220100002). Bấm ô: Chưa ghi → Có mặt → Vắng → Chưa ghi. Ngày chưa tới thì chưa ghi được.
// Ghi được: cô Ngọc (giáo vụ) và cô Trang (quản trị), như quyền của bảng. Ngày học lấy từ lịch khung (lib/lichBuoi.ts).
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const thuNgay = (n: string) => `${THU[new Date(n + "T00:00:00Z").getUTCDay()]} ${ngayVN(n).slice(0, 5)}`;
const tenTuan = (t: number | string) => (typeof t === "number" ? `Tuần ${t}` : t);

function GiaoVu({ d }: { d: DuLieuLop }) {
  const { vai } = useNguoiDung();
  const sua = !!vai && (vai.vai === "giao_vu" || vai.quan_tri);
  const [cc, setCc] = useState<ChuyenCan[]>(d.cc);
  const [dang, setDang] = useState<Set<string>>(new Set());
  const [loi, setLoi] = useState<string | null>(null);
  const nay = homNayVN();
  // Cô đăng nhập: các bạn thật đang học (không tính học sinh mẫu, tài khoản thử THU-…). Xem thử: học sinh mẫu.
  const lop = vai ? d.hs.filter(hocThat) : d.hs;
  const cacTuan = [...new Set(NGAY_HOC.map((n) => n.tuan))];
  const tuanNay = (NGAY_HOC.find((n) => n.ngay >= nay) ?? NGAY_HOC[NGAY_HOC.length - 1]).tuan;
  const [tuan, setTuan] = useState<number | string>(tuanNay);
  const ngay = NGAY_HOC.filter((n) => n.tuan === tuan);
  const tim = (hs: string, n: string) => cc.find((c) => c.hoc_sinh_id === hs && c.ngay === n);
  const khoa = (hs: string, n: string) => hs + "|" + n;

  async function ghi(ds: { hs: string; n: NgayHoc }[], coMat: boolean | null) {
    const ks = ds.map((x) => khoa(x.hs, x.n.ngay));
    setDang((s) => new Set([...s, ...ks])); setLoi(null);
    try {
      if (coMat === null) {
        for (const x of ds) { const { error } = await sb.from("chuyen_can").delete().eq("hoc_sinh_id", x.hs).eq("ngay", x.n.ngay); if (error) throw error; }
        setCc((cu) => cu.filter((c) => !ks.includes(khoa(c.hoc_sinh_id, c.ngay))));
      } else {
        const { data, error } = await sb.from("chuyen_can")
          .upsert(ds.map((x) => ({ hoc_sinh_id: x.hs, ngay: x.n.ngay, buoi: x.n.buoi, co_mat: coMat })), { onConflict: "hoc_sinh_id,ngay" }).select();
        if (error) throw error;
        setCc((cu) => [...cu.filter((c) => !ks.includes(khoa(c.hoc_sinh_id, c.ngay))), ...((data ?? []) as ChuyenCan[])]);
      }
    } catch (e) {
      setLoi("Chưa ghi được, cô bấm lại giúp em nhé. (" + String((e as Error).message ?? e) + ")");
    } finally {
      setDang((s) => { const m = new Set(s); ks.forEach((k) => m.delete(k)); return m; });
    }
  }
  const bam = (hs: string, n: NgayHoc) => { const c = tim(hs, n.ngay); ghi([{ hs, n }], !c ? true : c.co_mat ? false : null); };
  const caLop = (n: NgayHoc) => ghi(lop.filter((h) => !tim(h.id, n.ngay)).map((h) => ({ hs: h.id, n })), true);

  // Bảng chuyên cần cả khoá: buổi đã ghi, có mặt, vắng buổi nào; ngày học đã qua mà chưa ghi.
  const daQua = NGAY_HOC.filter((n) => n.ngay <= nay);
  const KY: Record<number, string> = { 1: "Ít", 2: "Vừa", 3: "Tích cực" };
  const o = { minWidth: 92, minHeight: 44, borderRadius: 10, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", padding: "6px 10px" } as const;
  return (
    <>
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Điểm danh</h2><span className="nguon">{sua ? "Bấm ô: Có mặt → Vắng → bỏ ghi" : "Cô Ngọc ghi sau mỗi buổi"}</span></div>
      <div className="the-vai" role="tablist" style={{ marginTop: 4 }}>
        {cacTuan.map((t) => <button key={String(t)} role="tab" aria-selected={t === tuan} className={t === tuan ? "dang" : ""} onClick={() => setTuan(t)}>{tenTuan(t)}</button>)}
      </div>
      {loi && <p className="nho" role="alert" style={{ color: "var(--tt-luyen)", fontWeight: 600 }}>{loi}</p>}
      <div className="bang-bao"><table>
        <thead><tr><th>Học sinh</th>{ngay.map((n) => {
          const con = lop.filter((h) => !tim(h.id, n.ngay)).length;
          return <th key={n.ngay} className="so"><div>{thuNgay(n.ngay)}</div><div className="rat-nho" style={{ fontWeight: 400 }}>{n.buoi} · {n.gio}</div>
            {sua && n.ngay <= nay && con > 0 && <button className="nut-bang" onClick={() => caLop(n)}>Cả lớp có mặt</button>}</th>;
        })}</tr></thead>
        <tbody>{lop.map((h) => (
          <tr key={h.id}><td><strong>{h.ten_goi || h.ho_ten}</strong><div className="rat-nho">{h.ho_ten}</div></td>
            {ngay.map((n) => {
              const c = tim(h.id, n.ngay), toi = n.ngay > nay, k = khoa(h.id, n.ngay);
              const chu = !c ? (toi ? "—" : "Chưa ghi") : c.co_mat ? "Có mặt" : "Vắng";
              const mau = !c ? { background: "#fff", color: "var(--chu-phu)", border: "1.5px dashed var(--vien-dam)" }
                : c.co_mat ? { background: "var(--tt-vung)", color: "#fff", border: "1.5px solid var(--tt-vung)" }
                : { background: "#fff", color: "var(--tt-luyen)", border: "1.5px solid var(--tt-luyen)" };
              return <td key={n.ngay} className="so">{sua && !toi
                ? <button style={{ ...o, ...mau, opacity: dang.has(k) ? 0.5 : 1 }} disabled={dang.has(k)} onClick={() => bam(h.id, n)}
                    aria-label={`${h.ho_ten}, ${thuNgay(n.ngay)}: ${chu}`}>{chu}</button>
                : <span className={c ? "" : "rat-nho"} style={{ fontWeight: c ? 600 : 400, color: c && !c.co_mat ? "var(--tt-luyen)" : undefined }}>{chu}</span>}
                {c?.co_mat && c.tuong_tac ? <div className="rat-nho">{KY[c.tuong_tac]}</div> : null}</td>;
            })}</tr>
        ))}</tbody>
      </table></div>
      {!sua && vai && <p className="rat-nho" style={{ marginTop: 8 }}>Cô Ngọc (giáo vụ) và cô Trang ghi điểm danh; các cô khác xem.</p>}
    </div></section>
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Chuyên cần cả khoá</h2><span className="nguon">Từ bảng điểm danh, {daQua.length} ngày học đã qua</span></div>
      <div className="bang-bao"><table>
        <thead><tr><th>Học sinh</th><th className="so">Có mặt</th><th>Vắng buổi nào</th><th className="so">Ngày đã qua chưa ghi</th></tr></thead>
        <tbody>{lop.map((h) => {
          const r = cc.filter((c) => c.hoc_sinh_id === h.id);
          const vang = r.filter((c) => !c.co_mat).sort((a, b) => a.ngay.localeCompare(b.ngay));
          const chuaGhi = daQua.filter((n) => !r.some((c) => c.ngay === n.ngay)).length;
          return <tr key={h.id}><td><strong>{h.ten_goi || h.ho_ten}</strong></td>
            <td className="so">{r.length ? `${r.filter((c) => c.co_mat).length} trên ${r.length} buổi` : "–"}</td>
            <td className="nho">{vang.length ? vang.map((c) => `${thuNgay(c.ngay)}${c.buoi ? ` (${c.buoi})` : ""}`).join("; ") : "Không vắng buổi nào"}</td>
            <td className="so">{chuaGhi || "–"}</td></tr>;
        })}</tbody>
      </table></div>
      <p className="rat-nho" style={{ marginTop: 8 }}>Bạn ghi vắng ngày nào thì phòng Tầng 3 hôm ấy không chờ bạn khi mở Soi lại cho cả lớp. Kế hoạch tuần đọc bảng này để biết em vắng buổi nào.</p>
    </div></section>
    </>
  );
}

function Coach({ d }: { d: DuLieuLop }) {
  const th = useTongHop(d);
  const cuoi = d.cc.reduce((m, c) => (c.ngay > m ? c.ngay : m), "");
  const tu = new Date(Date.parse(cuoi) - 6 * 86400000).toISOString().slice(0, 10);
  const canhBao = th.map((t) => {
    const ly: string[] = [];
    if (t.giam2) ly.push(`Điểm Tầng 3 giảm hai tuần liền: ${t.tc.slice(-3).map((g) => `tuần ${g.tuan}: ${g.p}`).join(", ")}`);
    const cc = d.cc.filter((c) => c.hoc_sinh_id === t.h.id && c.ngay >= tu);
    const it = cc.filter((c) => c.tuong_tac === 1).length; const vang = cc.filter((c) => !c.co_mat).length;
    if (it >= 2) ly.push(`Tương tác mức “Ít” ở ${it} buổi trong tuần`);
    if (vang >= 2) ly.push(`Vắng ${vang} buổi trong tuần`);
    return { t, ly };
  }).filter((x) => x.ly.length);
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Các bạn cần cô đồng hành</h2><span className="nguon">Hệ thống tự gợi ý theo số liệu; cô Yori quyết định</span></div>
      <p className="gt nho">Theo luật của dự án, người soạn có trách nhiệm báo cô khi số liệu cho thấy một bạn quá sức, như điểm giảm hai lần liền hoặc mệt trong giờ.</p>
      {canhBao.length === 0 && <p>Tuần này chưa có bạn nào cần báo.</p>}
      <div className="luoi c3">{canhBao.map(({ t, ly }) => (
        <div className="canh-bao" key={t.h.id}>
          <div className="nhan-cb">CẦN ĐỒNG HÀNH</div>
          <h3 style={{ margin: "4px 0 6px" }}><Link to={`/ho-so/${t.h.id}`}>{t.h.ho_ten}</Link></h3>
          <ul className="nho" style={{ margin: "0 0 8px", paddingLeft: 18 }}>{ly.map((l) => <li key={l}>{l}</li>)}</ul>
          {d.coach.filter((c) => c.hoc_sinh_id === t.h.id).slice(0, 1).map((c) => <p key={c.id} className="nho" style={{ margin: 0 }}><strong>Kế hoạch:</strong> {c.ke_hoach}</p>)}
        </div>
      ))}</div>
    </div></section>
  );
}
