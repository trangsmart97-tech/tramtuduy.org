import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { sb } from "../lib/supabase";
import {
  BLOOM, LOAI_LOI, MON_COT_LOI, MUC_VIET, NHOM_MON, THE_COT_LOI, baViec, gomTheo, homNayVN, ngayVN, phanTram, taiHoSo, tinhChuDe, tinhViet, trungVi, tuanTheoNgay,
  type ChuDe, type CotLoi, type DiemKT, type HoSoDayDu, type HoSoDiem,
} from "../lib/hoSo";
import { DONG_MON, TEN_TRAM, banDoTram, demTram, lucXet, type Tram, type TrangThaiTram } from "../lib/banDo";
import { CotDon, DuongDiem, ThanhDich, useGoiY } from "../components/BieuDo";
import { BangXemThu } from "../components/Khung";
import { useNguoiDung } from "../lib/nguoiDung";
import { KhoiTheoDoiPhuHuynh } from "./TheoDoiTuan";
import { PhanLuyenNghe } from "../components/LuyenNghe";

export function TrangHoSoMau() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { sb.from("hoc_sinh").select("id").eq("ma_hs", "MAU-01").single().then(({ data }) => setId(data?.id ?? null)); }, []);
  return id ? <HoSoTheoId id={id} /> : <div className="dang-tai">Đang mở hồ sơ mẫu…</div>;
}

export function TrangHoSo() {
  const { id } = useParams();
  return id ? <HoSoTheoId id={id} /> : null;
}

function HoSoTheoId({ id }: { id: string }) {
  const [d, setD] = useState<HoSoDayDu | null>(null);
  const [loi, setLoi] = useState<string | null>(null);
  useEffect(() => { setD(null); taiHoSo(id).then(setD).catch((e) => setLoi(String(e.message ?? e))); }, [id]);
  if (loi) return <div className="dang-tai">Không mở được hồ sơ: {loi}. Có thể cô hoặc ba mẹ chưa đăng nhập đúng tài khoản.</div>;
  if (!d) return <div className="dang-tai">Đang tổng hợp hồ sơ…</div>;
  return <HoSoView d={d} />;
}

function TTTram({ tt }: { tt: TrangThaiTram }) {
  return <span className={`tt ${tt}`}><span aria-hidden>{TEN_TRAM[tt].ky}</span>{TEN_TRAM[tt].ten}</span>;
}

// Số có phần lẻ viết kiểu Việt: 8,5
const soVN = (x: number) => String(+x.toFixed(2)).replace(".", ",");
const viHoa = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Một trạm trên Bản đồ hành trình. Trạm mở rộng (MO01–MO18) là tự chọn (QĐ-063, QĐ-065), không tính vào số trạm phải vững.
function OTram({ k, goiY }: { k: Tram; goiY: ReturnType<typeof useGoiY> }) {
  const ngay = k.ngayHoc ? `${k.tuHoc ? "Tự học ngày" : "Lớp học ngày"} ${ngayVN(k.ngayHoc).slice(0, 5)}` : "Chưa xếp ngày học";
  const diem = k.so_cau > 0 ? `${k.daDay ? "Đúng" : "Đã làm trước: đúng"} ${k.dung} trên ${k.so_cau} câu` : null;
  const cham = k.coCham ? `Cô chấm: ${soVN(k.coCham.diem)} trên ${soVN(k.coCham.toiDa)} điểm` : null;
  const cho = k.choCham ? `${k.choCham} câu chờ cô chấm` : null;
  const goi = <><b>{k.cd.ten_tre}</b><br />{k.cd.nhom_mon} · {k.cd.ma} · bậc cao nhất: {k.cd.bloom}<br />{ngay}{diem ? <><br />{diem}, qua {k.so_lan} lần làm. Lần cuối: {ngayVN(k.lan_cuoi)}</> : null}{cham ? <><br />{cham}</> : null}{cho ? <><br />{cho}</> : null}</>;
  return (
    <div className={`tram ${k.ttTram}`} tabIndex={0} onMouseMove={(e) => goiY.hien(e, goi)} onMouseLeave={goiY.an} onFocus={(e) => goiY.hien(e, goi)} onBlur={goiY.an}>
      {k.moRong && <div className="rat-nho nhan-mo-rong">✚ MỞ RỘNG · tự chọn</div>}
      <div className="ten">{k.cd.ten_tre}</div>
      <div className="dong"><TTTram tt={k.ttTram} /></div>
      {!k.daDay && <div className="dong">{ngay}</div>}
      {[diem, cham, cho].map((x) => x && <div className="dong" key={x}>{x}</div>)}
    </div>
  );
}

// Ba chấm tròn: mức của ba bài gần nhất (cũ trước), Đã vững đầy, Đang tập nửa, Chưa thấy rỗng.
function BaCham({ muc }: { muc: number[] }) {
  return <span className="ba-cham" role="img" aria-label={muc.map((m) => MUC_VIET[m]).join(", ")}>{muc.map((m, i) => <i key={i} className={m === 2 ? "v" : m === 1 ? "p" : ""} />)}</span>;
}

// Kỹ năng viết (G9, QĐ-095): trang cô và ba mẹ, lời gọi "con". Chỉ bài cô Trang đã duyệt.
function KhoiKyNangViet({ v }: { v: ReturnType<typeof tinhViet> }) {
  const [mo, setMo] = useState(false);
  const moi = v.bai[0], n = v.bai.length;
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Kỹ năng viết</h2><span className="nguon">Cô Ngọc chấm 12 kỹ năng mỗi bài, cô Trang duyệt · {n} bài đã chấm</span></div>
      {!moi ? <p className="nho">Chưa có bài viết nào cô đã chấm và duyệt. Khi cô duyệt bài viết đầu tiên của con, kết quả hiện ở đây.</p> : <>
        <div className="chi-so">
          <div className="o"><div className="ten">Kỹ năng viết đã vững</div><div className="gt">{v.vung} trên 12</div><div className="them">vững khi hai bài gần nhất đều vững</div></div>
          <div className="o"><div className="ten">Bài gần nhất</div><div className="gt">{soVN(moi.diem)} trên 12</div><div className="them">điểm · {ngayVN(moi.ngay)}</div></div>
          <div className="o"><div className="ten">Có dàn ý</div><div className="gt">{v.bai.filter((b) => b.danY).length} trên {n}</div><div className="them">bài</div></div>
          {v.bai.some((b) => b.kipGio !== null) && <div className="o"><div className="ten">Kịp giờ</div><div className="gt">{v.bai.filter((b) => b.kipGio).length} trên {v.bai.filter((b) => b.kipGio !== null).length}</div><div className="them">bài nộp đúng giờ</div></div>}
          <div className="o"><div className="ten">Có tự soát, tự sửa</div><div className="gt">{v.bai.filter((b) => b.tuSoat).length} trên {n}</div><div className="them">bài</div></div>
        </div>
        {(moi.totCon || moi.tiepCon) && <div className="loi-co-viet"><strong>Lời cô Ngọc:</strong> {moi.totCon ? viHoa(moi.totCon) + " " : ""}{moi.tiepCon ? (/^[a-zà-ỹđ]/.test(moi.tiepCon) ? `Tuần tới, ${moi.tiepCon}` : moi.tiepCon) : ""}</div>}
        <button className="nut-bang" onClick={() => setMo(!mo)}>{mo ? "Ẩn từng kỹ năng" : "Xem từng kỹ năng"}</button>
        {mo && <div className="bang-bao"><table>
          <thead><tr><th>Kỹ năng</th><th>Ba bài gần nhất</th><th>Mức</th></tr></thead>
          <tbody>{v.kn.map((k) => (
            <tr key={k.ma}><td><strong>{k.ten}</strong><div className="rat-nho">{k.nhom}</div></td><td><BaCham muc={k.muc} /></td>
              <td><span className={`tt ${k.tt === "vung" ? "vung" : k.tt === "tap" ? "luyen" : "chua"}`}>{k.tt === "vung" ? "Đã vững" : k.tt === "tap" ? "Đang tập" : "Chưa thấy"}</span></td></tr>
          ))}</tbody>
        </table>
          <p className="rat-nho" style={{ marginTop: 8 }}>Chấm đầy: Đã vững · nửa chấm: Đang tập · chấm rỗng: Chưa thấy. Chấm bên phải là bài mới nhất.</p></div>}
      </>}
    </div></section>
  );
}

// Cốt lõi cuối tuần (G2, QĐ-103): mỗi tuần 5 bài nhỏ theo môn. Lần đầu là số đo; lần mới nhất cho thấy tiến bộ ("Đã gỡ").
// Không hiện điểm cao nhất, không %, không màu đỏ. Số lấy từ hàm cl_ho_so (cùng cách tính với hồ sơ bằng mã).
function KhoiCotLoi({ cl, chuDe }: { cl: CotLoi | null; chuDe: ChuDe[] }) {
  const tenCd = (ma: string) => chuDe.find((c) => c.ma === ma)?.ten_tre ?? ma;
  const lop = { vung: "vung", gan: "luyen", go: "on" } as const;
  const tuan = cl ? [...new Set(cl.bai.map((b) => b.tuan))] : [];
  return (
    <section className="phan"><div className="khung">
      <div className="tieu"><h2>Cốt lõi cuối tuần</h2><span className="nguon">Mỗi tuần 5 bài nhỏ theo môn, không bấm giờ · lần đầu là số đo, lần mới nhất cho thấy tiến bộ</span></div>
      {!cl ? <p className="nho">Hồ sơ chưa đọc được phần Cốt lõi. Cô tải lại trang sau ít phút.</p>
        : cl.bai.length === 0 ? <p className="nho">Chưa có bài Cốt lõi nào. Từ thứ Sáu 18/12/2026, mỗi tuần con làm 5 bài Cốt lõi (mỗi môn một bài) trên luyende; kết quả hiện ở đây.</p>
        : <>
          <div className="chi-so">
            <div className="o"><div className="ten">Vững</div><div className="gt">{cl.vung}</div><div className="them">mã đúng 3 trên 3 ở lần đầu</div></div>
            <div className="o"><div className="ten">Gần vững</div><div className="gt">{cl.gan}</div><div className="them">mã đúng 2 trên 3 ở lần đầu</div></div>
            <div className="o"><div className="ten">Chỗ cần gỡ</div><div className="gt">{cl.go}</div><div className="them">mã đúng 0 hoặc 1 trên 3 ở lần đầu</div></div>
            <div className="o"><div className="ten">Đã gỡ</div><div className="gt">{cl.daGo}</div><div className="them">làm lại đúng hết mã ấy</div></div>
          </div>
          <div className="bang-bao"><table>
            <thead><tr><th>Tuần</th><th>Môn</th><th className="so">Lần đầu</th><th className="so">Câu ôn</th><th className="so">Số lần</th><th className="so">Lần mới nhất</th><th>Các lần làm</th><th>Từng mã</th></tr></thead>
            <tbody>{tuan.flatMap((t) => cl.bai.filter((b) => b.tuan === t).map((b) => (
              <tr key={b.id}><td>Tuần {b.tuan}</td><td>{MON_COT_LOI[b.mon] ?? b.mon}<div className="rat-nho">{ngayVN(b.ngay)}</div></td>
                <td className="so">{b.dung} trên {b.tong}</td><td className="so">{b.on[1] ? `${b.on[0]} trên ${b.on[1]}` : "–"}</td>
                <td className="so">{b.soLan}</td><td className="so">{b.moi ? `${b.moi.dung} trên ${b.moi.tong}` : "–"}</td>
                <td className="nho">{(b.cacLan ?? []).map((l) => `Lần ${l.lan} (${new Date(l.luc).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}): ${l.dung} trên ${l.tong}`).join(" · ") || "Lần 1"}</td>
                <td>{b.the.map((x) => (
                  <div key={x.cd} className="nho"><strong>{tenCd(x.cd)}</strong> {x.dung} trên {x.tong} · <span className={`tt ${lop[x.muc]}`}>{THE_COT_LOI[x.muc]}</span>
                    {x.daGo && <> · <span className="tt vung">Đã gỡ</span></>}</div>))}</td></tr>)))}</tbody>
          </table></div>
          <p className="rat-nho" style={{ marginTop: 8 }}>Mỗi mã có 3 câu. Câu ôn hỏi lại kiến thức các tuần trước, không thành thẻ riêng. Lần đầu dùng để xét bậc và tìm chỗ cần gỡ; làm lại không đổi bậc.</p>
        </>}
    </div></section>
  );
}

// Điểm kiến thức từng phiếu Tầng 3 (S3): mỗi phiếu ghi x trên y điểm Đã nắm, điểm đã gỡ, điểm trọng tâm còn Cần gỡ,
// lần đầu và các lần làm lại. Mốc làm sau giờ thi ghi "luyện thêm", không vào số đo. Chưa có số thì khối tự ẩn.
const ngayNgan = (s: string) => ngayVN(s).slice(0, 5);
function KhoiDiemKT({ d }: { d: HoSoDiem | null }) {
  const phieu = [...(d?.diemKT ?? [])].sort((a, b) => b.ngay.localeCompare(a.ngay));
  const cac = d?.cacLan ?? {};
  const mocThem = Object.entries(cac).filter(([, x]) => x.loai === "moc" && x.luyenThem > 0);
  if (!phieu.length && !mocThem.length) return null;
  const dem = (f: (x: DiemKT) => boolean) => phieu.reduce((s, p) => s + p.diem.filter(f).length, 0);
  const cacLanChu = (ma: string) => {
    const x = cac[ma];
    if (!x) return "–";
    const dau = x.soDo ? `Lần đầu ${x.soDo.dung} trên ${x.soDo.tong} câu (${ngayNgan(x.soDo.ngay)})` : "";
    const sau = x.ganNhat && x.ganNhat.lan > 1 ? `lần ${x.ganNhat.lan}: ${x.ganNhat.dung} trên ${x.ganNhat.tong} câu (${ngayNgan(x.ganNhat.ngay)})` : "";
    return [dau, sau].filter(Boolean).join("; ") || "–";
  };
  return (
    <section className="phan" id="khoi-diem-kt"><div className="khung">
      <div className="tieu"><h2>Điểm kiến thức từng phiếu</h2><span className="nguon">Lấy từ lần đầu làm phiếu Tầng 3{d?.capNhat ? ` · cập nhật ${d.capNhat}` : ""}</span></div>
      {phieu.length > 0 && <>
        <div className="chi-so">
          <div className="o"><div className="ten">Đã nắm</div><div className="gt">{dem((x) => x.tt === "nam")}</div><div className="them">điểm kiến thức đã làm chắc ngay lần đầu</div></div>
          <div className="o"><div className="ten">Đang nắm</div><div className="gt">{dem((x) => x.tt === "dang" && !x.go)}</div><div className="them">điểm đúng một phần số câu</div></div>
          <div className="o"><div className="ten">Cần gỡ</div><div className="gt">{dem((x) => x.tt === "can" && !x.go && !x.nheTay)}</div><div className="them">điểm chưa đúng câu nào</div></div>
          <div className="o"><div className="ten">Đã gỡ</div><div className="gt">{dem((x) => !!x.go)}</div><div className="them">điểm làm đúng câu mới hoặc ở một bài sau</div></div>
        </div>
        <div className="bang-bao" style={{ marginTop: 14 }}><table>
          <thead><tr><th>Phiếu</th><th className="so">Điểm Đã nắm</th><th>Điểm còn phải gỡ</th><th>Đã gỡ</th><th>Các lần làm</th></tr></thead>
          <tbody>{phieu.map((p) => {
            const can = p.diem.filter((x) => !x.go && ((x.trongTam && x.tt === "can" && !x.nheTay) || (!!x.gapCo && x.tt !== "nam"))), go = p.diem.filter((x) => x.go);
            return (
              <tr key={p.id}><td><strong>{p.ten}</strong><div className="rat-nho">{ngayVN(p.ngay)}</div></td>
                <td className="so">{p.nam} trên {p.tong}</td>
                <td>{can.length ? can.map((x) => <div key={x.ma} className="nho">{x.tt === "can" && !x.nheTay ? <span className="tt on">Cần gỡ</span> : <span className="tt luyen">Đang nắm</span>} {x.ten}{x.gapCo ? <strong> · Hẹn cô giải cùng</strong> : null}</div>) : <span className="nho">Không có</span>}</td>
                <td>{go.length ? go.map((x) => <div key={x.ma} className="nho"><span className="tt vung">Đã gỡ</span> {x.ten} <span className="rat-nho">({ngayNgan(x.go!.ngay)})</span></div>) : <span className="nho">–</span>}</td>
                <td className="nho">{cacLanChu(p.ma)}</td></tr>);
          })}</tbody>
        </table></div>
        <p className="rat-nho" style={{ marginTop: 8 }}>Đã nắm: đúng mọi câu của điểm ấy; riêng điểm trọng tâm có từ 2 câu thì chỉ cần đúng một câu mức Vận dụng trở lên mà con chọn “Chắc”, dù câu khác sai. Đang nắm: đúng một phần, hoặc sai ở điểm vừa dạy ngay trước giờ thi. Cần gỡ: chưa đúng câu nào. Đã gỡ: đúng cả 3 câu mới của điểm ấy, hoặc đúng mọi câu của điểm ấy ở một bài sau. Hẹn cô giải cùng: con đã làm hết các câu mới mà vẫn còn câu chưa đúng. Làm lại không đổi số đo lần đầu.</p>
      </>}
      {mocThem.map(([ma, x]) => (
        <p key={ma} className="nho" style={{ marginTop: 8 }}><strong>{x.ten}</strong> · luyện thêm {x.luyenThem} lần; gần nhất {x.ganNhat.dung} trên {x.ganNhat.tong} câu ({ngayNgan(x.ganNhat.ngay)}). Luyện thêm không tính vào kết quả Mốc.</p>))}
    </div></section>
  );
}

// Kỹ năng đo theo cả lượt làm bài (chia giờ, soát bài, hai lượt), không đếm theo câu.
const KN_LUOT = new Set(["KN06", "KN07", "KN08"]);

function HoSoView({ d }: { d: HoSoDayDu }) {
  const { hs, chuDe, kyNang, baiLam, cau, chamTay, chuyenCan, coach, baoCao, ngayXet } = d;
  // Phiếu giấy cô chấm: chỉ thành bài làm khi cô Trang đã duyệt (màn Chấm phiếu giấy).
  const phieuGiay = baiLam.filter((b) => b.loai === "de_giay").sort((a, b) => b.ngay.localeCompare(a.ngay));
  const kv = useMemo(() => tinhViet(baiLam, chamTay, d.vietBai, d.vietMuc, d.vietKyNang, d.kipGio), [baiLam, chamTay, d.vietBai, d.vietMuc, d.vietKyNang, d.kipGio]);
  const tuanNay = tuanTheoNgay(ngayXet);
  const [bang, setBang] = useState<Record<string, boolean>>({});
  const doi = (k: string) => setBang((b) => ({ ...b, [k]: !b[k] }));
  const goiY = useGoiY();
  const { con } = useNguoiDung();
  const laPhuHuynh = con.some((c) => c.id === hs.id);

  const baiById = useMemo(() => new Map(baiLam.map((b) => [b.id, b])), [baiLam]);
  // Câu Luyện nghe không vào chủ đề, kỹ năng, bậc tư duy: chúng đo theo năm việc của đôi tai ở phần Luyện nghe,
  // chỉ lấy lần nộp đầu (cô Trang duyệt 08/12). Lần làm lại bài nghe đã thấy đáp án nên không là số đo.
  const cauKhongNghe = useMemo(() => cau.filter((c) => baiById.get(c.bai_lam_id)?.loai !== "nghe"), [cau, baiById]);
  const cauXep = useMemo(() => cauKhongNghe.filter((c) => (baiById.get(c.bai_lam_id)?.do_tin_cay ?? 4) <= 2), [cauKhongNghe, baiById]);
  const kq = useMemo(() => tinhChuDe(chuDe, baiLam, cauKhongNghe, ngayXet), [chuDe, baiLam, cauKhongNghe, ngayXet]);
  const viec = useMemo(() => baViec(kq, cauXep, kyNang), [kq, cauXep, kyNang]);

  const theoNhom = gomTheo(cauXep, (c) => c.nhom_mon);
  const dongNhom = NHOM_MON.map((n) => { const g = theoNhom.get(n) ?? { n: 0, dung: 0, giay: [] }; return { ten: n, gt: phanTram(g.dung, g.n), n: g.n, dung: g.dung }; });
  const tongDung = cauXep.filter((c) => c.dung).length;

  // Bài có giám sát: Đề đầu vào, Mốc, đề thử và đề chặng 2 (loại thuc_chien, G6: tính như Mốc).
  const diemBai = baiLam.filter((b) => ["dau_vao", "moc", "de", "thuc_chien"].includes(b.loai) && b.diem_toi_da).map((b) => {
    const cs = cau.filter((c) => c.bai_lam_id === b.id);
    const sai = cs.filter((c) => c.dung === false).length;
    return { nhan: b.loai === "dau_vao" ? "Đầu vào" : (b.ten_bai ?? "").replace("Bài kiểm tra ", ""), ngay: ngayVN(b.ngay), gt: Math.round((100 * (b.diem ?? 0)) / (b.diem_toi_da ?? 1)), chu: `${+(b.diem ?? 0)} trên ${+(b.diem_toi_da ?? 0)}`, loai: b.loai, chiTiet: `${cs.length} câu, sai ${sai} câu` };
  });
  const moc = baiLam.filter((b) => b.loai === "moc");

  // Trạm “đã học” tính theo lịch lớp học xong (QĐ-113), không tính theo số tuần.
  const tram = banDoTram(kq, baiLam, cauKhongNghe, lucXet(ngayXet, homNayVN()));
  const dem = demTram(tram);
  const moRongDaMo = tram.filter((k) => k.daDay && k.moRong);

  const theoKN = gomTheo(cauXep, (c) => c.ma_ky_nang);
  const phongThi = d.diem?.phongThi ?? {};
  const dongKN = kyNang.map((k) => { const g = theoKN.get(k.ma), p = phongThi[k.ma]; return { k, n: p ? p[1] : g?.n ?? 0, dung: p ? p[0] : g?.dung ?? 0, giay: trungVi(g?.giay ?? []), dv: KN_LUOT.has(k.ma) ? "lượt" : "câu" }; }).filter((x) => x.n > 0)
    .sort((a, b) => (b.n >= 4 ? 1 : 0) - (a.n >= 4 ? 1 : 0) || b.dung / b.n - a.dung / a.n);

  const theoBloom = gomTheo(cauXep, (c) => c.bloom);
  const cotBloom = BLOOM.map((b) => { const g = theoBloom.get(b); return { ten: b, gt: g ? phanTram(g.dung, g.n) : 0, nhan: g ? `${g.dung} trên ${g.n}` : "0", phu: g ? `Đúng ${g.dung} trên ${g.n} câu` : "Chưa có câu ở bậc này" }; });

  const coLoi = cauXep.filter((c) => c.loai_loi);
  const theoLoi = gomTheo(coLoi, (c) => c.loai_loi);
  const cotLoi = Object.entries(LOAI_LOI).map(([k, v]) => ({ ten: v.ten, gt: theoLoi.get(k)?.n ?? 0, phu: `${theoLoi.get(k)?.n ?? 0} câu. ${v.giai_thich}` }));

  const tang3 = baiLam.filter((b) => b.loai === "tang3").sort((a, b) => (b.ngay.localeCompare(a.ngay)));
  const tieuChi = (loai: string) => {
    const bais = baiLam.filter((b) => b.loai === loai).sort((a, b) => a.ngay.localeCompare(b.ngay));
    const ids = new Set(bais.map((b) => b.id));
    const ct = chamTay.filter((c) => ids.has(c.bai_lam_id));
    const ten = [...new Set(ct.map((c) => c.tieu_chi))];
    const cuoi = bais[bais.length - 1];
    return {
      bais, dong: ten.map((t) => {
        const xs = ct.filter((c) => c.tieu_chi === t);
        const d = xs.reduce((s, c) => s + (c.diem ?? 0), 0), td = xs.reduce((s, c) => s + (c.diem_toi_da ?? 0), 0);
        const tb = phanTram(d, td);   // chỉ dùng cho độ dài thanh, không in ra (QĐ-082)
        const moi = xs.find((c) => c.bai_lam_id === cuoi?.id);
        return { t, tb, d: +d.toFixed(1), td: +td.toFixed(1), moi, toi: xs[0]?.diem_toi_da ?? 0 };
      }),
    };
  };
  const toan = tieuChi("loi_giai");
  // Bài viết đoạn: chỉ bài cô Trang đã duyệt, năm phần đổi về thang 12 (G9). Hồ sơ mẫu chưa có Sổ kỹ năng viết thì giữ cách cũ.
  // Bài Đề đầu vào cô đã chấm cả câu ở Luyện đề chỉ có một dòng "Cả câu": hàng lấy theo bài năm phần mới nhất, mỗi hàng chỉ tính bài có phần ấy.
  const vietMau = kv.bai.find((b) => b.phan.length > 1) ?? kv.bai[0];
  const viet = kv.bai.length || !hs.la_mau ? {
    bais: kv.bai, dong: (vietMau?.phan ?? []).map(([t, , toi]) => {
      const xs = kv.bai.map((b) => b.phan.find((p) => p[0] === t)).filter((p): p is [string, number, number] => !!p);
      const dd = xs.reduce((s, p) => s + p[1], 0), td = xs.reduce((s, p) => s + p[2], 0), m = xs[0];
      return { t, tb: phanTram(dd, td), d: +dd.toFixed(1), td: +td.toFixed(1), toi, moi: { muc: `${soVN(m[1])} trên ${soVN(m[2])}`, diem_hong: null as string | null } };
    }),
  } : tieuChi("bai_viet");

  const coMat = chuyenCan.filter((c) => c.co_mat).length;
  const tuongTac = chuyenCan.filter((c) => c.tuong_tac);
  const ttTb = tuongTac.length ? tuongTac.reduce((s, c) => s + (c.tuong_tac ?? 0), 0) / tuongTac.length : 0;

  const tuanHien = [...new Set(chuDe.map((c) => c.tuan ?? 0))].filter((t) => t > 0).sort((a, b) => a - b);

  return (
    <main>
      {hs.la_mau && <BangXemThu noi="Đây là học sinh giả, dữ liệu sinh theo mô hình để trình diễn. Hồ sơ của các con thật chỉ ba mẹ và các cô xem được." />}
      <section className="ho-so-dau">
        <div className="khung">
          <div className="hang">
            <div>
              {hs.la_mau && <span className="co-mau">Hồ sơ mẫu</span>}
              <h1 style={{ marginBottom: 4 }}>{hs.ho_ten}</h1>
              <div className="nho">Lớp 5 · Luyện thi Trần Đại Nghĩa · {tuanNay >= 1 ? `Tuần ${tuanNay} trên 26` : "Khoá học bắt đầu thứ Hai 14/12"} · Cập nhật đến {ngayVN(ngayXet)}</div>
            </div>
            <div className="nho" style={{ textAlign: "right" }}>Đích của con: <strong style={{ color: "var(--tim)" }}>{hs.dich_diem} điểm</strong><br />Hồ sơ chỉ so con với chính con.</div>
          </div>
          <div className="chi-so">
            <div className="o"><div className="ten">Câu đúng</div><div className="gt">{tongDung} trên {cauXep.length}</div><div className="them">câu có đáp án sẵn</div></div>
            <div className="o"><div className="ten">Bài có giám sát gần nhất</div><div className="gt">{diemBai[diemBai.length - 1]?.chu ?? "–"}</div><div className="them">{diemBai[diemBai.length - 1]?.nhan} · {diemBai[diemBai.length - 1]?.ngay}</div></div>
            <div className="o"><div className="ten">Trạm đã vững</div><div className="gt">{dem.vung} trên {dem.tong}</div><div className="them">trạm lớp đã học đến hôm nay</div></div>
            <div className="o"><div className="ten">Mốc 1</div><div className="gt">{moc[0] ? `${+(moc[0].diem ?? 0)} trên ${+(moc[0].diem_toi_da ?? 0)}` : "–"}</div><div className="them">điểm · {ngayVN(moc[0]?.ngay)}</div></div>
            <div className="o"><div className="ten">Chuyên cần</div><div className="gt">{chuyenCan.length ? `${coMat} trên ${chuyenCan.length}` : "–"}</div><div className="them">{chuyenCan.length ? "buổi có mặt" : "chưa có buổi học"}</div></div>
          </div>
        </div>
      </section>

      {laPhuHuynh && <KhoiTheoDoiPhuHuynh hocSinhId={hs.id} />}

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Ba việc của tuần này</h2><span className="nguon">Rút từ những chỗ con còn vướng</span></div>
        <div className="ba-viec">{viec.map((v, i) => (<div className="the" key={i}><div className="so-tt">VIỆC {i + 1}</div><h3 style={{ fontSize: 17 }}>{v.viec}</h3><p className="nho" style={{ margin: 0 }}>{v.viSao}</p></div>))}</div>
      </div></section>

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Năm nhóm môn so với đích của con</h2><span className="nguon">Căn cứ: {cauXep.length} câu có giám sát và Tầng 3</span></div>
        <div className="hai-cot">
          <div>
            <ThanhDich dong={dongNhom} dich={hs.dich_diem} />
            <button className="nut-bang" onClick={() => doi("nhom")}>{bang.nhom ? "Ẩn bảng" : "Xem dạng bảng"}</button>
            {bang.nhom && <div className="bang-bao"><table><thead><tr><th>Nhóm môn</th><th className="so">Số câu</th><th className="so">Đúng</th></tr></thead><tbody>{dongNhom.map((x) => <tr key={x.ten}><td>{x.ten}</td><td className="so">{x.n}</td><td className="so">{x.dung} trên {x.n}</td></tr>)}</tbody></table></div>}
          </div>
          <div>
            <h3>Hành trình điểm các bài có giám sát</h3>
            <DuongDiem diem={diemBai} />
            <button className="nut-bang" onClick={() => doi("diem")}>{bang.diem ? "Ẩn bảng" : "Xem dạng bảng"}</button>
            {bang.diem && <div className="bang-bao"><table><thead><tr><th>Bài</th><th>Ngày</th><th className="so">Điểm</th></tr></thead><tbody>{diemBai.map((x, i) => <tr key={i}><td>{x.nhan}</td><td>{x.ngay}</td><td className="so">{x.chu}</td></tr>)}</tbody></table></div>}
          </div>
        </div>
      </div></section>

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Bản đồ hành trình: các trạm kiến thức</h2><span className="nguon">Lớp đã học {dem.tong} trạm: {dem.vung} đã vững · {dem.luyen} đang luyện · {dem.moi} mới học · {dem.on} cần ôn lại · {dem.trong} chưa có câu{moRongDaMo.length ? ` · thêm ${moRongDaMo.length} trạm ✚ mở rộng tự chọn (${moRongDaMo.filter((k) => k.so_cau > 0).length} trạm con đã làm)` : ""}</span></div>
        <p className="gt nho">“Đã vững” nghĩa là con làm ít nhất 6 câu, ở ít nhất hai lần cách nhau một tuần, đúng từ 4 trên 5 câu trở lên. Làm dưới 4 câu thì trạm ghi “Mới học”, chưa kết luận. Câu viết do cô chấm ghi điểm riêng. Bài nghe có mục riêng, không đếm ở đây.</p>
        <div className="bang-chu-thich" style={{ margin: "8px 0 16px" }}>{(["vung", "luyen", "moi", "on", "trong", "truoc"] as const).map((t) => <TTTram key={t} tt={t} />)}</div>
        <div className="ban-do">
          {tuanHien.filter((t) => t <= tuanNay + 1).map((t) => (
            <div className="tuan" key={t}>
              <h3 className="ten-tuan">Tuần {t}{t === tuanNay ? " · tuần này" : t > tuanNay ? " · tuần tới" : ""}</h3>
              {DONG_MON.map(([ma, ten]) => {
                const ds = tram.filter((k) => k.cd.tuan === t && k.cd.nhom_mon === ma).sort((x, y) => Number(x.moRong) - Number(y.moRong));
                return (
                  <div className="dong-mon" key={ma}>
                    <div className="ten-mon">{ten}</div>
                    <div className="tram-list">
                      {ds.length ? ds.map((k) => <OTram key={k.cd.ma} k={k} goiY={goiY} />) : <p className="nho khong-tram">Tuần này không có trạm mới.</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {tuanHien.some((t) => t > tuanNay + 1) && <p className="nho">Còn {tuanHien.filter((t) => t > tuanNay + 1).length} tuần phía trước với {tram.filter((k) => (k.cd.tuan ?? 0) > tuanNay + 1 && !k.moRong).length} trạm lớp chưa học.</p>}
        </div>
        {goiY.lop}
      </div></section>

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Kỹ năng làm bài</h2><span className="nguon">Mỗi câu có đáp án sẵn gắn với một kỹ năng; chia giờ, soát bài, hai lượt đo theo lượt làm bài</span></div>
        <div className="bang-bao"><table>
          <thead><tr><th>Kỹ năng</th><th>Cách làm</th><th className="so">Số câu, lượt</th><th className="so">Đúng, đạt</th><th style={{ minWidth: 140 }}>Mức đạt</th><th className="so">Thời gian mỗi câu</th></tr></thead>
          <tbody>{dongKN.map((x) => (
            <tr key={x.k.ma}><td><strong>{x.k.ten}</strong><div className="rat-nho">{x.k.ma}</div></td><td className="nho" style={{ maxWidth: 360 }}>{x.k.loi_cho_tre}</td><td className="so">{x.n} {x.dv}</td><td className="so">{x.dung}</td>
              <td>{x.n < 4 ? <span className="rat-nho">Chưa đủ dữ liệu (dưới 4 {x.dv})</span> : <div style={{ display: "flex", gap: 8, alignItems: "center" }}><div className="thanh-nho" style={{ flex: 1 }}><span style={{ width: `${phanTram(x.dung, x.n)}%` }} /></div><strong>{x.dung} trên {x.n}</strong></div>}</td>
              <td className="so">{x.giay ? `${Math.round(x.giay)} giây` : "–"}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="rat-nho" style={{ marginTop: 8 }}>Thời gian là trung vị. Đề thật cho 90 giây mỗi câu trắc nghiệm.{d.diem?.khongCan ? ` Có ${d.diem.khongCan} lượt con làm đúng hết ngay lượt đầu nên không cần lượt hai; các lượt ấy không tính vào kỹ năng Hai lượt.` : ""}</p>
      </div></section>

      <section className="phan"><div className="khung hai-cot">
        <div>
          <div className="tieu"><h2>Bậc tư duy</h2></div>
          <p className="gt nho">Số câu đúng theo sáu bậc, từ nhớ đến sáng tạo. Câu bậc cao đòi nhiều bước suy luận hơn.</p>
          <CotDon cot={cotBloom} donVi="%" moTa="Câu đúng theo bậc tư duy" />
        </div>
        <div>
          <div className="tieu"><h2>Con sai vì sao?</h2></div>
          <p className="gt nho">{coLoi.length} câu sai, chia theo bốn loại lỗi. Mỗi loại cần một cách sửa khác nhau.</p>
          <CotDon cot={cotLoi} donVi="" moTa="Số câu sai theo loại lỗi" />
        </div>
      </div></section>

      <KhoiCotLoi cl={d.cotLoi} chuDe={chuDe} />

      <KhoiDiemKT d={d.diem} />

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Tầng 3 của từng phiếu</h2><span className="nguon">Làm trên web, có bấm giờ, làm lại không giới hạn · {tang3.length} phiếu · điểm lần đầu tính vào thống kê kỹ năng</span></div>
        <div className="bang-bao"><table>
          <thead><tr><th>Ngày</th><th>Phiếu</th><th>Trạm</th><th className="so">Lần đầu</th><th className="so">Số lần</th><th className="so">Tốt nhất</th><th>Điểm từng lần</th><th className="so">Thời gian mỗi câu</th><th>Kỹ năng còn vướng</th></tr></thead>
          <tbody>{tang3.slice(0, 16).map((b) => {
            const cs = cau.filter((c) => c.bai_lam_id === b.id);
            const tram = [...new Set(cs.map((c) => chuDe.find((x) => x.ma === c.ma_chu_de)?.ten_tre).filter(Boolean))];
            const knSai = [...new Set(cs.filter((c) => !c.dung).map((c) => kyNang.find((k) => k.ma === c.ma_ky_nang)?.ten).filter(Boolean))];
            const g = trungVi(cs.map((c) => c.giay ?? 0));
            return (<tr key={b.id}><td>{ngayVN(b.ngay)}</td><td>{(b.ten_bai ?? "").replace("Tầng 3: ", "")}</td><td className="nho">{tram.join(", ")}</td><td className="so">{cs.filter((c) => c.dung).length} trên {cs.length} câu</td><td className="so">{b.so_lan ?? 1}</td><td className="so">{b.diem_tot_nhat ?? b.diem ?? 0} trên {b.diem_toi_da ?? 0}</td><td className="nho">{(b.cac_lan ?? []).map((l) => `Lần ${l.lan} (${new Date(l.luc).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })} ${new Date(l.luc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}): ${l.diem} trên ${l.toiDa}`).join(" · ") || "Lần 1"}</td><td className="so" style={{ color: g > 90 ? "var(--tt-on)" : undefined }}>{Math.round(g)} giây</td><td className="nho">{knSai.join(", ") || "Không có"}</td></tr>);
          })}</tbody>
        </table></div>
        {tang3.length > 16 && <p className="rat-nho" style={{ marginTop: 8 }}>Đang hiện 16 lần gần nhất trên {tang3.length} lần.</p>}
      </div></section>

      <PhanLuyenNghe hsId={hs.id} />

      {phieuGiay.length > 0 && <section className="phan"><div className="khung">
        <div className="tieu"><h2>Phiếu giấy cô chấm</h2><span className="nguon">{phieuGiay.length} phiếu cô Trang đã duyệt</span></div>
        <div className="bang-bao"><table>
          <thead><tr><th>Ngày</th><th>Phiếu</th><th className="so">Điểm</th><th>Từng mục</th><th>Lời cô</th></tr></thead>
          <tbody>{phieuGiay.map((b) => (
            <tr key={b.id}><td>{ngayVN(b.ngay)}</td><td><strong>{b.ten_bai}</strong></td><td className="so">{soVN(b.diem ?? 0)} trên {soVN(b.diem_toi_da ?? 0)}</td>
              <td className="nho">{chamTay.filter((c) => c.bai_lam_id === b.id).map((c) => <div key={c.id}>{c.tieu_chi}: {soVN(c.diem ?? 0)} trên {soVN(c.diem_toi_da ?? 0)}</div>)}</td>
              <td className="nho">{(b.ghi_chu ?? "").split("\n").filter(Boolean).map((l) => <div key={l}>{l}</div>)}</td></tr>
          ))}</tbody>
        </table></div>
      </div></section>}

      <KhoiKyNangViet v={kv} />

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Bài viết và lời giải Toán</h2><span className="nguon">Cô Nguyên chấm theo khung barem của trạm</span></div>
        <div className="hai-cot">
          {[{ ten: "Bài viết đoạn (thang 12)", x: viet }, { ten: "Lời giải Toán (thang 8)", x: toan }].map(({ ten, x }) => (
            <div key={ten}>
              <h3>{ten}</h3>
              <div className="bang-bao"><table>
                <thead><tr><th>Tiêu chí</th><th style={{ minWidth: 110 }}>Trung bình {x.bais.length} bài</th><th>Bài gần nhất</th></tr></thead>
                <tbody>{x.dong.map((r) => (
                  <tr key={r.t}><td><strong>{r.t}</strong><div className="rat-nho">{r.toi} điểm</div></td>
                    <td><div style={{ display: "flex", gap: 8, alignItems: "center" }}><div className="thanh-nho" style={{ flex: 1 }}><span style={{ width: `${r.tb}%` }} /></div>{r.d} trên {r.td}</div></td>
                    <td className="nho">{r.moi?.muc}{r.moi?.diem_hong ? <><br /><span style={{ color: "var(--dat)" }}>Điểm hỏng: {r.moi.diem_hong}</span></> : null}</td></tr>
                ))}</tbody>
              </table></div>
            </div>
          ))}
        </div>
      </div></section>

      <section className="phan"><div className="khung hai-cot">
        <div>
          <div className="tieu"><h2>Trong lớp</h2><span className="nguon">Cô Ngọc ghi nhận</span></div>
          {chuyenCan.length ? <p>Con có mặt <strong>{coMat} trên {chuyenCan.length}</strong> buổi. Mức tương tác trung bình <strong>{ttTb.toFixed(1)} trên 3</strong>.</p> : <p>Lớp bắt đầu thứ Hai 14/12. Sau buổi đầu, cô Ngọc ghi nhận ở đây.</p>}
          {chuyenCan.filter((c) => c.ghi_chu).slice(-3).map((c) => <p key={c.id} className="nho">{ngayVN(c.ngay)}: {c.ghi_chu}</p>)}
        </div>
        <div>
          <div className="tieu"><h2>Cô Yori đồng hành</h2><span className="nguon">Ghi chú coach</span></div>
          {coach.length === 0 && <p className="nho">Chưa có ghi chú. Cô Yori ghi lại khi con cần thêm sự đồng hành.</p>}
          {coach.map((c) => (<div className="the" key={c.id} style={{ marginBottom: 10 }}><div className="rat-nho">{ngayVN(c.ngay)}{c.chia_se_phu_huynh ? " · đã chia sẻ với ba mẹ" : " · ghi chú nội bộ"}</div><p style={{ margin: "4px 0" }}><strong>{c.van_de}</strong></p><p className="nho" style={{ margin: 0 }}>{c.ke_hoach}</p></div>))}
        </div>
      </div></section>

      <section className="phan"><div className="khung">
        <div className="tieu"><h2>Báo cáo tuần</h2><span className="nguon">Cô Trang duyệt trước khi gửi ba mẹ</span></div>
        <div className="luoi c4">
          {baoCao.map((b) => (
            <Link key={b.id} to={`/ho-so/${hs.id}/bao-cao/${b.tuan}`} className="the" style={{ textDecoration: "none", color: "inherit" }}>
              <div className="rat-nho">{ngayVN(b.tu_ngay)} đến {ngayVN(b.den_ngay)}</div>
              <h3 style={{ margin: "4px 0" }}>Tuần {b.tuan}</h3>
              <span className={`tt ${b.trang_thai === "nhap" ? "luyen" : "vung"}`}>{b.trang_thai === "nhap" ? "Chờ cô duyệt" : "Đã gửi ba mẹ"}</span>
            </Link>
          ))}
        </div>
      </div></section>
    </main>
  );
}
