/* Finding a drawn mark in a node of the stand-in page: an <svg><use href="#i-NAME"> inside it (js/core/util.js iconMark, core/icons.js svgIcon). */
const hasIcon = (node, name) => node.find(n => n.attrs && n.attrs.href === "#i-" + name).length > 0;
module.exports = { hasIcon };
