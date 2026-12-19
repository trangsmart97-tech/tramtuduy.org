// Thử nút quay lại của trình duyệt ở Luyện từ vựng (cô Trang báo 19/12): đang học mà quay lại thì về phòng từ vựng, không văng ra Phòng học.
//   node cong-cu/tu-vung/thu_quay_lai.mjs <thư mục ảnh>     → in "ĐẠT n/n" hoặc chỗ hỏng
//   BAN_JS=<tệp tu-vung.js khác>  thử một bản mã khác (để thấy lỗi ở bản cũ)
import fs from "fs"; import path from "path"; import os from "os"; import { spawn } from "child_process"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../..");
const RA = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "quay-lai-"))); fs.mkdirSync(RA, { recursive: true });
const pw = [process.env.PLAYWRIGHT_NM, path.join(os.homedir(), ".local/node/lib/node_modules/@playwright/cli/node_modules"), path.join(REPO, "node_modules")]
  .filter(Boolean).find(p => fs.existsSync(path.join(p, "playwright/index.mjs")));
const { chromium, webkit, devices } = await import(path.join(pw, "playwright/index.mjs"));
const kiem = [], hong = [], phai = (ten, ok, ct) => (ok ? kiem : hong).push(ten + (ok ? "" : " → " + (ct === undefined ? "" : JSON.stringify(ct))));
const MA = "thu0hocsinh0000000000000001", CO = "thu0cothu0000000000000000001";
const KHO = [["may-tinh", () => chromium.launch({ channel: "chrome" }), { viewport: { width: 1366, height: 900 } }],
  ["ipad", () => webkit.launch(), devices["iPad (gen 7)"]], ["dien-thoai", () => webkit.launch(), devices["iPhone 13"]]];
let cong = 8822;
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
    if (process.env.BAN_JS) await ctx.route(/\/tu-vung\/tu-vung\.js/, r => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(process.env.BAN_JS, "utf8") }));
    const p = await ctx.newPage(); p.on("pageerror", e => loi.push(e.message)); return { ctx, p };
  };
  const doiNgay = async d => { ngay = d; await fetch(G + "/__ngay?d=" + d); };
  const vao = async (p, q = "?ma=" + MA) => { await p.clock.setFixedTime(new Date(ngay + "T19:00:00+07:00")); p.setDefaultTimeout(8000); await p.goto(G + "/tu-vung/" + q); await p.waitForFunction(() => window.__tv && document.querySelector("#app, main") && /Chào|Mừng|Về đích|Chủ nhật/.test(document.body.innerText)); await p.waitForTimeout(500); };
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

  // đang đứng ở đâu: phòng từ vựng, trong bài, hay Phòng học
  const dau = async p => { await p.waitForTimeout(700); await p.waitForLoadState("load"); if (!/\/tu-vung\//.test(p.url())) return new URL(p.url()).pathname;
    await p.waitForFunction(() => window.__tv && (__tv.trongBuoi || document.querySelector("#cac-ngay, [data-h=bat-dau], [data-h=tiep-buoi]"))).catch(() => {});
    return p.evaluate(() => window.__tv ? (__tv.trongBuoi ? "bài" : "phòng từ vựng") : "?"); };
  const lui = async p => { await p.goBack({ waitUntil: "commit" }).catch(() => {}); return dau(p); };
  const tien = async p => { await p.goForward({ waitUntil: "commit" }).catch(() => {}); return dau(p); };
  const la = (ten, co, can) => phai(kho + " · " + ten, co === can, { ra: co, can });
  const tuPhongHoc = async p => { await p.goto(G + "/phong-hoc/?ma=" + MA); await p.waitForTimeout(400); const o = new URL(p.url()).pathname;
    await p.evaluate(u => { const a = document.createElement("a"); a.href = u; a.textContent = "Từ vựng"; a.id = "thu-vao"; a.style.cssText = "position:fixed;top:0;left:0;z-index:99999;background:#fff;padding:20px"; document.body.appendChild(a); }, "/tu-vung/?ma=" + MA);
    await p.click("#thu-vao"); await p.waitForURL(/tu-vung/); await p.waitForFunction(() => window.__tv && document.querySelector("[data-h=bat-dau], [data-h=tiep-buoi], #cac-ngay")); return o; };

  await p.clock.setFixedTime(new Date(ngay + "T19:00:00+07:00")); p.setDefaultTimeout(8000);
  const PH = await tuPhongHoc(p);
  await p.click('[data-h="bat-dau"]'); la("bấm Học thì vào bài", await dau(p), "bài");
  await di(p, 3); const b3 = (await buoi(p)).buoc;
  la("đang học, quay lại: về phòng từ vựng", await lui(p), "phòng từ vựng");
  if (process.env.BAN_JS) { await b.close(); may.kill(); continue; }
  await p.screenshot({ path: path.join(RA, kho + "-1-quay-lai.png"), fullPage: true });
  phai(kho + " · quay lại không mất bước đang học", (await buoi(p)).buoc === b3, [await buoi(p), b3]);
  la("bấm tiến: vào lại bài", await tien(p), "bài"); la("quay lại lần nữa", await lui(p), "phòng từ vựng");
  la("quay lại từ phòng từ vựng: ra Phòng học", await lui(p), PH);

  await tuPhongHoc(p); await p.click('[data-h="tiep-buoi"]'); la("Học tiếp", await dau(p), "bài"); phai(kho + " · Học tiếp đúng bước", (await buoi(p)).buoc === b3);
  await p.click('[data-h="ve"]'); la("nút ✕: về phòng từ vựng", await dau(p), "phòng từ vựng");
  la("sau nút ✕, quay lại một lần là ra Phòng học", await lui(p), PH);

  // bấm ✕ rồi vào lại ngay, không chờ
  await tuPhongHoc(p); await p.click('[data-h="tiep-buoi"]');
  await p.evaluate(() => { document.querySelector('[data-h="ve"]').click(); document.querySelector('[data-h="tiep-buoi"]').click(); });
  la("✕ rồi vào lại ngay: vẫn ở trong bài", await dau(p), "bài"); la("rồi quay lại: phòng từ vựng", await lui(p), "phòng từ vựng");

  // tải lại giữa bài
  await p.click('[data-h="tiep-buoi"]'); await p.reload(); la("tải lại giữa bài: mở lại đúng bài", await dau(p), "bài"); phai(kho + " · tải lại đúng bước", (await buoi(p)).buoc === b3);
  la("tải lại rồi quay lại: phòng từ vựng", await lui(p), "phòng từ vựng"); la("rồi quay lại nữa: Phòng học", await lui(p), PH);

  // câu đã trả lời, chữ đang viết: còn nguyên khi bấm nhầm quay lại
  await tuPhongHoc(p); await p.click('[data-h="tiep-buoi"]');
  await p.evaluate(() => { const b = __tv.buoi; b.man.splice(b.buoc, 0, { l: "cau", tu: b.moi[0] }); }); await p.click('[data-h="ve"]'); await dau(p);
  await p.click('[data-h="tiep-buoi"]'); await dau(p);
  phai(kho + " · tới được màn viết câu", await p.locator("#o-cau").count() === 1);
  if (await p.locator("#o-cau").count()) { await p.fill("#o-cau", "I want to borrow a red"); la("đang viết câu, quay lại", await lui(p), "phòng từ vựng"); await p.click('[data-h="tiep-buoi"]'); await dau(p);
    phai(kho + " · câu viết dở còn nguyên", await p.inputValue("#o-cau") === "I want to borrow a red", await p.inputValue("#o-cau")); }

  // học xong: quay lại về phòng từ vựng; bấm tiến không mở bài cũ
  await p.evaluate(() => { const b = __tv.buoi; b.man.splice(b.buoc, 1); }); await p.click('[data-h="ve"]'); await dau(p); await p.click('[data-h="tiep-buoi"]'); await dau(p);
  await di(p); phai(kho + " · học tới màn xong", (await buoi(p)).xong === true, await buoi(p)); await p.screenshot({ path: path.join(RA, kho + "-2-xong.png"), fullPage: true });
  la("học xong, quay lại: phòng từ vựng", await lui(p), "phòng từ vựng"); la("bấm tiến sau khi xong: vẫn ở phòng từ vựng", await tien(p), "phòng từ vựng");
  la("rồi quay lại: Phòng học", await lui(p), PH);

  // khách học thử
  await ctx.close(); ({ ctx, p } = await moCtx()); p.setDefaultTimeout(8000);
  await p.goto(G + "/phong-hoc/"); await p.waitForTimeout(300); const PK = new URL(p.url()).pathname; await p.goto(G + "/tu-vung/?khach=1"); await dau(p);
  await p.click('[data-h="bat-dau"]'); la("khách vào bài", await dau(p), "bài"); la("khách quay lại: phòng từ vựng", await lui(p), "phòng từ vựng");
  await p.click('[data-h="bat-dau"], [data-h="tiep-buoi"]'); await dau(p); await p.reload(); la("khách tải lại: phòng từ vựng", await dau(p), "phòng từ vựng"); la("khách quay lại nữa: ra ngoài", await lui(p), PK);

  phai(kho + " · không lỗi trên trang", !loi.length, loi.slice(0, 3));
  await b.close(); may.kill();
}
console.log(hong.length ? "HỎNG " + hong.length + " / " + (hong.length + kiem.length) + "\n" + hong.join("\n") : "ĐẠT " + kiem.length + "/" + kiem.length);
process.exit(hong.length ? 1 : 0);
