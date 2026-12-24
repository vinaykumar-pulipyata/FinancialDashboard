/* Swipe to pay: a track with a thumb the user drags to the far end to confirm a payment (the Pay window of a loan or card). Only
   a full swipe counts (SWIPE_DONE of the way); a shorter one springs back. The thumb is also a button, so Enter or Space confirms
   without a pointer. The track shows what is happening: the label, "Processing...", then "Paid". The swipe only calls `onSwipe`;
   it returns true when the payment was saved (the track then stays "Paid") and false when it was refused (the thumb returns). */

import { svgIcon } from "../core/icons.js";
import { el, wantsLessMotion } from "../core/util.js";

const SWIPE_DONE = 0.9;

export function swipeToPay(label, onSwipe, card = {}) {
    const text = el("span", { className: "swipe-label", textContent: label });
    const thumb = el("button", { className: "swipe-thumb", type: "button" }, svgIcon("arrow-right", { size: 20 }));
    thumb.setAttribute("aria-label", label);
    thumb.dataset.venom = "off";
    const track = el("div", { className: "swipe-track" }, text, thumb);
    // the card slides down into the slot as the thumb moves (--swipe, 0 to 1, set on the box)
    const amount = el("span", { className: "swipe-card-amount", textContent: card.amount || "" });
    const face = el("div", { className: "swipe-card" },
            el("div", { className: "swipe-card-top" },
                el("span", { className: "swipe-card-name", textContent: card.name || "" }),
                el("span", { className: "swipe-card-sub", textContent: card.sub || "" })),
            el("div", { className: "swipe-card-mid" }, el("span", { className: "swipe-chip" }), el("span", { className: "swipe-nfc" })),
            el("div", { className: "swipe-card-bottom" },
                el("span", { className: "swipe-card-digits", textContent: card.digits ? "•••• " + card.digits : "" }),
                amount));
    const stage = el("div", { className: "swipe-stage", "aria-hidden": "true" }, face);
    const box = el("div", { className: "swipe-pay" }, stage, track);
    let busy = false, start = 0, moved = 0, dragging = false;

    const room = () => Math.max(track.clientWidth - thumb.offsetWidth - 8, 1);
    const place = x => { moved = Math.min(Math.max(x, 0), room()); box.style.setProperty?.("--swipe", String(moved / room())); thumb.style.transform = `translateX(${moved}px)`; };
    const back = () => { track.classList.remove("busy"); text.textContent = label; place(0); thumb.disabled = false; busy = false; };

    async function commit() {
        if (busy) return;
        busy = true;
        thumb.disabled = true;
        track.classList.add("busy");
        text.textContent = "Processing...";
        place(room());
        const ok = await onSwipe();
        if (!ok) back();
    }

    thumb.addEventListener("pointerdown", e => {
        if (busy) return;
        dragging = true; start = e.clientX - moved;
        if (thumb.setPointerCapture) thumb.setPointerCapture(e.pointerId);
        track.classList.add("dragging");
    });
    thumb.addEventListener("pointermove", e => { if (dragging) place(e.clientX - start); });
    const release = () => {
        if (!dragging) return;
        dragging = false;
        track.classList.remove("dragging");
        if (moved >= room() * SWIPE_DONE) commit(); else place(0);
    };
    thumb.addEventListener("pointerup", release);
    thumb.addEventListener("pointercancel", release);
    thumb.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); commit(); } });

    return {
        node: box,
        card: face,   // so the caller can paint it in the colour the user gave the real card
        setAmount(textValue) { amount.textContent = textValue; },
        /* Shows "Paid" and waits a moment so the user sees it, unless motion is reduced. */
        async paidFor(amountText) {
            track.classList.remove("busy");
            track.classList.add("paid");
            thumb.replaceChildren(svgIcon("check", { size: 20 }));
            text.textContent = "Paid · " + amountText;
            if (!wantsLessMotion() && typeof requestAnimationFrame === "function") await new Promise(r => setTimeout(r, 700));
        }
    };
}
