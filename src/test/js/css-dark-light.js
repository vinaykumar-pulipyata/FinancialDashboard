/* The style sheets as they were for Dark and Light alone. Since the Color-parity step every Light rule has a Color twin (", :root[data-theme="color"] ..." in the
   same selector list, the :is() lists name Color too, and the surface tiers lost their :not(color) guard). The structural tests of the Dark and Light recipes (their
   exact selectors and order) read the sheets through this, so they keep checking what they were written to check; color-parity.test.js checks the twins. */
function stripColorTwins(text) {
    return text
        .replace(/,\s*:root\[data-theme="color"\][^,{}]*?(\s*)(?=[,{])/g, "$1")                              // a twin appended to a list (the space before the "{" stays)
        .replace(/, \[data-theme="color"\]\)/g, ")")                                                      // :is([data-theme="dark"], [data-theme="light"], [data-theme="color"])
        .replace(/:root (\.tier-(?:glass-hero|glass-float|solid-lit|solid-dense)(?:::after)?)/g, ':root:not([data-theme="color"]) $1');   // the guards the tiers had
}
module.exports = { stripColorTwins };
