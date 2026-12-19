// Thử cách đếm của khối "Trạm cả lớp còn yếu" (web/src/lib/tramConYeu.ts), dữ liệu giả, không chạm kho.
//   node cong-cu/luyen-de/thu_tram_con_yeu.mjs   → in "ĐẠT n/n"   (cần Node 23 trở lên để đọc thẳng tệp .ts)
import { tramConYeu, canOnLai } from "../../web/src/lib/tramConYeu.ts";
let dat = 0, tong = 0;
const phai = (ten, ok, them = "") => { tong++; if (ok) dat++; else console.log("HỎNG: " + ten + " " + them); };
const CD = [["A", 1], ["B", 2], ["C", 3], ["D", null]].map(([ma, tuan]) => ({ ma, ten_tre: "Trạm " + ma, nhom_mon: "Toán", tuan }));
const bai = [], cau = [];
const nop = (hs, ds, o = {}) => { const id = "b" + bai.length; bai.push({ id, hoc_sinh_id: hs, loai: "tang3", tuan: 2, do_tin_cay: 1, ngay: "2026-12-18", tao_luc: "2026-12-18T10:00:00+07:00", ...o }); for (const [cd, d] of ds) cau.push({ bai_lam_id: id, ma_chu_de: cd, dung: d }); };
for (const h of ["h1", "h2", "h3"]) nop(h, [["A", true], ["A", false], ["B", true], ["B", true], [null, false], ["A", null]]);
nop("h1", [["C", false]], { loai: "tu_kiem", tuan: null, tao_luc: "2026-12-19T09:00:00+07:00" });      // chủ đề tuần 3 chưa dạy
nop("h2", [["D", false], ["D", false]], { tao_luc: "2026-12-19T08:00:00+07:00" });                      // mới một bạn, hai câu
nop("mau", [["A", false]]); nop("h1", [["A", false]], { loai: "dau_vao" }); nop("h1", [["A", false]], { loai: "nghe" }); nop("h1", [["A", false]], { do_tin_cay: 3 });
const t = (tuan, hs = ["h1", "h2", "h3"]) => tramConYeu(hs, bai, cau, CD, tuan), b = t(null);
phai("chỉ tính học sinh thật, câu đã chấm, bài trên lớp", b.tram[0].ma === "A" && b.tram[0].dung === 3 && b.tram[0].n === 6 && b.tram[0].soBan === 3, JSON.stringify(b.tram));
phai("xếp từ Trạm đúng ít nhất", b.tram.map(x => x.ma).join() === "A,B");
phai("chủ đề chưa dạy không tính", !b.tram.some(x => x.ma === "C") && b.tuanCo.join() === "1,2", b.tuanCo.join());
phai("Trạm ít câu trả lời để riêng", b.chuaDu === 1);
phai("cần ôn khi dưới 7 trên 10", b.canOn === 1 && canOnLai({ dung: 6, n: 9 }) && !canOnLai({ dung: 7, n: 10 }));
phai("giờ mới nhất là của lượt được tính", b.moiNhat === "2026-12-18T10:00:00+07:00", b.moiNhat);
phai("chọn tuần 2 chỉ còn Trạm tuần 2", t(2).tram.map(x => x.ma).join() === "B" && t(2).tuanCo.join() === "1,2");
phai("chưa có dữ liệu thì rỗng, không lỗi", t(null, []).tram.length === 0 && t(null, []).moiNhat === null);
console.log(dat === tong ? `ĐẠT ${dat}/${tong}` : `CHƯA ĐẠT ${dat}/${tong}`);
process.exit(dat === tong ? 0 : 1);
