// Thử màn “Gỡ điểm” trên tang3.html (QĐ-119, 27/12): Hồ sơ mở ?diem=<mã điểm>, ba mẹ thêm &xem=ba-me.
// Tự dựng máy chủ thử (may_chu.mjs, cổng riêng), nộp bài qua RPC, rồi chạy ba cỡ màn hình song song.
// Chạy: node thu_go_diem.mjs <REPO cổng> <thư mục dự án> <thư mục luyende> <thư mục ảnh>
import { createRequire } from "module"; import { spawn } from "child_process"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const require = createRequire("/Users/duongthithuytrang/.local/node/lib/node_modules/@playwright/cli/node_modules/playwright-core/package.json");
const { chromium } = require("playwright-core");
const [, , REPO, DA, WEB, OUT] = process.argv, CONG = process.env.CONG || 8791, GOC = "http://localhost:" + CONG;
const THU_DE = path.join(DA, "08 CHỜ ĐĂNG WEB/TUẦN 3"), doc = (t) => JSON.parse(fs.readFileSync(path.join(THU_DE, t), "utf8"));
const MA = (n) => "thu0hocsinh000000000000000" + n, DE = (m) => "tang3-tuan-3-" + m;
fs.mkdirSync(OUT, { recursive: true });
let dat = 0; const loi = [];
const ok = (dk, mo) => { if (dk) dat++; else { loi.push(mo); console.log("HỎNG: " + mo); } };
const mc = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "may_chu.mjs"), REPO, DA, WEB], { env: { ...process.env, CONG, T3_MOI: "08 CHỜ ĐĂNG WEB/TUẦN 3" } });
process.on("exit", () => mc.kill());
await new Promise((x, h) => { let ra = ""; const n = (d) => { ra += d; if (ra.includes("san sang")) x(); }; mc.stdout.on("data", n); mc.stderr.on("data", n); mc.on("exit", () => h(new Error("Máy chủ thử dừng: " + ra.slice(-600)))); });
const rpc = async (ham, than) => { const r = await fetch(GOC + "/rest/v1/rpc/" + ham, { method: "POST", body: JSON.stringify(than) }), d = await r.json(); if (!r.ok) throw new Error(ham + ": " + d.message); return d; };
// Bài làm: câu trong `sai` làm chưa đúng, còn lại đúng.
const cac = (de, sai) => Object.fromEntries(Object.entries(doc(DE(de) + ".dapan.json").cau).map(([id, d]) => [id, { chac: "chac", giay: 25,
  ...(d.loai === "chon" ? { chon: sai.includes(id) ? (d.dung + 1) % 4 : d.dung } : { dien: sai.includes(id) ? "999" : String((d.dapAn || d.chapNhan)[0]) }) }]));
const nop = async (n, de, sai) => { await rpc("ld_t3_bat_dau", { p_ma: MA(n), p_de: DE(de) }); await rpc("ld_t3_nop", { p_ma: MA(n), p_de: DE(de), p_cac: cac(de, sai), p_tu_nop: false }); };
// Toán 1: cả lớp nộp, Soi lại mở. Toán 2: nộp hết, bạn Một đang dở lần 2. Khoa học: mình bạn Một nộp. Lịch sử: chưa làm.
const daT = doc(DE("toan-1") + ".dapan.json").cau, ten = Object.fromEntries(doc(DE("toan-1") + ".json").diemKT.map((x) => [x.ma, x.ten]));
const cua = (m) => Object.keys(daT).filter((i) => (daT[i].diemKT || []).includes(m));
const D = Object.keys(ten).find((m) => cua(m).length >= 2), S1 = cua(D)[0], TOT = Object.keys(ten).find((m) => cua(m).length && !cua(m).includes(S1));
const XA = Object.keys(daT).find((i) => !cua(D).includes(i) && !cua(TOT).includes(i)), SAI = [S1, XA];
for (const n of [1, 2, 3]) await nop(n, "toan-1", n === 1 ? SAI : []);
const caT2 = Object.entries(doc(DE("toan-2") + ".dapan.json").cau).find(([, d]) => (d.diemKT || []).length);
for (const n of [1, 2, 3]) await nop(n, "toan-2", n === 1 ? [caT2[0]] : []);
await rpc("ld_t3_bat_dau", { p_ma: MA(1), p_de: DE("toan-2") });
await nop(1, "khoa-hoc-1", []);

let b; try { b = await chromium.launch({ channel: "chrome" }); } catch { b = await chromium.launch(); }
const CO = { "may-tinh": [1280, 800, false], "ipad-doc": [768, 1024, true], "dien-thoai": [360, 740, true] };
async function mo(co, q, sua) {
  const [w, h, cham] = CO[co], ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: cham }), p = await ctx.newPage();
  p.on("pageerror", (e) => ok(false, `${co} ${q.replace(/ma=\w+/, "ma=…")}: lỗi JS ${e.message}`));
  await p.route((u) => u.origin !== GOC, (r) => r.abort());
  if (sua) await p.route("**/rpc/ld_t3_ket_qua", async (r) => { const t = await r.fetch(), d = await t.json(); sua(d); await r.fulfill({ response: t, json: d }); });
  p.goi = []; p.on("request", (r) => { const m = r.url().match(/rpc\/(\w+)/); if (m) p.goi.push(m[1]); });
  await p.goto(GOC + "/tang3.html?" + q); return p;
}
const chu = (p, s = "body") => p.innerText(s);
async function hinhThuc(p, t) {
  const r = await p.evaluate(() => ({ tran: document.documentElement.scrollWidth - innerWidth,
    nho: [...document.querySelectorAll("#man-go button, #man-go a")].map((e) => [e.innerText.trim().slice(0, 20) || e.getAttribute("aria-label"), e.getBoundingClientRect()]).filter(([, k]) => k.width && (k.height < 43.5 || k.width < 43.5)).map(([n, k]) => `${n} ${Math.round(k.width)}×${Math.round(k.height)}`) }));
  ok(r.tran <= 0, `${t}: không tràn ngang`); ok(!r.nho.length, `${t}: ô chạm đủ 44px${r.nho.length ? " — " + r.nho.join(", ") : ""}`);
}
async function motCo(co) {
  const T = (x) => `${co} · ${x}`, hs = `de=${DE("toan-1")}&ma=${MA(1)}`, chup = (p, n) => p.screenshot({ path: path.join(OUT, `${co}-${n}.png`), fullPage: true });
  await Promise.all([
    (async () => { // Học sinh, điểm cần gỡ
      const p = await mo(co, `${hs}&diem=${D}`); await p.waitForSelector("#man-go"); const t = await chu(p);
      ok((await chu(p, "h1")) === "Gỡ điểm: " + ten[D], T("tiêu đề đúng tên điểm"));
      ok(await p.locator("[data-mo]").count() === cua(D).length, T("chỉ có câu của điểm ấy"));
      ok(/\bgợi mở/i.test(t) && await p.locator(`[data-mo]`).first().evaluate((e) => !!e.closest(".nhom-cau").innerText.match(/^Chưa đúng/)), T("câu chưa đúng lên trước, có gợi mở"));
      ok(!/%|\bmáy\b|lệnh đề|kẹt/i.test(await chu(p, ".ong-vang")), T("lời Ong Vàng đúng luật chữ"));
      await hinhThuc(p, T("học sinh")); await chup(p, "hs-1-mo");
      await p.locator("[data-giai]").first().click(); ok(/Đáp án/.test(await chu(p, "#khoi-cau")), T("bấm thì hiện giải thích"));
      await p.locator("[data-ly]").first().click(); await p.waitForTimeout(400);
      ok(await p.locator('[data-ly][aria-pressed="true"]').count() === 1 && p.goi.some((g) => /ly_do/.test(g)) && await p.locator("#loi-soi").isHidden(), T("chọn lý do sai thì lưu được"));
      await hinhThuc(p, T("học sinh, đã mở giải thích")); await chup(p, "hs-2-giai-thich");
      ok(/tramtuduy\.org\/hoc-sinh\/ho-so\/$/.test(await p.getAttribute("#ve-ho-so", "href")), T("nút về Hồ sơ của bạn"));
      await p.locator("#ca-phieu").click(); await p.waitForSelector("#man-soi"); ok(await p.locator("[data-mo]").count() === Object.keys(daT).length, T("Xem cả phiếu hiện đủ câu"));
      await p.context().close(); })(),
    (async () => { // Điểm đã đúng cả; điểm lạ; mã điểm hỏng; kho cũ
      let p = await mo(co, `${hs}&diem=${TOT}`); await p.waitForSelector("#man-go"); ok((await chu(p, "h1")) === "Xem lại: " + ten[TOT] && /Bạn làm đúng cả/.test(await chu(p)), T("điểm đã đúng thì là Xem lại")); await chup(p, "hs-3-dung-ca"); await p.context().close();
      for (const [q, n, sua] of [["&diem=TO99.9", "điểm lạ"], ["&diem=%3Cimg%20src%3Dx%3E", "mã điểm hỏng"], [`&diem=${D}`, "kho cũ chưa gửi mã điểm", (d) => (d.chiTiet || []).forEach ? d.chiTiet.forEach((x) => delete x.diemKT) : Object.values(d.chiTiet).forEach((x) => delete x.diemKT)]].filter(([, n]) => co === "may-tinh" || n === "điểm lạ")) {
        p = await mo(co, hs + q, sua); if (n === "mã điểm hỏng") await p.waitForSelector("#man-soi, #man-nguong"); else await p.waitForSelector("#man-soi"); ok(!(await p.locator("#man-go").count()), T(n + ": về màn như cũ")); await p.context().close(); } })(),
    (async () => { // Ba mẹ
      let p = await mo(co, `${hs}&diem=${D}&xem=ba-me`); await p.waitForSelector("#man-go"); const t = await chu(p);
      ok(/Ba mẹ có thể hỏi con/.test(t) && /gọi con là “bạn”/.test(t) && !/bạn/i.test((await chu(p, ".ong-vang")).replace("gọi con là “bạn”", "")), T("ba mẹ: lời gọi con"));
      ok(/Con (chọn|viết)/.test(t) && /Đáp án/.test(t) && !(await p.locator("[data-ly],[data-chep],#ca-phieu").count()), T("ba mẹ: thấy sẵn giải thích, không làm thay"));
      ok(await p.evaluate(() => localStorage.getItem("luyende-ma")) === null, T("ba mẹ: không lưu mã trên thiết bị"));
      ok(!p.goi.some((g) => /bat_dau|luu|nop|ly_do/.test(g)), T("ba mẹ: không ghi gì vào bài của con — " + p.goi.join(",")));
      ok(/\?ai=ba-me$/.test(await p.getAttribute("#ve-ho-so", "href")), T("ba mẹ: nút về Hồ sơ của con")); await hinhThuc(p, T("ba mẹ")); await chup(p, "bm-1-diem"); await p.context().close();
      p = await mo(co, `${hs}&xem=ba-me`); await p.waitForSelector("#man-go"); ok(/Những câu con làm chưa đúng/.test(await chu(p)) && await p.locator("[data-mo]").count() === SAI.length, T("ba mẹ, không chọn điểm: đủ câu chưa đúng")); await p.context().close();
      p = await mo(co, `${hs}&xem=ba-me`, (d) => Object.values(d.chiTiet).forEach((x) => { x.choCham = true; })); await p.waitForSelector("#man-go"); ok((await chu(p, "h1")) === "Những câu cô sẽ chấm" && !/chưa đúng|khen con/i.test(await chu(p, ".ong-vang")), T("ba mẹ, chỉ còn câu cô chấm: không gọi là chưa đúng")); await p.context().close();
      p = await mo(co, `${hs}&diem=${D}`); await p.waitForSelector("#man-go"); ok(await p.evaluate(() => !!localStorage.getItem("luyende-ma")), T("thiết bị đang lưu mã của học sinh")); await p.goto(GOC + `/tang3.html?de=${DE("toan-1")}&diem=${D}&xem=ba-me`); await p.waitForFunction(() => /Trạm chưa mở được bài của con/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {}); ok(/Trạm chưa mở được bài của con/.test(await chu(p)), T("ba mẹ thiếu mã: không lấy mã lưu sẵn")); await p.context().close();
      for (const [q, re, n] of [[`de=${DE("lich-su-1")}&ma=${MA(1)}&xem=ba-me`, /Con chưa nộp bài này/, "con chưa nộp"], [`de=${DE("khoa-hoc-1")}&ma=${MA(1)}&diem=KH05.1&xem=ba-me`, /Phần xem lại chưa mở/, "chưa mở xem lại"], [`de=${DE("toan-1")}&xem=ba-me`, /Trạm chưa mở được bài của con/, "thiếu mã"]]) {
        p = await mo(co, q); await p.waitForFunction((r) => new RegExp(r).test(document.body.innerText), re.source, { timeout: 8000 }).catch(() => {}); const c = await chu(p);
        ok(re.test(c) && !(await p.locator("#san-sang").count()), T(`ba mẹ, ${n}`)); if (!re.test(c)) console.log("   thấy: " + c.replace(/\s+/g, " ").slice(0, 200)); await chup(p, "bm-" + n.replace(/ /g, "-")); await p.context().close(); } })(),
    (async () => { // Đang dở lần 2 vẫn xem được lần 1; vào thường thì vẫn làm tiếp; khách không bị ảnh hưởng
      let p = await mo(co, `de=${DE("toan-2")}&ma=${MA(1)}&diem=${caT2[1].diemKT[0]}`); await p.waitForSelector("#man-go"); ok(/Gỡ điểm/.test(await chu(p, "h1")), T("đang dở lần 2 vẫn gỡ được theo lần 1")); await p.context().close();
      p = await mo(co, `de=${DE("toan-2")}&ma=${MA(1)}`); await p.waitForSelector("#man-nguong"); ok(/lần 2/.test(await chu(p)), T("vào thường: bài lần 2 còn nguyên")); await p.context().close();
      p = await mo(co, `de=${DE("toan-1")}&khach=1&diem=${D}&xem=ba-me`); await p.waitForTimeout(1200); ok(!(await p.locator("#man-go").count()) && !/của con/.test(await chu(p)), T("khách làm thử: không vào màn gỡ")); await p.context().close(); })(),
  ].map((v) => v.catch((e) => ok(false, T("dừng giữa chừng: " + e.message.split("\n").slice(0, 3).join(" "))))));
}
await Promise.all(Object.keys(CO).map(motCo));
await b.close(); console.log(`\nĐẠT ${dat} · HỎNG ${loi.length}`); process.exit(loi.length ? 1 : 0);
