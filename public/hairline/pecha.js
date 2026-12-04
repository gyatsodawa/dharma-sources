/**
 * Pecha: five long Tibetan-style text bundles stacked on a low table, each a
 * source this server reads. Each bundle is a block of leaves between two cover
 * boards, with the leaf edges ruled on its long side. The pointer's height
 * picks a bundle, and it slides forward out of the stack; its neighbours
 * follow a little, staggered outwards. The read-out names the source. The
 * slider is how far the chosen bundle comes out. A "hairline:pick" event on
 * the stage, with a source id as its detail (or null), picks a bundle too.
 */
const {
  Cam, clamp, fit, proj, facing, rings, prism, seg,
  tdone, tset, tval, tween, disposer, mk, solid, put, pointer, register,
} = HL;

// Bottom to top: SuttaCentral, CBETA, 84000, Lotsawa House, BDRC.
const IDS = ["sc", "cbeta", "84000", "lh", "bdrc"];
const NAMES = ["SuttaCentral", "CBETA", "84000", "Lotsawa House", "BDRC"];
const L = [184, 168, 176, 150, 132]; // length along x
const D = [48, 44, 46, 40, 36]; // depth along y
const T = [16, 12, 14, 10, 9]; // thickness of the leaves
const JX = [0, 7, -5, 12, 6]; // the stack is laid by hand: no two line up
const REST = [3, -2, 14, 5, -1]; // how far each sits out at rest; 84000 a little proud
const CB = 2.2, GAP = 0.6, STEP = 45;

/** Where each bundle starts in height. */
const Z0 = [];
for (let i = 0, z = 0; i < IDS.length; i++) { Z0.push(z); z += T[i] + 2 * CB + GAP; }
const TOP = Z0[4] + T[4] + 2 * CB;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let out = value;

  const C = Cam(45, 0.5, 1.34);
  const xs = (i) => -L[i] / 2 + JX[i];
  const ys = (i) => -D[i] / 2;
  fit(C, [[-108, -40, -8], [108, 40, -8], [108, -40, -8], [-108, 40, 0], [-96, -30, TOP], [96, 30 + 56, TOP], [-96, 30 + 56, 0]], 200, 170);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);

  // the table: a low plinth, which never moves
  const [tr, ti] = rings(-108, -40, 108, 40, 6, 1.8);
  put(solid(g), prism(P, front, tr, ti, -8, 0));

  const parts = IDS.map((_, i) => {
    const grp = mk("g", {}, g);
    const lower = solid(grp), leaves = solid(grp);
    const edges = mk("path", { class: "nf lo" }, grp);
    // the source's name, written along the leaf edges like a label on the bundle
    const label = mk("text", { class: "label", "text-anchor": "middle", "dominant-baseline": "central", "font-size": Math.min(6.2, T[i] * 0.56) }, grp);
    label.textContent = NAMES[i];
    const upper = solid(grp);
    return { grp, lower, leaves, edges, label, upper, w: NaN, s: tween(REST[i]), last: NaN };
  });

  /** Bundle i, slid forward by s along y. */
  function draw(i, s) {
    const b = parts[i];
    if (b.last === s) return;
    b.last = s;
    const x0 = xs(i), y0 = ys(i) + s, x1 = x0 + L[i], y1 = y0 + D[i], z = Z0[i];
    const [cr, ci] = rings(x0, y0, x1, y1, 2.4, 1.1);
    const [lr, li] = rings(x0 + 3, y0 + 2, x1 - 3, y1 - 2, 1.2, 0.7);
    put(b.lower, prism(P, front, cr, ci, z, z + CB));
    put(b.leaves, prism(P, front, lr, li, z + CB, z + CB + T[i]));
    put(b.upper, prism(P, front, cr, ci, z + CB + T[i], z + 2 * CB + T[i]));
    // the label lies flat on the leaf edges: its x runs along the bundle, its y down the stack
    const yf = y1 - 2, xc = (x0 + x1) / 2, zc = z + CB + T[i] / 2;
    const o = P(xc, yf, zc), px = P(xc + 1, yf, zc), pz = P(xc, yf, zc + 1);
    b.label.setAttribute(
      "transform",
      `matrix(${px[0] - o[0]} ${px[1] - o[1]} ${o[0] - pz[0]} ${o[1] - pz[1]} ${o[0]} ${o[1]})`,
    );
    if (Number.isNaN(b.w)) b.w = b.label.getBBox().width;
    // the leaf edges, ruled along the long side that faces the viewer, broken where the label sits
    const n = Math.max(1, Math.round(T[i] / 4));
    const g0 = xc - b.w / 2 - 5, g1 = xc + b.w / 2 + 5;
    let d = "";
    for (let k = 1; k <= n; k++) {
      const zz = z + CB + (T[i] * k) / (n + 1);
      d += seg(P(x0 + 6, yf, zz), P(g0, yf, zz)) + seg(P(g1, yf, zz), P(x1 - 6, yf, zz));
    }
    b.edges.setAttribute("d", d);
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    parts.forEach((b, i) => { draw(i, tval(b.s, now)); if (!tdone(b.s, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  // hit test: the screen height of each bundle's middle at rest, which never moves
  const mid = IDS.map((_, i) => P(JX[i], 0, Z0[i] + CB + T[i] / 2));
  const cx = P(0, 0, 0)[0];
  function hit([x, y]) {
    if (Math.abs(x - cx) > 150) return -1;
    let best = -1, bd = 26;
    mid.forEach((m, i) => { const dd = Math.abs(y - m[1]); if (dd < bd) { bd = dd; best = i; } });
    return best;
  }

  let act = -2;
  const REST_MARK = 2;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : REST_MARK;
    act = a;
    parts.forEach((b, i) => {
      const k = Math.abs(i - from);
      const to = a < 0 ? REST[i] : i === a ? out : k === 1 ? out * 0.22 : k === 2 ? out * 0.06 : 0;
      tset(b.s, to, now, k * STEP);
      const lit = a < 0 ? i === REST_MARK : i === a;
      // the whole bundle's outline: both covers and the leaves between them
      for (const part of [b.lower, b.leaves, b.upper]) part.sil.classList.toggle("hi", lit);
      b.label.classList.toggle("lit", lit);
    });
    read.textContent = a < 0 ? "rest" : IDS[a];
    B.wake();
  }
  setActive(-1);

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  // the page may pick a bundle by its source id, as when a reader points at the source's name
  const pick = (e) => setActive(IDS.indexOf(e.detail));
  stage.addEventListener("hairline:pick", pick);
  bag.add(() => stage.removeEventListener("hairline:pick", pick));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => {
      out = clamp(v, 20, 60);
      if (act >= 0) { const a = act; act = -2; setActive(a); }
    },
    destroy: bag.dispose,
  };
}

hairline({
  name: "pecha",
  means: "Five text bundles stacked on a table, each labelled with its source: the one at the pointer's height slides out.",
  rules: [1, 2, 5, 10],
  range: [26, 40, 54],
  tour: [[216, 196], [222, 150], [230, 112], null],
  mount,
});
