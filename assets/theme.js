/* Theme: load in <head> so the page never flashes the wrong mode. */
(function () {
  const saved = localStorage.getItem("theme");
  const sys = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = saved || sys;
})();
const renderers = [];
function onTheme(fn) { renderers.push(fn); fn(); }
function colors() {
  const s = getComputedStyle(document.body);
  const v = k => s.getPropertyValue(k).trim();
  return { s1: v("--series-1"), s2: v("--series-2"), s3: v("--series-3"), muted: v("--muted-mark"), ink: v("--ink"),
           ink2: v("--ink-2"), ink3: v("--ink-3"), grid: v("--grid"), surface: v("--surface"), red: v("--red"), accent: v("--accent") };
}
document.addEventListener("DOMContentLoaded", () => {
  const ul = document.querySelector(".nav ul");
  if (ul) { // small screens: the links open from a menu button
    const nav = ul.closest(".nav"), m = document.createElement("button");
    ul.id = "nav-links";
    m.type = "button"; m.className = "theme-btn menu-btn"; m.setAttribute("aria-controls", "nav-links");
    const set = open => { nav.classList.toggle("open", open); m.textContent = open ? "✕" : "☰";
      m.setAttribute("aria-expanded", open); m.setAttribute("aria-label", open ? "Close menu" : "Open menu"); };
    set(false); ul.after(m);
    m.addEventListener("click", () => set(!nav.classList.contains("open")));
    ul.addEventListener("click", e => { if (e.target.closest("a")) set(false); });
    document.addEventListener("click", e => { if (!nav.contains(e.target)) set(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { set(false); m.focus(); } });
  }
  const b = document.getElementById("theme-btn");
  if (!b) return;
  const label = () => { const d = document.documentElement.dataset.theme === "dark";
    b.textContent = d ? "☀" : "☾"; b.setAttribute("aria-label", d ? "Switch to light mode" : "Switch to dark mode"); };
  label();
  b.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t; localStorage.setItem("theme", t); label();
    renderers.forEach(fn => fn());
  });
});
/* tooltip helpers */
/* Phones: draw charts at the width they are shown, so labels keep their real size
   instead of shrinking with the SVG. mob(a, b) picks the phone value b. */
const phone = () => innerWidth <= 640;
const mob = (desktop, small) => phone() ? small : desktop;
const cw = W => phone() ? Math.max(270, innerWidth - 66) : W;
let touched = 0;
{
  let last = innerWidth, t;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => {
    if (innerWidth !== last && Math.min(innerWidth, last) <= 640) renderers.forEach(fn => fn());
    last = innerWidth; }, 150); });
  // a tap shows a tooltip; the next tap or a scroll puts it away
  const away = () => { if (tip()) tip().style.opacity = 0; };
  addEventListener("touchstart", () => { touched = Date.now(); away(); }, { passive: true });
  addEventListener("scroll", away, { passive: true, capture: true });
}
function tip() { return document.getElementById("tt"); }
function showTip(e, html) { const t = tip(); t.innerHTML = html; t.style.opacity = 1; moveTip(e); }
function moveTip(e) {
  const t = tip(), pad = 14, w = t.offsetWidth, h = t.offsetHeight;
  let x = e.clientX + pad, y = e.clientY - h - pad;
  if (x + w > innerWidth - 8) x = e.clientX - w - pad;
  if (y < 8) y = e.clientY + pad;
  x = Math.max(8, x);
  t.style.left = x + "px"; t.style.top = y + "px";
}
function hideTip() { if (Date.now() - touched > 700) tip().style.opacity = 0; } // phones send a stray mouseleave right after a tap
function barPath(x, y, w, h, r = 4) {
  if (h <= 0) return "";
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
function hBarPath(x, y, w, h, r = 4) {
  if (w <= 0) return "";
  r = Math.min(r, h / 2, w);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}
function fresh(sel, W, H) { const el = d3.select(sel); el.selectAll("*").remove(); return el.append("svg").attr("viewBox", `0 0 ${W} ${H}`); }
