/* Where the Venom button's tendril goes (js/core/venom.js, css/venom.css): the geometry only, no page. The tendril grows out of the button
   towards the cursor while the cursor is near the button but not on it, longer the closer it gets and almost touching it, and goes
   back in when the cursor is far away or over the button. */

const VENOM_RANGE = 170;   // how far from the button's edge the cursor is noticed, in pixels
const VENOM_GAP = 5;       // the tip stops this far short of the cursor
const VENOM_MAX = 420;     // the tendril's own length in the stylesheet (its width before it is scaled)

/* box: the button's rectangle { left, top, width, height }; x, y: the cursor. Gives { k, angle }: k is 0 to 1, how much of the tendril's full
   length is out (0: tucked away), and angle is the direction from the button's centre to the cursor, in degrees. */
export function tendril(box, x, y) {
    const none = { k: 0, angle: 0 };
    if (!box || !box.width || !box.height) return none;
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const dx = Math.max(box.left - x, 0, x - (box.left + box.width)), dy = Math.max(box.top - y, 0, y - (box.top + box.height));
    const away = Math.hypot(dx, dy);   // from the cursor to the button's nearest edge; 0 when the cursor is over the button
    if (away <= 0 || away >= VENOM_RANGE) return none;
    const vx = x - cx, vy = y - cy, length = Math.hypot(vx, vy) || 1;
    const ux = vx / length, uy = vy / length;
    const toEdge = Math.min(box.width / 2 / Math.max(Math.abs(ux), 1e-6), box.height / 2 / Math.max(Math.abs(uy), 1e-6));   // centre to edge, that way
    const eagerness = 1 - away / VENOM_RANGE;                             // 0 at the edge of the range, 1 at the button
    const out = Math.max(0, away - VENOM_GAP) * eagerness;                   // how far past the button's edge it reaches
    return { k: Math.min(1, (toEdge + out) / VENOM_MAX), angle: Math.atan2(vy, vx) * 180 / Math.PI };
}
