/* The time scrubber's maths (pure): which months it can go back to and what the Net worth figures were at the end of one. The figures come from the
   same month-end series the Net worth graph draws (assets without Receivables, liabilities, and their difference), so a past figure always agrees with
   the graph. Nothing here changes data. */

/* The steps of the slider, oldest first: the months of the series. The last one is the month running now (today). */
export function scrubSteps(series) {
    return series.map(p => ({ key: p.month, label: p.label }));
}

/* { total, assets, debt } at the end of a month, or null when the series has no such month. */
export function figuresAt(series, key) {
    const p = series.find(x => x.month === key);
    return p ? { total: Number(p.netWorth), assets: Number(p.assets), debt: Number(p.liabilities) } : null;
}

/* The last day of a month ("yyyy-mm" to "yyyy-mm-dd"), for the account tiles. */
export function monthEnd(key) {
    const [y, m] = key.split("-").map(Number);
    return `${key}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
}
