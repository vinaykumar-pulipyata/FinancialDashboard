/* The living part of the Venom buttons: five tendrils that grow out of a button's edge, hunt the cursor, wrap round it and hold on,
   follow it as it moves, and let go and draw back into the button when it leaves. No page here: js/core/venom.js feeds it the button's
   box and the cursor and draws what it makes; this file only does the maths, so it can be tested.

   Each tendril is a chain of SEGMENTS + 1 points joined to a root on the button's edge. A "head" (where the tip is heading) is pulled
   towards the cursor by a spring; the points between root and head are each pulled towards their place on a gently bent line by their
   own springs, so a quick move of the cursor is followed a moment late, overshoots a little and settles, like flexible material. The
   cursor is never touched: nothing here moves, captures or reads the real pointer except the coordinates it is given.
   Four states, all from the same rules: dormant (nothing out), awakening (the cursor in range: tendrils grow towards it, the more the
   nearer it is), grabbing (the two primary tendrils reach it and their last points spiral round it, one each way; the others close in
   and arc round without touching), release (the cursor leaves: the curl unwinds and the head springs back to the root, the body following,
   all the time joined to the button). A cursor over the button itself is not grabbed: the tendrils draw in. */
import { VENOM_RANGE, distanceOutside, edgePoint } from "./venom-calc.js";

const SEGMENTS = 14;     // a tendril is this many pieces long
const CURL_POINTS = 8;   // how many points at the tip can spiral round the cursor
const STEM_POINTS = 4;   // the first points of a tendril leave the button straight out of its edge before they turn towards the cursor
const ROOT_INSET = 7;    // a root is this far inside the button's edge, so the tendril comes out from under the button (the drawing hides the part over it)
const TAU = Math.PI * 2;

/* One row per tendril. spread: where on the button's edge it leaves, as an angle off the line from the centre to the cursor. maxLen:
   the furthest it can reach from its root. width: thickness at the root. stiff and damp: how eagerly and how smoothly its head follows.
   bend: how far its body bows sideways (the sign is which way), freq and phase: how it sways. curlDir: which way it winds round the cursor. */
const SPECS = [
    { spread: -0.18, maxLen: 216, width: 11, stiff: 0.17, damp: 0.80, bend: 16, freq: 1.3, phase: 0.0, primary: true, curlDir: 1 },
    { spread: 0.30, maxLen: 203, width: 9.5, stiff: 0.14, damp: 0.78, bend: -20, freq: 1.7, phase: 1.9, primary: true, curlDir: -1 },
    { spread: -0.80, maxLen: 180, width: 8, stiff: 0.11, damp: 0.84, bend: 24, freq: 1.1, phase: 3.1, primary: false, curlDir: 1 },
    { spread: 0.85, maxLen: 171, width: 7, stiff: 0.10, damp: 0.82, bend: -26, freq: 1.5, phase: 4.2, primary: false, curlDir: -1 },
    { spread: 0.05, maxLen: 158, width: 6, stiff: 0.09, damp: 0.86, bend: 12, freq: 2.1, phase: 5.3, primary: false, curlDir: 1 },
];

const limit = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (edge0, edge1, x) => { const t = limit((x - edge0) / (edge1 - edge0), 0, 1); return t * t * (3 - 2 * t); };

export function createSymbiote() {
    return {
        e: 0,                 // how awake it is, 0 to 1, from how near the cursor is
        asleep: true,         // nothing is out and nothing is moving
        tendrils: SPECS.map(spec => ({
            ...spec,
            rel: { x: 0, y: 0 },
            normal: { x: 1, y: 0 },                                  // which way is straight out of the button where it leaves                                   // the root, as an offset from the button's top left corner, so it stays on the button when the page scrolls
            head: { x: 0, y: 0, vx: 0, vy: 0 },
            pts: Array.from({ length: SEGMENTS + 1 }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })),
            curl: 0,              // 0: straight, 1: wound round the cursor
            awake: false,         // out of the button (or on its way back in)
            grabbing: false,
        })),
    };
}

/* Moves the symbiote on by dt seconds. env: { box, cursor ({x, y} or null), velocity ({x, y} px per second), time (seconds) }. */
export function stepSymbiote(sym, env, dt) {
    const { box, cursor, velocity, time } = env;
    const s = Math.min(1.5, dt * 60);   // the frames this step stands for; capped, so a stalled tab never makes the springs jump
    const away = cursor ? distanceOutside(box, cursor.x, cursor.y) : Infinity;
    const engaged = Boolean(cursor) && away > 0 && away < VENOM_RANGE;
    const target = engaged ? smoothstep(VENOM_RANGE, VENOM_RANGE * 0.12, away) : 0;
    sym.e += (target - sym.e) * Math.min(1, dt * 8);

    const centre = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const aim = engaged ? Math.atan2(cursor.y - centre.y, cursor.x - centre.x) : 0;
    let anyAwake = false;

    for (const t of sym.tendrils) {
        // where it leaves the button: an edge point on its own side of the line to the cursor; it slides there if the cursor moves round the button
        if (engaged) {
            const edge = edgePoint(box, aim + t.spread);
            const ex = edge.x - centre.x, ey = edge.y - centre.y, el = Math.hypot(ex, ey) || 1;
            const goal = { x: edge.x - (ex / el) * ROOT_INSET - box.left, y: edge.y - (ey / el) * ROOT_INSET - box.top };
            // straight out of the edge it leaves by: sideways off a left or right edge, up or down off a top or bottom one
            t.normal = Math.abs(ex) / (box.width / 2) >= Math.abs(ey) / (box.height / 2) ? { x: Math.sign(ex) || 1, y: 0 } : { x: 0, y: Math.sign(ey) || 1 };
            if (!t.awake) {
                t.rel = goal;
                const root = { x: box.left + goal.x, y: box.top + goal.y };
                t.head = { x: root.x, y: root.y, vx: 0, vy: 0 };
                for (const p of t.pts) { p.x = root.x; p.y = root.y; p.vx = 0; p.vy = 0; }
                t.awake = true;
            } else {
                t.rel.x += (goal.x - t.rel.x) * Math.min(1, dt * 7);
                t.rel.y += (goal.y - t.rel.y) * Math.min(1, dt * 7);
            }
        }
        if (!t.awake) continue;
        const root = { x: box.left + t.rel.x, y: box.top + t.rel.y };

        // how far it means to reach: the primary tendrils all the way to the cursor once it is close; the others stop short and close in behind
        const toX = engaged ? cursor.x - root.x : 0, toY = engaged ? cursor.y - root.y : 0;
        const d = Math.hypot(toX, toY) || 1;
        const reach = t.primary ? limit((sym.e - 0.04) / 0.28, 0, 1) : 0.15 + 0.7 * limit((sym.e - 0.04) / 0.6, 0, 1);
        const wanted = engaged ? Math.min(d * reach, t.maxLen) : 0;
        t.grabbing = engaged && t.primary && reach >= 0.98 && d <= t.maxLen * 1.04;
        const tx = t.grabbing ? cursor.x : root.x + (toX / d) * wanted;
        const ty = t.grabbing ? cursor.y : root.y + (toY / d) * wanted;

        // the head: a spring, softer and bouncier on the way back in, with a little push from the cursor's own speed (so a quick move is chased, not matched)
        const k = engaged ? t.stiff : t.stiff * 0.55;
        const damp = Math.pow(engaged ? t.damp : t.damp - 0.05, s);
        t.head.vx = (t.head.vx + (tx - t.head.x) * k * s + (engaged ? velocity.x * 0.00035 * s : 0)) * damp;
        t.head.vy = (t.head.vy + (ty - t.head.y) * k * s + (engaged ? velocity.y * 0.00035 * s : 0)) * damp;
        t.head.x += t.head.vx * s;
        t.head.y += t.head.vy * s;

        // winding round the cursor: wound for the primaries that have hold of it, half wound for the others when it is close, unwinding when it leaves
        const curlGoal = t.grabbing ? 1 : (engaged && !t.primary && sym.e > 0.6 ? 0.4 : 0);
        t.curl += (curlGoal - t.curl) * Math.min(1, dt * (curlGoal > t.curl ? 5 : 7));

        // the body: points on a gently bent line from the root to the head, each chased by its own spring
        const hx = t.head.x - root.x, hy = t.head.y - root.y;
        const length = Math.hypot(hx, hy);
        const ux = length > 1e-3 ? hx / length : 1, uy = length > 1e-3 ? hy / length : 0;
        const nx = -uy, ny = ux;
        const sway = 0.65 + 0.35 * Math.sin(time * t.freq + t.phase);
        const trail = -limit((velocity.x * nx + velocity.y * ny) * 0.012, -18, 18);   // a fast cursor drags the body the other way
        const slack = limit(length / 80, 0, 1);
        const turns = t.primary ? 1.15 : 0.6;
        const from = Math.atan2(root.y - (engaged ? cursor.y : t.head.y), root.x - (engaged ? cursor.x : t.head.x));   // it arrives from the button's side

        t.pts[0].x = root.x; t.pts[0].y = root.y; t.pts[0].vx = 0; t.pts[0].vy = 0;
        for (let j = 1; j <= SEGMENTS; j++) {
            const along = j / SEGMENTS;
            const bow = (t.bend * sway + trail) * Math.sin(Math.PI * along) * slack;
            let px = root.x + hx * along + nx * bow, py = root.y + hy * along + ny * bow;
            const c = (j - (SEGMENTS - CURL_POINTS)) / CURL_POINTS;
            if (c > 0 && t.curl > 0.001 && cursor) {
                const turn = from + t.curlDir * c * TAU * turns;
                const radius = t.primary ? lerp(20, 8, c) : lerp(26, 16, c);
                const w = t.curl * smoothstep(0, 0.35, c);
                px = lerp(px, cursor.x + Math.cos(turn) * radius, w);
                py = lerp(py, cursor.y + Math.sin(turn) * radius, w);
            }
            if (j <= STEM_POINTS && length > 14) {   // the stem: the first points are pulled straight out of the edge, so the tendril grows out of the button and then bends
                const out = limit(length / 40, 0, 1) * 0.85 * (1 - (j - 1) / STEM_POINTS);
                px = lerp(px, root.x + t.normal.x * (ROOT_INSET + 3.4 * j), out);
                py = lerp(py, root.y + t.normal.y * (ROOT_INSET + 3.4 * j), out);
            }
            const p = t.pts[j];
            const kp = 0.30 + 0.15 * (1 - along), dp = Math.pow(0.62 + 0.1 * along, s);
            p.vx = (p.vx + (px - p.x) * kp * s) * dp;
            p.vy = (p.vy + (py - p.y) * kp * s) * dp;
            p.x += p.vx * s;
            p.y += p.vy * s;
        }

        // all the way back in: no longer out of the button, so it is not drawn and costs nothing
        if (!engaged && Math.hypot(t.head.x - root.x, t.head.y - root.y) < 0.7 && Math.hypot(t.head.vx, t.head.vy) < 0.05 && t.curl < 0.01
            && t.pts.every(p => Math.hypot(p.x - root.x, p.y - root.y) < 1.2)) {
            t.awake = false;
            t.curl = 0;
        }
        if (t.awake) anyAwake = true;
    }
    sym.asleep = !anyAwake && !engaged;
    return sym;
}

const fmt = n => n.toFixed(1);

/* The outline of a tendril as an SVG path: a smooth tapering strand from its root to a rounded tip, thick where it leaves the button and
   thin at the end, plus a thin highlight along one side. null when it is not out. */
export function tendrilShape(t) {
    if (!t.awake) return null;
    const pts = t.pts;
    let length = 0;
    for (let j = 1; j < pts.length; j++) length += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
    if (length < 1.5) return null;
    const left = [], right = [], mid = [];
    for (let j = 0; j < pts.length; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
        const nx = -ty / tl, ny = tx / tl;
        const along = j / SEGMENTS;
        const flare = 1 + 0.9 * Math.pow(Math.max(0, 1 - along / 0.22), 2);                   // wider where it leaves the button, like liquid drawn up out of it
        const w = (t.width * Math.pow(1 - along, 0.75) + 2.2) * flare * Math.min(1, length / 18) / 2;   // a short stub is thin, so it never looks like a blob
        left.push({ x: pts[j].x + nx * w, y: pts[j].y + ny * w });
        right.push({ x: pts[j].x - nx * w, y: pts[j].y - ny * w });
        mid.push({ x: pts[j].x + nx * w * 0.35, y: pts[j].y + ny * w * 0.35 });
    }
    const side = (list, reverse) => {
        const p = reverse ? [...list].reverse() : list;
        let d = "";
        for (let j = 1; j < p.length - 1; j++) d += `Q${fmt(p[j].x)} ${fmt(p[j].y)} ${fmt((p[j].x + p[j + 1].x) / 2)} ${fmt((p[j].y + p[j + 1].y) / 2)} `;
        return d + `L${fmt(p[p.length - 1].x)} ${fmt(p[p.length - 1].y)} `;
    };
    const tip = pts[pts.length - 1], before = pts[pts.length - 2];
    const dx = tip.x - before.x, dy = tip.y - before.y, dl = Math.hypot(dx, dy) || 1;
    const cap = { x: tip.x + (dx / dl) * 1.6, y: tip.y + (dy / dl) * 1.6 };
    const body = `M${fmt(left[0].x)} ${fmt(left[0].y)} ` + side(left, false) + `Q${fmt(cap.x)} ${fmt(cap.y)} ${fmt(right[right.length - 1].x)} ${fmt(right[right.length - 1].y)} ` + side(right, true) + "Z";
    let shine = `M${fmt(mid[1].x)} ${fmt(mid[1].y)} `;
    for (let j = 2; j < Math.floor(mid.length * 0.85); j++) shine += `L${fmt(mid[j].x)} ${fmt(mid[j].y)} `;
    // a small pool where it leaves the edge, wider along the edge than out of it: the liquid rising up round the foot of the tendril
    const edge = { x: pts[0].x + t.normal.x * ROOT_INSET, y: pts[0].y + t.normal.y * ROOT_INSET };
    const foot = (t.width * 1.9 * Math.min(1, length / 18)) / 2, rise = foot * 0.55;
    const ax = -t.normal.y, ay = t.normal.x;   // along the edge
    const pool = `M${fmt(edge.x - ax * foot)} ${fmt(edge.y - ay * foot)} A${fmt(foot)} ${fmt(rise)} ${fmt(Math.atan2(ay, ax) * 180 / Math.PI)} 1 1 ${fmt(edge.x + ax * foot)} ${fmt(edge.y + ay * foot)} Z`;
    return { body, shine, pool, from: { x: pts[0].x, y: pts[0].y }, to: { x: tip.x, y: tip.y } };
}
