/* Screening room page. Data: data/watch.js (watch history) + data/watchlist.js (queue, favorites),
   both from the "Matt - Movies & TV Shows" Google Sheet (see scripts/README.md).
   Genre colors are the validated reference slots 1-6 (CSS --cat-1..6) in a fixed order; everything else is "Other" (muted).
   Ratings use one hue (teal), light to dark; 5★ tiles on the marquee are lit in gold. */
const WL = DATA.watchlist;
const GENRES = ["Drama", "Comedy", "Horror", "Animated", "Action", "Documentary"];
const MERGE = { Sitcom: "Comedy", "Rom-com": "Comedy" };
const num = d3.format(","), pct = d3.format(".0%");
const fmtM = d3.utcFormat("%b %Y"), fmtMon = d3.utcFormat("%b");
const TODAY = new Date(WL.updated + "T12:00:00Z");
const inProgress = d => d.getUTCFullYear() === TODAY.getUTCFullYear() && d.getUTCMonth() === TODAY.getUTCMonth(); // month not over yet
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const starStr = r => r == null ? "" : "★".repeat(Math.floor(r)) + (r % 1 ? "½" : "");
const rStr = r => (Math.round(r * 2) / 2 === r ? r : r.toFixed(1)) + "★";
const cssVar = k => getComputedStyle(document.body).getPropertyValue(k).trim();
const catColor = c => { const i = GENRES.indexOf(c); return i < 0 ? cssVar("--muted-mark") : cssVar(`--cat-${i + 1}`); };
const kv = (id, rows) => document.getElementById(id).innerHTML = rows.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
const legend = (id, items) => document.getElementById(id).innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("");
const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
const tipOn = (sel, html) => sel.on("mouseenter", (e, d) => showTip(e, html(d))).on("mousemove", moveTip).on("mouseleave", hideTip);
const imdb = (q, y) => `https://www.imdb.com/find/?q=${encodeURIComponent(q + (y ? " " + y : ""))}`;

/* ---------- derived data ---------- */
const items = DATA.watch.map((d, i) => {
  const rewatch = / \(rewatch\)$/.test(d.name);
  const title = d.name.replace(/ \(rewatch\)$/, "");
  const m = d.media === "TV" ? title.match(/^(.*) S(\d+)$/) : null;
  const g = MERGE[d.genre] || d.genre;
  const [yy, mm] = d.month.split("-").map(Number);
  return { ...d, i, rewatch, title, show: m ? m[1] : title, season: m ? +m[2] : null, g, cat: GENRES.includes(g) ? g : "Other",
    date: new Date(Date.UTC(yy, mm - 1, 1)), yr: yy, mo: mm - 1,
    q: (m ? m[1] : title).replace(/ \((\d{4})\)$/, "").replace(/ special$/, "") };
});
const rated = items.filter(d => d.rating > 0);
const avg = d3.mean(rated, d => d.rating);
const movies = items.filter(d => d.media === "Movie"), tv = items.filter(d => d.media === "TV");
const YEARS = [...new Set(items.map(d => d.yr))].sort();

/* group TV seasons of one show (within a set of items) into one poster-sized entry */
function groupShows(list) {
  const out = [];
  d3.groups(list, d => d.media === "TV" ? "tv|" + d.show : "mv|" + d.i).forEach(([, v]) => {
    const f = v[0];
    if (f.media !== "TV" || v.length === 1) return out.push(...v.map(d => ({ ...d, label: d.title, n: 1 })));
    const seasons = v.map(d => d.season).filter(Boolean).sort((a, b) => a - b);
    const span = seasons.length ? (seasons.length > 1 && seasons[seasons.length - 1] - seasons[0] === seasons.length - 1
      ? `S${seasons[0]}–S${seasons[seasons.length - 1]}` : seasons.map(s => "S" + s).join(", ")) : "";
    out.push({ ...f, label: `${f.show} ${span}`.trim(), n: v.length, rating: d3.mean(v, d => d.rating), hours: d3.sum(v, d => d.hours),
      date: d3.max(v, d => d.date), i: d3.max(v, d => d.i), members: v });
  });
  return out;
}

/* ---------- posters ----------
   TV: TVmaze search (matched on premiere year when possible), then Wikipedia.
   Movies: Wikipedia page image for "<title> <year> film". Fallback: typographic poster in the genre color.
   Lookups run only for posters on screen, 4 at a time, and are cached in localStorage. */
const P_KEY = "posters.v1";
const pCache = (() => { try { return JSON.parse(localStorage.getItem(P_KEY)) || {}; } catch { return {}; } })();
const savePosters = () => { try { localStorage.setItem(P_KEY, JSON.stringify(pCache)); } catch {} };
const norm = s => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
async function tvmaze(q, y) {
  const r = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`);
  const hits = (await r.json()).map(h => h.show).filter(s => s.image);
  const hit = hits.find(s => y && s.premiered && +s.premiered.slice(0, 4) === y) || hits.find(s => norm(s.name) === norm(q)) || hits[0];
  return hit ? hit.image.medium.replace(/^http:/, "https:") : null;
}
async function wiki(q, y, media) {
  const s = `${q} ${media === "TV" ? "TV series" : (y ? y + " film" : "film")}`;
  const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(s)}&gsrlimit=4&prop=pageimages&piprop=thumbnail&pithumbsize=342&pilicense=any`);
  const pages = Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.thumbnail);
  const nq = norm(q);
  const hit = pages.find(p => norm(p.title.replace(/\(.*\)/, "")) === nq) || pages.find(p => norm(p.title).startsWith(nq)) || pages[0];
  return hit ? hit.thumbnail.source : null;
}
async function lookupPoster(q, y, media) {
  const key = `${media}|${q}|${y || ""}`.toLowerCase();
  if (key in pCache) return pCache[key];
  let url = null;
  try {
    if (media === "TV") url = await tvmaze(q, y).catch(() => null);
    if (!url) url = await wiki(q, y, media);
  } catch { return null; } // network error: don't cache, try again next visit
  pCache[key] = url; savePosters();
  return url;
}
const queue = []; let active = 0;
function pump() {
  while (active < 4 && queue.length) {
    const job = queue.shift(); active++;
    job().finally(() => { active--; pump(); });
  }
}
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target); load(e.target);
}), { rootMargin: "300px" }) : null;
function load(img) {
  queue.push(async () => {
    const url = await lookupPoster(img.dataset.q, +img.dataset.y || null, img.dataset.m);
    if (!url) return img.remove();
    img.onload = () => { img.hidden = false; };
    img.onerror = () => img.remove();
    img.src = url;
  });
  pump();
}
function hydrate(root) { root.querySelectorAll(".poster img[data-q]:not([data-done])").forEach(img => { img.dataset.done = 1; io ? io.observe(img) : load(img); }); }
function poster(p, { badge, tag = true } = {}) {
  const cat = p.cat || (GENRES.includes(p.g) ? p.g : "Other");
  const fb = `<div class="fb" style="background:${catColor(cat)}"><span>${esc(p.q)}</span><small>${p.year || p.y || ""} · ${p.media || p.m}</small></div>`;
  const img = `<img loading="lazy" alt="" hidden data-q="${esc(p.q)}" data-y="${p.year || p.y || ""}" data-m="${p.media || p.m}">`;
  return `<div class="poster">${fb}${img}${tag && (p.media || p.m) === "TV" ? `<span class="badge-m">TV</span>` : ""}${badge ? `<span class="badge-r">${badge}</span>` : ""}</div>`;
}
function posterLink(p, cap) {
  return `<a href="${imdb(p.q, p.media === "Movie" ? p.year : "")}" target="_blank" rel="noopener" title="${esc(p.label || p.title)}">${poster(p, { badge: p.rating ? rStr(p.rating) : "" })}<span class="cap">${cap}</span></a>`;
}

/* ---------- hero ---------- */
(function hero() {
  const last = items[items.length - 1], lastMonth = items.filter(d => d.month === last.month);
  const el = document.getElementById("now");
  el.innerHTML = `<a href="${imdb(last.q, last.year)}" target="_blank" rel="noopener">${poster(last, { badge: rStr(last.rating) })}</a><div>
    <div class="eyebrow">Last watched</div><h3>${esc(last.title)}</h3>
    <p>${last.media === "TV" ? "TV" : "Movie"} · ${esc(last.g)} · ${last.year}</p>
    <p style="margin-top:6px">My rating: <span class="stars">${starStr(last.rating)}</span> (${last.rating}). ${fmtM(last.date)}${inProgress(last.date) ? " so far" : ""}: ${lastMonth.length} titles, ${Math.round(d3.sum(lastMonth, d => d.hours))} hours.</p></div>`;
  hydrate(el);
  const hours = d3.sum(items, d => d.hours);
  kv("kv", [
    [num(items.length), "movies & TV seasons logged"],
    [num(Math.round(hours)), `hours watched (≈${Math.round(hours / 24)} days)`],
    [num(movies.length), "movies"],
    [num(tv.length), `TV seasons from ${new Set(tv.map(d => d.show)).size} shows`],
    [avg.toFixed(2) + "★", "my average rating"],
    [rated.filter(d => d.rating === 5).length, "perfect 5★ scores"]
  ]);
  const noRuntime = items.filter(d => !d.hours).length;
  setText("updated", `Data as of ${d3.utcFormat("%b %-d, %Y")(TODAY)}, from the spreadsheet I log everything in. Hours are episodes × average runtime${noRuntime ? `; ${noRuntime} title${noRuntime === 1 ? " has" : "s have"} no runtime logged and count${noRuntime === 1 ? "s" : ""} as zero` : ""}. Posters come from TVmaze and Wikipedia and fall back to a plain card when a lookup misses.`);
})();

/* ---------- marquee ---------- */
const MQ_LO = "#35604c", MQ_HI = "#a9f0cd", MQ_GOLD = "#f2c95c";
const mqRating = d3.scaleLinear().domain([1, 4.5]).range([MQ_LO, MQ_HI]).interpolate(d3.interpolateLab).clamp(true);
function drawMarquee() {
  const mode = document.getElementById("mq-color").value, P = colors();
  const months = d3.utcMonths(d3.min(items, d => d.date), d3.utcMonth.offset(d3.max(items, d => d.date), 1));
  const key = d => d3.utcFormat("%Y-%m")(d);
  const by = d3.group(items, d => d.month);
  const order = { rating: (a, b) => b.rating - a.rating, genre: (a, b) => GENRES.indexOf(a.cat === "Other" ? "zz" : a.cat) - GENRES.indexOf(b.cat === "Other" ? "zz" : b.cat) || (a.cat === "Other") - (b.cat === "Other"),
    media: (a, b) => d3.ascending(a.media, b.media) }[mode];
  const fill = { rating: d => d.rating === 5 ? MQ_GOLD : mqRating(d.rating), genre: d => catColor(d.cat), media: d => d.media === "TV" ? P.s1 : P.s2 }[mode];
  const maxN = d3.max(months, m => (by.get(key(m)) || []).length);
  const W = 1072, th = 12, gap = 2, m = { t: 22, r: 4, b: 40, l: 4 }, H = m.t + maxN * (th + gap) + m.b;
  const x = d3.scaleBand().domain(months.map(key)).range([m.l, W - m.r]).paddingInner(.16);
  const svg = fresh("#mq", W, H).style("min-width", mob(null, W * .85 + "px")), base = H - m.b;
  const tiles = months.flatMap(mo => (by.get(key(mo)) || []).slice().sort(order).map((d, j) => ({ d, k: key(mo), j })));
  svg.append("g").selectAll("rect").data(tiles).join("rect")
    .attr("x", t => x(t.k)).attr("y", t => base - (t.j + 1) * (th + gap) + gap).attr("width", x.bandwidth()).attr("height", th).attr("rx", 3)
    .attr("fill", t => fill(t.d)).style("cursor", "pointer")
    .on("click", (e, t) => open(imdb(t.d.q, t.d.media === "Movie" ? t.d.year : ""), "_blank", "noopener"))
    .call(tipOn, t => `<b>${esc(t.d.title)}${t.d.rewatch ? " (rewatch)" : ""}</b><br>${t.d.media} · ${esc(t.d.g)} · ${t.d.year}<br>${starStr(t.d.rating)} ${t.d.rating} · ${t.d.hours ? t.d.hours + " h" : "runtime not logged"}<br>Finished ${fmtM(t.d.date)}`);
  // month initials + years
  svg.append("g").selectAll("text").data(months).join("text").attr("x", d => x(key(d)) + x.bandwidth() / 2).attr("y", base + 14).attr("text-anchor", "middle")
    .style("font-size", "10px").text(d => fmtMon(d)[0]);
  svg.append("g").selectAll("text").data(months.filter((d, i) => i === 0 || d.getUTCMonth() === 0)).join("text").attr("class", "lbl-strong")
    .attr("x", d => x(key(d))).attr("y", base + 32).text(d => d.getUTCFullYear());
  // peak month label
  const peak = months.reduce((a, b) => (by.get(key(b)) || []).length > (by.get(key(a)) || []).length ? b : a), pn = by.get(key(peak)).length;
  svg.append("text").attr("class", "lbl-strong").attr("x", x(key(peak)) + x.bandwidth() / 2).attr("y", base - pn * (th + gap) - 6).attr("text-anchor", "middle").text(`${pn} titles`);
  if (mode === "rating") document.getElementById("mq-lg").innerHTML =
    `<span class="scale-key">1★ <i style="background:linear-gradient(90deg,${MQ_LO},${MQ_HI})"></i> 4.5★</span><span><i style="background:${MQ_GOLD}"></i>5★</span>`;
  else if (mode === "genre") legend("mq-lg", [...GENRES, "Other"].map(g => [catColor(g), g]));
  else legend("mq-lg", [[P.s1, "TV season"], [P.s2, "Movie"]]);
  const octs = items.filter(d => d.mo === 9), octHorror = octs.filter(d => d.cat === "Horror").length;
  setText("mq-foot", `Busiest month: ${fmtM(peak)} with ${pn} titles. Across the three Octobers I finished ${octs.length} titles, ${octHorror} of them horror.${inProgress(d3.max(items, d => d.date)) ? ` ${fmtM(d3.max(items, d => d.date))} is partial.` : ""}`);
}
document.getElementById("mq-color").addEventListener("change", drawMarquee);
onTheme(drawMarquee);

/* full log table */
(function logTable() {
  const tbl = document.getElementById("log-tbl"), q = document.getElementById("log-q");
  const cols = [["Finished", d => d.i, d => fmtM(d.date)], ["Title", d => d.title, d => `<span class="t">${esc(d.title)}</span>${d.rewatch ? " <small>(rewatch)</small>" : ""}`],
    ["Type", d => d.media, d => d.media], ["Genre", d => d.g, d => `<span class="catdot" style="background:${catColor(d.cat)}"></span>${esc(d.genres.join(", "))}`],
    ["Released", d => d.year, d => d.year, 1], ["Hours", d => d.hours, d => d.hours || "–", 1], ["Rating", d => d.rating, d => `<span class="stars">${starStr(d.rating)}</span> ${d.rating}`, 1]];
  let sortI = 0, dir = -1;
  const render = () => {
    const f = norm(q.value || "");
    const rows = items.filter(d => !f || norm(d.title + " " + d.genres.join(" ") + " " + d.media).includes(f))
      .sort((a, b) => dir * d3.ascending(cols[sortI][1](a), cols[sortI][1](b)));
    tbl.innerHTML = `<thead><tr>${cols.map((c, i) => `<th data-i="${i}" ${c[3] ? 'style="text-align:right"' : ""}>${c[0]}${i === sortI ? (dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(d => `<tr>${cols.map(c => `<td${c[3] ? ' class="num"' : ""}>${c[2](d)}</td>`).join("")}</tr>`).join("")}</tbody>`;
    tbl.querySelectorAll("th").forEach(th => th.onclick = () => { const i = +th.dataset.i; dir = i === sortI ? -dir : -1; sortI = i; render(); });
  };
  q.addEventListener("input", render);
  render();
})();

/* ---------- poster wall ---------- */
(function posterWall() {
  const st = { yr: YEARS[YEARS.length - 1], media: "All", sort: "date" };
  const chips = document.getElementById("pw-chips");
  const render = () => {
    chips.innerHTML = YEARS.slice().reverse().map(y => `<button class="chip" data-yr="${y}" aria-pressed="${st.yr === y}">${y}</button>`).join("")
      + `<span style="width:12px"></span>` + ["All", "Movie", "TV"].map(m => `<button class="chip" data-m="${m}" aria-pressed="${st.media === m}">${m === "All" ? "Movies & TV" : m === "Movie" ? "Movies" : "TV"}</button>`).join("")
      + `<select id="pw-sort" aria-label="Sort posters"><option value="date">Newest first</option><option value="rating">Highest rated</option><option value="hours">Most hours</option></select>`;
    chips.querySelector("#pw-sort").value = st.sort;
    chips.querySelectorAll("[data-yr]").forEach(b => b.onclick = () => { st.yr = +b.dataset.yr; render(); });
    chips.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { st.media = b.dataset.m; render(); });
    chips.querySelector("#pw-sort").onchange = e => { st.sort = e.target.value; render(); };
    const yrItems = items.filter(d => d.yr === st.yr);
    const list = groupShows(yrItems.filter(d => st.media === "All" || d.media === st.media))
      .sort(st.sort === "date" ? (a, b) => b.i - a.i : st.sort === "rating" ? (a, b) => b.rating - a.rating || b.i - a.i : (a, b) => b.hours - a.hours);
    const g = document.getElementById("pw");
    g.innerHTML = list.map(p => posterLink(p, `<b>${esc(p.label)}</b>${fmtMon(p.date)} · ${p.hours ? Math.round(p.hours * 10) / 10 + " h" : p.media}`)).join("");
    hydrate(g);
    const mv = yrItems.filter(d => d.media === "Movie"), t = yrItems.filter(d => d.media === "TV");
    setText("pw-title", `${st.yr} in posters`);
    setText("pw-sub", `${mv.length} movies and ${t.length} TV seasons from ${new Set(t.map(d => d.show)).size} shows, ${num(Math.round(d3.sum(yrItems, d => d.hours)))} hours, averaging ${d3.mean(yrItems, d => d.rating).toFixed(2)}★.`
      + (st.yr === YEARS[0] ? " The log starts in February 2024." : st.yr === TODAY.getUTCFullYear() ? " The year isn't over yet." : "") + " Seasons of the same show share one poster with their average rating.");
  };
  render();
})();

/* ---------- hall of fame / shame ---------- */
(function fame() {
  const five = groupShows(items.filter(d => d.rating === 5)).sort((a, b) => a.i - b.i);
  const low = groupShows(items.filter(d => d.rating <= 2)).sort((a, b) => a.rating - b.rating || a.i - b.i);
  const cap = p => `<b>${esc(p.label)}</b>${p.media === "Movie" ? p.year : "TV"} · ${fmtM(p.date)}`;
  const f = document.getElementById("fame-5"), s = document.getElementById("shame");
  f.innerHTML = five.map(p => posterLink(p, cap(p))).join(""); hydrate(f);
  s.innerHTML = low.map(p => posterLink(p, cap(p))).join(""); hydrate(s);
  const n5 = rated.filter(d => d.rating === 5);
  setText("fame-sub", `${n5.length} perfect scores out of ${rated.length} ratings (${pct(n5.length / rated.length)}): ${n5.filter(d => d.media === "Movie").length} movies and ${n5.filter(d => d.media === "TV").length} TV seasons. Roughly one a month, which keeps a 5 meaningful.`);
  const lows = rated.filter(d => d.rating <= 2), lg = d3.rollups(lows, v => v.length, d => d.g).sort((a, b) => b[1] - a[1]);
  setText("shame-sub", `${lows.length} titles at 2★ or below (${pct(lows.length / rated.length)} of ratings). ${lg[0][0]} (${lg[0][1]}) and ${lg[1][0].toLowerCase()} (${lg[1][1]}) lead the list.`);
})();

/* ---------- genre report card ---------- */
function axisY(svg, y, m, W, ticks, fmt) {
  const g = svg.append("g").attr("class", "grid");
  g.selectAll("line").data(ticks).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data(ticks).join("text").attr("x", m.l - 8).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(fmt);
}
function drawGenreStrip() {
  const P = colors(), cats = [...GENRES, "Other"];
  const stats = cats.map(c => { const v = rated.filter(d => d.cat === c); return { c, v, n: v.length, avg: d3.mean(v, d => d.rating) }; });
  const W = cw(1072), rowH = 50, m = { t: 18, r: mob(150, 50), b: 34, l: mob(110, 84) }, H = m.t + rowH * cats.length + m.b;
  const svg = fresh("#genre-strip", W, H);
  const x = d3.scaleLinear().domain([0.75, 5.25]).range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(cats).range([m.t, H - m.b]).padding(.12);
  svg.append("g").attr("class", "grid").selectAll("line").data(d3.range(1, 5.5, .5)).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(d3.range(1, 6)).join("text").attr("x", x).attr("y", H - 12).attr("text-anchor", "middle").text(d => d + "★");
  svg.append("line").attr("x1", x(avg)).attr("x2", x(avg)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("text").attr("class", "halo").attr("x", x(avg) + 6).attr("y", m.t + 2).text(`my average ${avg.toFixed(2)}★`);
  const jit = d3.randomLcg(7);
  const rows = svg.append("g").selectAll("g").data(stats).join("g").attr("transform", s => `translate(0,${y(s.c)})`);
  rows.append("text").attr("class", "lbl-strong").attr("x", m.l - 14).attr("y", y.bandwidth() / 2 + 4).attr("text-anchor", "end").text(s => s.c);
  rows.each(function (s) {
    const g = d3.select(this), col = catColor(s.c);
    g.selectAll("circle").data(s.v.map(d => ({ d, dx: (jit() - .5) * .3, dy: jit() }))).join("circle")
      .attr("cx", p => x(p.d.rating + p.dx)).attr("cy", p => 5 + p.dy * (y.bandwidth() - 10)).attr("r", 4.5)
      .attr("fill", col).attr("fill-opacity", .8).attr("stroke", P.surface).attr("stroke-width", 1.5)
      .call(tipOn, p => `<b>${esc(p.d.title)}</b><br>${p.d.media} · ${esc(p.d.genres.join(", "))}<br>${starStr(p.d.rating)} ${p.d.rating}`);
    g.append("rect").attr("x", x(s.avg) - 2).attr("y", -2).attr("width", 4).attr("height", y.bandwidth() + 4).attr("rx", 2).attr("fill", P.ink);
    g.append("text").attr("x", W - m.r + 14).attr("y", y.bandwidth() / 2 + 4).html(`<tspan class="lbl-strong">${s.avg.toFixed(2)}★</tspan>${mob(`<tspan dx="8">${s.n} titles</tspan>`, "")}`);
  });
  const ranked = stats.filter(s => s.c !== "Other").sort((a, b) => b.avg - a.avg);
  setText("gr-foot", `Highest-rated genre: ${ranked[0].c} (${ranked[0].avg.toFixed(2)}★). Lowest: ${ranked[ranked.length - 1].c} (${ranked[ranked.length - 1].avg.toFixed(2)}★). Sitcoms and rom-coms count as Comedy; Other is mostly sci-fi and thrillers. Primary genre only.`);
}
onTheme(drawGenreStrip);

/* ---------- season arcs ---------- */
function drawArcs() {
  const P = colors();
  const shows = d3.groups(tv.filter(d => d.season && !d.rewatch), d => d.show)
    .map(([show, v]) => { const s = d3.rollups(v, w => d3.mean(w, d => d.rating), d => d.season).sort((a, b) => a[0] - b[0]).map(([season, r]) => ({ season, r }));
      return { show, s, delta: s[s.length - 1].r - s[0].r }; })
    .filter(d => d.s.length >= 3).sort((a, b) => a.delta - b.delta);
  const W = cw(560), H = 320, m = { t: 14, r: mob(150, 24), b: 32, l: 36 }, svg = fresh("#arcs", W, H);
  const x = d3.scaleLinear().domain([1, d3.max(shows, d => d3.max(d.s, p => p.season))]).range([m.l, W - m.r]);
  const y = d3.scaleLinear().domain([1.5, 5.2]).range([H - m.b, m.t]);
  axisY(svg, y, m, W - m.r + 8, [2, 3, 4, 5], d => d + "★");
  svg.append("g").selectAll("text").data(x.ticks(7)).join("text").attr("x", x).attr("y", H - 10).attr("text-anchor", "middle").text(d => "S" + d);
  const col = d => d.delta > 0 ? P.s1 : d.delta < 0 ? P.s2 : P.muted;
  const line = d3.line().x(p => x(p.season)).y(p => y(p.r));
  const label = new Set([shows[0], shows[1], shows[shows.length - 1], shows[shows.length - 2]].map(d => d.show));
  const g = svg.append("g").selectAll("g").data(shows).join("g");
  const paths = g.append("path").attr("d", d => line(d.s)).attr("fill", "none").attr("stroke", col).attr("stroke-width", 2).attr("stroke-opacity", .85);
  g.append("g").selectAll("circle").data(d => d.s.map(p => ({ ...p, d }))).join("circle").attr("cx", p => x(p.season)).attr("cy", p => y(p.r)).attr("r", 3.5)
    .attr("fill", p => col(p.d)).attr("stroke", P.surface).attr("stroke-width", 1.5);
  // end labels, nudged apart
  const ends = shows.filter(d => label.has(d.show)).map(d => ({ d, y: y(d.s[d.s.length - 1].r) })).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 13) e.y = ends[i - 1].y + 13; });
  svg.append("g").selectAll("text").data(ends).join("text").attr("x", e => x(e.d.s[e.d.s.length - 1].season) + 8).attr("y", e => e.y + 4).attr("class", "halo")
    .text(e => `${e.d.show} ${e.d.delta > 0 ? "+" : ""}${e.d.delta}`);
  g.append("path").attr("d", d => line(d.s)).attr("fill", "none").attr("stroke", "transparent").attr("stroke-width", 12)
    .on("mouseenter", (e, d) => { paths.attr("stroke-opacity", p => p === d ? 1 : .12).attr("stroke-width", p => p === d ? 3 : 2);
      showTip(e, `<b>${esc(d.show)}</b><br>${d.s.map(p => `S${p.season}: ${p.r}★`).join(" · ")}<br>First to last: ${d.delta > 0 ? "+" : ""}${d.delta}★`); })
    .on("mousemove", moveTip).on("mouseleave", () => { paths.attr("stroke-opacity", .85).attr("stroke-width", 2); hideTip(); });
  const down = shows.filter(d => d.delta < 0).length, up = shows.filter(d => d.delta > 0).length;
  setText("arcs-foot", `${shows.length} shows: ${up} ended higher than they started (teal), ${down} lower (orange), ${shows.length - up - down} level (gray). Average first-to-last change: ${d3.mean(shows, d => d.delta) > 0 ? "+" : ""}${d3.mean(shows, d => d.delta).toFixed(2)}★.`);
}
onTheme(drawArcs);

/* ---------- sequels ---------- */
const FRANCHISES = [
  ["Rocky", d => /^Rocky( |$)/.test(d.title)], ["Scary Movie", d => /^Scary Movie/.test(d.title)], ["The Conjuring", d => /^The Conjuring/.test(d.title)],
  ["Fear Street", d => /^Fear Street/.test(d.title)], ["Paddington", d => /^Paddington/.test(d.title)], ["Predator", d => /^Pred[a]?tor/.test(d.title)],
  ["X trilogy", d => ["X", "Pearl", "MaXXXine"].includes(d.title)], ["Terminator", d => /Terminator/.test(d.title)], ["Hell House LLC", d => /^Hell House LLC/.test(d.title)]
];
function drawSequels() {
  const P = colors();
  const fr = FRANCHISES.map(([name, f]) => ({ name, v: movies.filter(d => f(d) && !d.rewatch).sort((a, b) => a.year - b.year || a.i - b.i) })).filter(f => f.v.length >= 2);
  const cols = mob(3, 2), rows = Math.ceil(fr.length / cols), W = cw(560), pw = W / cols, ph = 100, H = rows * ph + 4;
  const svg = fresh("#sequels", W, H);
  const y = d3.scaleLinear().domain([1, 5]).range([ph - 22, 26]);
  fr.forEach((f, k) => {
    const g = svg.append("g").attr("transform", `translate(${(k % cols) * pw},${Math.floor(k / cols) * ph})`);
    const x = d3.scalePoint().domain(d3.range(f.v.length)).range([14, pw - 18]);
    g.append("rect").attr("x", 4).attr("y", 2).attr("width", pw - 8).attr("height", ph - 6).attr("rx", 10).attr("fill", P.grid).attr("fill-opacity", .55);
    g.append("text").attr("class", "lbl-strong").attr("x", 14).attr("y", 19).text(f.name);
    const delta = f.v[f.v.length - 1].rating - f.v[0].rating;
    g.append("text").attr("x", pw - 14).attr("y", 19).attr("text-anchor", "end").text(`${delta > 0 ? "+" : ""}${delta}★`);
    [1, 3, 5].forEach(r => g.append("line").attr("x1", 10).attr("x2", pw - 12).attr("y1", y(r)).attr("y2", y(r)).attr("stroke", P.surface).attr("stroke-width", 1));
    g.append("path").attr("d", d3.line().x((d, i) => x(i)).y(d => y(d.rating))(f.v)).attr("fill", "none").attr("stroke", P.ink3).attr("stroke-width", 2);
    g.selectAll("circle").data(f.v).join("circle").attr("cx", (d, i) => x(i)).attr("cy", d => y(d.rating)).attr("r", 5)
      .attr("fill", (d, i) => i === 0 ? P.s2 : P.s1).attr("stroke", P.surface).attr("stroke-width", 2)
      .call(tipOn, d => `<b>${esc(d.title)}</b> (${d.year})<br>${starStr(d.rating)} ${d.rating}`);
  });
  const firstBest = fr.filter(f => f.v[0].rating >= d3.max(f.v.slice(1), d => d.rating)).length;
  setText("seq-foot", `Orange dot = the original. In ${firstBest} of ${fr.length} franchises the original is my top-rated entry or tied for it. Gridlines at 1, 3 and 5★.`);
}
onTheme(drawSequels);

/* ---------- release era ---------- */
function drawEra() {
  const P = colors();
  const mv = movies.filter(d => d.year && d.rating && !d.rewatch).map(d => ({ ...d, fresh: d.year >= d.yr - 1 }));
  legend("era-lg", [[P.s1, "New release (out within a year of watching)"], [P.s2, "Catalog (older)"]]);
  const W = cw(1072), H = 300, m = { t: 14, r: 16, b: 30, l: 40 }, svg = fresh("#era", W, H), END = TODAY.getUTCFullYear() + 1;
  const x = d3.scaleLinear().domain([1950, END]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0.75, 5.25]).range([H - m.b, m.t]);
  axisY(svg, y, m, W, [1, 2, 3, 4, 5], d => d + "★");
  svg.append("g").selectAll("text").data(d3.range(1950, END + 1, mob(10, 20))).join("text").attr("x", x).attr("y", H - 8).attr("text-anchor", "middle").text(d => d);
  // decade averages only where there are at least 4 movies, so one film can't make a decade
  const dec = d3.rollups(mv, v => [d3.mean(v, d => d.rating), v.length], d => Math.floor(d.year / 10) * 10).filter(d => d[1][1] >= 4)
    .map(([k, [a, n]]) => [k, a, n]).sort((a, b) => a[0] - b[0]);
  svg.append("path").attr("d", d3.line().curve(d3.curveStepAfter).x(d => x(Math.max(1950, d[0]))).y(d => y(d[1]))([...dec, [END, dec[dec.length - 1][1]]]))
    .attr("fill", "none").attr("stroke", P.ink).attr("stroke-width", 2).attr("stroke-opacity", .7);
  const jit = d3.randomLcg(11);
  svg.append("g").selectAll("circle").data(mv.map(d => ({ d, jx: (jit() - .5) * .8, jy: (jit() - .5) * .3 }))).join("circle")
    .attr("cx", p => x(p.d.year + p.jx)).attr("cy", p => y(p.d.rating + p.jy)).attr("r", 5)
    .attr("fill", p => p.d.fresh ? P.s1 : P.s2).attr("fill-opacity", .8).attr("stroke", P.surface).attr("stroke-width", 1.5)
    .call(tipOn, p => `<b>${esc(p.d.title)}</b> (${p.d.year})<br>${esc(p.d.g)} · watched ${fmtM(p.d.date)}<br>${starStr(p.d.rating)} ${p.d.rating}`);
  const nf = mv.filter(d => d.fresh), cat = mv.filter(d => !d.fresh);
  const top = dec.reduce((a, b) => b[1] > a[1] ? b : a), lo = dec.reduce((a, b) => b[1] < a[1] ? b : a);
  setText("era-foot", `New releases average ${d3.mean(nf, d => d.rating).toFixed(2)}★ across ${nf.length} movies; older catalog picks average ${d3.mean(cat, d => d.rating).toFixed(2)}★ across ${cat.length}. Catalog movies come pre-vetted by reputation, so a gap in their favor is expected. Among decades with 4+ movies, the ${top[0]}s rate best (${top[1].toFixed(2)}★, ${top[2]} movies) and the ${lo[0]}s worst (${lo[1].toFixed(2)}★).`);
}
onTheme(drawEra);

/* ---------- cumulative hours ---------- */
function drawCum() {
  const P = colors();
  const yrs = YEARS.slice(-3), colOf = y => y === yrs[2] ? P.s1 : y === yrs[1] ? P.s2 : P.muted;
  const series = yrs.map(yr => {
    let c = 0; const pts = [];
    const lastMo = yr === TODAY.getUTCFullYear() ? TODAY.getUTCMonth() : 11, firstMo = d3.min(items.filter(d => d.yr === yr), d => d.mo);
    for (let mo = firstMo; mo <= lastMo; mo++) { c += d3.sum(items.filter(d => d.yr === yr && d.mo === mo), d => d.hours); pts.push({ mo, c }); }
    return { yr, pts };
  });
  legend("cum-lg", series.slice().reverse().map(s => [colOf(s.yr), s.yr + (s.yr === TODAY.getUTCFullYear() ? ` (through ${d3.utcFormat("%b %-d")(TODAY)})` : s.yr === YEARS[0] ? " (from Feb)" : "")]));
  const W = cw(560), H = 280, m = { t: 14, r: 50, b: 28, l: 44 }, svg = fresh("#cum", W, H);
  const x = d3.scaleLinear().domain([0, 11]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0, d3.max(series, s => s.pts[s.pts.length - 1].c)]).nice().range([H - m.b, m.t]);
  axisY(svg, y, m, W, y.ticks(5), d => num(d));
  svg.append("g").selectAll("text").data(d3.range(12)).join("text").attr("x", x).attr("y", H - 8).attr("text-anchor", "middle").text(d => "JFMAMJJASOND"[d]);
  series.forEach(s => {
    svg.append("path").attr("d", d3.line().x(p => x(p.mo)).y(p => y(p.c))(s.pts)).attr("fill", "none").attr("stroke", colOf(s.yr)).attr("stroke-width", s.yr === yrs[2] ? 2.5 : 2);
    const l = s.pts[s.pts.length - 1];
    s.ly = y(l.c) + 4; s.lx = x(l.mo) + 6;
  });
  const lab = series.slice().sort((a, b) => a.ly - b.ly);
  lab.forEach((s, i) => { if (i && s.ly - lab[i - 1].ly < 13) s.ly = lab[i - 1].ly + 13; });
  svg.append("g").selectAll("text").data(series).join("text").attr("class", "lbl-strong halo").attr("x", s => s.lx).attr("y", s => s.ly).text(s => s.yr);
  const cross = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", P.ink3).attr("stroke-dasharray", "3 3").style("opacity", 0);
  svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent")
    .on("mousemove", e => {
      const [mx] = d3.pointer(e), mo = Math.max(0, Math.min(11, Math.round(x.invert(mx))));
      cross.attr("x1", x(mo)).attr("x2", x(mo)).style("opacity", 1);
      showTip(e, `<b>Through ${d3.utcFormat("%B")(new Date(Date.UTC(2000, mo, 1)))}</b><br>` + series.slice().reverse().map(s => { const p = s.pts.find(p => p.mo === mo); return `${s.yr}: ${p ? num(Math.round(p.c)) + " h" : "–"}`; }).join("<br>"));
    }).on("mouseleave", () => { cross.style("opacity", 0); hideTip(); });
  const cur = series[2], prev = series[1], pPrev = prev.pts.find(p => p.mo === cur.pts[cur.pts.length - 1].mo);
  const curH = cur.pts[cur.pts.length - 1].c, prevAll = prev.pts[prev.pts.length - 1].c;
  setText("cum-foot", `${cur.yr}: ${num(Math.round(curH))} hours${cur.yr === TODAY.getUTCFullYear() ? " so far" : ""}` + (pPrev.mo < 11 ? `, against ${num(Math.round(pPrev.c))} at the same point in ${prev.yr}` : "")
    + ` and ${num(Math.round(prevAll))} for all of ${prev.yr}. ` + (() => { const big = series.reduce((a, b) => b.pts[b.pts.length - 1].c > a.pts[a.pts.length - 1].c ? b : a);
      return `${big.yr} is the heaviest year so far at ${num(Math.round(big.pts[big.pts.length - 1].c))} hours${big.yr === YEARS[0] ? ", in only eleven months" : ""}.`; })());
}
onTheme(drawCum);

/* ---------- genre mix by calendar month ---------- */
function drawSeason() {
  const cats = [...GENRES, "Other"];
  legend("season-lg", cats.map(c => [catColor(c), c]));
  const data = d3.range(12).map(mo => { const v = items.filter(d => d.mo === mo); const o = { mo, n: v.length }; cats.forEach(c => o[c] = v.filter(d => d.cat === c).length / (v.length || 1)); return o; });
  const stack = d3.stack().keys(cats)(data);
  const W = cw(560), H = 280, m = { t: 10, r: 8, b: 28, l: 40 }, svg = fresh("#season", W, H);
  const x = d3.scaleBand().domain(d3.range(12)).range([m.l, W - m.r]).padding(.18), y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
  svg.append("g").selectAll("text").data(d3.range(12)).join("text").attr("x", d => x(d) + x.bandwidth() / 2).attr("y", H - 8).attr("text-anchor", "middle")
    .attr("class", d => d === 9 ? "lbl-strong" : null).text(d => "JFMAMJJASOND"[d]);
  const P = colors();
  svg.append("g").selectAll("g").data(stack).join("g").attr("fill", s => catColor(s.key)).selectAll("rect").data(s => s.map(p => ({ p, key: s.key }))).join("rect")
    .attr("x", d => x(d.p.data.mo)).attr("y", d => y(d.p[1])).attr("width", x.bandwidth()).attr("height", d => Math.max(0, y(d.p[0]) - y(d.p[1]) - 2))
    .attr("stroke", P.surface).attr("stroke-width", 0)
    .call(tipOn, d => `<b>${d3.utcFormat("%B")(new Date(Date.UTC(2000, d.p.data.mo, 1)))}</b> · ${d.p.data.n} titles<br>${d.key}: ${pct(d.p.data[d.key])}`);
  const oct = data[9].Horror, rest = d3.mean(data.filter(d => d.mo !== 9), d => d.Horror);
  setText("season-foot", `Horror is ${pct(oct)} of what I finish in October and ${pct(rest)} in an average other month.`);
}
onTheme(drawSeason);

/* ---------- binges ---------- */
function drawBinges() {
  const P = colors();
  const b = d3.rollups(tv, v => ({ h: d3.sum(v, d => d.hours), v }), d => d.show + "|" + d.month).map(([k, o]) => ({ show: k.split("|")[0], date: o.v[0].date, ...o, cat: o.v[0].cat }))
    .sort((a, b) => b.h - a.h).slice(0, 10);
  document.getElementById("binge-lg").innerHTML = "";
  const W = cw(1072), rowH = mob(28, 46), m = { t: mob(4, 22), r: mob(130, 106), b: 4, l: mob(230, 0) }, H = m.t + rowH * b.length + m.b, svg = fresh("#binges", W, H);
  const x = d3.scaleLinear().domain([0, d3.max(b, d => d.h)]).range([m.l, W - m.r]), y = d3.scaleBand().domain(d3.range(b.length)).range([m.t, H - m.b]).padding(mob(.25, .55));
  const row = svg.append("g").selectAll("g").data(b).join("g").attr("transform", (d, i) => `translate(0,${y(i)})`);
  row.append("text").attr("x", mob(m.l - 12, 0)).attr("y", mob(y.bandwidth() / 2 + 4, -6)).attr("text-anchor", mob("end", "start")).html(d => `<tspan class="lbl-strong">${esc(d.show)}</tspan><tspan dx="6">${fmtM(d.date)}</tspan>`);
  row.append("path").attr("d", d => hBarPath(m.l, 0, x(d.h) - m.l, y.bandwidth(), 4)).attr("fill", (d, i) => i === 0 ? P.s2 : P.s1)
    .call(tipOn, d => `<b>${esc(d.show)}</b>, ${fmtM(d.date)}<br>${d.v.map(s => s.season ? "S" + s.season : "special").join(", ")} · ${Math.round(d.h)} hours<br>Avg rating ${d3.mean(d.v, s => s.rating).toFixed(1)}★`);
  row.append("text").attr("x", d => x(d.h) + 8).attr("y", y.bandwidth() / 2 + 4).text(d => `${Math.round(d.h)} h · ${d.v.length} season${d.v.length > 1 ? "s" : ""}`);
}
onTheme(drawBinges);

/* ---------- up next + favorites ---------- */
(function upNext() {
  let media = "All";
  const chips = document.getElementById("next-chips"), g = document.getElementById("next-grid");
  const render = () => {
    chips.innerHTML = ["All", "Movie", "TV"].map(m => `<button class="chip" data-m="${m}" aria-pressed="${media === m}">${m === "All" ? `Everything (${WL.queue.length})` : m === "Movie" ? `Movies (${WL.queue.filter(d => d.m === "Movie").length})` : `TV (${WL.queue.filter(d => d.m === "TV").length})`}</button>`).join("");
    chips.querySelectorAll("button").forEach(b => b.onclick = () => { media = b.dataset.m; render(); });
    const list = WL.queue.filter(d => media === "All" || d.m === media).map(d => ({ ...d, q: d.t, media: d.m, year: d.y }));
    g.innerHTML = list.map(d => `<a href="${imdb(d.t, d.y)}" target="_blank" rel="noopener">${poster(d)}<span class="cap"><b>${esc(d.t)}</b>${d.y || ""} · ${esc(d.g || d.m)}${d.i ? ` · <span class="stars">${"☆".repeat(d.i)}</span>` : ""}</span></a>`).join("");
    hydrate(g);
  };
  render();
  const q = WL.queue, oldest = q.reduce((a, b) => (b.y || 9999) < (a.y || 9999) ? b : a);
  setText("next-sub", `${q.length} titles on the watchlist: ${q.filter(d => d.m === "Movie").length} movies and ${q.filter(d => d.m === "TV").length} shows, heavy on the classics I never got to. Oldest: ${oldest.t} (${oldest.y}).${q.some(d => d.i) ? " Hollow stars show the interest level I gave a title (☆ slight, ☆☆ moderate), where I set one." : ""}`);
  document.getElementById("favs").innerHTML = WL.favorites.slice().sort((a, b) => b.tier - a.tier || d3.ascending(a.m, b.m))
    .map(f => `<li><a href="${imdb(f.t, f.y)}" target="_blank" rel="noopener" style="color:inherit">${esc(f.t)}<em>${f.m === "TV" ? "TV" : f.y}</em></a><span>${"★".repeat(f.tier)}</span></li>`).join("");
})();
