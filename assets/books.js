/* Bookshelf page. Data: data/books.js (from the "Matt - Books" Google Sheet, see scripts/README.md).
   YEAR is the latest year with a finished book, so the page moves to a new year on its own.
   Category colors are the validated reference slots 1-6 (CSS --cat-1..6), assigned in a fixed order. */
const D = DATA.books;
const CATS = ["Topic of interest", "Literary classic", "Biography", "Historical fiction", "Book club", "Pop non-fiction"];
const FICTION = new Set(["Literary classic", "Historical fiction", "Book club"]);
const parse = d3.utcParse("%Y-%m-%d"), fmtD = d3.utcFormat("%b %-d, %Y"), fmtShort = d3.utcFormat("%b %-d");
const num = d3.format(","), pct = d3.format(".0%");
const TODAY = parse(D.updated);
const short = t => t.split(/: | \(/)[0];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const gr = b => b.gid ? `https://www.goodreads.com/book/show/${b.gid}` : `https://www.goodreads.com/search?q=${encodeURIComponent(b.t + " " + (b.a || ""))}`;
const starStr = r => r == null ? "" : "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "");
function catColor(c) {
  const i = CATS.indexOf(c);
  return i < 0 ? "var(--muted-mark)" : getComputedStyle(document.body).getPropertyValue(`--cat-${i + 1}`).trim();
}
const kv = (id, rows) => document.getElementById(id).innerHTML = rows.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
const legend = (id, items) => document.getElementById(id).innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("");
const catLegend = (id, cats = CATS) => legend(id, cats.map(c => [catColor(c), c]));

/* ---------- derived data ---------- */
const read = D.read.map(b => ({ ...b, sd: b.s && parse(b.s), ed: b.e && parse(b.e), fiction: FICTION.has(b.c) }));
const done = read.filter(b => b.ed).map(b => ({ ...b, yr: b.ed.getUTCFullYear(), days: Math.max(1, Math.round((b.ed - b.sd) / 864e5) + 1) }));
const current = read.filter(b => !b.ed).sort((a, b) => b.sd - a.sd)[0];
const YEAR = d3.max(done, b => b.yr), PREV = YEAR - 1, YEARS = d3.range(d3.min(done, b => b.yr), YEAR + 1);
const thisYear = done.filter(b => b.yr === YEAR), lastYear = done.filter(b => b.yr === PREV);
const GOAL = D.goals[YEAR], hasRating = b => b.r != null;
const stars = b => hasRating(b) ? b.r + "★" : null;
const yearEnd = TODAY.getUTCFullYear() > YEAR ? parse(`${YEAR}-12-31`) : TODAY;
const medPages = d3.median(done.filter(b => b.p), b => b.p);
const avgMine = d3.mean(done, b => b.r);

/* ---------- covers ----------
   1. Open Library by ISBN  2. Open Library title/author search  3. Google Books search
   4. typographic tile in the category color. Lookups are cached in localStorage. */
function cover(b, { badge } = {}) {
  const fb = `<div class="fb" style="background:${catColor(b.c)}"><span>${esc(short(b.t))}</span><small>${esc((b.a || "").split(",")[0])}</small></div>`;
  const img = `<img loading="lazy" alt="" hidden data-t="${esc(short(b.t))}" data-a="${esc((b.a || "").split(",")[0])}" data-isbn="${b.isbn || ""}">`;
  return `<div class="cover">${fb}${img}${badge ? `<span class="badge-r">${badge}</span>` : ""}</div>`;
}
const COVER_KEY = "bookCovers.v1";
const coverCache = (() => { try { return JSON.parse(localStorage.getItem(COVER_KEY)) || {}; } catch { return {}; } })();
const saveCovers = () => { try { localStorage.setItem(COVER_KEY, JSON.stringify(coverCache)); } catch {} };
async function searchCover(t, a) {
  const key = (t + "|" + a).toLowerCase();
  if (key in coverCache) return coverCache[key];
  let url = null;
  try {
    const r = await fetch(`https://openlibrary.org/search.json?title=${encodeURIComponent(t)}&author=${encodeURIComponent(a)}&limit=3&fields=cover_i`);
    const hit = (await r.json()).docs?.find(d => d.cover_i);
    if (hit) url = `https://covers.openlibrary.org/b/id/${hit.cover_i}-M.jpg`;
  } catch {}
  if (!url) try {
    const q = `intitle:${t}` + (a ? ` inauthor:${a}` : "");
    const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=3&fields=items/volumeInfo/imageLinks`);
    const hit = (await r.json()).items?.find(i => i.volumeInfo?.imageLinks?.thumbnail);
    if (hit) url = hit.volumeInfo.imageLinks.thumbnail.replace(/^http:/, "https:").replace("&edge=curl", "");
  } catch { return null; } // network error: don't cache, try again next visit
  coverCache[key] = url; saveCovers();
  return url;
}
function hydrateCovers(root) {
  root.querySelectorAll(".cover img[data-t]:not([data-done])").forEach(img => {
    img.dataset.done = 1;
    const show = () => { img.hidden = false; };
    const fallback = async () => {
      img.onerror = () => img.remove();
      const url = await searchCover(img.dataset.t, img.dataset.a);
      if (url) img.src = url; else img.remove();
    };
    img.onload = () => (img.naturalWidth > 10 ? show() : fallback());
    if (img.dataset.isbn) { img.onerror = fallback; img.src = `https://covers.openlibrary.org/b/isbn/${img.dataset.isbn}-M.jpg?default=false`; }
    else fallback();
  });
}

/* ---------- hero: currently reading + KPIs ---------- */
(function hero() {
  const el = document.getElementById("now");
  if (current) {
    const days = Math.round((TODAY - current.sd) / 864e5) + 1;
    const typical = d3.median(thisYear, b => b.days);
    el.innerHTML = `<a href="${gr(current)}" target="_blank" rel="noopener">${cover(current)}</a><div>
      <div class="eyebrow">Currently reading</div><h3>${esc(short(current.t))}</h3>
      <p>${esc(current.a)}${current.p ? ` · ${current.p} pages` : ""}</p>
      <p style="margin-top:6px">Started ${fmtShort(current.sd)}, day ${days}. My ${YEAR} median is ${typical} days a book.</p>
      <div class="meter" title="Day ${days} of a typical ${typical}"><i style="width:${Math.min(100, days / typical * 100)}%"></i></div></div>`;
  } else {
    const last = done.slice().sort((a, b) => b.ed - a.ed)[0];
    el.innerHTML = `<a href="${gr(last)}" target="_blank" rel="noopener">${cover(last, { badge: stars(last) })}</a><div>
      <div class="eyebrow">Just finished</div><h3>${esc(short(last.t))}</h3>
      <p>${esc(last.a)}${last.p ? ` · ${last.p} pages` : ""}</p>
      <p style="margin-top:6px">Finished ${fmtShort(last.ed)} after ${last.days} days. ${hasRating(last) ? `My rating: ${starStr(last.r)} (${last.r}).` : "Not rated yet."}</p></div>`;
  }
  hydrateCovers(el);
  const pagesYear = d3.sum(thisYear, b => b.p || medPages);
  kv("kv", [
    [`${thisYear.length}`, `books finished in ${YEAR}${GOAL ? ` (goal ${GOAL})` : ""}`],
    [num(Math.round(pagesYear)), `pages in ${YEAR}`],
    [avgMine.toFixed(2) + "★", "my average rating since 2025"],
    [d3.median(thisYear, b => b.days), `median days per book, ${YEAR}`],
    [D.next.length, `on the ${D.next_year} list`],
    [thisYear.filter(b => b.r === 5).length, `five-star reads in ${YEAR}`]
  ]);
  document.getElementById("updated").textContent = `Data as of ${fmtD(TODAY)}. Before 2025 my reading lived on Goodreads only (${D.lifetime_goodreads} books shelved as read); that history is on the personal projects page.`;
})();

/* ---------- shelf ---------- */
function fitSpine(text, title, avail) {
  const MAX = 11, MIN1 = 8, MIN2 = 6.5;
  const measure = (str, size) => { text.text(str).style("font-size", size + "px"); return text.node().getComputedTextLength(); };
  const one = MAX * avail / measure(title, MAX);
  if (one >= MIN1) { text.text(title).style("font-size", Math.min(MAX, one) + "px").attr("dy", "0.35em"); return; }
  // two lines, split at the word break closest to the middle
  const words = title.split(" ");
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" "), z = words.slice(i).join(" ");
    const w = Math.max(measure(a, MAX), measure(z, MAX));
    if (!best || w < best.w) best = { a, z, w };
  }
  let size = best ? Math.min(10, MAX * avail / best.w) : 0;
  if (best && size >= MIN2) {
    text.text(null).style("font-size", size + "px");
    text.append("tspan").attr("x", 0).attr("y", -size * 0.15).text(best.a);
    text.append("tspan").attr("x", 0).attr("y", size * 0.95).text(best.z);
    return;
  }
  // last resort: smallest size on one line, truncated
  let str = title;
  while (str.length > 1 && measure(str + "…", MIN2) > avail) str = str.slice(0, -1);
  text.text(str + (str === title ? "" : "…")).style("font-size", MIN2 + "px").attr("dy", "0.35em");
}
function drawShelf() {
  const mode = document.getElementById("shelf-sort").value;
  const books = done.slice();
  const order = {
    date: (a, b) => a.ed - b.ed,
    cat: (a, b) => CATS.indexOf(a.c) - CATS.indexOf(b.c) || a.ed - b.ed,
    rating: (a, b) => (b.r || 0) - (a.r || 0) || a.ed - b.ed,
    pages: (a, b) => (b.p || medPages) - (a.p || medPages)
  }[mode];
  books.sort(order);
  if (current) books.push({ ...current, open: true });
  const sw = 26, gap = 3, yearGap = 26, m = { t: 26, r: 10, b: 30, l: 10 };
  let x = m.l, prevYr = null;
  const placed = books.map(b => {
    if (mode === "date" && prevYr != null && b.yr !== prevYr) x += yearGap;
    const o = { ...b, x }; x += sw + gap; prevYr = b.yr; return o;
  });
  const W = Math.max(x + m.r, 600), maxP = 1200;
  const h = d3.scaleSqrt().domain([0, maxP]).range([0, 290]);
  const hOf = b => Math.max(90, h(b.p || medPages));
  const H = m.t + 290 + m.b, base = m.t + 290;
  const el = d3.select("#shelf-svg"); el.selectAll("*").remove();
  const svg = el.append("svg").attr("viewBox", `0 0 ${W} ${H}`).style("min-width", mob(null, W * .85 + "px"));
  // shelf plank
  svg.append("rect").attr("x", 0).attr("y", base).attr("width", W).attr("height", 10).attr("rx", 2).attr("fill", "var(--wood)");
  svg.append("rect").attr("x", 0).attr("y", base + 10).attr("width", W).attr("height", 4).attr("fill", "var(--wood-dark)");
  if (mode === "date") {
    YEARS.forEach(yr => {
      const xs = placed.filter(b => b.yr === yr).map(b => b.x);
      if (!xs.length) return;
      svg.append("text").attr("class", "lbl-strong").attr("x", d3.min(xs)).attr("y", 14).text(yr);
      svg.append("text").attr("x", d3.max(xs) + sw).attr("y", 14).attr("text-anchor", "end")
        .text(xs.length > 2 ? `${xs.length} books` : "");
    });
  }
  const g = svg.append("g").selectAll("a").data(placed).join("a").attr("href", gr).attr("target", "_blank").attr("rel", "noopener")
    .on("mouseenter", (e, b) => showTip(e, `<b>${esc(short(b.t))}</b><br>${esc(b.a)}<br>${b.c || "Untagged"} · ${b.p ? num(b.p) + " pages" : "page count missing"}<br>` +
      (b.open ? `Reading now, started ${fmtShort(b.sd)}` : `${fmtShort(b.sd)} – ${fmtD(b.ed)} · ${b.days} days<br>${hasRating(b) ? `My rating: ${b.r}★` : "Not rated yet"}` + (b.gr ? ` · Goodreads ${b.gr.toFixed(2)}` : ""))))
    .on("mousemove", moveTip).on("mouseleave", hideTip);
  g.append("rect").attr("x", b => b.x).attr("y", b => base - hOf(b)).attr("width", sw).attr("height", b => hOf(b)).attr("rx", 3)
    .attr("fill", b => b.open ? "var(--surface)" : catColor(b.c)).attr("stroke", b => b.open ? catColor(b.c) : "none")
    .attr("stroke-width", 2).attr("stroke-dasharray", b => b.open ? "4 3" : null);
  // spine bands
  g.filter(b => !b.open).append("rect").attr("x", b => b.x).attr("y", b => base - hOf(b) + 8).attr("width", sw).attr("height", 3).attr("fill", "rgba(0,0,0,.18)");
  g.filter(b => !b.open).append("rect").attr("x", b => b.x).attr("y", base - 14).attr("width", sw).attr("height", 3).attr("fill", "rgba(0,0,0,.18)");
  // spine titles: shrink to fit, wrap onto two lines if one line would be too small
  g.append("text").attr("class", "spine").style("fill", b => b.open ? "var(--ink)" : null)
    .attr("transform", b => `translate(${b.x + sw / 2},${base - 18}) rotate(-90)`)
    .each(function (b) { fitSpine(d3.select(this), short(b.t), hOf(b) - 30); });
  catLegend("shelf-lg");
}
document.getElementById("shelf-sort").addEventListener("change", drawShelf);
onTheme(drawShelf);

(function readTable() {
  const rows = done.slice().sort((a, b) => b.ed - a.ed);
  document.getElementById("read-tbl").innerHTML = `<thead><tr><th>Finished</th><th>Title</th><th>Category</th><th>Pages</th><th>Days</th><th>Mine</th><th>Goodreads</th></tr></thead><tbody>` +
    rows.map(b => `<tr><td>${fmtShort(b.ed)} ${b.yr}</td><td><a href="${gr(b)}" target="_blank" rel="noopener">${esc(short(b.t))}</a></td><td>${b.c}</td><td class="num">${b.p ? num(b.p) : "–"}</td><td class="num">${b.days}</td><td class="num">${b.r ?? "–"}</td><td class="num">${b.gr ? b.gr.toFixed(2) : "–"}</td></tr>`).join("") + "</tbody>";
})();

/* ---------- this year's covers ---------- */
(function coversYear() {
  document.getElementById("covers-eyebrow").textContent = `${YEAR} in covers`;
  document.getElementById("covers-title").textContent = YEAR === TODAY.getUTCFullYear() ? "This year's reads" : `What I read in ${YEAR}`;
  const fives = thisYear.filter(b => b.r === 5).map(b => short(b.t));
  document.getElementById("covers-sub").textContent = `${thisYear.length} finished${YEAR === TODAY.getUTCFullYear() ? " so far" : ""}${!GOAL ? "" : thisYear.length > GOAL ? `, past my goal of ${GOAL}` : thisYear.length === GOAL ? `, right at my goal of ${GOAL}` : `, goal ${YEAR === TODAY.getUTCFullYear() ? "is" : "was"} ${GOAL}`}.`
    + (fives.length ? ` Five stars went to ${fives.length > 1 ? fives.slice(0, -1).join(", ") + " and " : ""}${fives.at(-1)}.` : "");
  document.getElementById("covers-year").innerHTML = thisYear.map(b => `<a href="${gr(b)}" target="_blank" rel="noopener" title="${esc(b.t)}">${cover(b, { badge: stars(b) })}
    <div class="cap"><b>${esc(short(b.t))}</b>${esc((b.a || "").split(",")[0])} · ${fmtShort(b.ed)}</div></a>`).join("");
  hydrateCovers(document.getElementById("covers-year"));
})();

/* ---------- ratings: scatter ---------- */
const both = done.filter(b => b.gr && hasRating(b));
function drawScatter() {
  const P = colors();
  legend("sc-lg", [[P.s1, "Non-fiction"], [P.s2, "Fiction"]]);
  const W = cw(560), H = 360, m = { t: 14, r: 16, b: 40, l: 58 };
  const svg = fresh("#scatter", W, H);
  const x = d3.scaleLinear().domain([Math.min(3.7, Math.floor(d3.min(both, b => b.gr) * 10) / 10), Math.max(4.5, Math.ceil(d3.max(both, b => b.gr) * 10) / 10)]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([2.25, 5.25]).range([H - m.b, m.t]);
  const yt = [2.5, 3, 3.5, 4, 4.5, 5];
  svg.append("g").attr("class", "grid").selectAll("line").data(yt).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data(yt).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(d => d + "★");
  const xt = x.ticks(5);
  svg.append("g").attr("class", "grid").selectAll("line").data(xt).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(xt).join("text").attr("x", x).attr("y", H - m.b + 16).attr("text-anchor", "middle").text(d3.format(".1f"));
  svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 4).attr("text-anchor", "middle").text("Goodreads average");
  svg.append("text").attr("transform", `translate(11,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("My rating");
  const [x0, x1] = x.domain();
  svg.append("line").attr("x1", x(x0)).attr("y1", y(x0)).attr("x2", x(x1)).attr("y2", y(x1)).attr("stroke", P.ink3).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("text").attr("class", "halo").attr("x", x(x1) - 4).attr("y", y(x1) + 16).attr("text-anchor", "end").text("same as Goodreads");
  // nudge books that share my rating and a near-identical Goodreads score so they don't overlap
  const pts = both.map(b => ({ ...b, cx: x(b.gr), cy: y(b.r) }));
  d3.groups(pts, b => b.r).forEach(([, arr]) => { arr.sort((a, b) => a.cx - b.cx); arr.forEach((b, i) => { if (i && b.cx - arr[i - 1].cx < 9 && arr[i - 1].cy === y(b.r)) b.cy -= 9; }); });
  svg.append("g").selectAll("circle").data(pts).join("circle").attr("cx", b => b.cx).attr("cy", b => b.cy).attr("r", 6)
    .attr("fill", b => b.fiction ? P.s2 : P.s1).attr("stroke", P.surface).attr("stroke-width", 2)
    .on("mouseenter", (e, b) => showTip(e, `<b>${esc(short(b.t))}</b><br>Me ${b.r}★ · Goodreads ${b.gr.toFixed(2)}<br>${b.r > b.gr ? "+" : ""}${(b.r - b.gr).toFixed(2)} vs. the crowd`))
    .on("mousemove", moveTip).on("mouseleave", hideTip);
  const diff = pts.map(b => ({ ...b, d: b.r - b.gr })).sort((a, b) => a.d - b.d);
  const lab = [diff[0], diff[diff.length - 1], diff[diff.length - 2]];
  svg.append("g").selectAll("text").data(lab).join("text").attr("class", "halo lbl-strong")
    .attr("x", b => b.cx + (b.cx > W * .5 ? -10 : 10)).attr("y", b => b.cy + 4).attr("text-anchor", b => b.cx > W * .5 ? "end" : "start").text(b => short(b.t))
    .filter(phone).attr("text-anchor", "middle").attr("y", b => b.cy - 11) // phones: above the dot, kept inside the plot
    .attr("x", function (b) { const h = this.getComputedTextLength() / 2; return Math.max(m.l + h, Math.min(W - h, b.cx)); });
  const above = diff.filter(b => b.d > 0).length;
  document.getElementById("sc-foot").textContent = `I rated ${above} of ${diff.length} books above their Goodreads average. Biggest gap below the crowd: ${short(diff[0].t)} (${diff[0].r}★ vs. ${diff[0].gr.toFixed(2)}). Books with no Goodreads score in the sheet are left out.`;
}
onTheme(drawScatter);

/* ---------- ratings by category ---------- */
function drawCatRating() {
  const P = colors();
  const data = d3.rollups(done.filter(hasRating), v => ({ n: v.length, val: d3.mean(v, b => b.r), best: v.slice().sort((a, b) => b.r - a.r)[0] }), b => b.c || "Untagged")
    .map(([key, v]) => ({ key, ...v })).sort((a, b) => b.val - a.val);
  const W = cw(560), H = 40 * data.length + 30, m = { t: 6, r: mob(90, 98), b: 24, l: mob(140, 118) };
  const svg = fresh("#cat-rating", W, H);
  const y = d3.scaleBand().domain(data.map(d => d.key)).range([m.t, H - m.b]).padding(.3);
  const x = d3.scaleLinear().domain([0, 5]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([0, 1, 2, 3, 4, 5]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(mob([0, 1, 2, 3, 4, 5], [0, 5])).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(d => d + "★");
  svg.append("line").attr("x1", x(avgMine)).attr("x2", x(avgMine)).attr("y1", m.t - 2).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  const g = svg.append("g").selectAll("g").data(data).join("g")
    .on("mouseenter", (e, d) => showTip(e, `<b>${d.key}</b><br>${d.n} books · avg ${d.val.toFixed(2)}★<br>Top: ${esc(short(d.best.t))} (${d.best.r}★)`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  g.append("rect").attr("x", m.l).attr("y", d => y(d.key) - 3).attr("width", W - m.r - m.l).attr("height", y.bandwidth() + 6).attr("fill", "transparent");
  g.append("path").attr("d", d => hBarPath(x(0), y(d.key), x(d.val) - x(0), y.bandwidth())).attr("fill", d => catColor(d.key));
  g.append("text").attr("class", "lbl-strong").attr("x", m.l - 8).attr("y", d => y(d.key) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").text(d => d.key);
  g.append("text").attr("class", "halo").attr("x", d => x(d.val) + 6).attr("y", d => y(d.key) + y.bandwidth() / 2 + 4).text(d => `${d.val.toFixed(2)}★ · ${d.n} books`);
  const fic = done.filter(b => hasRating(b) && b.fiction), non = done.filter(b => hasRating(b) && !b.fiction);
  document.getElementById("cr-foot").textContent = `Fiction averages ${d3.mean(fic, b => b.r).toFixed(2)}★ across ${fic.length} books; non-fiction ${d3.mean(non, b => b.r).toFixed(2)}★ across ${non.length}. Categories are my own tags from the sheet.`;
}
onTheme(drawCatRating);

/* ---------- cumulative pages ---------- */
function drawCum() {
  const P = colors();
  const years = [PREV, YEAR];
  const series = years.map(yr => {
    let c = 0;
    const pts = done.filter(b => b.yr === yr).sort((a, b) => a.ed - b.ed).map(b => {
      c += b.p || medPages;
      return { b, doy: (b.ed - Date.UTC(yr, 0, 1)) / 864e5, c };
    });
    return { yr, pts: [{ doy: 0, c: 0 }, ...pts] };
  });
  const W = cw(560), H = 320, m = { t: 14, r: 64, b: 28, l: 48 };
  const svg = fresh("#cum", W, H);
  const x = d3.scaleLinear().domain([0, 365]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([0, d3.max(series, s => s.pts.at(-1).c)]).nice().range([H - m.b, m.t]);
  svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(5)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data(y.ticks(5)).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(d3.format("~s"));
  const months = d3.range(12).map(i => ({ i, doy: (Date.UTC(YEAR, i, 1) - Date.UTC(YEAR, 0, 1)) / 864e5 }));
  svg.append("g").selectAll("text").data(months.filter(d => d.i % 2 === 0)).join("text").attr("x", d => x(d.doy)).attr("y", H - 8).text(d => d3.utcFormat("%b")(new Date(Date.UTC(YEAR, d.i, 1))));
  const col = { [PREV]: P.muted, [YEAR]: P.s1 };
  const line = d3.line().x(d => x(d.doy)).y(d => y(d.c)).curve(d3.curveStepAfter);
  series.forEach(s => {
    const last = s.pts.at(-1);
    const ext = s.yr === PREV ? [...s.pts, { doy: 365, c: last.c }] : s.pts;
    svg.append("path").attr("d", line(ext)).attr("fill", "none").attr("stroke", col[s.yr]).attr("stroke-width", 2.5);
    const ex = s.yr === PREV ? 365 : last.doy;
    svg.append("text").attr("class", "lbl-strong halo").attr("x", x(ex) + 6).attr("y", y(last.c) + 4).text(s.yr);
    svg.append("text").attr("class", "halo").attr("x", x(ex) + 6).attr("y", y(last.c) + 18).text(num(Math.round(last.c)));
    svg.append("g").selectAll("circle").data(s.pts.slice(1)).join("circle").attr("cx", d => x(d.doy)).attr("cy", d => y(d.c)).attr("r", 4)
      .attr("fill", col[s.yr]).attr("stroke", P.surface).attr("stroke-width", 2);
    svg.append("g").selectAll("circle").data(s.pts.slice(1)).join("circle").attr("cx", d => x(d.doy)).attr("cy", d => y(d.c)).attr("r", 11).attr("fill", "transparent")
      .on("mouseenter", (e, d) => showTip(e, `<b>${esc(short(d.b.t))}</b><br>Finished ${fmtD(d.b.ed)}<br>${d.b.p ? num(d.b.p) + " pages" : "page count missing"} · ${num(Math.round(d.c))} for ${s.yr}`))
      .on("mousemove", moveTip).on("mouseleave", hideTip);
  });
  legend("cum-lg", [[P.muted, PREV], [P.s1, YEAR]]);
  const todayDoy = (yearEnd - Date.UTC(YEAR, 0, 1)) / 864e5;
  const atSame = d3.max(series[0].pts.filter(p => p.doy <= todayDoy), p => p.c);
  const cur = series[1].pts.at(-1).c;
  const noPages = done.filter(b => !b.p).length;
  document.getElementById("cum-foot").textContent = `By ${fmtShort(yearEnd)}, ${YEAR} is at ${num(Math.round(cur))} pages vs. ${num(Math.round(atSame))} at the same point in ${PREV}${atSame ? ` (${cur >= atSame ? "+" : ""}${pct(cur / atSame - 1)})` : ""}.` +
    (noPages ? ` ${noPages === 1 ? "One book" : noPages + " books"} with no page count in the sheet ${noPages === 1 ? "is" : "are"} counted at the median length.` : "");
}
onTheme(drawCum);

/* ---------- category mix (100% stacked) ---------- */
function drawMix() {
  const P = colors();
  const groups = [[`Read in ${PREV}`, lastYear], [`Read in ${YEAR}`, thisYear], [`${D.next_year} list`, D.next]].filter(([, arr]) => arr.length).map(([k, arr]) => {
    const tagged = arr.filter(b => CATS.includes(b.c));
    return { key: k, n: tagged.length, total: arr.length, segs: CATS.map(c => ({ c, n: tagged.filter(b => b.c === c).length })).filter(s => s.n) };
  });
  const W = cw(560), H = groups.length * 56 + 20, m = { t: 6, r: 12, b: 20, l: mob(110, 96) };
  const svg = fresh("#mix", W, H);
  const y = d3.scaleBand().domain(groups.map(g => g.key)).range([m.t, H - m.b]).padding(.32);
  const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
  svg.append("g").selectAll("text").data(mob([0, .25, .5, .75, 1], [0, .5, 1])).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(pct);
  groups.forEach(gp => {
    let acc = 0;
    const g = svg.append("g");
    g.append("text").attr("class", "lbl-strong").attr("x", m.l - 8).attr("y", y(gp.key) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").text(gp.key);
    gp.segs.forEach((s, i) => {
      const x0 = x(acc / gp.n), x1 = x((acc + s.n) / gp.n); acc += s.n;
      const last = i === gp.segs.length - 1, first = i === 0;
      const w = Math.max(0, x1 - x0 - (last ? 0 : 2));
      g.append("rect").attr("x", x0).attr("y", y(gp.key)).attr("width", w).attr("height", y.bandwidth()).attr("rx", first || last ? 4 : 0)
        .attr("fill", catColor(s.c))
        .on("mouseenter", e => showTip(e, `<b>${gp.key}</b><br>${s.c}: ${s.n} of ${gp.n} tagged books (${pct(s.n / gp.n)})`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      if (w > 34) g.append("text").attr("class", "spine").style("fill", "var(--spine-ink)").style("font", "600 11px var(--sans)").style("pointer-events", "none")
        .attr("x", x0 + w / 2).attr("y", y(gp.key) + y.bandwidth() / 2 + 4).attr("text-anchor", "middle").text(pct(s.n / gp.n));
    });
  });
  catLegend("mix-lg");
}
onTheme(drawMix);

/* ---------- up next ---------- */
let nextFilter = null;
function drawNext() {
  const cats = CATS.filter(c => D.next.some(b => b.c === c));
  document.getElementById("next-chips").innerHTML = [`<button class="chip" data-c="" aria-pressed="${!nextFilter}">All ${D.next.length}</button>`,
    ...cats.map(c => `<button class="chip" data-c="${c}" aria-pressed="${nextFilter === c}"><i style="background:${catColor(c)}"></i>${c} · ${D.next.filter(b => b.c === c).length}</button>`)].join("");
  const list = D.next.filter(b => !nextFilter || b.c === nextFilter);
  document.getElementById("covers-next").innerHTML = list.map(b => `<a href="${gr(b)}" target="_blank" rel="noopener" title="${esc(b.t)}">${cover(b, { badge: b.pri === "High" ? "Priority" : null })}
    <div class="cap"><b>${esc(short(b.t))}</b>${esc((b.a || "").split(",")[0])}${b.p ? ` · ${b.p} pp` : ""}</div></a>`).join("");
  hydrateCovers(document.getElementById("covers-next"));
}
document.getElementById("next-chips").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  nextFilter = b.dataset.c || null; drawNext();
});
onTheme(drawNext);
(function nextSub() {
  document.getElementById("next-eyebrow").textContent = `Up next · ${D.next_year} reading list`;
  document.getElementById("next-title").textContent = `The ${D.next_year} stack`;
  if (!D.next.length) return;
  const owned = D.next.filter(b => b.have).length, pages = d3.sum(D.next, b => b.p || 0), withP = D.next.filter(b => b.p).length;
  const rate = d3.sum(thisYear, b => b.p || medPages) / ((yearEnd - Date.UTC(YEAR, 0, 1)) / 864e5 + 1);
  const est = pages / withP * D.next.length;
  document.getElementById("next-sub").textContent = `${D.next.length} books, ${owned} already on my shelf. At my ${YEAR} pace of about ${Math.round(rate)} pages a day, the list is roughly ${Math.round(est / rate / 30.4)} months of reading.`;
})();
