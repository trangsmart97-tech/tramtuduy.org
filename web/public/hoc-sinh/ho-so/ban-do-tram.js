// Trạng thái một trạm trên Bản đồ của học sinh (QĐ-113): lớp đã học hay chưa lấy theo lịch dạy (lich-tram.js), bài làm lấy từ hồ sơ.
// tt: truoc (lớp chưa học) · trong (lớp đã học, chưa có câu) · gap (mới gặp ở Đề đầu vào) · bac (đã có bậc). Công cụ do-ban-do.mjs cũng gọi hàm này.
function oTram(ma, bac, bai, luc) {
  var l = LICH_TRAM[ma], gap = !!(bai && bai.length), daDay = !!l && Date.parse(l[0]) <= luc;
  return { tt: !daDay ? 'truoc' : bac >= 1 ? 'bac' : gap ? 'gap' : 'trong', gap: gap, ngay: l ? l[0].slice(0, 10) : '', tuHoc: !!l && l[1] === 1 };
}
