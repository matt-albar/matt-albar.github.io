#!/usr/bin/env node
/* Rebuild data/books.js, data/watch.js and data/watchlist.js from Google Sheets values.

   node scripts/refresh-data.mjs <dir> [--date YYYY-MM-DD] [--allow-removals] [--dry-run]

   <dir> holds any of these files. Each is the sheet's rows with the header row first, either as a bare
   array of rows or as the Sheets API response ({ "values": [...] }). A missing file leaves that data alone.
     books-<year>.json   the "<year> Reading List" tab
     watch.json          the most recent rows of the "Watch history" tab
     watchlist.json      the "Watchlist" tab

   Only the fields listed in the output are ever written. scripts/fixes.json holds hand corrections
   (cleaner titles, missing years and genres) that the sheet doesn't have. Nothing is written if any check fails. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = f => { const i = args.indexOf(f); return i < 0 ? false : (args.splice(i, 1), true); };
const allowRemovals = flag("--allow-removals"), dryRun = flag("--dry-run");
const di = args.indexOf("--date");
const today = di < 0 ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()) : args.splice(di, 2)[1];
const dir = args[0];
const errors = [], notes = [];
if (!dir || !fs.existsSync(dir)) fail("Pass the folder that holds the sheet values.");
if (!/^\d{4}-\d\d-\d\d$/.test(today)) fail(`Bad --date: ${today}`);

function fail(msg) { console.error("ERROR " + msg); process.exit(1); }
const FIX = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/fixes.json"), "utf8"));
const ctx = vm.createContext({}); ctx.window = ctx;
for (const f of ["books", "watch", "watchlist"]) vm.runInContext(fs.readFileSync(path.join(ROOT, `data/${f}.js`), "utf8"), ctx);
const OLD = JSON.parse(JSON.stringify(ctx.DATA)); // plain objects from this realm

/* ---------- reading sheet values ---------- */
const clean = v => String(v ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
function rows(file, required) {
  const p = path.join(dir, file);
  if (!fs.existsSync(p)) return null;
  const raw = JSON.parse(fs.readFileSync(p, "utf8")), values = Array.isArray(raw) ? raw : raw.values;
  if (!values?.length) fail(`${file} has no rows.`);
  const head = values[0].map(h => clean(h).toUpperCase());
  const missing = required.filter(h => !head.includes(h));
  if (missing.length) fail(`${file}: missing column(s) ${missing.join(", ")}. Did the sheet layout change?`);
  return values.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, clean(r[i])]).filter(([h]) => h)));
}
const number = (s, what) => {
  if (s === "") return undefined;
  const n = Number(s.replace(/,/g, ""));
  if (!Number.isFinite(n)) { errors.push(`${what}: "${s}" is not a number`); return undefined; }
  return n;
};
const rating = (s, what) => {
  const r = number(s, what);
  if (r !== undefined && (r < 0.5 || r > 5)) errors.push(`${what}: rating ${r} is outside 0.5 to 5`);
  return r;
};
const date = (s, what) => {
  if (s === "") return undefined;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) { errors.push(`${what}: can't read date "${s}"`); return undefined; }
  const iso = `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  if (iso > today) errors.push(`${what}: date ${iso} is in the future`);
  return iso;
};
const norm = s => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const dropUndefined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/* ---------- books ---------- */
const CATEGORY = { "topic of interest": "Topic of interest", "literary classic": "Literary classic", biography: "Biography",
  "historical fiction": "Historical fiction", "book club": "Book club", pop: "Pop non-fiction" };
function book(r, what) {
  const link = r["LINK (GOODREADS)"], gid = link.match(/\/show\/(\d+)/)?.[1];
  const { fill = {}, ...fix } = FIX.books[r.TITLE] || {};
  const known = { ...fill, ...[...OLD.books.read, ...OLD.books.next].find(b => (gid && b.gid === gid) || norm(b.t) === norm(r.TITLE)) };
  const rawCat = r.CATEGORY.replace(/^(Non-)?Fiction - /i, "");
  const c = rawCat ? CATEGORY[rawCat.toLowerCase()] : known.c ?? "";
  if (c === undefined) errors.push(`${what}: unknown category "${r.CATEGORY}"`);
  const authors = r.AUTHOR.split(/,\s*/).filter(a => a && !/\(.*\)/.test(a)).join(", ");
  return { t: known.t || r.TITLE, a: authors || known.a || "", c,
    p: number(r.PAGES, what) ?? known.p, gr: number(r["RATING (GOODREADS)"], what) ?? known.gr,
    rv: number(r["# OF REVIEWS (GOODSREADS)"], what) ?? known.rv,
    s: date(r["DATE STARTED"], what), e: date(r["DATE COMPLETED"], what), r: rating(r["MY RATING"], what),
    isbn: r["ISBN-13"] || known.isbn, gid: gid || known.gid,
    pri: /^(High|Low)$/.test(r.PRIORITY) ? r.PRIORITY : undefined, have: r["HAVE?"].toUpperCase() === "TRUE" || undefined,
    ...Object.fromEntries(Object.entries(fix).map(([k, v]) => [k, v ?? undefined])) };
}
function refreshBooks() {
  const years = fs.readdirSync(dir).map(f => f.match(/^books-(\d{4})\.json$/)?.[1]).filter(Boolean).map(Number).sort();
  if (!years.length) return null;
  const cols = ["TITLE", "AUTHOR", "RATING (GOODREADS)", "# OF REVIEWS (GOODSREADS)", "PAGES", "ISBN-13", "LINK (GOODREADS)", "PRIORITY", "HAVE?", "DATE STARTED", "DATE COMPLETED", "MY RATING", "CATEGORY"];
  const nextYear = Math.max(...years, OLD.books.next_year);
  let read = OLD.books.read.filter(b => !years.includes(b.l)), next = years.includes(nextYear) ? [] : OLD.books.next;
  for (const y of years) for (const r of rows(`books-${y}.json`, cols).filter(r => r.TITLE)) {
    const what = `${y} list, "${r.TITLE}"`, b = book(r, what);
    if (b.e && !b.s) errors.push(`${what}: finished but has no start date`);
    if (b.e && b.s && b.e < b.s) errors.push(`${what}: finished before it was started`);
    if (b.s) {
      if (b.e && b.r === undefined) notes.push(`${what}: finished but not rated yet`);
      const { pri, have, ...rest } = b;
      read.push({ ...rest, l: y });
    } else if (y === nextYear) {
      const { rv, s, e, r: mine, ...rest } = b;
      next.push(rest);
    } else notes.push(`${what}: not started, so not published`);
  }
  read = read.map(dropUndefined).sort((a, b) => a.l - b.l || (a.s < b.s ? -1 : a.s > b.s ? 1 : 0));
  guard("books read", OLD.books.read, read, b => b.gid || norm(b.t));
  // leaving the up-next list is normal, but it is reported so a dropped row gets noticed
  diff(`${nextYear} up-next list`, OLD.books.next, next.map(dropUndefined), b => b.gid || norm(b.t));
  return { goals: FIX.goals, lifetime_goodreads: OLD.books.lifetime_goodreads, next_year: nextYear, read, next: next.map(dropUndefined) };
}

/* ---------- watch history ---------- */
const GENRE = { animation: "Animated", "sci-fi": "Sci-fi", "rom-com": "Romcom", romcom: "Romcom" };
const genreList = s => s.split(/;\s*/).filter(Boolean).map(g => GENRE[g.toLowerCase()] || g[0].toUpperCase() + g.slice(1));
const mainGenre = g => (g === "Romcom" ? "Rom-com" : g);
const showOf = n => n.replace(/ \(rewatch\)$/, "").replace(/ S\d+$/, "");
function refreshWatch() {
  const list = rows("watch.json", ["LAST WATCHED", "MEDIA", "NAME", "YEAR", "GENRE", "SEASON", "TOTAL LENGTH (HOURS)", "COMPLETED?", "MY RATING"]);
  if (!list) return null;
  const fresh = [];
  for (const r of list.filter(r => r.NAME)) {
    const what = `Watch history, "${r.NAME}${r.SEASON && " S" + r.SEASON}"`;
    const mine = rating(r["MY RATING"], what);
    if (!mine) { notes.push(`${what}: not rated yet, so not published`); continue; }
    const m = r["LAST WATCHED"].match(/^(\d{1,2})\/(\d{4})$/);
    if (!m) { errors.push(`${what}: can't read month "${r["LAST WATCHED"]}"`); continue; }
    const month = `${m[2]}-${m[1].padStart(2, "0")}`;
    if (month > today.slice(0, 7)) errors.push(`${what}: month ${month} is in the future`);
    const fix = FIX.watch[r.NAME] || {}, fill = fix.fill || {}, base = fix.n || r.NAME;
    const media = r.MEDIA || fill.m;
    if (!["Movie", "TV"].includes(media)) { errors.push(`${what}: media is "${r.MEDIA}"; it needs to be Movie or TV`); continue; }
    const name = media === "TV" && r.SEASON && !fix.noSeason ? `${base} S${r.SEASON}` : base;
    if (!fix.again && fresh.some(d => d.month === month && d.media === media && d.name === name)) { notes.push(`${what}: entered twice in ${month}, so only the first is published; set "again" in scripts/fixes.json if it was a rewatch`); continue; }
    const known = [...OLD.watch, ...fresh].find(d => d.media === media && showOf(d.name) === base);
    const genres = fix.g || (r.GENRE ? genreList(r.GENRE) : fill.g || known?.genres);
    const year = fix.y || number(r.YEAR, what) || fill.y || known?.year;
    if (!genres || !year) { errors.push(`${what}: needs a ${[!genres && "genre", !year && "year"].filter(Boolean).join(" and ")}; add it to "watch" in scripts/fixes.json`); continue; }
    fresh.push({ month, media, name, year, genre: mainGenre(genres[0]), genres,
      hours: number(r["TOTAL LENGTH (HOURS)"], what) || fill.h || 0, done: r["COMPLETED?"].toUpperCase() === "TRUE", rating: mine });
  }
  // line the rows up with what is already published; everything older is kept as it is
  const same = (a, b) => a && b && a.month === b.month && a.media === b.media && a.name.replace(/ \(rewatch\)$/, "") === b.name;
  let at = -1;
  for (let i = OLD.watch.length - 3; i >= 0 && at < 0; i--) if ([0, 1, 2].every(k => same(OLD.watch[i + k], fresh[k]))) at = i;
  if (at < 0) { errors.push("watch.json: its first three rated rows don't match three published entries in a row. Start from an earlier row of the sheet."); return null; }
  const out = OLD.watch.slice(0, at);
  for (const d of fresh) out.push({ ...d, name: d.name + (out.some(o => o.done && o.media === d.media && o.name === d.name && (d.media === "TV" || o.year === d.year)) ? " (rewatch)" : "") });
  guard("watch history", OLD.watch, out, d => `${d.month} ${d.media} ${d.name}`);
  return out;
}

/* ---------- watchlist ---------- */
function refreshQueue(watch) {
  const list = rows("watchlist.json", ["MEDIA", "NAME", "YEAR", "GENRE", "REWATCH", "COMPLETE"]);
  if (!list) return null;
  const seen = new Set(watch.filter(d => d.done).map(d => d.media + norm(showOf(d.name))));
  const queue = [];
  for (const r of list.filter(r => r.NAME)) {
    const what = `Watchlist, "${r.NAME}"`, fix = FIX.watchlist[r.NAME] || {};
    if (fix.skip || r.COMPLETE.toUpperCase() === "TRUE") continue;
    const t = fix.t || r.NAME, y = fix.y || number(r.YEAR, what), g = fix.g || (r.GENRE && mainGenre(genreList(r.GENRE)[0]));
    if (r.REWATCH.toUpperCase() !== "TRUE" && seen.has(r.MEDIA + norm(t))) { notes.push(`${what}: already in the watch history, so not published`); continue; }
    if (!y || !g) { errors.push(`${what}: needs a ${[!y && "year", !g && "genre"].filter(Boolean).join(" and ")}; add it to "watchlist" in scripts/fixes.json`); continue; }
    queue.push(dropUndefined({ t, m: r.MEDIA, y, g, i: number(r["INPUT - INTEREST"] ?? "", what) || undefined }));
  }
  diff("watchlist", OLD.watchlist.queue, queue, q => q.m + norm(q.t));
  return queue;
}

/* ---------- comparing old and new ---------- */
const label = d => d.t || d.name;
function diff(what, a, b, key) {
  const A = new Map(a.map(d => [key(d), d])), B = new Map(b.map(d => [key(d), d]));
  const added = [...B].filter(([k]) => !A.has(k)).map(([, d]) => label(d)), removed = [...A].filter(([k]) => !B.has(k)).map(([, d]) => label(d));
  const changed = [...B].filter(([k]) => A.has(k)).flatMap(([k, d]) => { const o = A.get(k);
    return [...new Set([...Object.keys(o), ...Object.keys(d)])].filter(f => JSON.stringify(o[f]) !== JSON.stringify(d[f])).map(f => `${label(d)} (${f}: ${JSON.stringify(o[f]) ?? "none"} to ${JSON.stringify(d[f]) ?? "none"})`); });
  console.log(`${what}: ${b.length} entries, ${added.length} added, ${removed.length} removed, ${changed.length} changed fields`);
  added.forEach(t => console.log("  + " + t)); removed.forEach(t => console.log("  - " + t)); changed.forEach(t => console.log("  ~ " + t));
  return removed;
}
function guard(what, a, b, key) {
  const removed = diff(what, a, b, key);
  if (removed.length && !allowRemovals) errors.push(`${what}: ${removed.length} published entries would disappear (${removed.slice(0, 5).join(", ")}). Check the input, or pass --allow-removals if they really left the sheet.`);
}

/* ---------- writing ---------- */
const lines = (arr, pad = "    ") => arr.map(o => pad + js(o)).join(",\n");
const js = o => "{ " + Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ") + " }";
const booksFile = b => `/* Bookshelf data from the "Matt - Books" Google Sheet, written by scripts/refresh-data.mjs. Book-level fields only.
   Fields: t title · a author · c category · p pages · gr Goodreads avg · rv Goodreads ratings count
           s started · e finished · r my rating · isbn · gid Goodreads book id · l reading list year · pri priority · have on my shelf */
window.DATA = window.DATA || {};
DATA.books = {
  updated: ${JSON.stringify(today)},
  goals: ${js(b.goals)},
  lifetime_goodreads: ${b.lifetime_goodreads},
  next_year: ${b.next_year},
  read: [
${lines(b.read)}
  ],
  next: [ // ${b.next_year} reading list, in sheet order
${lines(b.next)}
  ]
};
`;
const watchFile = w => `/* Watch history from the "Matt - Movies & TV Shows" Google Sheet, written by scripts/refresh-data.mjs. Rated titles only. */
window.DATA = window.DATA || {};
DATA.watch = [
${w.map(d => "  " + JSON.stringify(d)).join(",\n")}
];
`;
const watchlistFile = q => `/* Watchlist + all-time favorites from the "Matt - Movies & TV Shows" Google Sheet (Watchlist and Favorites tabs).
   The queue is written by scripts/refresh-data.mjs; favorites are edited here by hand. Watch history lives in data/watch.js.
   Fields: t title · m media · y release year · g genre · i interest (0-2 stars, where set) · tier favorite tier */
window.DATA = window.DATA || {};
DATA.watchlist = {
  updated: ${JSON.stringify(today)},
  queue: [
${lines(q)}
  ],
  favorites: [
${lines(OLD.watchlist.favorites)}
  ]
};
`;

const books = refreshBooks(), watch = refreshWatch(), queue = refreshQueue(watch || OLD.watch);
notes.forEach(n => console.log("NOTE " + n));
if (errors.length) { errors.forEach(e => console.error("ERROR " + e)); console.error("Nothing was written."); process.exit(1); }
if (dryRun) { console.log("Dry run: nothing was written."); process.exit(0); }
const write = (f, s) => fs.writeFileSync(path.join(ROOT, "data", f), s);
if (books) write("books.js", booksFile(books));
if (watch) write("watch.js", watchFile(watch));
if (watch || queue) write("watchlist.js", watchlistFile(queue || OLD.watchlist.queue)); // also carries the movies page's "as of" date
console.log(`Written, as of ${today}.`);
