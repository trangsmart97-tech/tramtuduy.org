// Đóng vai học sinh trên Tầng 3 mới (tang3.html) với máy chủ thử (preview luyende-t3-moi, cổng 8776):
// làm bài (sai vài câu, gạch, đánh dấu, độ chắc), tải lại giữa chừng, rà soát, nộp, chờ cả lớp (hai bạn kia nộp qua RPC),
// Soi lại tự mở, gợi mở → giải thích, lý do sai, sổ lỗi, làm lại lần 2 (luyện thêm). Mỗi nền dùng một đề riêng.
// Chạy: node vai_hs_tang3.mjs <ipad-ngang|dien-thoai|may-tinh> <thư mục ảnh> <thư mục đề (08 CHỜ ĐĂNG WEB/TUẦN 3)>
import { createRequire } from "module"; import fs from "fs"; import path from "path";
const require = createRequire("/Users/duongthithuytrang/.local/node/lib/node_modules/@playwright/cli/node_modules/playwright-core/package.json");
const { chromium, devices } = require("playwright-core");
const [, , nen = "ipad-ngang", OUT, THU_DE] = process.argv;
const GOC = "http://localhost:" + (process.env.CONG || 8776);
const DE = { "ipad-ngang": "tang3-tuan-3-toan-1", "dien-thoai": "tang3-tuan-3-khoa-hoc-1", "may-tinh": "tang3-tuan-3-tieng-anh-1" }[nen];
const DA = JSON.parse(fs.readFileSync(path.join(THU_DE, DE + ".dapan.json"), "utf8")).cau;
const MA = (n) => "thu0hocsinh000000000000000" + n;
const CFG = { "ipad-ngang": devices["iPad Pro 11 landscape"], "dien-thoai": devices["iPhone 15"], "may-tinh": { viewport: { width: 1440, height: 900 } } }[nen];
fs.mkdirSync(OUT, { recursive: true });
const ghi = [], loi = []; let so = 0;
const ok = (dk, mo) => { ghi.push((dk ? "ĐẠT  " : "HỎNG ") + mo); if (!dk) loi.push(mo); };
const rpc = async (ham, than) => { const r = await fetch(GOC + "/rest/v1/rpc/" + ham, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(than) }); return r.json(); };
let b; try { b = await chromium.launch({ channel: "chrome" }); } catch { b = await chromium.launch(); }
const ctx = await b.newContext(CFG); const p = await ctx.newPage();
p.on("pageerror", (e) => loi.push("JS: " + e.message));
const anh = async (ten) => p.screenshot({ path: path.join(OUT, `${nen}-${String(++so).padStart(2, "0")}-${ten}.png`), fullPage: ten.startsWith("soi") });
const cham = async (sel) => { const el = p.locator(sel).first(); if (CFG.hasTouch) await el.tap(); else await el.click(); };
const tran = async (man) => { const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(w <= 0, `${man}: không tràn ngang`); };
const ids = Object.keys(DA);
const sai = (id) => DA[id].loai !== "chon" ? "999" : (DA[id].dung + 1) % 4;
const dungChu = (d) => String((d.dapAn || d.chapNhan)[0]);

await p.goto(`${GOC}/tang3.html?de=${DE}&ma=${MA(1)}`);
await p.waitForSelector("#man-nguong");
// 1. Ngưỡng cửa
ok(/Chào bạn Một/.test(await p.innerText("#man-nguong")), "Ngưỡng cửa chào đúng tên");
ok(await p.locator("#san-sang").isVisible(), "Ngưỡng cửa có nút “Mình sẵn sàng”");
await tran("Ngưỡng cửa"); await anh("nguong-cua");
await cham("#san-sang"); await p.waitForSelector("#man-phong");
// 2. Phòng tập trung
ok(!(await p.locator("#man-phong img:not([data-tep])").count()), "Phòng tập trung không có tranh, nhân vật, logo");
const coChu = await p.locator(".de").evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
ok(coChu >= (nen === "dien-thoai" ? 19 : 20), `Cỡ chữ đề ${coChu}px`);
const nho = await p.evaluate(() => [...document.querySelectorAll("button,input")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map((e) => e.className + ":" + Math.round(e.getBoundingClientRect().height)));
ok(!nho.length, "Mọi ô chạm ≥ 44 px" + (nho.length ? " — nhỏ: " + nho.join(", ") : ""));
await tran("Phòng tập trung");
// Làm từng câu: câu 1 đúng + Chắc + gạch một phương án sai; câu 2 sai + Chắc; câu 3 bỏ trống + đánh dấu; còn lại đúng.
let coHinh = false;
for (let i = 0; i < ids.length; i++) {
  const id = ids[i], d = DA[id];
  if (await p.locator(".hinh img").count()) {
    await p.waitForFunction(() => { const im = document.querySelector(".hinh img"); return im && im.complete && im.naturalWidth > 0; }, null, { timeout: 15000 }).catch(() => {});
    coHinh = await p.locator(".hinh img").evaluate((im) => im.naturalWidth > 0); await anh("cau-co-hinh");
    await cham(".hinh"); ok(await p.locator("#xem-hinh").isVisible(), "Chạm hình thì phóng to"); await cham("#xem-hinh button");
  }
  if (i === 2) { await cham("#dau"); ok((await p.getAttribute("#dau", "aria-pressed")) === "true", "Đánh dấu xem lại câu 3"); await cham("#sau"); continue; }
  const dung = i !== 1;
  // Câu viết lần 1: viết đúng ý nhưng khác câu mẫu → cô chấm.
  if (d.loai === "viet") await p.fill("#o-dien", "My grandma cooks well and cuts the vegetables very neatly.");
  else if (d.loai !== "chon") await p.fill("#o-dien", dung ? dungChu(d) : "999");
  else {
    if (i === 0) { await cham(`[data-gach="${(d.dung + 2) % 4}"]`); ok(await p.locator(".pa.gach").count() === 1, "Gạch bỏ một phương án bằng nút gạch"); }
    await cham(`[data-pa="${dung ? d.dung : sai(id)}"]`);
  }
  await cham(`[data-chac="${i < 2 ? "chac" : "hoi"}"]`);
  if (i === 0) { await anh("cau-1-gach-chon-chac"); await cham("#gio"); ok(/Hiện giờ/.test(await p.innerText("#gio")), "Chạm đồng hồ thì ẩn"); await cham("#gio"); }
  if (i === 1) {
    // Tải lại giữa chừng: chờ trang lưu lên Trạm rồi tải lại.
    await p.waitForTimeout(1500); await p.reload(); await p.waitForSelector("#man-nguong");
    ok(/đang làm dở lần 1/.test(await p.innerText("#man-nguong")), "Tải lại: Ngưỡng cửa báo đang làm dở");
    await cham("#san-sang"); await p.waitForSelector("#man-phong");
    ok(/Câu 3/.test(await p.innerText(".so-cau")), "Làm tiếp đúng câu chưa làm đầu tiên (câu 3)");
    await cham('[data-di="0"]'); ok(await p.locator(".pa.chon").count() === 1 && await p.locator(".pa.gach").count() === 1 && (await p.getAttribute('[data-chac="chac"]', "aria-pressed")) === "true", "Tải lại: câu 1 còn chọn, gạch, độ chắc");
    await cham('[data-di="2"]'); i = 1; continue;
  }
  await cham("#sau");
}
await p.waitForSelector("#man-ra-soat");
// 3. Rà soát
ok(await p.locator(".o.trong").count() === 1, "Rà soát thấy 1 câu trống");
ok(await p.locator(".o .co").count() === 1, "Rà soát thấy 1 câu đánh dấu");
await tran("Rà soát"); await anh("ra-soat");
await cham("#nop"); ok(await p.locator("#hoi-nop").isVisible(), "Nộp khi còn câu trống thì hỏi lại"); await anh("hoi-nop");
await cham("#van-nop"); await p.waitForSelector("#man-cho");
// 4. Chờ cả lớp
const cho = await p.innerText("#man-cho");
ok(/Bạn đã nộp bài/.test(cho) && !/điểm|đúng \d/.test(cho), "Màn chờ: không có điểm, không có kết quả");
await tran("Chờ cả lớp"); await anh("cho-ca-lop");
const kq1 = await rpc("ld_t3_ket_qua", { p_ma: MA(1), p_de: DE });
ok(kq1.moSoi === false && !JSON.stringify(kq1).includes("giaiThich"), "Máy chủ: chưa mở Soi lại, không lộ lời giải");
// Bạn 2 nộp: còn chờ bạn 3. Bạn 3 nộp: Soi lại tự mở.
for (const n of [2, 3]) {
  if (n === 3) { const l = await rpc("ld_t3_lop", { p_ma: MA(1), p_de: DE }); ok(l.moSoi === false && l.daNop === 2, "Sau bạn thứ hai: lớp 2/3, vẫn chờ"); }
  await rpc("ld_t3_bat_dau", { p_ma: MA(n), p_de: DE });
  const tl = {}; ids.forEach((id) => { tl[id] = DA[id].loai !== "chon" ? { dien: dungChu(DA[id]) } : { chon: DA[id].dung }; });
  await rpc("ld_t3_nop", { p_ma: MA(n), p_de: DE, p_cac: tl, p_tu_nop: false });
}
const t0 = Date.now();
await p.waitForSelector("#man-soi", { timeout: 25000 }).catch(() => {});
ok(await p.locator("#man-soi").count() === 1, `Bạn cuối nộp: Soi lại tự mở, không ai bấm (${Math.round((Date.now() - t0) / 1000)} giây)`);
// 5. Soi lại
const soi = await p.innerText("#man-soi");
const soDung1 = ids.filter((id, i) => i !== 1 && i !== 2 && DA[id].loai !== "viet").length, coViet = ids.some((id) => DA[id].loai === "viet");
ok(new RegExp(`${soDung1} / ${ids.length} câu đúng`).test(soi.replace(/\s+/g, " ")), "Soi lại: số câu đúng đúng với bài làm");
if (coViet) ok(/Cô chấm/.test(soi), "Câu viết chưa khớp câu mẫu: nhóm “Cô chấm”, không hỏi lý do sai");
ok(/Sửa trước tiên/.test(soi), "Câu “chắc mà sai” lên đầu");
ok(/Hiểu/.test(soi) && /Vận dụng cao/.test(soi), "Thẻ kiến thức có bốn bậc");
ok(/Vừa lên bậc/.test(soi) === soDung1 * 2 > ids.length, "Lên bậc Hiểu đúng luật quá nửa");
await tran("Soi lại"); await anh("soi-tong-quan");
await cham(".cau-soi.uu > button");
const coGoiMo = !!DA[ids[1]].goiMo;
if (coGoiMo) {
  ok(await p.locator(".goi-mo").isVisible() && await p.locator("[data-giai]").count() === 1, "Câu sai: gợi mở trước, giải thích sau");
  await anh("soi-cau-sai-goi-mo");
  await cham("[data-giai]"); ok(await p.locator(".giai").isVisible(), "Bấm “Mình đã nghĩ lại” thì hiện giải thích");
} else ok(await p.locator(".giai").isVisible() && !(await p.locator("[data-giai]").count()), "Câu sai không có gợi mở trong đáp án: hiện giải thích ngay");
ok(await p.locator("[data-chep]").isDisabled(), "Chưa chọn lý do thì chưa chép sổ lỗi");
await cham('[data-ly="Bị bẫy"]'); await cham("[data-chep]");
ok(await p.locator(".da-chep").isVisible(), "Chọn lý do rồi chép vào sổ lỗi"); await anh("soi-ly-do-so-loi");
await p.waitForTimeout(800); await p.reload(); await p.waitForSelector("#man-soi");
await cham(".cau-soi.uu > button");
ok((await p.getAttribute('[data-ly="Bị bẫy"]', "aria-pressed")) === "true" && await p.locator(".da-chep").isVisible(), "Tải lại: lý do và sổ lỗi vẫn còn (đã lưu lên Trạm)");
// 6. Làm lại lần 2: luyện thêm, vào thẳng Soi lại
await cham("#lam-lai"); await p.waitForSelector("#man-nguong");
ok(/Lần 2 · luyện thêm/.test(await p.innerText("#man-nguong")), "Làm lại: Ngưỡng cửa ghi lần 2 luyện thêm"); await anh("lan-2-nguong");
await cham("#san-sang"); await p.waitForSelector("#man-phong");
ok(/Luyện thêm/.test(await p.innerText(".so-cau")), "Phòng tập trung lần 2 có nhãn Luyện thêm");
for (const id of ids) {
  const d = DA[id];
  if (d.loai !== "chon") await p.fill("#o-dien", dungChu(d)); else await cham(`[data-pa="${d.dung}"]`);
  await cham("#sau");
}
await cham("#nop"); await cham("#van-nop"); await p.waitForSelector("#man-soi", { timeout: 10000 }).catch(() => {});
const soi2 = (await p.innerText("#man-soi").catch(() => "")).replace(/\s+/g, " ");
ok(new RegExp(`${ids.length} / ${ids.length} câu đúng`).test(soi2) && /luyện thêm/.test(soi2), "Lần 2 vào thẳng Soi lại, ghi luyện thêm");
ok(/Lần luyện thêm không đổi bậc/.test(soi2) && /Lần 1: \d+\/\d+/.test(soi2) && /Lần 2 \(luyện thêm\)/.test(soi2), "Lần 2 không đổi bậc; có bảng các lần");
await anh("soi-lan-2");
if (nen === "dien-thoai") ok(coHinh, "Câu có hình: hình tải được qua ld_tep");
await b.close();
const bc = `# Thử người dùng Tầng 3 mới (tang3.html), nền ${nen}, đề ${DE}\n\n${ghi.map((x) => "- " + x).join("\n")}\n\n${loi.length ? "Lỗi: " + loi.join("; ") : "Không lỗi."}\n`;
fs.writeFileSync(path.join(OUT, `bao-cao-${nen}.md`), bc);
console.log(bc);
process.exit(loi.length ? 1 : 0);
