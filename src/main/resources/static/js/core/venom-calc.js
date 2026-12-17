/* The plain geometry of the Venom buttons (js/core/venom-physics.js, js/core/venom.js), with no page: how far the cursor is from a
   button, and where a line from the button's centre leaves its edge. Boxes are { left, top, width, height } in the same pixels as the
   cursor (the viewport's). */

export const VENOM_RANGE = 138;   // how far from a button's edge its symbiote notices the cursor, in pixels

/* From the cursor (x, y) to the nearest point of the box: 0 when the cursor is over it. */
export function distanceOutside(box, x, y) {
    if (!box || !box.width || !box.height) return Infinity;
    const dx = Math.max(box.left - x, 0, x - (box.left + box.width));
    const dy = Math.max(box.top - y, 0, y - (box.top + box.height));
    return Math.hypot(dx, dy);
}

/* The point where a line from the box's centre, at `angle` (radians, 0 is to the right, y points down), leaves the box. */
export function edgePoint(box, angle) {
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const toEdge = Math.min((box.width / 2) / Math.max(Math.abs(ux), 1e-6), (box.height / 2) / Math.max(Math.abs(uy), 1e-6));
    return { x: cx + ux * toEdge, y: cy + uy * toEdge };
}
