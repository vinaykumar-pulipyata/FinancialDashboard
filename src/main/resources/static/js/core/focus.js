/* Focus management for dialogs: what can take focus, keeping Tab inside a dialog, and putting focus back where it came from. Used by
   dialog.js; it knows nothing about which dialogs exist. */

export const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';

/* A node counts as shown unless the browser says it takes no room (display: none somewhere above it). A test page has no layout, so it counts. */
export function isShown(node) {
    return typeof node.getClientRects !== "function" || node.getClientRects().length > 0;
}

/* Everything inside `root` that the keyboard can reach, in page order. */
export function focusableIn(root) {
    return [...root.querySelectorAll(FOCUSABLE)].filter(node => !node.disabled && isShown(node));
}

/* Moves focus to `preferred` when it can take it, else to the first thing inside `root`, else to `root` itself. Returns what got the focus. */
export function focusFirst(root, preferred = null) {
    const target = (preferred && isShown(preferred) && !preferred.disabled ? preferred : focusableIn(root)[0]) || root;
    if (target === root && !root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
    target.focus();
    return target;
}

/* Keeps Tab and Shift+Tab inside `root`: from the last thing the next stop is the first, from the first (with Shift) the last. Returns true
   when it took over the key. */
export function trapTab(event, root) {
    if (event.key !== "Tab") return false;
    const list = focusableIn(root);
    if (list.length === 0) {
        event.preventDefault();
        focusFirst(root);
        return true;
    }
    const first = list[0], last = list[list.length - 1], active = document.activeElement;
    const inside = !!active && root.contains(active);
    if (event.shiftKey && (!inside || active === first)) {
        event.preventDefault();
        last.focus();
        return true;
    }
    if (!event.shiftKey && (!inside || active === last)) {
        event.preventDefault();
        first.focus();
        return true;
    }
    return false;
}

/* Gives focus back to the thing that opened a dialog, if it is still on the page and can be reached. Returns whether it did. */
export function restoreFocus(node) {
    if (!node || node.isConnected === false || !isShown(node) || typeof node.focus !== "function") return false;
    node.focus();
    return true;
}
