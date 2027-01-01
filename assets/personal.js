/* Personal projects page. Coolors palette: teal (series-1) is the main mark,
   burnt sienna (series-2) is the highlight / second series, gray is context. */
const pct = d3.format(".0%"), num = d3.format(","), usd = v => "$" + d3.format(".3~s")(v).replace("G", "B");
const kv = (id, rows) => document.getElementById(id).innerHTML = rows.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
const legend = (id, items) => document.getElementById(id).innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("");
const setFoot = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };

/* generic horizontal bar chart: highlighted bars teal, the rest gray */
function hbars(sel, data, { fmt, ref, max, hi, tip, labelW = 110, note }) {
  const P = colors();
  const W = cw(560), H = 34 * data.length + 28, m = { t: 6, r: 70, b: 22, l: labelW };
  const svg = fresh(sel, W, H);
  const y = d3.scaleBand().domain(data.map(d => d.key)).range([m.t, H - m.b]).padding(.3);
  const x = d3.scaleLinear().domain([0, max ?? d3.max(data, d => d.val) * 1.1]).nice().range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(4)).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(x.ticks(4)).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(fmt);
  if (ref != null) svg.append("line").attr("x1", x(ref)).attr("x2", x(ref)).attr("y1", m.t - 2).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  const g = svg.append("g").selectAll("g").data(data).join("g");
  g.append("path").attr("d", d => hBarPath(x(0), y(d.key), x(d.val) - x(0), y.bandwidth())).attr("fill", d => hi(d) ? P.s1 : P.muted)
    .on("mouseenter", (e, d) => showTip(e, tip(d))).on("mousemove", moveTip).on("mouseleave", hideTip);
  g.append("text").attr("x", m.l - 8).attr("y", d => y(d.key) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.key);
  g.append("text").attr("class", "halo").attr("x", d => x(d.val) + 6).attr("y", d => y(d.key) + y.bandwidth() / 2 + 4).text(d => note ? note(d) : fmt(d.val));
}
function axisY(svg, y, m, W, ticks, fmt) {
  svg.append("g").attr("class", "grid").selectAll("line").data(ticks).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data(ticks).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(fmt);
}

/* ---------- CribGuessr ---------- */
function cribguessr(s, rounds) {
  const o = s.overall;
  kv("cg-kv", [[o.n_rounds, "houses priced"], [o.n_states, "states"], [Math.round(o.mean_points), "avg. points / 1,000"],
    [pct(o.within_25), "within ±25% of price"], [pct(o.within_10), "within ±10%"], [o.zero_point_rounds, "zero-point rounds"]]);
  document.getElementById("cg-kw").textContent = s.kruskal_region_p.toFixed(2);
  const lx = rounds.map(d => Math.log10(d.a)), ly = rounds.map(d => Math.log10(d.g)), mx = d3.mean(lx), my = d3.mean(ly);
  const slope = d3.sum(lx, (v, i) => (v - mx) * (ly[i] - my)) / d3.sum(lx, v => (v - mx) ** 2), icpt = my - slope * mx;
  const eps = d3.rollups(rounds, v => d3.mean(v, d => d.pts), d => d.ep).map(([ep, v]) => ({ ep, v })).sort((a, b) => a.ep - b.ep);
  eps.forEach((d, i) => { const w = eps.slice(Math.max(0, i - 4), i + 1); d.roll = d3.mean(w, q => q.v); });
  onTheme(() => {
    const P = colors();
    { // scatter
      const W = cw(560), H = 320, m = { t: 12, r: 14, b: 36, l: 54 }, svg = fresh("#cg-scatter", W, H);
      const ext = [d3.min(rounds, d => Math.min(d.a, d.g)) * .8, d3.max(rounds, d => Math.max(d.a, d.g)) * 1.2];
      const x = d3.scaleLog().domain(ext).range([m.l, W - m.r]), y = d3.scaleLog().domain(ext).range([H - m.b, m.t]);
      const ticks = [1e5, 3e5, 1e6, 3e6, 1e7].filter(t => t >= ext[0] && t <= ext[1]);
      axisY(svg, y, m, W, ticks, usd);
      svg.append("g").attr("class", "grid").selectAll("line").data(ticks).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
      svg.append("g").selectAll("text").data(ticks).join("text").attr("x", x).attr("y", H - 20).attr("text-anchor", "middle").text(usd);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("Listing price");
      svg.append("text").attr("transform", `translate(12,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("Guess");
      svg.append("line").attr("x1", x(ext[0])).attr("y1", y(ext[0])).attr("x2", x(ext[1])).attr("y2", y(ext[1])).attr("stroke", P.ink3).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("circle").data(rounds).join("circle").attr("cx", d => x(d.a)).attr("cy", d => y(d.g)).attr("r", 4.5)
        .attr("fill", P.s1).attr("fill-opacity", .6).attr("stroke", P.surface).attr("stroke-width", 1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.state}</b> · episode ${d.ep}<br>Listed ${usd(d.a)}, guessed ${usd(d.g)}<br>${d.pts} points`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      const f = v => 10 ** (icpt + slope * Math.log10(v));
      svg.append("line").attr("x1", x(ext[0])).attr("y1", y(f(ext[0]))).attr("x2", x(ext[1])).attr("y2", y(f(ext[1]))).attr("stroke", P.s2).attr("stroke-width", 2.5);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", x(ext[1]) - 4).attr("y", y(f(ext[1])) + 16).attr("text-anchor", "end").text(`fit: slope ${slope.toFixed(2)}`);
      svg.append("text").attr("class", "halo").attr("x", x(ext[1]) - 4).attr("y", y(ext[1]) + 14).attr("text-anchor", "end").text("perfect guess");
    }
    { // learning curve
      const W = cw(560), H = 320, m = { t: 14, r: 14, b: 30, l: 44 }, svg = fresh("#cg-learn", W, H);
      const x = d3.scaleLinear().domain(d3.extent(eps, d => d.ep)).range([m.l, W - m.r]), y = d3.scaleLinear().domain([300, 1000]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [400, 600, 800, 1000], num);
      svg.append("g").selectAll("text").data(x.ticks(mob(6, 4))).join("text").attr("x", x).attr("y", H - 12).attr("text-anchor", "middle").text(d => `Ep ${d}`);
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(o.mean_points)).attr("y2", y(o.mean_points)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", W - m.r).attr("y", mob(y(o.mean_points) - 6, y(330))).attr("text-anchor", "end").text(`${mob("", "dashed line: ")}overall avg ${Math.round(o.mean_points)}`);
      svg.append("g").selectAll("circle").data(eps).join("circle").attr("cx", d => x(d.ep)).attr("cy", d => y(Math.max(300, d.v))).attr("r", 4).attr("fill", P.muted)
        .on("mouseenter", (e, d) => showTip(e, `<b>Episode ${d.ep}</b><br>${Math.round(d.v)} avg points<br>5-episode average: ${Math.round(d.roll)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("path").attr("d", d3.line().x(d => x(d.ep)).y(d => y(d.roll)).curve(d3.curveMonotoneX)(eps)).attr("fill", "none").attr("stroke", P.s1).attr("stroke-width", 2.5);
      const first = d3.mean(eps.slice(0, 8), d => d.v), last = d3.mean(eps.slice(-8), d => d.v);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", m.l + 4).attr("y", m.t + 10).text(`First 8 episodes: ${Math.round(first)} · last 8: ${Math.round(last)}`);
    }
    { // tiers
      const data = s.tiers, W = cw(520), H = 260, m = { t: 16, r: 8, b: 36, l: 40 }, svg = fresh("#cg-tiers", W, H);
      const x = d3.scaleBand().domain(data.map(d => d.tier)).range([m.l, W - m.r]).padding(.28), y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
      svg.append("g").selectAll("path").data(data).join("path").attr("d", d => barPath(x(d.tier), y(d.share_over), x.bandwidth(), y(0) - y(d.share_over))).attr("fill", d => d.share_over >= .5 ? P.s2 : P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.tier}</b><br>${pct(d.share_over)} of ${d.n} guesses were too high<br>Typical guess: ${pct(d.geo_mean_ratio)} of listing price`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("text").attr("x", W - m.r).attr("y", y(.5) - mob(6, 24)).attr("text-anchor", "end").attr("class", "lbl-strong halo").text("50%: no bias");
      svg.append("g").selectAll("text").data(data).join("text").attr("x", d => x(d.tier) + x.bandwidth() / 2).attr("y", H - m.b + 18).attr("text-anchor", "middle").text(d => mob(d.tier, d.tier.split("–")[0]))
        .filter(d => phone() && d.tier.includes("–")).append("tspan").attr("x", d => x(d.tier) + x.bandwidth() / 2).attr("dy", 14).text(d => "–" + d.tier.split("–")[1]);
      svg.append("g").selectAll("text").data(data).join("text").attr("x", d => x(d.tier) + x.bandwidth() / 2).attr("y", d => y(d.share_over) - 6).attr("text-anchor", "middle").attr("class", "lbl-strong halo").text(d => pct(d.share_over));
    }
    { // regions
      const R = s.regions, W = cw(560), H = 240, m = { t: 10, r: 40, b: 24, l: 90 }, svg = fresh("#cg-region", W, H);
      const y = d3.scaleBand().domain(R.map(d => d.region)).range([m.t, H - m.b]).padding(.35), x = d3.scaleLinear().domain([0, 1000]).range([m.l, W - m.r]);
      svg.append("g").attr("class", "grid").selectAll("line").data([250, 500, 750, 1000]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
      svg.append("g").selectAll("text").data(mob([0, 250, 500, 750, 1000], [0, 500, 1000])).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(num);
      const g = svg.append("g").selectAll("g").data(R).join("g");
      g.append("path").attr("d", d => hBarPath(x(0), y(d.region), x(d.mean_points) - x(0), y.bandwidth())).attr("fill", P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.region}</b><br>${Math.round(d.mean_points)} avg points (n=${d.n} houses, ${d.states} states)<br>Median listing: $${num(Math.round(d.median_actual))}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      g.append("line").attr("x1", d => x(d.mean_points - d.se_points)).attr("x2", d => x(d.mean_points + d.se_points)).attr("y1", d => y(d.region) + y.bandwidth() / 2).attr("y2", d => y(d.region) + y.bandwidth() / 2).attr("stroke", P.ink).attr("stroke-width", 2);
      g.append("text").attr("x", m.l - 8).attr("y", d => y(d.region) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.region);
      g.append("text").attr("x", d => x(d.mean_points + d.se_points) + 6).attr("y", d => y(d.region) + y.bandwidth() / 2 + 4).text(d => Math.round(d.mean_points));
    }
  });
}

/* ---------- Fantasy football ---------- */
function fantasy(F) {
  const M = F.matt;
  kv("ff-kv", [[`${M.w}–${M.l}`, "my regular-season record since 2015"], [pct(M.pct), "win rate, best in the league since 2015"], [M.titles + M.pre2015Titles, "league titles (2025 and one pre-2015)"],
    [M.finals, "championship-game trips"], [`${M.playoffs} of ${M.seasons15}`, "seasons making the playoffs"]]);
  const bySlot = d3.rollups(F.slots, v => ({ n: v.length, p: d3.mean(v, d => (d.final - 1) / (d.size - 1)) }), d => d.pick).map(([k, v]) => ({ k, ...v })).sort((a, b) => a.k - b.k);
  const top3 = d3.mean(F.slots.filter(d => d.pick <= 3), d => (d.final - 1) / (d.size - 1)), rest = d3.mean(F.slots.filter(d => d.pick > 3), d => (d.final - 1) / (d.size - 1));
  setFoot("ff-draft-foot", `Picks 1–3 finished at ${pct(top3)} on average vs. ${pct(rest)} for everyone else: a small edge, with lots of noise (n≈${Math.round(F.slots.length / 12)} seasons per slot).`);
  onTheme(() => {
    const P = colors();
    { // finish by season
      const S = F.seasons.concat([{ y: 2026, final: null, rank: F.s2026.rank, size: 12, w: F.s2026.w, l: F.s2026.l, live: true }]);
      const W = cw(560), H = 280, m = { t: 22, r: 16, b: 28, l: 40 }, svg = fresh("#ff-finish", W, H);
      const x = d3.scalePoint().domain(S.map(d => d.y)).range([m.l + 10, W - m.r - 10]), y = d3.scaleLinear().domain([1, 12]).range([m.t, H - m.b]);
      axisY(svg, y, m, W, [1, 3, 6, 9, 12], d => d === 1 ? "1st" : d === 3 ? "3rd" : d + "th");
      svg.append("g").selectAll("text").data(S).join("text").attr("x", d => x(d.y)).attr("y", H - 8).attr("text-anchor", "middle").text(d => "'" + String(d.y).slice(2));
      svg.append("rect").attr("x", m.l).attr("width", W - m.l - m.r).attr("y", y(1) - 4).attr("height", y(6) - y(1) + 8).attr("fill", P.s1).attr("opacity", .08);
      svg.append("text").attr("class", "halo").attr("x", W - m.r - 4).attr("y", y(6) + 16).attr("text-anchor", "end").text("playoff line (top 6)");
      const done = S.filter(d => !d.live);
      svg.append("path").attr("d", d3.line().x(d => x(d.y)).y(d => y(d.final))(done)).attr("fill", "none").attr("stroke", P.s1).attr("stroke-width", 2);
      const live = S.find(d => d.live);
      svg.append("line").attr("x1", x(2025)).attr("y1", y(1)).attr("x2", x(2026)).attr("y2", y(live.rank)).attr("stroke", P.s1).attr("stroke-width", 2).attr("stroke-dasharray", "4 4");
      svg.append("g").selectAll("circle").data(S).join("circle").attr("cx", d => x(d.y)).attr("cy", d => y(d.live ? d.rank : d.final)).attr("r", d => d.champ ? 0 : 6)
        .attr("fill", d => d.live ? P.surface : P.s1).attr("stroke", d => d.live ? P.s1 : P.surface).attr("stroke-width", 2)
        .on("mouseenter", (e, d) => showTip(e, d.live ? `<b>2026 · ${F.s2026.team} (in progress)</b><br>${d.w}–${d.l}, #${d.rank} in the standings` : `<b>${d.y} · ${d.team}</b><br>Finished ${d.final} of ${d.size} · ${d.w}–${d.l}<br>${d.pfRank === 1 ? "Most points in the league" : `#${d.pfRank} in points scored`}<br>Champion: ${d.champion}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      const ch = S.filter(d => d.champ);
      svg.append("g").selectAll("path.star").data(ch).join("path").attr("class", "star").attr("d", d3.symbol(d3.symbolStar, 260)).attr("transform", d => `translate(${x(d.y)},${y(1)})`).attr("fill", P.s2).attr("stroke", P.surface).attr("stroke-width", 1.5)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.y}: Champion</b><br>${d.w}–${d.l} regular season`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", x(2025)).attr("y", y(1) - 12).attr("text-anchor", "middle").text("Champion");
      svg.append("text").attr("class", "halo").attr("x", x(2026)).attr("y", y(live.rank) + 22).attr("text-anchor", "middle").text("now");
    }
    { // luck
      legend("ff-luck-lg", [[P.s2, "My seasons"], [P.muted, "Everyone else"]]);
      const W = cw(560), H = 280, m = { t: 10, r: 14, b: 36, l: 44 }, svg = fresh("#ff-luck", W, H);
      const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
      svg.append("g").selectAll("text").data([0, .25, .5, .75, 1]).join("text").attr("x", x).attr("y", H - 20).attr("text-anchor", "middle").text(pct);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("All-play win % (scoring strength)");
      svg.append("text").attr("transform", `translate(12,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("Actual win %");
      svg.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(1)).attr("y2", y(1)).attr("stroke", P.ink3).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      const D = F.luck.slice().sort((a, b) => a.me - b.me);
      svg.append("g").selectAll("circle").data(D).join("circle").attr("cx", d => x(d.ap)).attr("cy", d => y(d.wp)).attr("r", d => d.me ? 7 : 5)
        .attr("fill", d => d.me ? P.s2 : P.muted).attr("fill-opacity", d => d.me ? 1 : .7).attr("stroke", P.surface).attr("stroke-width", 1.5)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.name}, ${d.y}${d.y === 2026 ? " (so far)" : ""}</b><br>Record ${d.w}–${d.l} · all-play ${pct(d.ap)}<br>${d.luck >= 0 ? "+" : ""}${d.luck.toFixed(1)} wins vs. expected`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("text").attr("class", "halo").attr("x", x(.98)).attr("y", y(.98) + 16).attr("text-anchor", "end").text("luck-neutral");
    }
    { // careers
      legend("ff-career-lg", [[P.s2, "Me"], [P.s1, "Other managers"]]);
      const C = F.careers, W = cw(560), H = 280, m = { t: 14, r: 16, b: 36, l: 46 }, svg = fresh("#ff-career", W, H);
      const x = d3.scaleLinear().domain(d3.extent(C, d => d.ppg)).nice().range([m.l, W - m.r]), y = d3.scaleLinear().domain(d3.extent(C, d => d.pct)).nice().range([H - m.b, m.t]);
      const r = d3.scaleSqrt().domain([0, d3.max(C, d => d.titles)]).range([6, 16]);
      axisY(svg, y, m, W, y.ticks(5), pct);
      svg.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("x", x).attr("y", H - 20).attr("text-anchor", "middle").text(d => d);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("Points per game");
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("circle").data(C.slice().sort((a, b) => a.me - b.me)).join("circle").attr("cx", d => x(d.ppg)).attr("cy", d => y(d.pct)).attr("r", d => r(d.titles))
        .attr("fill", d => d.me ? P.s2 : P.s1).attr("fill-opacity", d => d.me ? 1 : .55).attr("stroke", P.surface).attr("stroke-width", 2)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.name}</b><br>${pct(d.pct)} wins · ${d.ppg} pts/game<br>${d.n} seasons since 2015 · ${d.playoffs} playoff trips<br>${d.titles} title${d.titles === 1 ? "" : "s"} all-time (½ = shared)`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("g").selectAll("text").data(C).join("text").attr("class", d => d.me ? "lbl-strong halo" : "halo").style("font-size", "11px").style("pointer-events", "none")
        .attr("x", d => x(d.ppg) > W - 60 ? x(d.ppg) : x(d.ppg) + (x(d.ppg) > W - 110 ? -r(d.titles) - 4 : r(d.titles) + 4))
        .attr("y", d => x(d.ppg) > W - 60 ? y(d.pct) + r(d.titles) + 13 : y(d.pct) + 4).attr("text-anchor", d => x(d.ppg) > W - 60 ? "middle" : x(d.ppg) > W - 110 ? "end" : "start").text(d => d.me ? "Matt (me)" : d.name);
    }
    { // draft slot
      const W = cw(560), H = 280, m = { t: 14, r: 10, b: 36, l: 44 }, svg = fresh("#ff-draft", W, H);
      const x = d3.scaleBand().domain(bySlot.map(d => d.k)).range([m.l, W - m.r]).padding(.25), y = d3.scaleLinear().domain([0, 1]).range([m.t, H - m.b]);
      axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
      svg.append("g").selectAll("text").data(bySlot).join("text").attr("x", d => x(d.k) + x.bandwidth() / 2).attr("y", H - 20).attr("text-anchor", "middle").text(d => d.k);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("First-round pick");
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("circle").data(bySlot).join("circle").attr("cx", d => x(d.k) + x.bandwidth() / 2).attr("cy", d => y(d.p)).attr("r", 7).attr("fill", d => d.k <= 3 ? P.s2 : P.s1).attr("stroke", P.surface).attr("stroke-width", 2)
        .on("mouseenter", (e, d) => showTip(e, `<b>Pick ${d.k}</b><br>Average finish: ${pct(d.p)} down the standings<br>${d.n} seasons, e.g. ${F.slots.filter(q => q.pick === d.k).slice(-3).map(q => `${q.y} ${q.name} (${q.player}, finished ${q.final})`).join('<br>')}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("g").selectAll("line.s").data(bySlot).join("line").attr("class", "s").attr("x1", d => x(d.k) + x.bandwidth() / 2).attr("x2", d => x(d.k) + x.bandwidth() / 2).attr("y1", y(.5)).attr("y2", d => y(d.p) + (d.p > .5 ? -7 : 7)).attr("stroke", P.muted).attr("stroke-width", 2);
      svg.append("text").attr("class", "halo").attr("x", W - m.r).attr("y", mob(y(.5) - 6, y(.96))).attr("text-anchor", "end").text(mob("", "dashed line: ") + "middle of the pack");
      svg.append("text").attr("class", "halo").attr("x", m.l + 4).attr("y", y(0) + 12).text("↑ better finish");
    }
  });
}

fantasy(DATA.wmffb); cribguessr(DATA.cribguessr_stats, DATA.cribguessr_rounds);
