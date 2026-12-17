# Look and feel

The side menu, the three themes and the motion.

[← Back to the README](../../README.md)

- **Side menu.** A collapsible sidebar down the left side. Open, it lists each action with an icon and a label, **nested under six parent items**; point at a parent and its items open in a flyout beside it (tab into it, or click it on a touch screen, to do the same): Organiser (Reminders, Notes), Categories (Edit / Add categories), Themes (Light, Dark, Color), Data (Backups, Exchange rates, Export to Excel), Account (Screen lock, Change password) and About (the version, and on a line of its own the day it was published). The ☰ button at its top folds it to a narrow bar that shows only the ☰ button, and opens it again; the choice is kept in the browser, and on a window narrower than 900 pixels it starts folded. The page makes room for it, and choosing an item does not fold it.

- **Color theme.** Under Themes, three buttons pick **Crystal Glass**, **Dark** or **Color** (a bright theme with a teal accent and a mint-to-peach page). The choice is kept in the browser (`localStorage["theme"]`); until you choose, Light or Dark follows the computer.

- **Crystal Glass theme.** It replaced the old cream-and-teal Light theme (the first button under Themes, and what a computer set to light gets). A bright, icy-blue, frosted-glass look on a cool white page (`css/crystal-theme.css`). It is the `light` theme with a skin (`data-theme="light"` plus `data-skin="crystal"`), so the layout and every Light rule stay exactly as they are and only the design tokens change: the colours, the glass materials (Crystal, Frost, Clear and Highlight), shadows, radii, the chart palette (icy blue, lavender, mint, silver) and the focus ring. Where the design brief's blues, greens and reds are too pale to carry text, a deeper step of the same hue is used for text and for fills under white text (the file's first comment lists each). Blur stays at or under 24px, and where the browser has no backdrop blur the glass is made solid.
- **Dark theme.** The **Dark** item in the menu switches to it. The choice is kept in the browser; until you
  make one the page follows your computer's setting, and it is applied before anything is drawn, so there is no flash.
  The chart colours have their own dark steps, checked for contrast and colour-blind separation.

- **Motion.** Dialogs and the screen lock fade in, buttons and tiles give a little when pressed, new rows and tiles rise
  in once (a redraw does not replay it), the Stats rings draw a thin circle first and then swell out into their categories every time you open Stats or change its period, and the net worth figures count up when you show them
  or the data changes (hidden amounts only ever show the mask). Switching view settles the new view in after the card
  turns, the calendar slides the way you move months, the sidebar's groups fold, a bar whose value changed slides to its
  new width, a saved transaction lights up briefly and a deleted one folds away. If your computer is set to reduce motion, none of it moves.

- **Design foundation (the "Quiet Ledger" redesign, step 1).** The page is set in **IBM Plex Sans** (the large figures will use IBM Plex Serif), served from the app itself, so it needs no network. Figures use tabular digits, so amounts line up in a column. All three themes are now defined by design tokens (colours, type, spacing, corners, shadows) in `css/tokens.css`; the light theme's accent is a deeper blue, income and over-budget colours are re-tuned for contrast, and the Color theme is a flat mint page (the peach corner is gone). Every icon will come from one SVG sprite instead of emoji. This step changes colours and the font only; no screen has been rearranged yet. Details for developers are in [DEVELOPMENT.md](../DEVELOPMENT.md#design-tokens-fonts-and-icons).

- **Screens.** The dashboard is for desktop, laptop and tablet browsers, **768 pixels wide or more**; it has no phone layout. On a wide monitor the content stays about 1440 pixels wide, centred. On a tablet in portrait the side menu is a narrow rail, and a button on it opens the full menu on top of the page (a later step of the redesign; today the menu folds to a small button below 900 pixels).

- **Dialogs, messages and questions (the "Quiet Ledger" redesign, step 2).** Every popup now behaves the same way for the keyboard and for screen readers: focus goes into it, Tab stays inside it, the page behind cannot be reached, **Escape closes it** (except the first-run password and the screen lock) and focus goes back to where you were. Popups can open on top of each other, and the **screen lock always stays on top** of everything. A long form keeps its title and its Save button in view and scrolls in between. The browser's own "are you sure" boxes are replaced by a dialog in the dashboard's own style: Cancel, the X and Escape all mean no, and a delete puts the focus on Cancel. Messages such as "saved" or a failure appear as small notices at the bottom right: an error stays until you close it, others fade after a few seconds. The small "i" notes open with a click or the keyboard as well as on hover, and the Income | Expense | Transfer and Calendar | Expenses | Income choices work with the arrow keys.

