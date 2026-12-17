/* The moving parts of the theme effects (js/core/theme-effects.js), with no drawing and no page: snowflakes that fall for Snow, comets
   that cross the sky for Night and embers that rise for Fire. Each effect is a plain list of particles, advanced by `step(…, dt)` (dt in
   milliseconds), so the movement can be tested. `rand` is Math.random in the page and a fixed sequence in a test. */

export const SNOW_MAX = 77, EMBER_MAX = 34, COMET_MAX = 16;   // a shower: up to sixteen in the sky together   // snow 10% more than the first version; embers 30% fewer than that (48)

/* How many particles a screen this wide gets: fewer on a narrow one, never more than `max`. */
export function particleCount(width, perPixels, max) {
    return Math.max(8, Math.min(max, Math.round(width / perPixels)));
}

/* ---- Snow: flakes drift down, sway a little and come back in at the top ---- */
export function createSnow(width, height, rand = Math.random) {
    return Array.from({ length: particleCount(width, 20, SNOW_MAX) }, () => ({
        x: rand() * width, y: rand() * height, r: 1.1 + rand() * 2.85, vy: 0.022 + rand() * 0.045, sway: 6 + rand() * 14, phase: rand() * 6.28, rot: rand() * 6.28, spin: (rand() - 0.5) * 0.0012, alpha: Math.min(1, (0.35 + rand() * 0.5) * 1.1),
    }));
}

export function stepSnow(flakes, dt, width, height, now, rand = Math.random) {
    for (const f of flakes) {
        f.y += f.vy * dt;
        f.rot += f.spin * dt;   // a slow turn, either way
        f.dx = Math.sin(now / 1600 + f.phase) * f.sway;   // the sway is an offset from the flake's own column, so it never drifts away
        if (f.y - f.r > height) { f.y = -f.r; f.x = rand() * width; }
    }
}

/* The shape of a snowflake: six arms 60 degrees apart, each with a pair of side branches a little over half way out, as lines
   [x1, y1, x2, y2] round the flake's own centre (18 of them), turned by `rot`. A flake smaller than SNOWFLAKE_MIN is too small to show
   any of this and is drawn as a dot. `reach` is how far an arm goes. */
export const SNOWFLAKE_MIN = 1.7;

export function snowflakeLines(reach, rot) {
    const lines = [];
    for (let k = 0; k < 6; k++) {
        const a = rot + k * Math.PI / 3, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
        const mx = ux * reach * 0.55, my = uy * reach * 0.55, along = reach * 0.25, side = reach * 0.25;
        lines.push([0, 0, ux * reach, uy * reach]);
        lines.push([mx, my, mx + ux * along + px * side, my + uy * along + py * side]);
        lines.push([mx, my, mx + ux * along - px * side, my + uy * along - py * side]);
    }
    return lines;
}

/* ---- Fire: embers start low, rise with a sway, shrink and fade as they climb ---- */
export function createEmbers(width, height, rand = Math.random) {
    return Array.from({ length: particleCount(width, 39, EMBER_MAX) }, () => reviveEmber({}, width, height, rand, true));
}

function reviveEmber(e, width, height, rand, scatter) {
    e.x = rand() * width;
    e.y = scatter ? height * (0.5 + rand() * 0.6) : height + 6 + rand() * 30;
    e.r = 1.1 + rand() * 2.1;
    e.vy = 0.028 + rand() * 0.07;
    e.sway = 8 + rand() * 18;
    e.phase = rand() * 6.28;
    e.life = 0;
    e.span = (height * (0.35 + rand() * 0.5)) / e.vy;   // how long it takes to climb its share of the screen
    e.hot = rand() < 0.4;                               // the yellow ones
    e.flick = rand() * 6.28;                            // where it is in its flicker
    return e;
}

export function stepEmbers(embers, dt, width, height, now, rand = Math.random) {
    for (const e of embers) {
        e.life += dt;
        e.y -= e.vy * dt;
        e.dx = Math.sin(now / 900 + e.phase) * e.sway * Math.min(1, e.life / 1200);
        if (e.life >= e.span || e.y < -10) reviveEmber(e, width, height, rand, false);
    }
}

/* The shape of a small flame: a teardrop that stands on the point (0, 0), is `height` tall and about half as wide, and ends in a point
   that leans sideways by `lean` (the flicker moves it). It is one closed outline of four curves, as [command, ...numbers] steps:
   "M" a point, "C" a curve with two control points and an end point. An ember smaller than EMBER_FLAME_MIN is a spark: a dot. */
export const EMBER_FLAME_MIN = 1.5;

export function flameShape(height, lean) {
    const h = height, w = height * 0.27;   // half the width
    return [
        ["M", 0, 0],
        ["C", -w * 1.5, 0, -w * 1.6, -h * 0.42, lean * 0.3 - w * 0.5, -h * 0.68],        // up the left side
        ["C", lean * 0.55 - w * 0.1, -h * 0.84, lean * 0.9, -h * 0.9, lean, -h],         // to the tip
        ["C", lean * 0.9 + w * 0.3, -h * 0.82, w * 1.6, -h * 0.5, w * 1.5, -h * 0.2],    // down the right side
        ["C", w * 1.4, 0, w * 0.6, 0, 0, 0],                                             // round the base and home
    ];
}

/* How visible an ember is: it fades in over its first moments, holds, then fades out as it dies. */
export function emberAlpha(e) {
    const t = Math.min(1, e.life / e.span);
    return Math.max(0, Math.min(1, e.life / 500, (1 - t) * 1.6)) * 0.94;
}

/* ---- Night: a comet shower, from the upper right to the lower left, each with a tail ---- */
export function createComets() {
    return { list: [], nextAt: 300 };
}

/* A comet shower: a steady stream of comets that all fall the same way (down and to the left, a few degrees apart), at different speeds
   and with different tails, and now and then a handful at once. */
function spawnComet(state, width, height, rand) {
    const angle = (153 + rand() * 12) * Math.PI / 180;   // nearly parallel, like a shower from one point in the sky
    state.list.push({
        x: width * (0.25 + rand() * 1.0), y: -20 - rand() * height * 0.3, vx: Math.cos(angle), vy: Math.sin(angle),
        speed: 0.3 + rand() * 0.36, tail: 80 + rand() * 150, age: 0, life: (1300 + rand() * 900) / 0.6,   // 40% slower than at first, and each lives as much longer so it still crosses as far hot: rand() < 0.4,
    });
}

export function stepComets(state, dt, width, height, now, rand = Math.random) {
    if (now >= state.nextAt) {
        const burst = rand() < 0.15 ? 3 : 1;   // now and then three at once
        for (let i = 0; i < burst && state.list.length < COMET_MAX; i++) spawnComet(state, width, height, rand);
        state.nextAt = now + 150 + rand() * 300;   // a new one every 0.15 to 0.45 seconds
    }
    for (const c of state.list) { c.age += dt; c.x += c.vx * c.speed * dt; c.y += c.vy * c.speed * dt; }
    state.list = state.list.filter(c => c.age < c.life && c.x > -c.tail && c.y < height + c.tail);
}

export function cometAlpha(c) {
    const t = c.age / c.life;
    return Math.max(0, Math.min(1, t * 6, (1 - t) * 2.5));
}
