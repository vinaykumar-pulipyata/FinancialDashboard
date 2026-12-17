# Look and feel

The side menu, the three themes with their backgrounds and effects, and the motion.

[← Back to the README](../../README.md)

## Side menu

- **Side menu.** A collapsible sidebar down the left side. Open, it lists each action with an icon and a label, **nested under six parent items**; point at a parent and its items open in a flyout beside it (tab into it, or click it on a touch screen, to do the same): Organiser (Reminders, Notes), Categories (Edit / Add categories), Themes (Snow, Night, Fire), Data (Backups, Exchange rates, Export to Excel), Account (Sign out, Change password, Screen lock) and About (the version, and on a line of its own the day it was published). The ☰ button at its top folds it to a narrow bar that shows only the ☰ button, and opens it again; the choice is kept in the browser, and on a window narrower than 900 pixels it starts folded. The page makes room for it, and choosing an item does not fold it.

## Themes

Under Themes in the side menu, three buttons pick **Snow**, **Night** or **Fire**. The choice is kept in the browser (`localStorage["theme"]`); until you make one the page is **Snow**, whatever your computer's light or dark setting is, and the theme is applied before anything is drawn, so there is no flash. Switching reveals the new theme as a circle growing from the exact spot you clicked (not for a person who asked for reduced motion).

- **Snow** (the light theme, with the **Crystal Glass** look). A bright, icy-blue, frosted-glass look on a cool white page: translucent white cards with a soft blur and a lit edge, icy-blue accents, lavender and mint as secondary colours, soft pastel charts and progress bars (mint on track, amber close, coral over), and pale glass level cards in the Accounts view. Behind the cards is an ambient background of soft white, icy-blue and barely-there lavender lights with thin translucent glass sheets and faint reflections. It replaced the old cream-and-teal Light theme. Where the design's pale blues, greens and reds cannot carry text at the 4.5:1 contrast minimum, a deeper step of the same hue is used for text and for fills under white text (the first comment of `css/crystal-theme.css` lists each); the pale colours stay for glows, lines, charts and backgrounds. Blur stays at or under 24 px, and in a browser without backdrop blur the glass turns solid.
- **Night** (the dark theme). A near-black page (`#05070a`) with cards of dark glass, a cyan accent, and a background of cool lights (icy cyan, violet, midnight blue, indigo) with faint curved glass sheets (`css/dark-background.css`). Progress bars are luminous cyan, mint, amber and coral, and the level cards are dark glass tinted with their level's hue. The chart colours have their own dark steps, checked for contrast and colour-blind separation.
- **Fire** (the colour theme, the Charmander palette). A warm peach page, cream cards and a flame-orange accent, with a soft orange, yellow and red glow behind the cards; progress bars in flame orange, sage, honey and coral, and pale peach level cards.

The **login page** (and the screen lock) take the theme this browser used last: a glass card on that theme's background and effects, with its own colours for the field, button and error. The **screen lock** is an opaque cover in every theme and shows that theme's whole background (no figure can show through it).

## Effects

A little motion behind the page, one per theme: **Snow** has falling snowflakes (six-armed, with side branches, turning slowly as they fall; the smallest are dots), **Night** has a comet shower (many comets falling down and to the left at nearly the same angle, with tails, a few at once and now and then a burst), **Fire** has small flames with a hotter core that rise, flicker and fade (the smallest are sparks). It is one canvas behind every card, so it never covers a figure and shows in the gaps and through the translucent cards, including behind the Calendar. It does nothing for a person who asked for reduced motion or more contrast, it pauses while the tab is hidden, it follows the theme as you switch, and it is left out of a print. Developers: [DEVELOPMENT.md](../DEVELOPMENT.md#themes-backgrounds-and-effects).

## Motion

Dialogs and the screen lock fade in, buttons and tiles give a little when pressed, new rows and tiles rise in once (a redraw does not replay it), the Stats rings draw a thin circle first and then swell out into their categories every time you open Stats or change its period, and the net worth figures count up when you show them or the data changes (hidden amounts only ever show the mask). Switching view turns the card over (a little slower than the other motion, on purpose), the calendar slides the way you move months, the sidebar's groups fold, a bar whose value changed slides to its new width, a saved transaction lights up briefly and a deleted one folds away. More:

- **A gliding highlight** under the seven view buttons and under the Calendar's display choices (Calendar, Expenses, Income, Accounts): one pill that stretches towards the one you pick and settles over it.
- **Accounts level cards** lean up to 18° towards the mouse and swing back when it leaves, have a glow on their border that follows the pointer, and **expand** to fill the card when you open a level (and shrink back into the same card with the all-levels button) instead of flipping.
- **Venom buttons.** The primary buttons of forms and dialogs (Save, Next, Unlock, Get started, the confirm button, and the login page's smaller **Sign in** button) are a glossy black symbiote with a silver rim, whatever the theme. At rest the surface has a slow wet swell and a black halo that breathes at the edge. Point at one (or tab to it, or touch it) and it wakes: a silver reflection sweeps across and another follows the cursor, the button leans a hair towards it, and the halo pushes out into living, distorted tendrils. A click sends a ripple out from where you pressed and the halo flares and settles; it never delays the click or a form submit. While it is working (a button marked busy) the surface flows and a small ring turns; a disabled button is dimmed and does not wake. Secondary, ghost and destructive buttons are left alone, and a button with `data-venom="off"` is too. With reduced motion it is a still glossy black button.
- **A glow under the mouse** (a soft accent-coloured spotlight over the whole page; mouse and pen only).
- **Ticking a reminder** sets off a small burst of coloured pieces.
- **The time scrubber's** month bubble sits above the bar and leans with the handle's speed.
- **A loading skeleton** (the outline of the menu, the Coming up boxes, the tabs and a month grid, softly pulsing) shows from the first moment until the data has arrived.

If your computer is set to reduce motion, none of it moves.

## Design foundation

The page is set in **IBM Plex Sans** (the large figures use IBM Plex Serif), served from the app itself, so it needs no network. Figures use tabular digits, so amounts line up in a column. All three themes are defined by design tokens (colours, type, spacing, corners, shadows) in `css/tokens.css` and the theme files; income and over-budget colours are tuned for contrast in each. Every icon comes from one SVG sprite (no emoji). Details for developers are in [DEVELOPMENT.md](../DEVELOPMENT.md#design-tokens-fonts-and-icons).

- **Screens.** The dashboard is for desktop, laptop and tablet browsers, **768 pixels wide or more**; it has no phone layout. On a wide monitor the content stays about 1440 pixels wide, centred. On a tablet in portrait the side menu is a narrow rail, and a button on it opens the full menu on top of the page (today the menu folds to a small button below 900 pixels).

- **Dialogs, messages and questions (the "Quiet Ledger" redesign, step 2).** Every popup now behaves the same way for the keyboard and for screen readers: focus goes into it, Tab stays inside it, the page behind cannot be reached, **Escape closes it** (except the first-run password and the screen lock) and focus goes back to where you were. Popups can open on top of each other, and the **screen lock always stays on top** of everything. A long form keeps its title and its Save button in view and scrolls in between. The browser's own "are you sure" boxes are replaced by a dialog in the dashboard's own style: Cancel, the X and Escape all mean no, and a delete puts the focus on Cancel. Messages such as "saved" or a failure appear as small notices at the bottom right: an error stays until you close it, others fade after a few seconds. The small "i" notes open with a click or the keyboard as well as on hover, and the Income | Expense | Transfer and Calendar | Expenses | Income choices work with the arrow keys.
