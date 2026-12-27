// Drawing helpers on top of VexFlow, which the page loads before its own script.
export const VF = window.VexFlow;

export function svgEl(name, attrs, parent) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent?.append(el);
  return el;
}
// An empty picture that fills the width of the box and takes the page's text color.
export function newPicture(box, w, h) {
  const r = new VF.Renderer(box, VF.Renderer.Backends.SVG);
  r.resize(w, h);
  const svg = box.querySelector('svg'), c = r.getContext();
  svg.style.width = '100%'; svg.style.height = 'auto';
  c.setFillStyle('currentColor'); c.setStrokeStyle('currentColor');
  return { svg, c };
}
// Draw a slur as a filled arc from the first tip to the last, raised until it clears them all.
// tips: [x, y] pairs, with y already multiplied by dir, which is 1 above the notes and -1 below.
// reach and pull shape its shoulders; h is its least height. Returns its top, or bottom, edge.
export function slurArc(svg, tips, { dir = 1, reach, pull, h, limit, slack, thick }) {
  const [a, ya] = tips[0], [z, yz] = tips[tips.length - 1], cx = Math.min(reach, (z - a) / pull);
  const curve = (p, q, u, v, t) => p * (1 - t) ** 3 + 3 * q * t * (1 - t) ** 2 + 3 * u * t * t * (1 - t) + v * t ** 3;
  for (; h < limit; h += 2) {
    let t = 0;
    if (tips.every(([x, y]) => {
      while (t < 1 && curve(a, a + cx, z - cx, z, t) < x) t += .01;
      return curve(ya, ya - h, yz - h, yz, t) <= y + slack;
    })) break;
  }
  const Y = y => dir * y;
  svgEl('path', { class: 'slur', d: `M${a} ${Y(ya)}C${a + cx} ${Y(ya - h)} ${z - cx} ${Y(yz - h)} ${z} ${Y(yz)}C${z - cx} ${Y(yz - h - thick)} ${a + cx} ${Y(ya - h - thick)} ${a} ${Y(ya)}Z` }, svg);
  return Math.min(ya, yz) - h * .75;
}
// Move the highlight from one note to another. glow: the rectangle behind it; at: its place, or nothing to hide it.
export function moveHighlight(before, after, glow, at) {
  before?.classList.remove('on');
  if (glow) glow.style.display = at ? '' : 'none';
  if (!at) return;
  after?.classList.add('on');
  for (const k in at) glow?.setAttribute(k, at[k]);
}
