// Vá phần HIỂN THỊ của đề đã đăng: câu nào ẩn bài đọc (khongDoan), hình của bài đọc (hinh, moTaHinh). Không đụng gì khác.
//
//   node va_hien_thi.mjs --ten <tên tệp ra> --goc "<thư mục bản đang có trên máy chủ>" --de "<tệp đề mới>" [--de "<tệp đề mới>" …] [--co-luot]
//
// Vì sao có công cụ này: dang_de.mjs không cho ghi đè đề đã có lượt thi. Khi chỉ đổi cách hiện, ghi đè cả đề là quá tay.
// Tệp SQL viết ra KHÔNG chứa đáp án, và tự huỷ toàn bộ nếu gặp một trong các điều sau:
//   - đề trên máy chủ khác bản gốc đã đối chiếu (ai đó vừa sửa);
//   - đáp án, lượt thi, giờ mở, giờ đóng, tiêu đề bị đổi trong lúc vá;
//   - hàm noi_bo.ld_kiem_de thấy lỗi;
//   - đề đã có lượt thi mà lệnh không ghi --co-luot (chỉ ghi khi cô Trang đã quyết).
// Công cụ chạy thử tệp SQL trên Postgres cục bộ, chưa đưa gì lên mạng.
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { isDeepStrictEqual } from "util"; import { fileURLToPath } from "url";

const KHO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const dung = (chu) => { console.error("DỪNG: " + chu); process.exit(1); };
const doc = (t) => JSON.parse(fs.readFileSync(t, "utf8"));
const cacDe = []; let goc, ten, coLuot = false;
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i];
  if (k === "--de") cacDe.push(path.resolve(process.argv[++i]));
  else if (k === "--goc") goc = path.resolve(process.argv[++i]);
  else if (k === "--ten") ten = process.argv[++i];
  else if (k === "--co-luot") coLuot = true;
  else dung(`không hiểu “${k}”. Xem đầu tệp này.`);
}
if (!cacDe.length || !goc || !/^[a-z0-9-]+$/.test(ten || "")) dung("cần --ten, --goc và ít nhất một --de. Xem đầu tệp này.");

// Hai kiểu đổi chữ đi kèm được phép, in ra để người soát thấy:
//   - bài đọc vừa có hình thì được BỎ các dòng chữ tả hình ấy (chỉ bớt dòng, không thêm, không sửa dòng nào);
//   - câu vừa ẩn bài đọc thì được THÊM đúng một dòng “Từ mới: …” ở cuối, các từ này phải có sẵn trong bài đọc của phần ấy.
const doiChu = (ma, cu, moi) => moi.phan.forEach((p, i) => p.muc.forEach((m, j) => {
  const c = cu.phan[i]?.muc[j]; if (!c) return;
  if (m.loai === "doan" && m.hinh && !c.hinh && m.noiDung !== c.noiDung) {
    const dong = c.noiDung.split("\n"); let k = 0;
    if (!m.noiDung.split("\n").every((d) => { while (k < dong.length && dong[k] !== d) k++; return k++ < dong.length; })) return;
    console.log(`  ${ma}: bài đọc “${c.noiDung.split("\n")[0].slice(0, 40)}” bỏ phần chữ tả hình, thay bằng ${m.hinh}.`); c.noiDung = m.noiDung;
  }
  if (m.khongDoan && !c.khongDoan && m.cau !== c.cau && m.cau.startsWith(c.cau + "\nTừ mới: ")) {
    const them = m.cau.slice(c.cau.length + 1), bai = JSON.stringify(cu.phan[i]);
    if (them.includes("\n") || !them.slice(8).replace(/\.$/, "").split("; ").every((t) => bai.includes(t))) return;
    console.log(`  ${ma} câu ${m.id}: thêm dòng “${them}”.`); c.cau = m.cau;
  }
}));
// Bỏ các trường chỉ thuộc phần hiển thị: hai bản phải giống hệt nhau.
const boHienThi = (de) => { const d = structuredClone(de); for (const p of d.phan) for (const m of p.muc) { delete m.khongDoan; if (m.loai === "doan") { delete m.hinh; delete m.moTaHinh; } } return d; };
const chuoi = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const the = "$j" + crypto.randomBytes(6).toString("hex") + "$";
const json = (o) => { const s = JSON.stringify(o); if (s.includes(the)) dung("nội dung trùng thẻ trích dẫn, chạy lại."); return `${the}${s}${the}::jsonb`; };

const viec = cacDe.map((t) => {
  if (!t.split(path.sep).includes("08 CHỜ ĐĂNG WEB")) dung(`“${t}” không nằm trong “08 CHỜ ĐĂNG WEB/”.`);
  const moi = doc(t), cu = doc(path.join(goc, moi.ma + ".json"));
  const soSanh = structuredClone(cu); doiChu(moi.ma, soSanh, moi);
  if (!isDeepStrictEqual(boHienThi(moi), boHienThi(soSanh))) dung(`${moi.ma}: bản mới khác bản gốc ở chỗ ngoài phần hiển thị. Dùng dang_de.mjs.`);
  const co = (d) => new Set(d.phan.flatMap((p) => p.muc.map((m) => m.hinh).filter(Boolean)));
  const daCo = co(cu), tep = [...co(moi)].filter((h) => !daCo.has(h)).map((h) => {
    const f = path.resolve(path.dirname(t), h);
    if (!f.startsWith(path.dirname(t) + path.sep)) dung(`đường dẫn tệp “${h}” ra ngoài thư mục đề.`);
    if (path.extname(f) !== ".svg") dung(`${moi.ma}: công cụ này chỉ nhận hình SVG (“${h}”).`);
    const s = fs.readFileSync(f, "utf8");
    if (!/<svg[\s\S]*?viewBox\s*=/i.test(s.slice(0, 2000)) || /<script|\son[a-z]+\s*=|<foreignObject|href\s*=\s*["']https?:/i.test(s) || s.length > 1_000_000) dung(`hình “${h}” không đạt luật hình của dang_de.mjs.`);
    return { ten: h, b64: Buffer.from(s).toString("base64") };
  });
  return { ma: moi.ma, cu, moi, da: doc(t.replace(/\.json$/, ".dapan.json")), tep, an: moi.phan.flatMap((p) => p.muc).filter((m) => m.khongDoan).length };
});

const cacMa = viec.map((v) => chuoi(v.ma)).join(", ");
const dau = `select md5(coalesce(string_agg(x, '|' order by x), '')) from (
    select 'de' || ma || tieu_de || loai || mo || dong || coalesce(ma_phong, '') as x from public.de_thi where ma in (${cacMa})
    union all select 'da' || ma_de || noi_dung::text from public.dap_an_de where ma_de in (${cacMa})
    union all select 'tep' || ma_de || ten || md5(du_lieu) from public.tep_de where ma_de in (${cacMa}) and ten not in (${viec.flatMap((v) => v.tep).map((t) => chuoi(t.ten)).join(", ") || "''"})) t`;
const sql = `-- Vá phần hiển thị ${viec.length} đề, sinh bởi cong-cu/luyen-de/va_hien_thi.mjs. Không chứa đáp án.
begin;
lock table public.de_thi, public.dap_an_de, public.tep_de in share row exclusive mode;
create temp table va_dau on commit drop as ${dau};
do $va$ declare n int; begin
${viec.map((v) => `  if (select noi_dung from public.de_thi where ma = ${chuoi(v.ma)}) is distinct from ${json(v.cu)} then raise exception 'Đề ${v.ma} trên máy chủ khác bản đã đối chiếu. Huỷ.'; end if;`).join("\n")}
${coLuot ? "" : `  if exists (select 1 from public.luot_thi where ma_de in (${cacMa})) then raise exception 'Có đề đã có lượt thi. Huỷ; cần cô Trang quyết.'; end if;\n`}${viec.map((v) => `  update public.de_thi set noi_dung = ${json(v.moi)} where ma = ${chuoi(v.ma)};`).join("\n")}
${viec.flatMap((v) => v.tep.map((t) => `  insert into public.tep_de (ma_de, ten, loai, du_lieu) values (${chuoi(v.ma)}, ${chuoi(t.ten)}, 'image/svg+xml', decode('${t.b64}', 'base64'));`)).join("\n")}
  if (${dau}) is distinct from (select * from va_dau) then raise exception 'Đáp án, giờ hoặc tiêu đề bị đổi trong lúc vá. Huỷ.'; end if;
  select count(*) into n from public.de_thi d join public.dap_an_de a on a.ma_de = d.ma, noi_bo.ld_kiem_de(d.noi_dung, a.noi_dung) where d.ma in (${cacMa});
  if n > 0 then raise exception 'Máy chủ kiểm đề thấy % lỗi. Huỷ.', n; end if;
end $va$;
select d.ma, (select count(*) from jsonb_path_query(d.noi_dung, '$.phan[*].muc[*] ? (@.khongDoan == true)')) as cau_an_bai_doc,
  (select count(*) from public.tep_de t where t.ma_de = d.ma) as so_hinh, (select count(*) from public.luot_thi l where l.ma_de = d.ma) as so_luot
from public.de_thi d where d.ma in (${cacMa}) order by 1;
commit;
`;

// Chạy thử trên Postgres cục bộ, dựng như dang_de.mjs.
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, encrypted_password text default '', last_sign_in_at timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.jwt() to anon, authenticated;
grant usage on schema public to anon, authenticated;`);
const mig = path.join(KHO, "supabase/migrations");
for (const f of fs.readdirSync(mig).sort()) await db.exec(fs.readFileSync(path.join(mig, f), "utf8"));
await db.exec(fs.readFileSync(path.join(KHO, "supabase/seed/01_danh_muc.sql"), "utf8"));
for (const v of viec) {
  await db.query(`insert into public.de_thi (ma, tieu_de, loai, do_tin_cay, tuan, mo, dong, noi_dung) values ($1, $2, 'tang3', 2, $3, now(), now() + interval '1 day', $4)`, [v.ma, v.moi.tieuDe || v.ma, Number(v.ma.match(/tuan-(\d+)/)[1]), v.cu]);
  await db.query(`insert into public.dap_an_de (ma_de, noi_dung) values ($1, $2)`, [v.ma, v.da]);
}
const huy = async (ten, lam, cho) => {
  await db.exec("begin"); let loi = "";
  try { await lam(); await db.exec(sql.replace(/^begin;$/m, "").replace(/^commit;$/m, "")); } catch (e) { loi = e.message; }
  await db.exec("rollback");
  if (!loi.includes(cho)) dung(`thử “${ten}”: đáng lẽ phải huỷ với “${cho}”, lại ra “${loi || "chạy trót lọt"}”.`);
  console.log(`  thử “${ten}”: huỷ đúng.`);
};
const lopThu = async () => {
  const cot = (await db.query(`select id from public.hoc_sinh limit 1`)).rows[0];
  const id = cot ? cot.id : (await db.query(`insert into public.hoc_sinh (ma_hs, ho_ten, nhom_lop) values ('THU-VA', 'Bạn thử', 'lop5') returning id`)).rows[0].id;
  await db.query(`insert into public.luot_thi (hoc_sinh_id, ma_de, tra_loi) values ($1, $2, '{"thu":"A"}')`, [id, viec[0].ma]);
};
await huy("đề trên máy chủ đã bị sửa", () => db.query(`update public.de_thi set noi_dung = noi_dung || '{"la":1}' where ma = $1`, [viec[0].ma]), "khác bản đã đối chiếu");
if (!coLuot) await huy("đề đã có lượt thi", lopThu, "đã có lượt thi"); else await lopThu();
const luotTruoc = JSON.stringify((await db.query(`select * from public.luot_thi`)).rows);
const kq = await db.exec(sql);
if (JSON.stringify((await db.query(`select * from public.luot_thi`)).rows) !== luotTruoc) dung("lượt thi bị đổi khi chạy thử.");
for (const r of kq.flatMap((k) => k.rows || []).filter((r) => r.ma)) console.log(`  ${r.ma}: ${r.cau_an_bai_doc} câu ẩn bài đọc, ${r.so_hinh} hình, lượt thi giữ nguyên.`);

const ra = path.join(KHO, "supabase/.temp"); fs.mkdirSync(ra, { recursive: true });
fs.writeFileSync(path.join(ra, `va-${ten}.sql`), sql, { mode: 0o600 });
console.log(`Đã viết supabase/.temp/va-${ten}.sql. Đưa lên thật chỉ khi cô Trang đã cho phép:`);
console.log(`  supabase db query --remote=pqildzyhzpudfkjinhyx --yes -f "supabase/.temp/va-${ten}.sql"`);
