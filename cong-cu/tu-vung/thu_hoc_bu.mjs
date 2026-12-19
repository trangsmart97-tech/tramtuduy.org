// Thử Playwright phần học bù từng ngày của Luyện từ vựng, trên máy thử PGlite (không chạm kho thật).
//   node cong-cu/tu-vung/thu_hoc_bu.mjs <thư mục ảnh>     → in "ĐẠT n/n" hoặc chỗ hỏng
// Tình huống: bạn chỉ mới gặp "borrow" tới thứ Bảy 19/12; học bù từng ngày, đổi ngày giữa chừng, tải lại, đổi thiết bị, Chủ nhật, sang tuần 2.
import fs from "fs"; import path from "path"; import os from "os"; import { spawn } from "child_process"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const RA = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "hoc-bu-"))); fs.mkdirSync(RA, { recursive: true });
const pw = [process.env.PLAYWRIGHT_NM, path.join(os.homedir(), ".local/node/lib/node_modules/@playwright/cli/node_modules"), path.join(REPO, "node_modules")]
  .filter(Boolean).find(p => fs.existsSync(path.join(p, "playwright/index.mjs")));
const { chromium, webkit, devices } = await import(path.join(pw, "playwright/index.mjs"));
const kiem = [], hong = [], phai = (ten, ok, ct) => (ok ? kiem : hong).push(ten + (ok ? "" : " → " + (ct === undefined ? "" : JSON.stringify(ct))));
const MA = "thu0hocsinh0000000000000001", CO = "thu0cothu0000000000000000001";
const KHO = [["may-tinh", () => chromium.launch({ channel: "chrome" }), { viewport: { width: 1366, height: 900 } }],
  ["ipad", () => webkit.launch(), devices["iPad (gen 7)"]], ["dien-thoai", () => webkit.launch(), devices["iPhone 13"]]];
let cong = 8792;
process.on("uncaughtException", e => { console.log("DỪNG GIỮA CHỪNG: " + String(e.message).slice(0, 300) + "\n" + hong.join("\n") + "\nĐạt trước đó: " + kiem.length); process.exit(1); });
process.on("exit", () => { try { mayDang && mayDang.kill(); } catch (e) {} });
let mayDang;
for (const [kho, mo, cau] of KHO) {
  const CONG = cong++, G = "http://localhost:" + CONG;
  const may = spawn("node", [path.join(DAY, "may_chu_tv.mjs")], { env: { ...process.env, CONG: String(CONG), NGAY_THU: "2026-12-16" } });
  mayDang = may;
  await new Promise((ok, loi) => { let s = ""; may.stdout.on("data", d => { s += d; if (/san sang/.test(s)) ok(); }); may.on("exit", () => loi(new Error(s))); });
  const b = await mo(), loi = [];
  let ngay = "2026-12-16";
  const moCtx = async () => {
    const ctx = await b.newContext({ ...cau, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", reducedMotion: "reduce" });
    await ctx.route(/cau-hinh\.js/, r => r.fulfill({ contentType: "text/javascript", body: 'var CAU_HINH = { supabase: "' + G + '", khoaCongKhai: "thu" };' }));
    await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(); p.on("pageerror", e => loi.push(e.message)); return { ctx, p };
  };
  const doiNgay = async d => { ngay = d; await fetch(G + "/__ngay?d=" + d); };
  const vao = async (p, q = "?ma=" + MA) => { await p.clock.setFixedTime(new Date(ngay + "T19:00:00+07:00")); p.setDefaultTimeout(8000); await p.goto("about:blank"); await p.goto(G + "/tu-vung/" + q); await p.waitForFunction(() => window.__tv && document.querySelector("#app, main") && /Chào|Mừng|Về đích|Chủ nhật/.test(document.body.innerText)); await p.waitForTimeout(500); };
  const hang = p => p.$$eval("#cac-ngay .ngay-tu", ls => ls.map(l => [l.querySelector(".ten-ngay").textContent, l.querySelector(".tt").textContent, l.querySelector(":scope > button") ? l.querySelector(":scope > button").textContent : ""].join("|")));
  const buoi = p => p.evaluate(() => { const b = __tv.buoi; return b && { buoc: b.buoc, bu: b.bu, moi: b.moi, xong: b.xong, lan: b.lan, cho: (b.cho || []).length, so: b.man.length }; });
  // đi hết buổi (hoặc n bước) bằng thao tác thật; bỏ màn viết câu cho gọn
  const di = async (p, n = 99) => {
    for (let i = 0; i < n; i++) {
      const c = await p.evaluate(() => { const b = __tv.buoi; b.man = b.man.filter((x, i) => i <= b.buoc || x.l !== "cau"); const x = b.man[b.buoc], m = x.tu && __tv.muc[x.tu];
        const bt = x.bt && m.baiTap.find(q => q.id === x.bt); return { ...x, dung: x.l === "moi" ? m.gap.dung : bt ? bt.dung : null, dap: bt && bt.dapAn ? [].concat(bt.dapAn)[0] : null, buoc: b.buoc }; });
      if (c.l === "xong") return true;
      const go = async () => { const che = p.locator('[data-h="che"]'); if (await che.count()) await che.click();
        const v = c.dap || await p.evaluate(t => { const m = __tv.muc[t]; return (m.vietTu || m.viet || m.tu); }, c.tu); await p.fill("#o-go", String(v)); await p.keyboard.press("Enter"); };
      if (c.l === "moi-xong") await p.click('[data-h="tiep"]');
      else if (c.dung != null && await p.locator('[data-h="chon"]').count()) {
        await p.click('[data-h="chon"][data-i="' + c.dung + '"]'); const ch = p.locator('[data-h="chac"][data-c="chac"]:not([disabled])'); if (await ch.count()) await ch.click();
      } else if (await p.locator('#o-go, [data-h="che"]').count()) { await go(); if (!await p.locator('[data-h="tiep"]').count() && await p.locator("#o-go").count()) { await p.fill("#o-go", String(c.dap || c.tu)); await p.keyboard.press("Enter"); } }
      if (await p.evaluate(() => __tv.buoi.buoc) === c.buoc && await p.locator('[data-h="tiep"]').count()) await p.click('[data-h="tiep"]');
      const sau = await p.evaluate(() => __tv.buoi.buoc);
      if (sau === c.buoc) { hong.push(kho + " · không đi qua được màn " + JSON.stringify(c)); await p.screenshot({ path: path.join(RA, kho + "-ket.png"), fullPage: true }); return false; }
    }
  };
  const trang = async (p, ten) => {
    await p.waitForTimeout(200); await p.screenshot({ path: path.join(RA, kho + "-" + ten + ".png"), fullPage: true });
    const r = await p.evaluate(() => ({ tran: document.documentElement.scrollWidth - innerWidth, chu: document.body.innerText,
      nho: innerWidth < 500 ? [...document.querySelectorAll("#cac-ngay *, #ray *")].filter(e => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.textContent) : [],
      nut: [...document.querySelectorAll("#cac-ngay button, #ray button")].map(e => Math.round(e.getBoundingClientRect().height)).filter(h => h < 44) }));
    phai(kho + " · " + ten + ": không tràn ngang", r.tran <= 0, r.tran); phai(kho + " · " + ten + ": chữ đủ lớn", !r.nho.length, r.nho); phai(kho + " · " + ten + ": nút đủ cao để chạm", !r.nut.length, r.nut);
    phai(kho + " · " + ten + ": không có “undefined”, “%”, “kẹt”", !/undefined|NaN|%|kẹt/.test(r.chu));
    return r.chu;
  };
  let { ctx, p } = await moCtx();

  // Thứ Tư 16/12: chưa học gì; ngày chưa tới thì đóng
  await vao(p); let h = await hang(p);
  phai(kho + " · thứ Tư: ba ngày mở, hai ngày chưa tới", h.length === 5 && /Học$/.test(h[0]) && /Học$/.test(h[1]) && /Từ của hôm nay\|Học$/.test(h[2]) && /Mở 17\/12\|$/.test(h[3]) && /Mở 18\/12\|$/.test(h[4]), h);
  await trang(p, "1-thu-tu");
  // chỉ gặp 1 từ rồi bỏ dở (như tình huống cô báo)
  await p.click('[data-h="bat-dau"]'); await di(p, 2);
  let t1 = await buoi(p); phai(kho + " · thứ Tư: buổi thường", !t1.bu && t1.moi.length === 5, t1);

  // Thứ Bảy 19/12
  await doiNgay("2026-12-19"); await vao(p); h = await hang(p);
  phai(kho + " · thứ Bảy: thấy đủ năm ngày, ngày nào cũng mở", h.length === 5 && h.every(x => /Học( tiếp)?$/.test(x)) && /Đã gặp 1 trên 5 từ\|Học tiếp/.test(h[0]), h);
  phai(kho + " · thứ Bảy: có lời mời chọn ngày", /chọn/.test(await trang(p, "2-thu-bay")));
  await p.click('#cac-ngay [data-tuan="1"][data-k="3"]'); let s = await buoi(p);
  const tu3 = await p.evaluate(() => __tv.tuanDl[1].muc.filter(m => m.ngay === 3).map(m => m.id));
  phai(kho + " · học thứ Tư: đúng năm từ của ngày ấy", JSON.stringify(s.moi) === JSON.stringify(tu3) && s.bu.k === 3, s);
  await di(p, 3);
  // đổi sang thứ Hai giữa chừng
  await vao(p); h = await hang(p); phai(kho + " · tải lại: ngày đang dở hiện “Đi tiếp”", /Đang học dở\|Đi tiếp/.test(h[2]), h);
  const c3 = await trang(p, "3-dang-do"); phai(kho + " · tải lại: thẻ chính gọi đúng ngày", /Từ của thứ Tư/i.test(c3), c3.slice(0, 250));
  await p.click('#cac-ngay [data-tuan="1"][data-k="1"]'); s = await buoi(p);
  phai(kho + " · đổi ngày: cất bài dở, mở bốn từ còn lại của thứ Hai", s.cho === 1 && s.moi.length === 4 && s.lan === 2, s);
  phai(kho + " · học hết thứ Hai tới Về đích", await di(p) === true);
  await trang(p, "4-ve-dich");
  phai(kho + " · Về đích: mời đi tiếp bài dở", await p.locator('[data-h="mo-cho"]').count() === 1);
  // đổi thiết bị: lấy đúng buổi mới nhất từ kho
  await p.waitForTimeout(1500); const B = await moCtx(); await vao(B.p); const sB = await buoi(B.p);
  phai(kho + " · thiết bị khác thấy đúng buổi mới nhất", sB && sB.lan === 2 && sB.xong && sB.cho === 1, sB); await B.ctx.close();
  await p.click('[data-h="mo-cho"]'); s = await buoi(p);
  phai(kho + " · đi tiếp bài thứ Tư đúng chỗ cũ", s.bu.k === 3 && s.buoc === 3 && s.cho === 0 && s.lan === 3, s);
  phai(kho + " · học hết thứ Tư", await di(p) === true);
  await p.click('[data-h="ve"]'); h = await hang(p);
  phai(kho + " · sau đó: thứ Hai, thứ Tư đủ; còn ba ngày", /Đã học đủ 5 từ/.test(h[0]) && /Đã học đủ 5 từ/.test(h[2]) && [1, 3, 4].every(i => /Học$/.test(h[i])), h);
  await trang(p, "5-da-hoc-hai-ngay");

  // Chủ nhật 20/12
  await doiNgay("2026-12-20"); await vao(p); h = await hang(p);
  phai(kho + " · Chủ nhật: vẫn mở ba ngày còn lại", h.filter(x => /Học$/.test(x)).length === 3, h); await trang(p, "6-chu-nhat");
  await p.click('#cac-ngay [data-tuan="1"][data-k="2"]'); phai(kho + " · Chủ nhật học hết thứ Ba", await di(p) === true);
  // nút trên màn Về đích sang ngày kế
  await p.click('.hang-nut [data-h="hoc-ngay"]'); s = await buoi(p); phai(kho + " · từ Về đích sang thẳng thứ Năm", s.bu.k === 4 && s.moi.length === 5, s);
  await di(p); await p.click('[data-h="ve"]'); h = await hang(p); phai(kho + " · còn thứ Sáu", h.filter(x => /Học$/.test(x)).length === 1, h);

  // Thứ Hai 21/12: tuần 2 đã mở, tuần 1 còn năm từ
  await doiNgay("2026-12-21"); await vao(p); const c7 = await trang(p, "7-thu-hai-tuan-2");
  const ray = await p.evaluate(() => { const r = document.querySelector("#ray").getBoundingClientRect(), t = document.querySelector("#cac-ngay").getBoundingClientRect(), k = document.querySelector(".khung").getBoundingClientRect(), n = document.querySelector("#ray .nay").getBoundingClientRect();
    return { trai: r.left, rong: r.width, cao: r.height, day: r.bottom, top: r.top, khung: k.left, the: t.top, ihc: innerHeight, iw: innerWidth, nayThay: n.left >= 0 && n.right <= innerWidth && n.top >= r.top && n.bottom <= r.bottom }; });
  phai(kho + " · tuần 2: thẻ tuần này, thanh đủ 18 tuần, hai tuần bấm được", /Tuần 2 · tuần này/.test(c7) && await p.locator("#ray .ray-tuan").count() === 18 && await p.locator("#ray button").count() === 2 && /Còn 5 từ chưa gặp/.test(await p.getAttribute('#ray [data-t="1"]', "aria-label")), c7.slice(0, 400));
  phai(kho + " · thanh tuần sát mép trái, không che nội dung, thấy tuần này", ray.trai === 0 && ray.nayThay && (ray.iw > 760 ? ray.rong <= 92 && ray.khung >= ray.rong && Math.abs(ray.day - ray.ihc) < 2 : ray.rong === ray.iw && ray.cao < 80), ray);
  await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(150);
  phai(kho + " · cuộn trang thì thanh tuần vẫn đứng ngay dưới thanh trên", await p.evaluate(() => Math.abs(document.querySelector("#ray").getBoundingClientRect().top - document.querySelector("#tcc").getBoundingClientRect().bottom) < 2));
  await p.evaluate(() => scrollTo(0, 0)); await p.click('#ray [data-t="1"]'); await p.waitForTimeout(900);
  phai(kho + " · chọn tuần 1 thì thẻ tuần 1 hiện trong tầm mắt", await p.evaluate(() => { const r = document.querySelector('#cac-ngay[data-tuan-xem="1"]').getBoundingClientRect(); return r.top >= 60 && r.top < innerHeight * 0.65; }));
  await p.click('#cac-ngay [data-tuan="1"][data-k="5"]'); phai(kho + " · học bù tuần 1 khi đã sang tuần 2", await di(p) === true);
  await p.click('[data-h="ve"]'); const c8 = await trang(p, "8-het-tuan-1"); phai(kho + " · tuần 1 xong thì ghi đã học đủ", /Tuần 1\s*Đã học đủ 25 từ/.test(c8) && await p.locator('#ray [data-t="1"].du').count() === 1);
  await p.click('#cac-ngay .ngay-tu:first-child summary');
  const bo = await p.evaluate(() => ({ the: document.querySelector("#cac-ngay").offsetWidth, rong: innerWidth, bo: getComputedStyle(document.querySelector("#cac-ngay .nghe")).borderTopLeftRadius, cao: Math.min(...[...document.querySelectorAll("#cac-ngay summary, #cac-ngay button")].filter(x => x.offsetHeight).map(x => x.offsetHeight)) }));
  phai(kho + " · bố cục: thẻ đủ rộng, nút nghe đúng kiểu, chỗ bấm từ 44px", (bo.rong > 760 || bo.the > bo.rong * 0.85) && bo.bo === "12px" && bo.cao >= 44, bo);
  phai(kho + " · xem lại: mở thứ Hai thấy từ kèm nghĩa và nút nghe", /borrow\s*mượn/.test(await trang(p, "9-xem-lai")) && await p.locator('#cac-ngay .ngay-tu:first-child .nghe').count() === 5);
  await p.waitForTimeout(1500);
  const r = await (await fetch(G + "/__sql?q=" + encodeURIComponent("select count(distinct tu_id)::int n from tv_hs_tu t join hoc_sinh h on h.id=t.hoc_sinh_id where h.ma_hs='THU-01'"))).text();
  phai(kho + " · kho ghi đủ 25 từ", /"n":25/.test(r), r);
  // Buổi thường của thứ Hai vẫn còn để học sau khi bù
  await p.click(".ve-tuan-nay"); phai(kho + " · còn lối vào từ mới của hôm nay", await p.locator('#cac-ngay [data-tuan="2"][data-k="1"]').count() === 1);
  // Khách và cô xem trước
  const K = await moCtx(); await vao(K.p, "?khach=1"); phai(kho + " · khách: không có thẻ các ngày", await K.p.locator("#cac-ngay, #ray").count() === 0); await K.ctx.close();
  const C = await moCtx(); await vao(C.p, "?ma=" + CO + "&ngay=2026-12-18"); phai(kho + " · cô xem trước: thấy năm ngày", (await hang(C.p)).length === 5); await C.ctx.close();
  phai(kho + " · không lỗi trang", !loi.length, loi); await b.close(); may.kill();
}
console.log(hong.length ? "HỎNG " + hong.length + " (đạt " + kiem.length + ")\n" + hong.join("\n") : "ĐẠT " + kiem.length + "/" + kiem.length); console.log("Ảnh: " + RA);
process.exit(hong.length ? 1 : 0);
