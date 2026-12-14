// Lời thư kiểm đề Tầng 3 gửi cô. Ong Vàng là người báo, không để "máy" làm chủ ngữ (cô dặn 10/12).
export function thuKiemDe(dong) {
  const tieuDe = dong.length ? `Tầng 3: ${dong.length} chỗ cần xem trước giờ làm bài` : "[Thư thử] Kiểm đề Tầng 3";
  const chu = ["Cô Trang ơi, Ong Vàng báo cô kết quả kiểm đề Tầng 3 ạ.", "",
    ...(dong.length
      ? [`Có ${dong.length} chỗ cần xem trước giờ làm bài:`, ...dong.map((d) => `- ${d}`), "", "Cô chuyển thư này cho phiên soạn đề để sửa."]
      : ["Đây là thư thử, để cô biết thư kiểm đề đã đến được hộp thư của cô. Từ nay Ong Vàng chỉ gửi thư khi có chỗ cần xem.",
         "", "Đề trong 7 ngày tới đủ câu hỏi, đáp án và giờ mở."])].join("\n");
  return { tieuDe, chu };
}
