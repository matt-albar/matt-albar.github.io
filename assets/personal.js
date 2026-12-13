/* Personal projects page. Coolors palette: teal (series-1) is the main mark,
   burnt sienna (series-2) is the highlight / second series, gray is context. */
const pct = d3.format(".0%"), num = d3.format(","), usd = v => "$" + d3.format(".3~s")(v).replace("G", "B");
const kv = (id, rows) => document.getElementById(id).innerHTML = rows.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join("");
const legend = (id, items) => document.getElementById(id).innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join("");
const setFoot = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };

/* generic horizontal bar chart: highlighted bars teal, the rest gray */
function hbars(sel, data, { fmt, ref, max, hi, tip, labelW = 110, note }) {
  const P = colors();
  const W = 560, H = 34 * data.length + 28, m = { t: 6, r: 70, b: 22, l: labelW };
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
      const W = 560, H = 320, m = { t: 12, r: 14, b: 36, l: 54 }, svg = fresh("#cg-scatter", W, H);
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
      const W = 560, H = 320, m = { t: 14, r: 14, b: 30, l: 44 }, svg = fresh("#cg-learn", W, H);
      const x = d3.scaleLinear().domain(d3.extent(eps, d => d.ep)).range([m.l, W - m.r]), y = d3.scaleLinear().domain([300, 1000]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [400, 600, 800, 1000], num);
      svg.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("x", x).attr("y", H - 12).attr("text-anchor", "middle").text(d => `Ep ${d}`);
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(o.mean_points)).attr("y2", y(o.mean_points)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", W - m.r).attr("y", y(o.mean_points) - 6).attr("text-anchor", "end").text(`overall avg ${Math.round(o.mean_points)}`);
      svg.append("g").selectAll("circle").data(eps).join("circle").attr("cx", d => x(d.ep)).attr("cy", d => y(Math.max(300, d.v))).attr("r", 4).attr("fill", P.muted)
        .on("mouseenter", (e, d) => showTip(e, `<b>Episode ${d.ep}</b><br>${Math.round(d.v)} avg points<br>5-episode average: ${Math.round(d.roll)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("path").attr("d", d3.line().x(d => x(d.ep)).y(d => y(d.roll)).curve(d3.curveMonotoneX)(eps)).attr("fill", "none").attr("stroke", P.s1).attr("stroke-width", 2.5);
      const first = d3.mean(eps.slice(0, 8), d => d.v), last = d3.mean(eps.slice(-8), d => d.v);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", m.l + 4).attr("y", m.t + 10).text(`First 8 episodes: ${Math.round(first)} · last 8: ${Math.round(last)}`);
    }
    { // tiers
      const data = s.tiers, W = 520, H = 260, m = { t: 16, r: 8, b: 36, l: 40 }, svg = fresh("#cg-tiers", W, H);
      const x = d3.scaleBand().domain(data.map(d => d.tier)).range([m.l, W - m.r]).padding(.28), y = d3.scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
      svg.append("g").selectAll("path").data(data).join("path").attr("d", d => barPath(x(d.tier), y(d.share_over), x.bandwidth(), y(0) - y(d.share_over))).attr("fill", d => d.share_over >= .5 ? P.s2 : P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.tier}</b><br>${pct(d.share_over)} of ${d.n} guesses were too high<br>Typical guess: ${pct(d.geo_mean_ratio)} of listing price`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("text").attr("x", W - m.r).attr("y", y(.5) - 6).attr("text-anchor", "end").attr("class", "lbl-strong halo").text("50%: no bias");
      svg.append("g").selectAll("text").data(data).join("text").attr("x", d => x(d.tier) + x.bandwidth() / 2).attr("y", H - m.b + 18).attr("text-anchor", "middle").text(d => d.tier);
      svg.append("g").selectAll("text").data(data).join("text").attr("x", d => x(d.tier) + x.bandwidth() / 2).attr("y", d => y(d.share_over) - 6).attr("text-anchor", "middle").attr("class", "lbl-strong halo").text(d => pct(d.share_over));
    }
    { // regions
      const R = s.regions, W = 560, H = 240, m = { t: 10, r: 40, b: 24, l: 90 }, svg = fresh("#cg-region", W, H);
      const y = d3.scaleBand().domain(R.map(d => d.region)).range([m.t, H - m.b]).padding(.35), x = d3.scaleLinear().domain([0, 1000]).range([m.l, W - m.r]);
      svg.append("g").attr("class", "grid").selectAll("line").data([250, 500, 750, 1000]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
      svg.append("g").selectAll("text").data([0, 250, 500, 750, 1000]).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(num);
      const g = svg.append("g").selectAll("g").data(R).join("g");
      g.append("path").attr("d", d => hBarPath(x(0), y(d.region), x(d.mean_points) - x(0), y.bandwidth())).attr("fill", P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.region}</b><br>${Math.round(d.mean_points)} avg points (n=${d.n} houses, ${d.states} states)<br>Median listing: $${num(Math.round(d.median_actual))}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      g.append("line").attr("x1", d => x(d.mean_points - d.se_points)).attr("x2", d => x(d.mean_points + d.se_points)).attr("y1", d => y(d.region) + y.bandwidth() / 2).attr("y2", d => y(d.region) + y.bandwidth() / 2).attr("stroke", P.ink).attr("stroke-width", 2);
      g.append("text").attr("x", m.l - 8).attr("y", d => y(d.region) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.region);
      g.append("text").attr("x", d => x(d.mean_points + d.se_points) + 6).attr("y", d => y(d.region) + y.bandwidth() / 2 + 4).text(d => Math.round(d.mean_points));
    }
  });
}

/* ---------- Valorant ---------- */
function valorant(M) {
  const dec = M.filter(m => m.result !== "Draw"), wr = v => v.filter(m => m.result === "Win").length / v.length;
  const kd = d3.sum(M, m => m.k) / d3.sum(M, m => m.d);
  kv("val-kv", [[M.length, "matches logged"], [pct(wr(dec)), "win rate (excl. draws)"], [kd.toFixed(2), "overall K/D"],
    [Math.round(d3.mean(M, m => m.acs)), "avg. combat score"], [d3.mode(M, m => m.agent), "most-played agent"]]);
  const block = h => h >= 5 && h < 17 ? "Daytime (5am–5pm)" : h >= 17 && h < 21 ? "Evening (5–9pm)" : h >= 21 ? "Night (9pm–12am)" : "Late night (12–5am)";
  const roll = (key, n = 0) => d3.rollups(dec, v => ({ n: v.length, val: wr(v), kd: d3.sum(v, m => m.k) / d3.sum(v, m => m.d) }), key)
    .map(([k, v]) => ({ key: k, ...v })).filter(d => d.n >= n).sort((a, b) => b.val - a.val);
  const views = {
    map: { data: roll(m => m.map), foot: "Dashed line: 50%. Number in parentheses = matches." },
    role: { data: roll(m => m.role), foot: "Controllers (smokes) are my most-played role: 98 of 260 matches." },
    party: { data: roll(m => m.party), foot: "Almost no difference: queueing with a friend didn't change my win rate. Teammates aren't named here." },
    time: { data: roll(m => block(m.hour), 5), foot: "Match start time, local. Blocks with fewer than 5 matches are left out." },
    agent: { data: d3.rollups(M, v => ({ n: v.length, val: d3.median(v, m => m.kd) }), m => m.agent).map(([k, v]) => ({ key: k, ...v })).filter(d => d.n >= 8).sort((a, b) => b.val - a.val), foot: "Dashed line: 1.0 K/D (as many kills as deaths)." }
  };
  const draw = () => {
    const k = document.getElementById("val-metric").value, v = views[k], isKd = k === "agent";
    const fmt = isKd ? d3.format(".2f") : pct, ref = isKd ? 1 : .5;
    hbars("#val-chart", v.data, { fmt, ref, max: isKd ? undefined : .8, labelW: 150, hi: d => d.val >= ref, note: d => `${fmt(d.val)}  (${d.n})`,
      tip: d => `<b>${d.key}</b><br>${isKd ? "Median K/D" : "Win rate"}: ${fmt(d.val)}<br>${d.n} matches${d.kd && !isKd ? `<br>K/D: ${d.kd.toFixed(2)}` : ""}` });
    setFoot("val-foot", v.foot);
  };
  document.getElementById("val-metric").addEventListener("change", draw);
  onTheme(draw);
  const N = 20, pts = dec.map((m, i) => i >= N - 1 ? { i: i + 1, date: m.date, v: wr(dec.slice(i - N + 1, i + 1)) } : null).filter(Boolean);
  onTheme(() => {
    const P = colors();
    { // form
      const W = 560, H = 260, m = { t: 12, r: 16, b: 26, l: 40 }, svg = fresh("#val-form", W, H);
      const x = d3.scaleLinear().domain([1, dec.length]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([.2, .8]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, [.3, .4, .5, .6, .7], pct);
      svg.append("g").selectAll("text").data([50, 100, 150, 200, 250].filter(t => t <= dec.length)).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(d => `#${d}`);
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("path").attr("d", d3.line().x(d => x(d.i)).y(d => y(d.v))(pts)).attr("fill", "none").attr("stroke", P.s1).attr("stroke-width", 2);
      const cross = svg.append("line").attr("y1", m.t).attr("y2", H - m.b).attr("stroke", P.ink3).style("opacity", 0);
      const dot = svg.append("circle").attr("r", 5).attr("fill", P.s1).attr("stroke", P.surface).attr("stroke-width", 2).style("opacity", 0);
      svg.append("rect").attr("x", m.l).attr("y", m.t).attr("width", W - m.l - m.r).attr("height", H - m.t - m.b).attr("fill", "transparent")
        .on("mousemove", e => {
          const [mx] = d3.pointer(e), i = Math.round(x.invert(mx)), d = pts.reduce((a, b) => Math.abs(b.i - i) < Math.abs(a.i - i) ? b : a);
          cross.attr("x1", x(d.i)).attr("x2", x(d.i)).style("opacity", 1); dot.attr("cx", x(d.i)).attr("cy", y(d.v)).style("opacity", 1);
          showTip(e, `<b>Match #${d.i}</b> · ${d3.timeFormat("%b %d, %Y")(new Date(d.date + "T12:00"))}<br>Last 20 matches: ${pct(d.v)} wins`);
        }).on("mouseleave", () => { cross.style("opacity", 0); dot.style("opacity", 0); hideTip(); });
    }
    { // kills vs deaths
      legend("val-scatter-lg", [[P.s1, "Win"], [P.s2, "Loss"], [P.muted, "Draw"]]);
      const W = 560, H = 300, m = { t: 10, r: 14, b: 34, l: 40 }, svg = fresh("#val-scatter", W, H), jit = d3.randomLcg(3);
      const mx = d3.max(M, d => Math.max(d.k, d.d)) + 2, x = d3.scaleLinear().domain([0, mx]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([0, mx]).range([H - m.b, m.t]);
      axisY(svg, y, m, W, y.ticks(5), d => d);
      svg.append("g").selectAll("text").data(x.ticks(6)).join("text").attr("x", x).attr("y", H - 18).attr("text-anchor", "middle").text(d => d);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("Kills");
      svg.append("text").attr("transform", `translate(10,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("Deaths");
      svg.append("line").attr("x1", x(0)).attr("y1", y(0)).attr("x2", x(mx)).attr("y2", y(mx)).attr("stroke", P.ink3).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("circle").data(M).join("circle").attr("cx", d => x(d.k + (jit() - .5) * .6)).attr("cy", d => y(d.d + (jit() - .5) * .6)).attr("r", 4.5)
        .attr("fill", d => d.result === "Win" ? P.s1 : d.result === "Loss" ? P.s2 : P.muted).attr("fill-opacity", .75).attr("stroke", P.surface).attr("stroke-width", 1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.result}</b> ${d.us}–${d.them} on ${d.map}<br>${d.agent}: ${d.k}/${d.d}/${d.a} · ACS ${d.acs}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("text").attr("class", "halo").attr("x", x(mx) - 4).attr("y", y(mx) + 14).attr("text-anchor", "end").text("K/D = 1");
    }
    { // margins
      const marg = M.map(d => d.us - d.them), bins = d3.range(-13, 14).map(v => ({ v, n: marg.filter(q => q === v).length }));
      const W = 560, H = 300, m = { t: 16, r: 10, b: 34, l: 36 }, svg = fresh("#val-margin", W, H);
      const x = d3.scaleBand().domain(bins.map(b => b.v)).range([m.l, W - m.r]).padding(.15), y = d3.scaleLinear().domain([0, d3.max(bins, b => b.n)]).nice().range([H - m.b, m.t]);
      axisY(svg, y, m, W, y.ticks(4), d => d);
      svg.append("g").selectAll("text").data([-12, -8, -4, 0, 4, 8, 12]).join("text").attr("x", d => x(d) + x.bandwidth() / 2).attr("y", H - 18).attr("text-anchor", "middle").text(d => d > 0 ? `+${d}` : d);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("Round margin");
      svg.append("g").selectAll("path").data(bins).join("path").attr("d", b => barPath(x(b.v), y(b.n), x.bandwidth(), y(0) - y(b.n), 2)).attr("fill", b => b.v > 0 ? P.s1 : b.v < 0 ? P.s2 : P.muted)
        .on("mouseenter", (e, b) => showTip(e, `<b>${b.v > 0 ? "Won" : b.v < 0 ? "Lost" : "Drew"} by ${Math.abs(b.v)}</b><br>${b.n} matches`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      const close = marg.filter(v => Math.abs(v) <= 3).length / marg.length;
      svg.append("text").attr("class", "lbl-strong halo").attr("x", m.l + 4).attr("y", m.t + 6).text(`${pct(close)} decided by 3 rounds or fewer`);
    }
  });
}

/* ---------- Watch log ---------- */
function watch(W0) {
  const rated = W0.filter(d => d.rating > 0), hours = d3.sum(W0, d => d.hours);
  kv("w-kv", [[num(W0.length), "movies & TV seasons"], [num(Math.round(hours)), "hours watched"],
    [d3.mean(rated, d => d.rating).toFixed(2) + "★", "average rating"], [rated.filter(d => d.rating === 5).length, "perfect 5★ scores"]]);
  const byGenre = d3.rollups(W0, v => ({ n: v.length, rating: d3.mean(v.filter(d => d.rating > 0), d => d.rating), hours: d3.sum(v, d => d.hours),
      best: v.slice().sort((a, b) => b.rating - a.rating)[0].name }), d => d.genre).map(([k, v]) => ({ key: k, ...v })).filter(d => d.n >= 5);
  const overall = d3.mean(rated, d => d.rating);
  const drawG = () => {
    const k = document.getElementById("w-metric").value;
    const data = byGenre.map(d => ({ ...d, val: k === "rating" ? d.rating : k === "hours" ? d.hours : d.n })).sort((a, b) => b.val - a.val);
    const fmt = k === "rating" ? d3.format(".2f") : num, top = data.slice(0, 3).map(d => d.key);
    hbars("#w-genre", data, { fmt, ref: k === "rating" ? overall : null, max: k === "rating" ? 5 : undefined,
      hi: d => k === "rating" ? d.val >= overall : top.includes(d.key), note: d => k === "rating" ? `${fmt(d.val)}★` : fmt(d.val),
      tip: d => `<b>${d.key}</b><br>${d.n} titles · ${num(Math.round(d.hours))} hours<br>Avg rating ${d.rating.toFixed(2)}★<br>Top pick: ${d.best}` });
  };
  document.getElementById("w-metric").addEventListener("change", drawG);
  onTheme(drawG);
  const months = d3.rollups(W0, v => ({ h: d3.sum(v, d => d.hours), tv: d3.sum(v.filter(d => d.media === "TV"), d => d.hours), n: v.length,
      top: v.slice().sort((a, b) => b.rating - a.rating || b.hours - a.hours)[0].name }), d => d.month).map(([k, v]) => ({ key: k, ...v })).sort((a, b) => d3.ascending(a.key, b.key));
  const peak = months.reduce((a, b) => b.h > a.h ? b : a), fm = k => d3.timeFormat("%b %Y")(new Date(k + "-15"));
  setFoot("w-foot", `Peak month: ${fm(peak.key)} with ${Math.round(peak.h)} hours. December 2026 is partial.`);
  const halves = d3.range(1, 5.5, .5);
  const dist = halves.map(r => ({ r, tv: rated.filter(d => d.media === "TV" && d.rating === r).length, mv: rated.filter(d => d.media === "Movie" && d.rating === r).length }));
  const decades = d3.rollups(rated.filter(d => d.year > 1900), v => ({ n: v.length, avg: d3.mean(v, d => d.rating), best: v.slice().sort((a, b) => b.rating - a.rating)[0].name }), d => Math.floor(d.year / 10) * 10)
    .map(([k, v]) => ({ k, ...v })).sort((a, b) => a.k - b.k);
  onTheme(() => {
    const P = colors();
    { // monthly hours
      const W = 560, H = 260, m = { t: 12, r: 8, b: 26, l: 36 }, svg = fresh("#w-month", W, H);
      const x = d3.scaleBand().domain(months.map(d => d.key)).range([m.l, W - m.r]).padding(.18), y = d3.scaleLinear().domain([0, d3.max(months, d => d.h)]).nice().range([H - m.b, m.t]);
      axisY(svg, y, m, W, y.ticks(4), d => d);
      svg.append("g").selectAll("text").data(months.filter(d => d.key.endsWith("-01"))).join("text").attr("x", d => x(d.key)).attr("y", H - 6).text(d => d.key.slice(0, 4));
      svg.append("g").selectAll("path").data(months).join("path").attr("d", d => barPath(x(d.key), y(d.h), x.bandwidth(), y(0) - y(d.h), 2)).attr("fill", d => d === peak ? P.s2 : P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${fm(d.key)}</b><br>${Math.round(d.h)} hours (${Math.round(d.tv)} TV, ${Math.round(d.h - d.tv)} movies)<br>${d.n} titles · best: ${d.top}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("text").attr("class", "lbl-strong halo").attr("x", x(peak.key) + x.bandwidth() / 2).attr("y", y(peak.h) - 6).attr("text-anchor", "middle").text(fm(peak.key));
    }
    { // rating distribution
      legend("w-dist-lg", [[P.s1, "TV seasons"], [P.s2, "Movies"]]);
      const W = 560, H = 260, m = { t: 12, r: 8, b: 30, l: 36 }, svg = fresh("#w-dist", W, H);
      const x = d3.scaleBand().domain(halves).range([m.l, W - m.r]).padding(.2), xi = d3.scaleBand().domain(["tv", "mv"]).range([0, x.bandwidth()]).padding(.1);
      const y = d3.scaleLinear().domain([0, d3.max(dist, d => Math.max(d.tv, d.mv))]).nice().range([H - m.b, m.t]);
      axisY(svg, y, m, W, y.ticks(4), d => d);
      svg.append("g").selectAll("text").data(halves).join("text").attr("x", d => x(d) + x.bandwidth() / 2).attr("y", H - 10).attr("text-anchor", "middle").text(d => d + "★");
      const g = svg.append("g").selectAll("g").data(dist).join("g").attr("transform", d => `translate(${x(d.r)},0)`);
      [["tv", P.s1, "TV seasons"], ["mv", P.s2, "Movies"]].forEach(([k, c, t]) => g.append("path").attr("d", d => barPath(xi(k), y(d[k]), xi.bandwidth(), y(0) - y(d[k]), 3)).attr("fill", c)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.r}★</b><br>${t}: ${d[k]}`)).on("mousemove", moveTip).on("mouseleave", hideTip));
    }
    { // decades
      const W = 560, H = 260, m = { t: 14, r: 14, b: 30, l: 36 }, svg = fresh("#w-decade", W, H);
      const x = d3.scaleBand().domain(decades.map(d => d.k)).range([m.l, W - m.r]).padding(.3), y = d3.scaleLinear().domain([2.5, 5]).range([H - m.b, m.t]);
      const r = d3.scaleSqrt().domain([0, d3.max(decades, d => d.n)]).range([4, 18]);
      axisY(svg, y, m, W, [3, 3.5, 4, 4.5, 5], d => d + "★");
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(overall)).attr("y2", y(overall)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("text").data(decades).join("text").attr("x", d => x(d.k) + x.bandwidth() / 2).attr("y", H - 10).attr("text-anchor", "middle").text(d => `${d.k}s`);
      svg.append("g").selectAll("circle").data(decades).join("circle").attr("cx", d => x(d.k) + x.bandwidth() / 2).attr("cy", d => y(d.avg)).attr("r", d => r(d.n))
        .attr("fill", d => d.avg >= overall ? P.s1 : P.muted).attr("fill-opacity", .85).attr("stroke", P.surface).attr("stroke-width", 2)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.k}s releases</b><br>${d.n} titles · avg ${d.avg.toFixed(2)}★<br>Top pick: ${d.best}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("text").attr("class", "halo").attr("x", W - m.r).attr("y", y(overall) - 6).attr("text-anchor", "end").text(`my average ${overall.toFixed(2)}★`);
    }
  });
}

/* ---------- Basketball ---------- */
function basketball(bb) {
  const cats = ["3PT", "AST", "STL"].map(k => ({ k, ...bb.categories[k] }));
  kv("bb-kv", cats.map(c => [`#${c.chris_rank}`, `of ${c.n} statewide leaders in ${c.label.toLowerCase()}`]));
  const stats = cats.map(c => { const ch = c.values.find(d => d.chris), tot = c.values.map(d => d.total);
    return { label: c.label, pctl: tot.filter(t => t < ch.total).length / tot.length, avg: ch.avg, med: d3.median(c.values, d => d.avg), rank: c.chris_rank, n: c.n }; });
  onTheme(() => {
    const P = colors();
    { // strip plot
      const W = 560, rowH = 70, H = rowH * cats.length + 10, m = { l: 110, r: 20 }, svg = fresh("#bb-chart", W, H);
      cats.forEach((c, i) => {
        const g = svg.append("g").attr("transform", `translate(0,${i * rowH + 10})`);
        const x = d3.scaleLinear().domain([0, d3.max(c.values, d => d.total)]).nice().range([m.l, W - m.r]);
        g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", 24).attr("y2", 24).attr("stroke", P.grid);
        g.append("text").attr("x", m.l - 10).attr("y", 28).attr("text-anchor", "end").attr("class", "lbl-strong").text(c.label);
        g.selectAll("text.tick").data(x.ticks(5)).join("text").attr("class", "tick").attr("x", x).attr("y", 54).attr("text-anchor", "middle").text(d => d);
        const jitter = d3.randomLcg(i + 1), others = c.values.filter(d => !d.chris), chris = c.values.find(d => d.chris);
        g.selectAll("circle.o").data(others).join("circle").attr("class", "o").attr("cx", d => x(d.total)).attr("cy", () => 24 + (jitter() - .5) * 22).attr("r", 4)
          .attr("fill", P.s1).attr("fill-opacity", .35).attr("stroke", P.surface).attr("stroke-width", 1)
          .on("mouseenter", (e, d) => showTip(e, `A top-100 player<br>${d.total} ${c.label.toLowerCase()} (${d.avg}/game)`)).on("mousemove", moveTip).on("mouseleave", hideTip);
        g.append("circle").attr("cx", x(chris.total)).attr("cy", 24).attr("r", 7).attr("fill", P.s2).attr("stroke", P.surface).attr("stroke-width", 2)
          .on("mouseenter", e => showTip(e, `<b>Chris Albar</b> · West Milford<br>${chris.total} ${c.label.toLowerCase()} (${chris.avg}/game)<br>#${c.chris_rank} of ${c.n} statewide leaders`)).on("mousemove", moveTip).on("mouseleave", hideTip);
        g.append("text").attr("x", x(chris.total)).attr("y", 8).attr("text-anchor", "middle").attr("class", "lbl-strong").text("Chris");
      });
    }
    hbars("#bb-pct", stats.map(s => ({ ...s, key: s.label, val: s.pctl })), { fmt: pct, max: 1, ref: .5, hi: () => true, labelW: 120,
      note: d => `${pct(d.val)} · #${d.rank} of ${d.n}`, tip: d => `<b>${d.label}</b><br>Ahead of ${pct(d.val)} of the statewide top-100` });
    { // per game vs median
      legend("bb-pergame-lg", [[P.s2, "Chris"], [P.muted, "Median top-100 player"]]);
      const W = 560, H = 220, m = { t: 8, r: 50, b: 22, l: 120 }, svg = fresh("#bb-pergame", W, H);
      const y = d3.scaleBand().domain(stats.map(s => s.label)).range([m.t, H - m.b]).padding(.25), yi = d3.scaleBand().domain(["c", "m"]).range([0, y.bandwidth()]).padding(.12);
      const x = d3.scaleLinear().domain([0, d3.max(stats, s => Math.max(s.avg, s.med)) * 1.15]).range([m.l, W - m.r]);
      svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(4)).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
      svg.append("g").selectAll("text").data(x.ticks(4)).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(d => d);
      const g = svg.append("g").selectAll("g").data(stats).join("g").attr("transform", s => `translate(0,${y(s.label)})`);
      [["c", "avg", P.s2], ["m", "med", P.muted]].forEach(([k, f, c]) => {
        g.append("path").attr("d", s => hBarPath(x(0), yi(k), x(s[f]) - x(0), yi.bandwidth())).attr("fill", c)
          .on("mouseenter", (e, s) => showTip(e, `<b>${s.label} per game</b><br>Chris: ${s.avg} · median leader: ${s.med}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
        g.append("text").attr("class", "halo").attr("x", s => x(s[f]) + 5).attr("y", yi(k) + yi.bandwidth() / 2 + 4).style("font-size", "11px").text(s => s[f]);
      });
      g.append("text").attr("x", m.l - 8).attr("y", y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(s => s.label);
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
      const W = 560, H = 280, m = { t: 22, r: 16, b: 28, l: 40 }, svg = fresh("#ff-finish", W, H);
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
      const W = 560, H = 280, m = { t: 10, r: 14, b: 36, l: 44 }, svg = fresh("#ff-luck", W, H);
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
      const C = F.careers, W = 560, H = 280, m = { t: 14, r: 16, b: 36, l: 46 }, svg = fresh("#ff-career", W, H);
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
      const W = 560, H = 280, m = { t: 14, r: 10, b: 36, l: 44 }, svg = fresh("#ff-draft", W, H);
      const x = d3.scaleBand().domain(bySlot.map(d => d.k)).range([m.l, W - m.r]).padding(.25), y = d3.scaleLinear().domain([0, 1]).range([m.t, H - m.b]);
      axisY(svg, y, m, W, [0, .25, .5, .75, 1], pct);
      svg.append("g").selectAll("text").data(bySlot).join("text").attr("x", d => x(d.k) + x.bandwidth() / 2).attr("y", H - 20).attr("text-anchor", "middle").text(d => d.k);
      svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("First-round pick");
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(.5)).attr("y2", y(.5)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
      svg.append("g").selectAll("circle").data(bySlot).join("circle").attr("cx", d => x(d.k) + x.bandwidth() / 2).attr("cy", d => y(d.p)).attr("r", 7).attr("fill", d => d.k <= 3 ? P.s2 : P.s1).attr("stroke", P.surface).attr("stroke-width", 2)
        .on("mouseenter", (e, d) => showTip(e, `<b>Pick ${d.k}</b><br>Average finish: ${pct(d.p)} down the standings<br>${d.n} seasons, e.g. ${F.slots.filter(q => q.pick === d.k).slice(-3).map(q => `${q.y} ${q.name} (${q.player}, finished ${q.final})`).join('<br>')}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      svg.append("g").selectAll("line.s").data(bySlot).join("line").attr("class", "s").attr("x1", d => x(d.k) + x.bandwidth() / 2).attr("x2", d => x(d.k) + x.bandwidth() / 2).attr("y1", y(.5)).attr("y2", d => y(d.p) + (d.p > .5 ? -7 : 7)).attr("stroke", P.muted).attr("stroke-width", 2);
      svg.append("text").attr("class", "halo").attr("x", W - m.r).attr("y", y(.5) - 6).attr("text-anchor", "end").text("middle of the pack");
      svg.append("text").attr("class", "halo").attr("x", m.l + 4).attr("y", y(0) + 12).text("↑ better finish");
    }
  });
}

fantasy(DATA.wmffb); cribguessr(DATA.cribguessr_stats, DATA.cribguessr_rounds); valorant(DATA.valorant); watch(DATA.watch); reading(DATA.reading); basketball(DATA.basketball);

/* ---------- Reading log (Goodreads export) ---------- */
function reading(R) {
  const B = R.books, rated = B.filter(d => d.rating), overall = d3.mean(rated, d => d.rating);
  const y26 = R.years.find(d => d.year === 2026);
  kv("r-kv", [[num(B.length), "books shelved as read"], [`${y26.books} / ${R.goal_2026}`, "2026 books vs. goal"],
    [num(y26.pages), "pages read in 2026"], [overall.toFixed(2) + "★", "average rating"], [R.to_read, "still on the to-read pile"]]);
  const fmtD = d3.timeFormat("%b %-d"), parse = d3.utcParse("%Y-%m-%d");
  const runs = B.filter(d => d.start && d.end && d.start >= "2026").map(d => ({ ...d, s: parse(d.start), e: parse(d.end) }))
    .map(d => ({ ...d, days: Math.max(1, Math.round((d.e - d.s) / 864e5)) })).sort((a, b) => a.s - b.s);
  const longest = runs.reduce((a, b) => b.days > a.days ? b : a);
  setFoot("r-tl-foot", `Median book took ${d3.median(runs, d => d.days)} days. Longest: ${longest.title} (${longest.days} days). One 2026 read was logged without dates and isn't shown.`);
  const byGenre = d3.rollups(rated, v => ({ n: v.length, rating: d3.mean(v, d => d.rating), best: v.slice().sort((a, b) => b.rating - a.rating)[0].title }), d => d.genre)
    .map(([k, v]) => ({ key: k, ...v })).filter(d => d.n >= 5);
  const drawG = () => {
    const k = document.getElementById("r-metric").value;
    const data = byGenre.map(d => ({ ...d, val: k === "rating" ? d.rating : d.n })).sort((a, b) => b.val - a.val);
    const fmt = k === "rating" ? d3.format(".2f") : num, top = data.slice(0, 3).map(d => d.key);
    hbars("#r-genre", data, { fmt, labelW: 160, ref: k === "rating" ? overall : null, max: k === "rating" ? 5 : undefined,
      hi: d => k === "rating" ? d.val >= overall : top.includes(d.key), note: d => k === "rating" ? `${fmt(d.val)}★` : fmt(d.val),
      tip: d => `<b>${d.key}</b><br>${d.n} books · avg ${d.rating.toFixed(2)}★<br>Top pick: ${d.best}` });
  };
  document.getElementById("r-metric").addEventListener("change", drawG);
  onTheme(drawG);
  const old = rated.filter(d => d.added < "2024"), recent = rated.filter(d => d.added >= "2024");
  const stars = [1, 2, 3, 4, 4.5, 5];
  const dist = stars.map(r => ({ r, old: old.filter(d => d.rating === r).length / old.length, rec: recent.filter(d => d.rating === r).length / recent.length,
    no: old.filter(d => d.rating === r).length, nr: recent.filter(d => d.rating === r).length }));
  setFoot("r-dist-foot", `Logged from memory: ${old.length} books, avg ${d3.mean(old, d => d.rating).toFixed(2)}★. Read since 2024: ${recent.length} books, avg ${d3.mean(recent, d => d.rating).toFixed(2)}★.`);
  onTheme(() => {
    const P = colors();
    { // 2026 timeline
      legend("r-tl-lg", [[P.s1, "Nonfiction"], [P.s2, "Fiction"]]);
      const W = 880, row = 22, m = { t: 22, r: 12, b: 8, l: 8 }, H = m.t + row * runs.length + m.b, svg = fresh("#r-timeline", W, H);
      const x = d3.scaleUtc().domain([parse("2026-01-01"), parse("2026-12-31")]).range([m.l, W - m.r]);
      const months = d3.utcMonth.range(parse("2026-01-01"), parse("2026-12-31"));
      svg.append("g").attr("class", "grid").selectAll("line").data(months).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t - 4).attr("y2", H - m.b);
      svg.append("g").selectAll("text").data(months).join("text").attr("x", d => x(d) + 4).attr("y", 12).text(d3.utcFormat("%b"));
      const g = svg.append("g").selectAll("g").data(runs).join("g").attr("transform", (d, i) => `translate(0,${m.t + i * row})`);
      g.append("path").attr("d", d => hBarPath(x(d.s), 3, Math.max(4, x(d.e) - x(d.s)), row - 6)).attr("fill", d => d.fiction ? P.s2 : P.s1)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.title}</b><br>${d.genre}<br>${fmtD(d.s)} – ${fmtD(d.e)} · ${d.days} days<br>My rating: ${d.rating}★`)).on("mousemove", moveTip).on("mouseleave", hideTip);
      g.append("text").attr("class", "halo").attr("y", row / 2 + 4)
        .attr("x", d => x(d.e) > W * .78 ? x(d.s) - 6 : Math.max(x(d.e), x(d.s) + 4) + 6).attr("text-anchor", d => x(d.e) > W * .78 ? "end" : "start")
        .text(d => `${d.title} · ${d.rating}★`);
    }
    { // rating distribution, memory vs recent
      legend("r-dist-lg", [[P.muted, "Logged from memory (school & childhood reads)"], [P.s1, "Read since 2024"]]);
      const W = 560, H = 260, m = { t: 12, r: 8, b: 30, l: 40 }, svg = fresh("#r-dist", W, H);
      const x = d3.scaleBand().domain(stars).range([m.l, W - m.r]).padding(.2), xi = d3.scaleBand().domain(["old", "rec"]).range([0, x.bandwidth()]).padding(.1);
      const y = d3.scaleLinear().domain([0, d3.max(dist, d => Math.max(d.old, d.rec))]).nice().range([H - m.b, m.t]);
      axisY(svg, y, m, W, y.ticks(4), pct);
      svg.append("g").selectAll("text").data(stars).join("text").attr("x", d => x(d) + x.bandwidth() / 2).attr("y", H - 10).attr("text-anchor", "middle").text(d => d + "★");
      const g = svg.append("g").selectAll("g").data(dist).join("g").attr("transform", d => `translate(${x(d.r)},0)`);
      [["old", "no", P.muted, "Logged from memory"], ["rec", "nr", P.s1, "Read since 2024"]].forEach(([k, n, c, t]) => g.append("path")
        .attr("d", d => barPath(xi(k), y(d[k]), xi.bandwidth(), y(0) - y(d[k]), 3)).attr("fill", c)
        .on("mouseenter", (e, d) => showTip(e, `<b>${d.r}★</b><br>${t}: ${d[n]} books (${pct(d[k])})`)).on("mousemove", moveTip).on("mouseleave", hideTip));
    }
  });
}
