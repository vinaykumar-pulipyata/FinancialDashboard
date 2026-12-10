/* Accessible form fields: a real <label> tied to its control, an optional hint and an inline error that a screen reader reads with the control.
   The look is the existing ".txn-field" (a small label over the control). Text only. */

import { el } from "./util.js";

let formFieldCount = 0;
const nextFieldId = () => `field${++formFieldCount}`;

/* The line that holds a field's problem, made the first time one is needed and tied to the control (aria-describedby), as an alert. */
function errorLineOf(wrap, control) {
    let line = wrap.querySelector(".field-error");
    if (!line) {
        line = el("p", { className: "field-error", id: `${control.id}Error` });
        line.setAttribute("role", "alert");
        wrap.append(line);
        control.setAttribute("aria-describedby", [control.getAttribute("aria-describedby"), line.id].filter(Boolean).join(" "));
    }
    return line;
}

/* A field. label: text over the control. controls: one control, or several shown in a row (the label belongs to the first). hint and error:
   optional lines under it. A control that has no id gets one, so the label's "for" has something to point at. */
export function formField(label, controls, { hint = "", error = "" } = {}) {
    const list = Array.isArray(controls) ? controls : [controls];
    const first = list[0];
    if (!first.id) first.id = nextFieldId();
    const wrap = el("div", { className: "txn-field" }, el("label", { htmlFor: first.id, textContent: label }),
        list.length > 1 ? el("div", { className: "txn-inline" }, ...list) : first);
    if (hint) {
        const note = el("p", { className: "field-hint", id: `${first.id}Hint`, textContent: hint });
        wrap.append(note);
        first.setAttribute("aria-describedby", note.id);
    }
    if (error) setFieldError(wrap, error);
    return wrap;
}

/* The control a field holds. */
function controlOf(wrap) {
    return wrap.querySelector("input") || wrap.querySelector("select") || wrap.querySelector("textarea");
}

/* Shows a problem under a field (or clears it with ""), and marks the control invalid for assistive technology. */
export function setFieldError(wrap, message) {
    const control = controlOf(wrap);
    if (!control) return;
    if (message) {
        errorLineOf(wrap, control).textContent = message;
        control.setAttribute("aria-invalid", "true");
    } else {
        const line = wrap.querySelector(".field-error");
        if (line) line.textContent = "";
        control.removeAttribute("aria-invalid");
    }
}

/* Moves focus to the first control marked invalid inside `root`. Returns it, or null. */
export function focusFirstInvalid(root) {
    const bad = root.querySelector('[aria-invalid="true"]');
    if (bad) bad.focus();
    return bad || null;
}
