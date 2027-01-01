/* Work case studies: every chart here uses SIMULATED data generated in the browser
   (seeded so it's stable). It shows the shape of the analysis, never real results. */
const P0 = d3.format(".0%"), F2 = d3.format(".2f");
const rng = seed => { const u = d3.randomLcg(seed); return { u, n: d3.randomNormal.source(u) }; };
const legend = (id, items) => { const el = document.getElementById(id); if (el) el.innerHTML = items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join(""); };
function simStamp(svg, W, P) { if (phone()) svg.style("margin-top", "18px"); svg.append("text").attr("x", W - 4).attr("y", mob(12, -6)).attr("text-anchor", "end").style("font-weight", 700).style("font-size", "10px").style("letter-spacing", ".1em").style("fill", P.ink3).text("SIMULATED"); }
function fisherP(a, b, c, d) {
  const n = a + b + c + d, r1 = a + b, c1 = a + c, r2 = c + d, c2 = b + d, L = [0];
  for (let i = 1; i <= n; i++) L[i] = L[i - 1] + Math.log(i);
  const p = x => Math.exp(L[r1] + L[r2] + L[c1] + L[c2] - L[n] - L[x] - L[r1 - x] - L[c1 - x] - L[r2 - c1 + x]);
  const lo = Math.max(0, c1 - r2), hi = Math.min(r1, c1), p0 = p(a); let s = 0;
  for (let x = lo; x <= hi; x++) { const px = p(x); if (px <= p0 * (1 + 1e-7)) s += px; } return Math.min(1, s);
}

/* 1. Fit Finder funnel by source */
function funnel() {
  const P = colors(), st = ["Applied", "Completed assessment", "Interviewed", "Offered", "Hired"];
  const ff = [1, .83, .47, .31, .25], ot = [1, .69, .32, .2, .15];
  const data = st.map((s, i) => ({ s, ff: ff[i], ot: ot[i] }));
  legend("f-funnel-lg", [[P.s1, "Fit Finder applicants"], [P.s2, "All other sources"]]);
  const W = cw(640), H = 250, m = { t: 8, r: mob(50, 36), b: 22, l: mob(150, 142) }, svg = fresh("#f-funnel", W, H);
  const y = d3.scaleBand().domain(st).range([m.t, H - m.b]).padding(.22), yi = d3.scaleBand().domain(["ff", "ot"]).range([0, y.bandwidth()]).padding(.12);
  const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.25, .5, .75, 1]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(mob([0, .25, .5, .75, 1], [0, .5, 1])).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(P0);
  const g = svg.append("g").selectAll("g").data(data).join("g").attr("transform", d => `translate(0,${y(d.s)})`);
  ["ff", "ot"].forEach(k => {
    g.append("path").attr("d", d => hBarPath(x(0), yi(k), x(d[k]) - x(0), yi.bandwidth())).attr("fill", k === "ff" ? P.s1 : P.s2)
      .on("mouseenter", (e, d) => showTip(e, `<b>${d.s}</b><br>Fit Finder: ${P0(d.ff)}<br>Other sources: ${P0(d.ot)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
    g.append("text").attr("class", "halo").attr("x", d => x(d[k]) + 5).attr("y", yi(k) + yi.bandwidth() / 2 + 4).style("font-size", "11px").text(d => P0(d[k]));
  });
  g.append("text").attr("x", m.l - 8).attr("y", y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.s);
  simStamp(svg, W, P);
}

/* 2. completion-rate equity check */
function equity() {
  const P = colors(), R = rng(7), base = [.79, .76, .74, .71, .68];
  const data = ["Group A", "Group B", "Group C", "Group D", "Group E"].map((g, i) => ({ g, r: base[i] + R.n(0, .01)(), n: Math.round(600 + R.u() * 2400) }));
  const top = d3.max(data, d => d.r), W = cw(640), H = 210, m = { t: 8, r: mob(120, 100), b: 22, l: mob(80, 62) }, svg = fresh("#f-equity", W, H);
  const y = d3.scaleBand().domain(data.map(d => d.g)).range([m.t, H - m.b]).padding(.3), x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.25, .5, .75, 1]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(mob([0, .25, .5, .75, 1], [0, .5, 1])).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(P0);
  svg.append("g").selectAll("path").data(data).join("path").attr("d", d => hBarPath(x(0), y(d.g), x(d.r) - x(0), y.bandwidth())).attr("fill", P.s1)
    .on("mouseenter", (e, d) => showTip(e, `<b>${d.g}</b><br>Completion: ${P0(d.r)} of ${d3.format(",")(d.n)}<br>Impact ratio vs. highest: ${F2(d.r / top)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  svg.append("line").attr("x1", x(top * .8)).attr("x2", x(top * .8)).attr("y1", m.t - 4).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("g").selectAll("text").data(data).join("text").attr("x", m.l - 8).attr("y", d => y(d.g) + y.bandwidth() / 2 + 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.g);
  svg.append("g").selectAll("text").data(data).join("text").attr("class", "halo").attr("x", d => x(d.r) + 6).attr("y", d => y(d.g) + y.bandwidth() / 2 + 4).text(d => `${P0(d.r)} · IR ${F2(d.r / top)}`);
  svg.append("text").attr("x", x(top * .8) + 4).attr("y", m.t + 2).attr("class", "lbl-strong halo").style("font-size", "11px").text("4/5ths of top group");
  simStamp(svg, W, P);
}

/* 3. validity scatter + expectancy chart */
let seedV = 11;
function validity() {
  const P = colors(), r = +document.getElementById("f-r").value; document.getElementById("f-r-v").textContent = "r = " + r.toFixed(2).replace(/^0/, "");
  const R = rng(seedV), N = 320, e = 0.0001;
  const pts = d3.range(N).map(() => { const x = R.n()(), y = r * x + Math.sqrt(1 - r * r + e) * R.n()(); return { x, y, s: Math.max(0, Math.min(100, 55 + 15 * x)), p: Math.max(1, Math.min(5, 3.1 + .75 * y)) }; });
  const obs = d3.sum(pts, d => (d.s - d3.mean(pts, q => q.s)) * (d.p - d3.mean(pts, q => q.p))) / (N - 1) / (d3.deviation(pts, d => d.s) * d3.deviation(pts, d => d.p));
  const W = cw(640), H = 300, m = { t: 14, r: 14, b: 36, l: 44 }, svg = fresh("#f-scatter", W, H);
  const x = d3.scaleLinear().domain([0, 100]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([1, 5]).range([H - m.b, m.t]);
  svg.append("g").attr("class", "grid").selectAll("line").data([2, 3, 4, 5]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data([1, 2, 3, 4, 5]).join("text").attr("x", m.l - 8).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(d => d);
  svg.append("g").selectAll("text").data([0, 25, 50, 75, 100]).join("text").attr("x", x).attr("y", H - 18).attr("text-anchor", "middle").text(d => d);
  svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 2).attr("text-anchor", "middle").text("Assessment score");
  svg.append("text").attr("transform", `translate(12,${(m.t + H - m.b) / 2}) rotate(-90)`).attr("text-anchor", "middle").text("Performance rating");
  svg.append("g").selectAll("circle").data(pts).join("circle").attr("cx", d => x(d.s)).attr("cy", d => y(d.p)).attr("r", 3.5).attr("fill", P.s1).attr("fill-opacity", .45)
    .on("mouseenter", (ev, d) => showTip(ev, `Score ${Math.round(d.s)} · rating ${d.p.toFixed(1)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  const mx = d3.mean(pts, d => d.s), my = d3.mean(pts, d => d.p), b = obs * d3.deviation(pts, d => d.p) / d3.deviation(pts, d => d.s);
  svg.append("line").attr("x1", x(5)).attr("x2", x(95)).attr("y1", y(my + b * (5 - mx))).attr("y2", y(my + b * (95 - mx))).attr("stroke", P.ink).attr("stroke-width", 2);
  svg.append("text").attr("class", "lbl-strong halo").attr("x", x(95)).attr("y", y(my + b * (95 - mx)) - 8).attr("text-anchor", "end").text(`observed r = ${F2(obs)}`);
  simStamp(svg, W, P);
  // expectancy
  const big = d3.range(4000).map(() => { const x = R.n()(); return { s: x, p: r * x + Math.sqrt(1 - r * r + e) * R.n()() }; }), NB = big.length;
  const sorted = big.sort((a, b) => a.s - b.s), cut = d3.quantile(big.map(d => d.p).sort(d3.ascending), 2 / 3);
  const bands = ["Bottom 20%", "20–40%", "40–60%", "60–80%", "Top 20%"].map((k, i) => { const v = sorted.slice(i * NB / 5, (i + 1) * NB / 5); return { k, v: v.filter(d => d.p >= cut).length / v.length, n: v.length }; });
  const W2 = cw(640), H2 = 220, m2 = { t: 18, r: 10, b: 36, l: 40 }, s2 = fresh("#f-expect", W2, H2);
  const xb = d3.scaleBand().domain(bands.map(d => d.k)).range([m2.l, W2 - m2.r]).padding(.3), yb = d3.scaleLinear().domain([0, 1]).range([H2 - m2.b, m2.t]);
  s2.append("g").attr("class", "grid").selectAll("line").data([.25, .5, .75, 1]).join("line").attr("x1", m2.l).attr("x2", W2 - m2.r).attr("y1", yb).attr("y2", yb);
  s2.append("g").selectAll("text").data([0, .5, 1]).join("text").attr("x", m2.l - 6).attr("y", d => yb(d) + 4).attr("text-anchor", "end").text(P0);
  s2.append("line").attr("x1", m2.l).attr("x2", W2 - m2.r).attr("y1", yb(1 / 3)).attr("y2", yb(1 / 3)).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  s2.append("text").attr("x", m2.l + 4).attr("y", yb(1 / 3) - mob(6, 24)).attr("text-anchor", "start").attr("class", "lbl-strong halo").style("font-size", "11px").text("33%: chance");
  s2.append("g").selectAll("path").data(bands).join("path").attr("d", d => barPath(xb(d.k), yb(d.v), xb.bandwidth(), yb(0) - yb(d.v))).attr("fill", P.s2)
    .on("mouseenter", (e, d) => showTip(e, `<b>Scores in the ${d.k}</b><br>${P0(d.v)} became top-third performers`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  s2.append("g").selectAll("text").data(bands).join("text").attr("class", "lbl-strong halo").attr("x", d => xb(d.k) + xb.bandwidth() / 2).attr("y", d => yb(d.v) - 6).attr("text-anchor", "middle").text(d => P0(d.v));
  s2.append("g").selectAll("text.x").data(bands).join("text").attr("x", d => xb(d.k) + xb.bandwidth() / 2).attr("y", H2 - 18).attr("text-anchor", "middle").style("font-size", mob(null, "10px")).text(d => mob(d.k, d.k.replace(" 20%", "")));
  s2.append("text").attr("x", (m2.l + W2 - m2.r) / 2).attr("y", H2 - 2).attr("text-anchor", "middle").text("Assessment score band");
  simStamp(s2, W2, P);
}

/* 4. location-level impact ratios */
function locations() {
  const P = colors(), R = rng(23);
  const data = d3.range(40).map(i => {
    const nr = Math.round(25 + R.u() * 180), nf = Math.round(12 + R.u() * 110), pr = .55 + R.n(0, .05)(), ir = Math.max(.45, Math.min(1.3, R.n(.9, .17)()));
    const sr = Math.round(nr * pr), sf = Math.min(nf, Math.max(0, Math.round(nf * pr * ir)));
    const IR = (sf / nf) / (sr / nr), p = fisherP(sr, nr - sr, sf, nf - sf);
    return { id: i + 1, nr, nf, sr, sf, IR, p, flag: IR < .8 && p < .05, low: IR < .8 };
  }).sort((a, b) => a.IR - b.IR);
  const W = cw(640), H = 300, m = { t: 14, r: 14, b: 30, l: 14 }, svg = fresh("#f-loc", W, H);
  const x = d3.scaleLinear().domain([.4, 1.4]).range([m.l, W - m.r]), y = d3.scalePoint().domain(data.map(d => d.id)).range([m.t + 6, H - m.b - 6]);
  const rr = d3.scaleSqrt().domain([0, 300]).range([2, 8]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.6, 1, 1.2]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data([.4, .6, .8, 1, 1.2, 1.4]).join("text").attr("x", x).attr("y", H - 10).attr("text-anchor", "middle").text(F2);
  svg.append("line").attr("x1", x(.8)).attr("x2", x(.8)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("text").attr("x", x(.8) + 4).attr("y", m.t + 4).attr("class", "lbl-strong halo").style("font-size", "11px").text("0.80 (4/5ths)");
  svg.append("g").selectAll("circle").data(data).join("circle").attr("cx", d => x(d.IR)).attr("cy", d => y(d.id)).attr("r", d => rr(d.nf + d.nr))
    .attr("fill", d => d.flag ? P.s3 : d.low ? P.s1 : P.muted).attr("stroke", P.surface).attr("stroke-width", 1.5)
    .on("mouseenter", (e, d) => showTip(e, `<b>Location ${d.id}</b><br>Reference: ${d.sr}/${d.nr} passed · Focal: ${d.sf}/${d.nf}<br>Impact ratio ${F2(d.IR)} · Fisher p ${d.p < .001 ? "<.001" : F2(d.p)}<br>${d.flag ? "Flag: below 4/5ths and significant" : d.low ? "Below 4/5ths but not significant: watch" : "No flag"}`))
    .on("mousemove", moveTip).on("mouseleave", hideTip);
  const nf = data.filter(d => d.flag).length, nl = data.filter(d => d.low && !d.flag).length;
  svg.append("text").attr("x", W - m.r).attr("y", H - m.b - 8).attr("text-anchor", "end").attr("class", "halo").text(`${nf} flagged · ${nl} to watch (blue)${mob(" · dot size = applicants", "")}`);
  simStamp(svg, W, P);
}

/* 5. retention by band */
function retention() {
  const P = colors(), R = rng(5), days = [0, 90, 180, 360];
  const bands = [{ k: "Highly recommended", c: P.s2, v: [1, .85, .75, .63] }, { k: "Recommended", c: P.s1, v: [1, .8, .68, .55] }, { k: "Proceed with caution", c: P.s3, v: [1, .71, .57, .44] }]
    .map(b => ({ ...b, v: b.v.map((q, i) => i ? q + R.n(0, .01)() : q) }));
  legend("f-ret-lg", bands.map(b => [b.c, b.k]));
  const W = cw(640), H = 260, m = { t: 14, r: mob(150, 46), b: 26, l: 40 }, svg = fresh("#f-ret", W, H);
  const x = d3.scaleLinear().domain([0, 360]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([.3, 1]).range([H - m.b, m.t]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.4, .6, .8, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data([.4, .6, .8, 1]).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(P0);
  svg.append("g").selectAll("text").data(days).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(d => d ? `Day ${d}` : "Hire");
  bands.forEach((b, j) => {
    const pts = days.map((d, i) => ({ d, v: b.v[i] }));
    svg.append("path").attr("d", d3.line().x(p => x(p.d)).y(p => y(p.v))(pts)).attr("fill", "none").attr("stroke", b.c).attr("stroke-width", 2);
    svg.append("g").selectAll("circle").data(pts.slice(1)).join("circle").attr("cx", p => x(p.d)).attr("cy", p => y(p.v)).attr("r", 5).attr("fill", b.c).attr("stroke", P.surface).attr("stroke-width", 2)
      .on("mouseenter", (e, p) => showTip(e, `<b>${b.k}</b><br>${P0(p.v)} still employed at day ${p.d}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
    svg.append("text").attr("class", "lbl-strong halo").attr("x", x(360) + 10).attr("y", y(b.v[3]) + 4 + (j - 1) * 4).text(mob(b.k + " ", "") + P0(b.v[3]));
  });
  simStamp(svg, W, P);
}

/* 6. compliance trend */
function compliance() {
  const P = colors(), R = rng(31), L = 9;
  const data = d3.range(24).map(i => ({ i: i + 1, v: i < L ? .6 + R.n(0, .025)() : Math.min(.92, .6 + .18 * (1 - Math.exp(-(i - L + 1) / 3)) + R.n(0, .015)()) }));
  const pre = d3.mean(data.slice(0, L), d => d.v), post = d3.mean(data.slice(-6), d => d.v);
  const W = cw(640), H = 250, m = { t: 16, r: 16, b: 26, l: 40 }, svg = fresh("#f-comp", W, H);
  const x = d3.scaleLinear().domain([1, 24]).range([m.l, W - m.r]), y = d3.scaleLinear().domain([.4, 1]).range([H - m.b, m.t]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.5, .6, .7, .8, .9, 1]).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data([.4, .6, .8, 1]).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(P0);
  svg.append("g").selectAll("text").data([1, 6, 12, 18, 24]).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").text(d => mob(true, d === 1) ? `Month ${d}` : d);
  svg.append("line").attr("x1", x(L + .5)).attr("x2", x(L + .5)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("text").attr("x", x(L + .5) + 6).attr("y", m.t + 10).attr("class", "lbl-strong halo").text("Scorecard launches");
  svg.append("path").attr("d", d3.line().x(d => x(d.i)).y(d => y(d.v))(data)).attr("fill", "none").attr("stroke", P.s1).attr("stroke-width", 2);
  svg.append("g").selectAll("circle").data(data).join("circle").attr("cx", d => x(d.i)).attr("cy", d => y(d.v)).attr("r", 4).attr("fill", P.s1).attr("stroke", P.surface).attr("stroke-width", 1.5)
    .on("mouseenter", (e, d) => showTip(e, `<b>Month ${d.i}</b><br>${P0(d.v)} of requisitions passed audit`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  svg.append("text").attr("x", W - m.r).attr("y", y(post) - 12).attr("text-anchor", "end").attr("class", "lbl-strong halo").text(`+${Math.round((post / pre - 1) * 100)}% vs. before`);
  simStamp(svg, W, P);
}

/* 7. interview bank (real aggregate counts) */
function bank() {
  const P = colors(), data = [{ k: "Original question bank", v: 425, c: P.muted }, { k: "Kept: validated & competency-mapped", v: 236, c: P.s1 }, { k: "New behavioral questions written", v: 180, c: P.s2 }];
  const W = cw(640), H = mob(150, 168), m = { t: mob(6, 20), r: mob(50, 36), b: 6, l: mob(230, 0) }, svg = fresh("#f-bank", W, H);
  const y = d3.scaleBand().domain(data.map(d => d.k)).range([m.t, H - m.b]).padding(mob(.3, .55)), x = d3.scaleLinear().domain([0, 450]).range([m.l, W - m.r]);
  svg.append("g").selectAll("path").data(data).join("path").attr("d", d => hBarPath(x(0), y(d.k), x(d.v) - x(0), y.bandwidth())).attr("fill", d => d.c)
    .on("mouseenter", (e, d) => showTip(e, `<b>${d.k}</b><br>${d.v} questions`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  svg.append("g").selectAll("text").data(data).join("text").attr("x", mob(m.l - 8, 0)).attr("y", d => y(d.k) + mob(y.bandwidth() / 2 + 4, -6)).attr("text-anchor", mob("end", "start")).attr("class", "lbl-strong").text(d => d.k);
  svg.append("g").selectAll("text.v").data(data).join("text").attr("x", d => x(d.v) + 6).attr("y", d => y(d.k) + y.bandwidth() / 2 + 4).text(d => d.v);
}

/* 8. agility dumbbell */
function agility() {
  const P = colors(), R = rng(17);
  const pr = ["Decision-making speed", "Role clarity", "Knowledge sharing", "Customer focus", "Cross-team collaboration", "Prioritization", "Continuous improvement", "Psychological safety"];
  const data = pr.map(k => { const a = 2.8 + R.u() * .7; return { k, a, b: Math.min(4.6, a + R.n(.28, .2)()) }; }).sort((p, q) => (q.b - q.a) - (p.b - p.a));
  legend("f-agility-lg", [[P.muted, "Wave 1"], [P.s1, "Wave 3"]]);
  const W = cw(640), H = 34 * data.length + 30, m = { t: 6, r: mob(60, 44), b: 24, l: mob(180, 158) }, svg = fresh("#f-agility", W, H);
  const y = d3.scaleBand().domain(data.map(d => d.k)).range([m.t, H - m.b]).padding(.4), x = d3.scaleLinear().domain([2.5, 4.5]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([3, 3.5, 4, 4.5]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(mob([2.5, 3, 3.5, 4, 4.5], [2.5, 3.5, 4.5])).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(d => d.toFixed(1));
  const g = svg.append("g").selectAll("g").data(data).join("g").attr("transform", d => `translate(0,${y(d.k) + y.bandwidth() / 2})`)
    .on("mouseenter", (e, d) => showTip(e, `<b>${d.k}</b><br>Wave 1: ${d.a.toFixed(2)} → Wave 3: ${d.b.toFixed(2)}<br>Change: ${d.b >= d.a ? "+" : ""}${(d.b - d.a).toFixed(2)}`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  g.append("line").attr("x1", d => x(d.a)).attr("x2", d => x(d.b)).attr("stroke", P.muted).attr("stroke-width", 3);
  g.append("circle").attr("cx", d => x(d.a)).attr("r", 6).attr("fill", P.muted).attr("stroke", P.surface).attr("stroke-width", 2);
  g.append("circle").attr("cx", d => x(d.b)).attr("r", 6).attr("fill", P.s1).attr("stroke", P.surface).attr("stroke-width", 2);
  g.append("text").attr("x", m.l - 10).attr("y", 4).attr("text-anchor", "end").attr("class", "lbl-strong").text(d => d.k);
  g.append("text").attr("x", d => x(Math.max(d.a, d.b)) + 10).attr("y", 4).text(d => `${d.b >= d.a ? "+" : ""}${(d.b - d.a).toFixed(2)}`);
  simStamp(svg, W, P);
}

/* 9. lead time histogram */
function leadtime() {
  const P = colors(), grp = document.getElementById("f-lead-g").value, R = rng(grp === "top" ? 41 : 43);
  const vals = d3.range(1500).map(() => Math.round(grp === "top" ? R.n(-1, 3)() : R.n(4, 6)()));
  const bins = d3.range(-15, 26).map(d => ({ d, n: vals.filter(v => v === d).length }));
  const late = vals.filter(v => v > 0).length / vals.length;
  const W = cw(640), H = 240, m = { t: mob(18, 30), r: 10, b: 30, l: 40 }, svg = fresh("#f-lead", W, H);
  const x = d3.scaleBand().domain(bins.map(b => b.d)).range([m.l, W - m.r]).padding(.12), y = d3.scaleLinear().domain([0, d3.max(bins, b => b.n)]).nice().range([H - m.b, m.t]);
  svg.append("g").attr("class", "grid").selectAll("line").data(y.ticks(4)).join("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y).attr("y2", y);
  svg.append("g").selectAll("text").data(y.ticks(4)).join("text").attr("x", m.l - 6).attr("y", d => y(d) + 4).attr("text-anchor", "end").text(d => d);
  svg.append("g").selectAll("text").data([-15, -10, -5, 0, 5, 10, 15, 20, 25]).join("text").attr("x", d => x(d) + x.bandwidth() / 2).attr("y", H - 12).attr("text-anchor", "middle").text(d => d > 0 ? `+${d}` : d);
  svg.append("g").selectAll("path").data(bins).join("path").attr("d", b => barPath(x(b.d), y(b.n), x.bandwidth(), y(0) - y(b.n), 2)).attr("fill", b => b.d > 0 ? P.s3 : P.s1)
    .on("mouseenter", (e, b) => showTip(e, `<b>${b.d === 0 ? "On the requested date" : b.d < 0 ? `${-b.d} days early` : `${b.d} days late`}</b><br>${b.n} orders`)).on("mousemove", moveTip).on("mouseleave", hideTip);
  svg.append("text").attr("x", W - m.r).attr("y", mob(m.t + 6, 14)).attr("text-anchor", "end").attr("class", "lbl-strong halo").text(`${P0(late)} scheduled after the requested date`);
  svg.append("text").attr("x", (m.l + W - m.r) / 2).attr("y", H - 0).attr("text-anchor", "middle").style("font-size", "11px").text("Days from requested to scheduled date");
  simStamp(svg, W, P);
}

document.getElementById("f-r").addEventListener("input", validity);
document.getElementById("f-reseed").addEventListener("click", () => { seedV++; validity(); });
document.getElementById("f-lead-g").addEventListener("change", leadtime);
[funnel, equity, validity, locations, retention, compliance, bank, agility, leadtime].forEach(onTheme);
