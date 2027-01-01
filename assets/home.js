/* Home hero: Taylor–Russell expected success rate by selection method. */
const METHODS = [
  { m: "Structured interview", r: .42 },
  { m: "Job knowledge test", r: .40 },
  { m: "Work sample", r: .33 },
  { m: "Cognitive ability test", r: .31 },
  { m: "Unstructured interview", r: .19 },
  { m: "Years of experience", r: .07 },
  { m: "Random pick", r: 0 }
];
const phi = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
function Phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function PhiInv(p) { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; Phi(mid) < p ? lo = mid : hi = mid; } return (lo + hi) / 2; }
/* P(success | hired), base rate 50%, selection ratio sr, validity r (bivariate normal, Simpson's rule) */
function successRate(r, sr) {
  if (r === 0) return 0.5;
  const xc = PhiInv(1 - sr), b = 8, n = 400, h = (b - xc) / n, k = r / Math.sqrt(1 - r * r);
  let s = 0;
  for (let i = 0; i <= n; i++) { const x = xc + i * h, w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2; s += w * phi(x) * Phi(k * x); }
  return (s * h / 3) / sr;
}
function hero() {
  const P = colors(), sr = +document.getElementById("sr").value / 100;
  document.getElementById("sr-v").textContent = Math.round(sr * 100) + "%";
  const data = METHODS.map(d => ({ ...d, p: successRate(d.r, sr) }));
  const W = cw(520), H = 268, m = { t: 6, r: mob(44, 36), b: 22, l: mob(150, 142) };
  const svg = fresh("#hero-chart", W, H);
  const y = d3.scaleBand().domain(data.map(d => d.m)).range([m.t, H - m.b]).padding(.3);
  const x = d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]);
  svg.append("g").attr("class", "grid").selectAll("line").data([.25, .5, .75, 1]).join("line").attr("x1", x).attr("x2", x).attr("y1", m.t).attr("y2", H - m.b);
  svg.append("g").selectAll("text").data(mob([0, .25, .5, .75, 1], [0, .5, 1])).join("text").attr("x", x).attr("y", H - 4).attr("text-anchor", "middle").text(d3.format(".0%"));
  svg.append("g").selectAll("path").data(data).join("path")
    .attr("d", d => hBarPath(x(0), y(d.m), x(d.p) - x(0), y.bandwidth()))
    .attr("fill", d => d.r === 0 ? P.muted : P.s1)
    .on("mouseenter", (e, d) => showTip(e, `<b>${d.m}</b><br>Validity r = ${d.r.toFixed(2)}<br>${d3.format(".0%")(d.p)} of hires succeed vs. 50% by chance`))
    .on("mousemove", moveTip).on("mouseleave", hideTip);
  svg.append("line").attr("x1", x(.5)).attr("x2", x(.5)).attr("y1", m.t - 2).attr("y2", H - m.b).attr("stroke", P.ink).attr("stroke-dasharray", "4 4").attr("stroke-width", 1.5);
  svg.append("g").selectAll("text").data(data).join("text").attr("x", m.l - 8).attr("y", d => y(d.m) + y.bandwidth() / 2 + 4).attr("text-anchor", "end")
    .attr("class", d => d.r === 0 ? "" : "lbl-strong").text(d => d.m);
  svg.append("g").selectAll("text").data(data).join("text").attr("class", "halo").attr("x", d => x(d.p) + 6).attr("y", d => y(d.m) + y.bandwidth() / 2 + 4).text(d => d3.format(".0%")(d.p));
}
document.getElementById("sr").addEventListener("input", hero);
onTheme(hero);
