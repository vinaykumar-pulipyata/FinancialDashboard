/* Three themes: Snow (the light one, data-theme="light", with the Crystal Glass look), Night (dark) and Fire (color). This file is loaded in the <head>, before anything is drawn, so the right theme is on
   the page from the first moment (no white flash). The choice is kept in this browser; until one is made the computer's own
   light / dark setting decides (Color is only ever chosen). The colours themselves are CSS variables (css/base.css,
   css/charts.css, css/color-theme.css) under :root[data-theme="dark"] and :root[data-theme="color"]. */

const THEME_KEY = "theme";
const THEMES = ["light", "dark", "color"];   // "light" is the Crystal Glass theme: data-theme="light" plus data-skin="crystal" (css/crystal-theme.css)

function systemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function savedTheme() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        return THEMES.includes(saved) ? saved : saved === "crystal" ? "light" : null;   // "crystal" was the name for a few days: it is the light theme now
    } catch (e) {
        return null;   // storage can be blocked; the theme then simply follows the computer
    }
}

function currentTheme() {
    const theme = document.documentElement.dataset.theme;
    return THEMES.includes(theme) ? theme : "light";
}

/* The three buttons in the menu: the one for the theme on show is pressed. */
function paintThemeButtons() {
    for (const theme of THEMES) {
        const button = document.getElementById("theme-" + theme);
        if (button) button.setAttribute("aria-pressed", String(currentTheme() === theme));
    }
}

function applyTheme(theme) {
    const root = document.documentElement;
    root.dataset.theme = theme;
    if (theme === "light") root.dataset.skin = "crystal"; else delete root.dataset.skin;   // the Light theme is Crystal Glass: its tokens are set under data-skin (css/crystal-theme.css)
    paintThemeButtons();
}

/* The new theme is revealed as a circle growing from the exact spot of the click (the View Transitions API: the browser keeps a
   picture of the old page and the new theme grows over it). Without the API, with reduced motion, or when the theme does not
   change, the switch is immediate as before. A click from the keyboard has no spot, so the centre of the button is used. */
function revealFrom(event, button) {
    let x = event && event.clientX, y = event && event.clientY;
    if (!x && !y && button && button.getBoundingClientRect) {
        const box = button.getBoundingClientRect();
        x = box.left + box.width / 2;
        y = box.top + box.height / 2;
    }
    return { x: x || 0, y: y || 0 };
}

function chooseTheme(theme, event, button) {
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch (e) {
        // not saved: it lasts until the page is reloaded
    }
    const canAnimate = typeof document.startViewTransition === "function" && theme !== currentTheme()
        && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (!canAnimate) {
        applyTheme(theme);
        return;
    }
    const { x, y } = revealFrom(event, button);
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = document.startViewTransition(() => applyTheme(theme));
    transition.ready.then(() => {
        document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 715, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => { /* the theme is already applied; only the animation was skipped */ });
}

/* Wires the menu buttons, and follows the computer's setting while no choice has been made. */
function initTheme() {
    paintThemeButtons();
    for (const theme of THEMES) {
        document.getElementById("theme-" + theme).addEventListener("click", event => chooseTheme(theme, event, event.currentTarget));
    }
    if (window.matchMedia) {
        window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
            if (!savedTheme()) applyTheme(systemTheme());
        });
    }
}

applyTheme(savedTheme() || systemTheme());

/* The sidebar's state (header-menu.js keeps it up to date afterwards) is on the page from the first paint too, so the page's left padding does not animate from the
   wrong width while the dashboard loads (that moved the whole Calendar at tablet widths: P1-4R5, layout shift). The same rule as header-menu.js. */
(function applySidebarEarly() {
    try {
        let saved = null;
        try { saved = localStorage.getItem("sidebar"); } catch (e) { saved = null; }
        const state = saved === "open" || saved === "collapsed" ? saved : (window.innerWidth && window.innerWidth < 900 ? "collapsed" : "open");
        document.documentElement.dataset.sidebar = state;
    } catch (e) {
        // the menu script sets it later
    }
})();
