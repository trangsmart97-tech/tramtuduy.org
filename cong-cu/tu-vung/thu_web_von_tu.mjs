// Thử Playwright khối "Vốn từ" (hồ sơ, tu-vung.js) và ô Từ vựng ở Phòng học, trên máy thử PGlite (không chạm kho thật).
// Vai học sinh, ba mẹ, khách; khổ máy tính (Chrome), iPad và điện thoại (WebKit, như Safari).
//   node cong-cu/tu-vung/thu_web_von_tu.mjs <thư mục ảnh>     → in "ĐẠT n/n" hoặc chỗ hỏng, chụp ảnh từng khổ
// Các bước: bộ thử thu_ho_so_tv.mjs mô phỏng bạn THU-01 học 14/12–09/01 và ghi kho; máy thử may_chu_tv.mjs nạp kho ấy (cổng 8791),
// coi hôm nay là thứ Bảy 26/12. Hồ sơ chưa có dòng gọi tu-vung.js (phiên Hồ sơ chèn) thì bộ thử chèn vào một bản sao để thử.
// PLAYWRIGHT_NM=<thư mục node_modules có playwright> nếu không nằm ở chỗ mặc định.
import fs from "fs"; import path from "path"; import os from "os"; import { spawn, execFileSync } from "child_process"; import { fileURLToPath } from "url";
const DAY = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(DAY, "../.."), WEB = path.join(REPO, "web/public");
const RA = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), "von-tu-")));
fs.mkdirSync(RA, { recursive: true });
const pw = [process.env.PLAYWRIGHT_NM, path.join(os.homedir(), ".local/node/lib/node_modules/@playwright/cli/node_modules"), path.join(REPO, "node_modules")]
  .filter(Boolean).find(p => fs.existsSync(path.join(p, "playwright/index.mjs")));
const { chromium, webkit, devices } = await import(path.join(pw, "playwright/index.mjs"));
const TAM = fs.mkdtempSync(path.join(os.tmpdir(), "von-tu-kho-"));

// 1. Kho có lịch sử học (bộ thử ghi kho.tar.gz)
execFileSync("node", [path.join(DAY, "thu_ho_so_tv.mjs"), TAM], { stdio: "ignore" });
const HS26 = JSON.parse(fs.readFileSync(path.join(TAM, "tv_ho_so_26.json"), "utf8"));
const MUC = JSON.parse(fs.readFileSync(path.join(WEB, "tu-vung/du-lieu/muc-luc.json"), "utf8")).tu;

// 2. Gốc web để thử: liên kết tới web/public; hồ sơ chưa gọi tu-vung.js thì chèn vào bản sao (như phiên Hồ sơ sẽ làm)
const GOC = path.join(TAM, "web"), HSO = path.join(WEB, "hoc-sinh/ho-so");
fs.mkdirSync(path.join(GOC, "hoc-sinh/ho-so"), { recursive: true });
for (const e of fs.readdirSync(WEB)) if (e !== "hoc-sinh") fs.symlinkSync(path.join(WEB, e), path.join(GOC, e));
for (const e of fs.readdirSync(path.join(WEB, "hoc-sinh"))) if (e !== "ho-so") fs.symlinkSync(path.join(WEB, "hoc-sinh", e), path.join(GOC, "hoc-sinh", e));
for (const e of fs.readdirSync(HSO)) if (e !== "index.html") fs.symlinkSync(path.join(HSO, e), path.join(GOC, "hoc-sinh/ho-so", e));
let idx = fs.readFileSync(path.join(HSO, "index.html"), "utf8"), daChen = /tu-vung\.js/.test(idx);
if (!daChen) {
  const CHEN = [
    ['<script src="so-that.js"></script>', '<script src="so-that.js"></script>\n<script src="tu-vung.js"></script>'],
    ["function T(con, bame){ return AI === 'ba-me' ? bame : con; }", "function T(con, bame){ return AI === 'ba-me' ? bame : con; }\nvar TV = window.TuVungHoSo ? TuVungHoSo({ that: THAT, T: T, ten: AN }) : null;"],
    ["nghe:veNghe, viet:veViet }[MAN]", "nghe:veNghe, viet:veViet, tu:function(){ return TV ? TV.man() : ''; } }[MAN]"],
    ["viet:'Kỹ năng viết' }[MAN] + '</h1></div>'", "viet:'Kỹ năng viết', tu:TV ? TV.tieuDe() : 'Vốn từ' }[MAN] + '</h1></div>'"],
    ["'Chưa có bài viết') + '</span></button></nav>';", "'Chưa có bài viết') + '</span></button>' + (TV ? TV.nut() : '') + '</nav>';"],
    ["return chao + mocBaMe() + dat + dau + go + veViet() + phanBaMe() + tiep;", "return chao + mocBaMe() + dat + dau + go + (TV ? TV.khoi() : '') + veViet() + phanBaMe() + tiep;"],
    ["    (VIET.nop ? veViet() : '') +\n", "    (AI === 'ba-me' && TV ? TV.khoi() : '') +\n    (VIET.nop ? veViet() : '') +\n"]
  ];
  for (const [a, b] of CHEN) { if (idx.split(a).length !== 2) { console.log("Không chèn được vào hồ sơ: " + a.slice(0, 60)); process.exit(1); } idx = idx.replace(a, b); }
}
fs.writeFileSync(path.join(GOC, "hoc-sinh/ho-so/index.html"), idx);

// 3. Máy thử
const CONG = 8791, GOC_URL = "http://localhost:" + CONG;
const may = spawn("node", [path.join(DAY, "may_chu_tv.mjs")], { env: { ...process.env, CONG: String(CONG), KHO_THU: path.join(TAM, "kho.tar.gz"), WEB_THU: GOC, NGAY_THU: "2026-12-26" } });
await new Promise((ok, loi) => { let s = ""; may.stdout.on("data", d => { s += d; if (/san sang/.test(s)) ok(); }); may.on("exit", () => loi(new Error("máy thử dừng: " + s))); setTimeout(() => loi(new Error("máy thử chưa chạy")), 60000); });

const MA = "thu0hocsinh0000000000000001";
const kiem = [], hong = [];
const phai = (ten, ok, ct) => (ok ? kiem : hong).push(ten + (ok ? "" : " → " + (ct || "")));
const KHO = [
  ["may-tinh", () => chromium.launch({ channel: "chrome" }), { viewport: { width: 1366, height: 900 } }],
  ["ipad", () => webkit.launch(), devices["iPad (gen 7)"]],
  ["dien-thoai", () => webkit.launch(), devices["iPhone 13"]]
];
const CAM = /%|\bmáy\b|kẹt/i;                         // không phần trăm, không "máy", không "kẹt"
const doMau = c => { const m = /rgba?\((\d+), (\d+), (\d+)/.exec(c || ""); return m && +m[1] > 180 && +m[2] < 90 && +m[3] < 90; };

async function moTrang(b, kho, them) {
  const ctx = await b.newContext({ ...kho, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  await ctx.clock.setFixedTime(new Date("2026-12-26T19:00:00+07:00"));
  await ctx.route(/^https?:\/\/(?!localhost)/, r => /cau-hinh\.js$/.test(r.request().url())
    ? r.fulfill({ contentType: "text/javascript", body: 'var CAU_HINH = { supabase: "' + GOC_URL + '", khoaCongKhai: "thu" };' }) : r.abort());
  if (them) await them(ctx);
  const p = await ctx.newPage(), loi = [];
  p.on("pageerror", e => loi.push(e.message));
  return { ctx, p, loi };
}
const boDinh = p => p.evaluate(() => [...document.querySelectorAll("body *")].forEach(e => { if (/fixed|sticky/.test(getComputedStyle(e).position)) e.style.position = "static"; }));
const chuTrang = p => p.evaluate(() => document.querySelector("main") ? document.querySelector("main").innerText : document.body.innerText);

for (const [kho, mo, cau] of KHO) {
  const b = await mo();
  // ----- Học sinh: trang "Vốn từ của bạn" -----
  {
    const { ctx, p, loi } = await moTrang(b, cau);
    await p.goto(GOC_URL + "/hoc-sinh/ho-so/?ma=" + MA + "&man=tu");
    await p.waitForSelector(".tv-vuon", { timeout: 15000 });
    const chu = await chuTrang(p);
    phai(kho + " · HS: tiêu đề Vốn từ của bạn", /Vốn từ của bạn/.test(await p.textContent("h1")), await p.textContent("h1"));
    phai(kho + " · HS: Kiên chào tên bạn, gọi “bạn”", /Kiên: Chào An! Bạn đã gặp 40 từ, và 4 từ bạn đã tự dùng/.test(chu), chu.slice(0, 200));
    const cot = await p.$$eval(".tv-cot", cs => cs.map(c => [c.querySelector("h4").textContent, +c.querySelector(".tv-sl").textContent, c.querySelectorAll("button").length]));
    phai(kho + " · HS: vườn chữ bốn cột đúng số từng bậc", JSON.stringify(cot.map(c => c[1])) === JSON.stringify(HS26.bac) && cot.every(c => c[1] === c[2])
      && cot.map(c => c[0]).join("|") === "Gặp|Hiểu trong ngữ cảnh|Chọn đúng|Tự dùng", JSON.stringify(cot));
    const cell = p.locator('[data-tv-tu="borrow"]');
    await cell.click();
    const xem = await p.textContent(".tv-xem");
    phai(kho + " · HS: bấm ô thấy từ và nghĩa", xem.includes(MUC.borrow[0]) && xem.includes(MUC.borrow[1]) && /Tự dùng/.test(xem), xem);
    phai(kho + " · HS: ô đang chọn được đánh dấu", await cell.getAttribute("aria-pressed") === "true");
    const o = await p.$$eval(".tv-ngay > div", ds => ds.map(d => [d.textContent, !!d.querySelector("i.x")]));
    const xongTuan = HS26.ngayHoc.filter(d => d >= "2026-12-21").length;
    phai(kho + " · HS: sáu ô ngày, " + xongTuan + " ô sáng", o.length === 6 && o.filter(x => x[1]).length === xongTuan && /T2/.test(o[0][0]) && /T7/.test(o[5][0]), JSON.stringify(o));
    phai(kho + " · HS: học trọn x trên y ngày", chu.includes("Tuần này bạn học trọn " + HS26.tuanNay.ngayHoc + " trên " + HS26.tuanNay.ngayCo + " ngày"));
    phai(kho + " · HS: viết đúng chữ x trên y", chu.includes("Viết đúng chữ: " + HS26.vietDung.dung + " trên " + HS26.vietDung.tap + " từ bạn đã tập viết"));
    const go = await p.$$eval(".tv-go", gs => gs.map(g => [g.textContent, getComputedStyle(g).borderLeftColor, getComputedStyle(g).backgroundColor]));
    phai(kho + " · HS: tối đa 3 từ cần gỡ, có từ và nghĩa", go.length === Math.min(3, HS26.canGo.length) && go.length > 0 && go[0][0].includes(MUC[HS26.canGo[0].tuId][0]), JSON.stringify(go));
    phai(kho + " · HS: chỗ cần gỡ màu cát, không đỏ", go.every(g => /rgb\(210, 160, 108\)/.test(g[1]) && !doMau(g[1]) && !doMau(g[2])), JSON.stringify(go.map(g => g.slice(1))));
    phai(kho + " · HS: không %, không “máy”, không “kẹt”, không gọi “con”", !CAM.test(chu) && !/\bcon\b/.test(chu.replace(/con mồi/g, "")), (chu.match(CAM) || chu.match(/\bcon\b/) || [""])[0]);
    const rong = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    phai(kho + " · HS: không tràn ngang", rong[0] <= rong[1] + 1, JSON.stringify(rong));
    if (kho !== "may-tinh") { const nho = await p.$eval('[data-tv-tu="borrow"]', e => e.getBoundingClientRect().width); phai(kho + " · HS: ô từ đủ lớn để chạm (≥ 24px)", nho >= 24, String(nho)); }
    phai(kho + " · HS: không lỗi JavaScript", !loi.length, loi.join(" | "));
    await p.screenshot({ path: path.join(RA, kho + "-hoc-sinh.png"), fullPage: true });
    await ctx.close();
  }
  // ----- Ba mẹ: khối gọn trên trang chính, rồi màn Vốn từ của An với khối đầy đủ -----
  {
    const { ctx, p, loi } = await moTrang(b, cau);
    await p.goto(GOC_URL + "/hoc-sinh/ho-so/?ma=" + MA + "&ai=ba-me");
    // Trang chính (cô Trang 19/12): hai khối gọn, gọi học sinh là "bạn nhỏ"; khối dài nằm ở màn man=tu.
    await p.waitForSelector("#khoi-von-tu .tv-gon-so", { timeout: 15000 });
    const gon = await p.locator("#khoi-von-tu").innerText(), tai = await p.locator("#khoi-doi-tai").innerText();
    phai(kho + " · PM: khối gọn Vốn từ của bạn nhỏ trên trang chính", /Vốn từ của bạn nhỏ/.test(gon) && gon.includes((HS26.bac[2] + HS26.bac[3]) + " trên " + HS26.daGap + " từ") && !CAM.test(gon), gon.slice(0, 160));
    phai(kho + " · PM: khối gọn Đôi tai của bạn nhỏ trên trang chính", /Đôi tai của bạn nhỏ/.test(tai) && !CAM.test(tai), tai.slice(0, 160));
    await p.screenshot({ path: path.join(RA, kho + "-ba-me-ho-so.png"), fullPage: true });
    await p.locator('#khoi-von-tu button[data-man="tu"]').click();
    await p.waitForSelector("#khoi-tu-vung svg rect", { timeout: 15000 });
    const k = p.locator("#khoi-tu-vung"), chu = await k.innerText(), dau = await p.textContent("h1");
    phai(kho + " · PM: nút mở đúng màn Vốn từ của An, có số từ theo tuần", /Vốn từ của An/.test(dau) && /40 từ/.test(chu), dau + " | " + chu.slice(0, 120));
    const cotSo = await p.$$eval("#khoi-tu-vung svg rect", rs => rs.length);
    phai(kho + " · PM: cột chồng bốn bậc theo tuần", cotSo === HS26.theoTuan.reduce((s, w) => s + w.bac.filter(Boolean).length, 0), String(cotSo));
    await p.locator("#khoi-tu-vung svg rect").last().click();
    const gy = await p.textContent("#khoi-tu-vung .tv-goi-y"), hienGy = await p.$eval("#khoi-tu-vung .tv-goi-y", g => getComputedStyle(g).display);
    phai(kho + " · PM: chạm cột thấy số của bậc", hienGy === "block" && /^Tuần 2 · .+: \d+ từ$/.test(gy), hienGy + " " + gy);
    await p.click("#khoi-tu-vung summary");
    const bang = await p.$$eval("#khoi-tu-vung tbody tr", rs => rs.map(r => [...r.cells].map(c => c.textContent)));
    phai(kho + " · PM: bảng số từng tuần khớp kho", bang.length === HS26.theoTuan.length && bang.every((r, i) => r.slice(1, 5).join() === HS26.theoTuan[i].bac.join() && +r[5] === HS26.theoTuan[i].daGap), JSON.stringify(bang));
    const phut = Math.round(HS26.tuanNay.phut / HS26.tuanNay.ngayLuyen);
    phai(kho + " · PM: ngày học và số phút", chu.includes(HS26.tuanNay.ngayHoc + " trên " + HS26.tuanNay.ngayCo + " ngày") && chu.includes("khoảng " + phut + " phút mỗi buổi"), chu);
    phai(kho + " · PM: nhớ được lâu x trên y", chu.includes(HS26.nhoLau.dung + " trên " + HS26.nhoLau.tong + " lần"));
    phai(kho + " · PM: từ con tự dùng có nghĩa", HS26.tuanNay.tuDung.every(id => chu.includes(MUC[id][0]) && chu.includes(MUC[id][1])));
    phai(kho + " · PM: câu hỏi bữa tối và lời cô", /Câu hỏi bữa tối/.test(chu) && /“Con kể ba mẹ nghe/.test(chu) && /Lời cô:/.test(chu) && /không thưởng tiền theo số từ/.test(chu));
    phai(kho + " · PM: không %, không “máy”, không “kẹt”, không gọi “bạn”", !CAM.test(chu) && !/\bbạn\b/i.test(chu.replace("so với bạn", "")), (chu.match(CAM) || chu.replace("so với bạn", "").match(/\bbạn\b/i) || [""])[0]);
    const rong = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    phai(kho + " · PM: không tràn ngang", rong[0] <= rong[1] + 1, JSON.stringify(rong));
    phai(kho + " · PM: không lỗi JavaScript", !loi.length, loi.join(" | "));
    await boDinh(p); await k.screenshot({ path: path.join(RA, kho + "-ba-me-khoi.png") });
    await p.goto(GOC_URL + "/hoc-sinh/ho-so/?ma=" + MA + "&ai=ba-me&man=tu");
    await p.waitForSelector("#khoi-tu-vung svg rect", { timeout: 15000 });
    phai(kho + " · PM: trang Vốn từ của An (man=tu)", /Vốn từ của An/.test(await p.textContent("h1")) && !(await p.$(".tv-vuon")), await p.textContent("h1"));
    await ctx.close();
  }
  // ----- Khách: bản mẫu An, có ghi số minh hoạ; nút mở vốn từ ở khối gọn -----
  {
    const { ctx, p, loi } = await moTrang(b, cau);
    await p.goto(GOC_URL + "/hoc-sinh/ho-so/?mau=1&man=ho-so");
    const nut = p.locator('#khoi-von-tu button[data-man="tu"]');
    phai(kho + " · Khách: nút mở vốn từ ở khối gọn", await nut.count() === 1 && /Xem từng từ/.test(await nut.innerText()), String(await nut.count()));
    await nut.click();
    await p.waitForSelector(".tv-vuon", { timeout: 15000 });
    const chu = await chuTrang(p);
    phai(kho + " · Khách: bản mẫu có ghi số minh hoạ", /Số minh hoạ: bạn mẫu An/.test(chu) && /Vốn từ của bạn/.test(await p.textContent("h1")));
    phai(kho + " · Khách: không lỗi JavaScript", !loi.length, loi.join(" | "));
    await p.screenshot({ path: path.join(RA, kho + "-khach.png"), fullPage: true });
    await ctx.close();
  }
  // ----- Phòng học: ô Từ vựng đọc ngày học từ kho; kho không trả lời thì dùng ngày ghi trên trình duyệt -----
  for (const [ten, chanKho, ngayMay] of [["kho", false, null], ["mất kho, có ngày trên trình duyệt", true, ["2026-12-26"]], ["mất kho, không có ngày", true, null]]) {
    const { ctx, p, loi } = await moTrang(b, cau, async c => {
      if (chanKho) await c.route(/\/rpc\/tv_ho_so$/, r => r.abort());
      if (ngayMay) await c.addInitScript(([m, d]) => localStorage.setItem("tv-ngay-xong-" + m, JSON.stringify(d)), [MA, ngayMay]);
    });
    await p.goto(GOC_URL + "/phong-hoc/?ma=" + MA);
    await p.waitForFunction(() => !document.documentElement.classList.contains("hs-dang-tai"), null, { timeout: 15000 });
    const mat = await p.evaluate(() => [[...document.querySelectorAll(".viec__muc")][2], [...document.querySelectorAll(".phong__luoi a")][2]].map(e => e ? e.getAttribute("data-phut") : null));
    const coMat = !!ngayMay || !chanKho;
    phai(kho + " · Phòng học (" + ten + "): ô Từ vựng " + (coMat ? "có" : "chưa có") + " mật", coMat ? mat[0] !== "0" && mat[1] !== "0" : mat[0] === "0" && mat[1] === "0", JSON.stringify(mat));
    phai(kho + " · Phòng học (" + ten + "): không lỗi JavaScript", !loi.length, loi.join(" | "));
    if (ten === "kho") { await boDinh(p); const to = p.locator(".to-mat"); await to.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); await to.screenshot({ path: path.join(RA, kho + "-phong-hoc-to-ong.png") }); }
    await ctx.close();
  }
  await b.close();
}
may.kill();
fs.rmSync(TAM, { recursive: true, force: true });
console.log((daChen ? "" : "(hồ sơ chưa có dòng gọi tu-vung.js: đã chèn vào bản sao để thử)\n") + (hong.length ? "HỎNG " + hong.length + ":\n- " + hong.join("\n- ") : "ĐẠT " + kiem.length + "/" + kiem.length) + "\nẢnh: " + RA);
if (process.env.CHI_TIET) console.log(kiem.join("\n"));
process.exit(hong.length ? 1 : 0);
