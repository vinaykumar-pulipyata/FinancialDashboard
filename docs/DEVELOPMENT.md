# Development: project layout, REST API, tests and limits

[← Back to the README](../README.md)

## Project layout

```
src/main/java/com/learning/spring/financialdashboard/
  controller/   thin REST controllers under /api
  service/      all the rules (accounts, transactions, Ledger, portfolios, jewellery, loans, net worth, budgets, notes, reminders, backups, export)
  repository/   Spring Data repositories
  model/        JPA entities
  config/       security (sign-in, the sign-in throttle, the allowed host, the cross-site header), request logging, the H2 shutdown option, scheduling
  startup/      start-up runners (category seeding, Ledger repair, backups)
  exception/    ValidationException (400) and NotFoundException (404), returned as {"error": "..."}
src/main/resources/static/
  Dashboard.html       the page shell
  panels/*.html        one fragment per view or popup, loaded into the shell
  css/ js/core js/panels   styles and scripts (ES modules; js/app.js imports the rest), one file per panel; the themes are in css/color-theme.css, crystal-theme.css, dark-background.css, theme-accents.css and theme-effects.css
  fonts/ icons/        the self-hosted IBM Plex font files and the licences of the fonts and of the icon shapes
src/main/resources/db/migration   the Flyway migrations that build and change the database
src/test/java            the Java tests (in-memory H2, never your real data)
src/test/js              the JavaScript tests (Node's built-in runner, nothing to install)
scripts/load-demo-data.py
docs/SPEC.md           the living specification and dated change log
docs/features/*.md     the details of each feature (the README links to them)
docs/SETUP.md, docs/OPERATIONS.md, docs/DEVELOPMENT.md, docs/MONEY-MANAGER-IMPORT.md   setup, running and backups, this page, the Money Manager import
```

The front end has no framework and no build step. `js/app.js` loads each fragment into its slot and then wires every
panel. The scripts are ES modules: `Dashboard.html` loads `js/app.js` as the one module and each file imports what it uses.

## Design tokens, fonts and icons

The look is defined once, in `css/tokens.css` (the base and Dark), `css/color-theme.css` (Fire), `css/crystal-theme.css` (Snow, the light theme's skin) and `css/theme-accents.css` (bars and level cards for Night and Fire): colours (`--color-*`, `--group-*`), type (`--font-*`, `--t-*`, `--lh-*`), space (`--space-4` is 4px), shape (`--radius-*`), elevation (`--shadow-*`), stacking (`--z-*`), layout and motion. The older names the style sheets use (`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--border`, `--green`, `--red`, `--yellow` and the three `-fill` ones) are aliases of these in `base.css`, so a new style sheet should use the `--color-*` names. The dark page and card (`#05070a`, `#171d26`), the chart colours and the heatmap steps are pinned by `dark-theme.test.js` and are not tokens; `chart-palette.test.js` checks that neighbouring chart colours stay tellable apart. The motion durations and curves (`--dur-*`, `--ease-*`) are one set in `tokens.css`. The Luminous Ledger tokens (a violet and a gold accent, glass fills, hairline, lit rim, glass shadow, glows, the two ambient fields, the Calendar stage and cell surfaces, three radii) are in `tokens.css` too, are used by the glass surfaces, and are checked by `luminous-tokens.test.js` (existence, the approved values, the set of values Fire sets, contrast including on glass at the strongest point of the field). `design-tokens.test.js` checks the contrast of every theme (4.5:1 text, 3:1 control edges and focus rings). The Dark and Light themes also paint a static ambient field behind the page (`body::before` in `base.css`, from `--field-dark` / `--field-light`; none in Color, increased contrast, forced colors or print), and `components.css` defines four surface tiers (`.tier-glass-hero`, `.tier-glass-float`, `.tier-solid-lit`, `.tier-solid-dense`, with fallbacks for no `backdrop-filter`, reduced transparency, increased contrast and forced colors) that no component uses yet; `luminous-field.test.js` pins both, including the blur budget. In Dark and Light the page title and section titles use the text colour with a lit rule (the header's and each title's own background, `base.css`), and the calendar's round `+` is the accent action fill, not red (`workspace.css`); the Color theme keeps its accent titles and red `+`. `luminous-headings.test.js` pins both. The Calendar screen uses the tiers in Dark and Light: `tier-glass-float` on the rail, `tier-glass-hero` on the Coming up bar and the month band (`.cal-band` in `panels/calendar.html`), `tier-solid-lit` on the stage card (`#wsCard`, toggled by `showWorkspaceView`); every tier rule is guarded with `:not([data-theme="color"])`, and `luminous-calendar.test.js` pins this and the Dark/Light-only scoping. The dock's frost is a blur on an empty `::before` layer (`--glass-blur-soft`, above 1100px), never on the dock itself, which is what keeps scrolling smooth.

- **Fonts.** IBM Plex Sans (400, 500, 600) and IBM Plex Serif (500), each as a `latin` and a `latin-ext` woff2 file in `static/fonts/` (the rupee sign U+20B9 is only in `latin-ext`), declared in `css/fonts.css` with `font-display: swap`; `Dashboard.html` preloads four Sans files: Latin 400 and 600 (every page) and Latin Extended 400 and 600 (the rupee sign, which scripts draw once the data arrives, so it would otherwise show in a fallback font first). They come from Fontsource (`@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-serif` 5.x, SIL Open Font License, text in `fonts/LICENSE.txt`); to update them, copy the new `*-latin-*-normal.woff2` and `*-latin-ext-*-normal.woff2` files over the ones with the same weight and keep the `unicode-range` lines. Plex's digits are all the same width, so figures line up without an OpenType feature. **Weights:** only 400, 500 and 600 are loaded, so style sheets use `var(--fw-regular)`, `var(--fw-medium)` or `var(--fw-semibold)` (600) and never 700 to 900, which would render as 600 anyway (`design-tokens.test.js` fails otherwise); `h1` to `h6`, `th`, `b` and `strong` are set to 600 in `base.css` for the same reason; the one exception is the 900 on `.ledger-toggle`, whose arrows a system font draws. `fonts/LICENSE.txt` also carries IBM's own copyright notice ("Copyright © 2017 IBM Corp. with Reserved Font Name \"Plex\"", from the official `@ibm/plex-sans` package) above the licence files that came with the font files.
- **Native executable.** Files under `static/` need no hint: Spring Boot registers `static/**`, `META-INF/resources/**` and the like for the native image (`WebResourcesRuntimeHints`), and `scripts/smoke-test.sh` now fetches a font from each family, the file with the rupee sign, the token style sheet and the icon sprite and checks they are real woff2 files and the sprite has its symbols, so a native build that dropped one would fail there.
- **Icons.** One inline sprite, `panels/icons.html` (loaded by the shell like a panel), with a `<symbol id="i-<name>">` per icon, shapes from Lucide (ISC, `icons/LICENSE.txt`). `svgIcon(name, { size, label, className })` in `js/core/icons.js` builds the `<svg><use href="#i-name"></svg>` with `createElementNS` (never markup), accepts only the names in `ICON_NAMES` (an unknown one draws a neutral dashed circle and logs one code, never the name), and hides the icon from screen readers unless it has a `label`. `.icon` in `css/utilities.css` sets the line style, and `initIcons` logs `icons.sprite-missing` if the sprite did not load. To add an icon: add its symbol to `panels/icons.html` and its name to `ICON_NAMES` (`icons.test.js` fails if they differ).
- **Money type.** `.money` (tabular figures, one line) and `.money-hero` (the serif display size) in `css/utilities.css`; the same tabular, one-line rule also covers the classes that already hold an amount (`.amt`, `.num`, `.cal-amt`, `.lt-total`, ...). (A smaller rupee sign and paise on counted figures is not built: the count-up writes plain text.)

## Themes, backgrounds and effects

The three themes are **Snow** (`data-theme="light"`), **Night** (`dark`) and **Fire** (`color`); only the labels changed from Light, Dark and Color, so the button ids (`#theme-light`, `#theme-dark`, `#theme-color`), the `data-theme` values and the saved `localStorage["theme"]` are the same (a saved `crystal`, from the days Crystal Glass had its own button, means Snow).

- **Snow is Crystal Glass, a skin of the light theme.** `js/core/theme.js` (a plain script in the head) sets `data-theme="light"` together with `data-skin="crystal"`; every Light rule and test still applies and `css/crystal-theme.css` (after `color-theme.css`) only sets tokens and visual properties (colours, the four glass materials, shadows, radii, the chart palette, the progress-bar and level-card colours, the focus ring). Where the design brief's colours fail 4.5:1 for text, deeper steps are used (listed at the top of the file). A token that a Light rule uses and that should look different in Snow must be given a value there. `crystal-theme.test.js` checks the switch, the contrast, that no layout property is set, the solid fallback without `backdrop-filter`, the ambient background and the opaque lock cover.
- **Backgrounds.** Two fixed, click-through, static layers behind every card: `body::before` (`css/base.css`: the lights, from `--field-light` for Snow, `--dark-field` set in `css/dark-background.css` for Night and `--field-color` for Fire) and `body::after` (the glass sheets and reflections: `--crystal-waves`, `--dark-waves`). They have no animation, blur or filter, are hidden for increased contrast, forced colours and print, and are simpler under 768 px. The page black `#05070a` and the dark card `#171d26` are untouched (the chart colours were checked on them).
- **The screen lock stays opaque.** `.lock-screen` is a `.modal-overlay`, so any rule that restyles `.modal-overlay` for a theme must not reach it: each theme has an explicit `.modal-overlay.lock-screen` rule that paints that theme's background over the solid page colour.
- **Progress bars and level cards.** `--bar-*` pairs and `.usage-fill` glows per theme, and the level cards (`--lv-tint` for Snow and Fire, `--tile-hue` for Night): Snow's are in `crystal-theme.css`, Night's and Fire's in `css/theme-accents.css`. `theme-accents.test.js` checks the contrast of the text on every card.
- **Effects.** `js/core/theme-effects.js` draws one canvas (`.theme-fx`, `css/theme-effects.css`, behind every card, click-through) with `requestAnimationFrame`: snowflakes, a comet shower or flames by theme. The movement and the shapes are pure functions in `js/core/theme-effects-calc.js` (`createSnow`/`stepSnow`/`snowflakeLines`, `createComets`/`stepComets`, `createEmbers`/`stepEmbers`/`flameShape`; counts, caps and speeds are constants at the top), tested in `theme-effects.test.js`. The two colours of the theme (and the flame core) are `--fx-a`, `--fx-b` and `--fx-c` on the canvas. It stops for `prefers-reduced-motion` and `prefers-contrast: more`, pauses while the tab is hidden, and follows `data-theme` through a `MutationObserver`. The view card has no `backdrop-filter` and the Calendar stage and cells are translucent, so the effects show behind the Calendar.
- **Smaller motion pieces** (all off for reduced motion): `core/tab-indicator.js` (the pill that glides under the view buttons and the Calendar's display chips: `createTabIndicator(row, buttonSelector, pillClass)`, `move(true)` glides), `core/tilt.js` (`attachTilt(host, target, card, max = 18)`: the pointer is read on a cell that never moves, never on the leaning card), `core/expand.js` (`expandFrom` and `collapseInto`: a shape in the card's colour grows to the card and shrinks back, with the view switched with `showWorkspaceView(view, { turn: false })` instead of a flip), `core/spotlight.js` (the mouse glow), `core/celebrate.js` (the burst when a reminder is ticked), the time scrubber's bubble (`--tilt`) and the loading skeleton (`#pageSkeleton` in `Dashboard.html`, `css/skeleton.css`, removed by `showDashboard()` in `setup-wizard.js`).
- **Checking it by eye.** `tools/visual` can replay the app from recorded data and take pictures in every theme without a server ([its README](../tools/visual/README.md)).

## Shared components (dialogs, toasts, popovers, segmented controls, form fields)

Phase 2 of the "Quiet Ledger" redesign. The look is `css/components.css` (loaded right after `base.css`, so every later style sheet still wins over it); the behaviour is in `js/core/`. Desktop and tablet only: there is no phone layout, and a touch tablet (`pointer: coarse`) gets 44px targets and 16px inputs.

- **Dialogs** (`core/dialog.js`, `core/focus.js`). Every popup is a `.modal-overlay` that its panel shows and hides by removing and adding `.hidden`; `initDialogs()` (first step at start-up) watches them, so a panel needs no extra code. Each gets `role="dialog"`, `aria-modal` and a name from its `<h2>`; focus goes in (to the field the panel focused, else the first field of `.modal-body`); Tab and Shift+Tab stay inside; the rest of the page is made `inert`; **Escape presses the popup's visible `.modal-close`** (so its own close code runs; a popup whose close button is hidden, such as the first-run password, ignores Escape) and closing returns focus to what opened it. Dialogs can be opened on top of each other (only the top one answers; closing restores focus step by step). **The screen lock (`.lock-screen`) is always the top dialog**: everything under it, toasts included, is inert, Escape never closes it, and a dialog opened while it is up is placed under it. An inner field that uses Escape itself (the inline "+ Add" forms) must call `event.preventDefault()`. A dialog with a `.modal-body` is laid out as header, scrolling body, sticky footer, at most the window's height less 24px each side, so Save is always reachable (1024x768 included).
- **Questions** (`confirmDialog`, `promptDialog` in `core/dialog.js`, markup in `panels/confirm-dialog.html`) replace the browser's `confirm()` and `prompt()`. `await confirmDialog({ title, message, confirmLabel, danger })` is `true` only when the main button is pressed; Cancel, the X and Escape give `false`, and so does a page with no dialog, so nothing is done by accident. `danger: true` (anything that cannot be undone) gives a red button and puts the focus on Cancel. `promptDialog({ message, label, value })` gives the text typed (possibly `""`) or `null`. Only one question is open at a time; a second waits. A `confirm()` that used to be a plain `if` is now `if (!(await confirmDialog(...))) return;` in an `async` function; nothing between the question and the action may depend on state the question could change. `tests/confirm-flows.test.js` checks, for the destructive flows, that No sends nothing and Yes sends the same request as before.
- **Toasts** (`core/toast.js`) replace `alert()`: `toast(message, { kind, sticky, duration, action })` and `toastError(message)`. An error stays until it is closed (so a failed operation cannot be missed); other messages stay at least 5 seconds (more for a long text, at most 12), pause under the pointer or keyboard focus, and the same message again is counted (`×2`). At most three timed messages at once; errors are never pushed off. Errors are `role="alert"`, the rest `role="status"`. Text only. A decision is never a toast.
- **Popovers** (`core/popover.js`): `attachPopover(trigger, panel)` and `infoTag(text)` (the small "i"). They open on click, Enter or Space as well as on hover and focus; Escape or a click elsewhere closes; one at a time; clamped to the window. The six "i" tags of the cards use `infoTag`.
- **Segmented controls** (`core/segmented.js`): `enhanceSegmented(group)` makes an existing row of chips a radio group (roving Tab stop, arrow keys, Home and End, `aria-checked` kept in step with `.active`), so the page's own click handlers keep working; `segmented({ options, value, onChange })` builds a new one. Used for Income | Expense | Transfer and Calendar | Expenses | Income.
- **Form fields** (`core/form.js`): `formField(label, controls, { hint, error })` gives a real `<label for>`, ties a hint and an error (`role="alert"`, made only when there is a problem) to the control, and `setFieldError` / `focusFirstInvalid` use them. `field()` in `transaction-form.js` is built on it, and the static panels' captions are `<label for>` now. Every control in a fragment must have a label, an `aria-label` or sit inside a label (`components-static.test.js`).
- **Buttons and inputs** (`components.css`): `.btn` with `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger` (`.btn-delete` is the outlined red one), size `.btn-sm`, and `aria-busy="true"` for a button that is working; `.input`, `.select`, `.textarea` and the existing form fields have a visible edge (3:1).
- **Tests:** `dialog`, `toast`, `popover`, `segmented` and `form` have their own test files; `confirm-flows.test.js` and `components-static.test.js` are the regression guards. The test page's `alert` and `confirm` are gone: it provides `toast`, `toastError`, `confirmDialog`, `promptDialog` and `infoTag` stubs, and a test sets `confirmDialog = async () => false` to say No.

## REST API

Everything is under `/api` and needs the sign-in once a password is set. Refusals (400) and missing things (404) come back as `{"error": "message"}`; an unexpected failure or malformed JSON gets Spring Boot's own error body.

| Area | Endpoints |
|---|---|
| Auth | `GET /auth/status`, `POST /auth/password` (first run only), `PUT /auth/password`, `POST /auth/verify` |
| Accounts | `/accounts` (list, get, create, update, delete, `/{id}/deactivate`, `/{id}/activate`), `POST /setup/accounts` |
| Transactions | `/transactions` (list, create, update, delete; `tags` is optional in the body: left out = worked out by the app, a list = exactly those; `POST /transactions/suggest-tags` with `{categoryId, note, description}` returns the tags a transaction would get and saves nothing) |
| Categories | `/categories` (list with `?kind=`, create, update, delete, `/{id}/deactivate`, `/{id}/activate`) |
| Credit cards, vehicles, fixed loans | `/credit-cards`, `/vehicles`, `/debts` (list; `PUT /debts/{accountId}` with `{emiAmount}`, left out = custom) |
| Emergency Fund | `GET`/`PUT /emergency-fund` |
| Ring-fence | `POST`/`DELETE /ring-fences/{accountId}` |
| Ledger | `/ledger` (get, `setup`, `buckets`, `fund`, `pay`, `interest`, `transfer`, `buckets/{id}/close`, `fundings/{transactionId}`) |
| Investments | `/portfolios/{MUTUAL_FUNDS or SHARES}` (get, `setup`, `holdings`, `invest`, `stats`, `holdings/{id}` and its `value`, `withdraw`, `dividend`) |
| Loans | `GET /loans`, `/borrowers` (create, update, delete) |
| Jewellery | `/jewellery` (get, `setup`, `items` (create, `PUT`/`DELETE` on `items/{id}`), `items/{id}/sell`) |
| Net worth | `GET /net-worth?months=` |
| Budgets | `GET /budgets` (all), `PUT /budgets` (`{categoryId, amount}`: sets or replaces the monthly limit of an expense category, main or sub, or of all spending when `categoryId` is left out), `DELETE /budgets/{id}` |
| Reminders | `GET /reminders` (all, oldest day first), create, update (`{date, title, repeat}`), `PUT /reminders/{id}/done` (`{done, doneOn?}`, a one-off reminder; `doneOn` is an optional past day), `PUT /reminders/{id}/occurrences/{yyyy-mm-dd}/done` (same body, one day of a repeating reminder; the list carries each reminder's `completions`), delete |
| Notes | `GET /notes` (`?date=`, `?tag=`, `?q=`, `?page=` from 0 and `?size=`; answers `{notes, total, page, size, pages}`), `GET /notes/days`, `GET /notes/tags`, create, update, delete (`tags` left out = worked out from the title and text, a list = exactly those); `POST /notes/suggest-tags` with `{title, body}` returns the tags a note would get and saves nothing |
| Backups | `GET /backups`, `POST /backups` (back up now), `PUT /backups/settings` |
| Export | `GET /export` (the Excel workbook) |

## Tests

```
./gradlew test                      # the everyday run (all but the two slow tests), plus the JaCoCo report in build/reports/jacoco/test/html
./gradlew slowTest                  # only the tests tagged @Tag("slow"): DemoDataTest (about 7 minutes) and ImportMoneyManagerTest (about 2)
./gradlew build                     # everything: test, slowTest, the JavaScript tests and the jar (what the CI and the release run)
./gradlew test --tests '*LedgerServiceTest'
./gradlew slowTest --tests '*DemoDataTest'   # a slow test by name needs slowTest: `test` leaves the tagged ones out
node --test src/test/js/*.test.js   # only the JavaScript tests (Node 18 or newer, nothing to install)
```

There are about 560 Java tests (with an in-memory H2 database, never the real file) and 694 JavaScript tests (JavaScript counted on 2026-12-17; Java on 2026-10-29 with a manual JUnit run for Java; run `./gradlew test` for the exact Java count). The Java ones are: service tests for every rule, `*ValidationTest`
classes for the refusals, `ApiTest` driving every endpoint through Spring Security and the JSON layer without opening a
port, backup and restore tests (including restoring a real backup into a fresh database and comparing every table),
export tests that open the generated workbook, and `DemoDataTest`, which runs the demo-data script itself (four years, about
5,600 API calls) against the application and checks the result (including 2 or more transactions on every day), the speed of net worth, the Excel export and a backup
on that much data. It needs `python3` and is skipped without it. Measured coverage is about 99% of lines and 93% of branches.

The JavaScript tests (`src/test/js`, run by `./gradlew test` as well) load the dashboard's own scripts into a stand-in
page and check the period maths, the Stats buttons, the net worth graph and its zoom, the calendar, notes and tags,
the figures, the view switching and `api()`, and that the page is wired together: the one module that loads the rest, every import matching an export, every id defined, no markup built from data.

## Continuous integration and releases

Two GitHub Actions workflows in `.github/workflows/`:

| Workflow | When | What it does |
|---|---|---|
| `ci.yml` (CI) | every push and pull request | one Linux job: sets up Java 17, Node 24 and Python 3, runs `./gradlew build` (Java tests, then the JavaScript tests, then the jar), keeps the test reports and the jar for 14 days. A newer push to the same branch cancels the older run. |
| `release.yml` (Release) | a pushed tag starting with `v` | first the same tests in one job (`verify`); then four jobs in parallel build the native executable with GraalVM 25 and run the smoke test on it: `ubuntu-latest` (Linux x64), `ubuntu-24.04-arm` (Linux arm64), `macos-15` (Apple silicon; no Intel Mac) and `windows-latest`. Each attaches `financial-dashboard-<system>` and a `.sha256` file to a GitHub Release (the notes are the file `.github/release-notes.md`, the same from every job so nothing is repeated: edit it before a release if the text should change; a tag with a hyphen such as `v0.1.0-rc1` is a pre-release). One system failing does not stop the others. |

**To release** (the order used for 0.1.1):

1. Work on a branch (`fix/...`, `feature/...`), never on `main`; push it. CI runs on every push.
2. Before tagging, run the native check on every system the release builds for: `gh workflow run native-check.yml --ref BRANCH -f os=ubuntu-latest` (also `windows-latest`, `ubuntu-24.04-arm`, and `macos-15` with `-f native_args="-J-Xmx6500m -H:DeadlockWatchdogInterval=0"`; the macOS one takes about 50 minutes). It builds the native executable and runs `scripts/smoke-test.sh`, which fails on any missing native-image registration or unreadable request body. The job logs are on a host the sandbox blocks, so read a failure through `gh api repos/OWNER/REPO/check-runs/ID/annotations`.
3. Set `version` in **`gradle.properties`** (the one place for the version; Gradle uses it as the project version, in the jar name and in Menu > About, which also shows the day of the build as the published day), commit, and open a pull request. **Squash-merge** it so `main` gets one commit for the change.
4. Tag from `main` after the merge: `git checkout main && git pull && git tag vX.Y.Z && git push origin vX.Y.Z`. The workflow's first job refuses a tag whose number differs from the file (`v0.1.0-rc3` is for version `0.1.0`). For a risky change, try a pre-release tag (`v0.1.0-rc1`) first; delete old pre-releases when the real one is out.
5. The release takes about an hour (macOS is the slow one). When all four jobs are green the release is published as **Latest**, which is what the installers download. Then change the "current release" link in `README.md` and, if the text should change, `.github/release-notes.md` (it is read when the next tag is pushed).

**macOS needs more memory than GraalVM takes by default.** GitHub's Apple-silicon runner has only 7 GB and 3 cores, and with GraalVM's default limit (5.7 GB) the analysis phase thrashes and is aborted after about 35 minutes (every try, with and without trimming the recorded metadata). The macOS entry of the release matrix therefore passes `-J-Xmx6500m -H:DeadlockWatchdogInterval=0` (through `-PnativeExtraArgs`): with that the build and the smoke test pass, in about 50 minutes (hence the 100-minute job limit). If it ever fails again, `scripts/upload-macos-release.sh v0.1.0` builds the Mac file on an Apple-silicon Mac and attaches it to the same release.

## The native executable (GraalVM)

The release files are GraalVM native images of the Spring Boot app (about 190 MB, start in about 4 seconds, no Java needed). A native image can only be built on the system it is for, which is why the release workflow has a job per system.

- **Build it yourself:** it needs GraalVM **25** (Spring Boot 4 writes its native metadata in the GraalVM 25 format; GraalVM 24 stops with "Missing attribute(s) [glob]"). With `JAVA_HOME` on that GraalVM: `./gradlew nativeCompile -PjavaVersion=25`. The result is `build/native/nativeCompile/FinancialDashboard`. It takes about 5 minutes and about 4 GB of memory. The normal build is unchanged and still uses Java 17 (`javaVersion` defaults to 17).
- **Test it:** `scripts/smoke-test.sh build/native/nativeCompile/FinancialDashboard` starts it from a temporary folder on port 8099 (own database, your data is not touched), runs about 60 calls (pages, password, accounts, transactions, the encrypted diary, backups, Excel export and import, a year of demo data loaded through the API (`scripts/load-demo-data.py --years 1`, about 2,000 calls, so every area of the app runs with data in it) and a GET of **every endpoint the dashboard loads when it opens**, because a response type nobody declared only fails when that endpoint is called) then **edits, deletes, settles, repays, renames and changes the password** (`mutation_checks`: the demo loader only creates things, and a native image fails on a code path it has never run; any answer but a 5xx passes) and stops it. It ends with a list of every distinct `Missing…Error` in the app's log and fails if there is one, or if any request body was unreadable (`HttpMessageNotReadableException`). **Writing the script:** it must run on macOS's bash 3.2, which brace-splits a JSON body written inside `"$(...)"`, so build each body in a variable first (`body="{...}"`, then `-d "$body"`). `scripts/native-experiment.sh` builds and tests in one go (`--rebuild` builds first) and finds a GraalVM 25 in `~/Library/Java/JavaVirtualMachines` or `GRAALVM_HOME`. Run both in an ordinary terminal: Gradle and the app open local sockets.
- **Why it needs more than Spring's own help:** a native image drops everything the program only reaches by name at run time. Three things make this app work:
  - `config/NativeImageHints.java` (imported with `@ImportRuntimeHints`, used only when the image is built) registers Hibernate's `*_$logger` classes, which JBoss Logging finds by name, and the **array class of every class of this application** (`StatPoint[]` and so on): Jackson creates the array type of anything it meets inside a response record by reflection, and Spring declares the record but not its array.
  - `src/main/resources/META-INF/native-image/com.learning.spring/FinancialDashboard-agent/reachability-metadata.json` is a **recording**: `scripts/native-experiment.sh --agent` runs the normal jar on GraalVM with the tracing agent, makes the smoke-test calls, and saves every class and resource used by name (Hibernate helper classes, Apache POI, security and so on). **If a new feature fails only in the native executable with a "MissingReflectionRegistrationError" or a missing resource, add a call that uses it to `scripts/smoke-test.sh` and record again.** The script takes the ByteBuddy byte-code provider out of the recording again (Hibernate 7.4 picks its provider only through the Java service lookup, and the native image must not see ByteBuddy).
  - `build.gradle` has `-H:+AddAllCharsets` for the native build (Apache POI asks for Windows-1252).
- **Not covered by the smoke test:** the screens in a browser, write-offs with real data (the lend that would feed them is refused for lack of funds), and `--restore=FILE` and `--reset-password` on the native executable. The Java tests run on the normal JVM, not on the native image.

## Limits and choices

Known rough edges in the back end (some refusal messages with names reaching the log, a percent-encoded `/api` path skipping the header check, an unescaped `%` in note search, a Ledger bill date drifting after a month end, and similar) are written down in `docs/SPEC.md` section 8b.

Small known rough edges in the screens (a double Enter in a form, a tiny slice in the Stats ring, dialogs without labels for screen readers and similar; none loses data) are written down in `docs/SPEC.md` section 8a.

- Screens: desktop, laptop and tablet browsers, 768px wide at least. Phones are not supported and get no layout of their own (no bottom navigation, no phone-only media queries; the old media queries at 560, 640 and 700px are dead for supported widths and are removed as their files are redesigned). Test at 768, 1024, 1280, 1440 and 1920px in all three themes; a touch tablet keeps 44px targets, tap alternatives to hover and 16px inputs under `pointer: coarse`.
- Anything that changes data (POST, PUT, PATCH, DELETE under `/api/`) must carry the header
  `X-Requested-With: FinancialDashboard`. The dashboard and the demo script send it; a web page on another site cannot,
  which stops it from using a login against this app (the login is kept by the dashboard in its own tab, not by the browser, so another site's page has none to use anyway). Reads need nothing. A client of your own
  must send it too.
- Tags (on transactions and notes) are worked out on your computer with simple rules and your own history, not by an AI service. They will sometimes pick a word you would not; remove it or press Suggest. Transactions that existed before tags were added were tagged once; old notes were left alone.
- One user, totals in INR (accounts can be held in USD, EUR, GBP or VND at rates you enter), no live prices (values of investments, gold and property are entered by hand).
- The net worth history is worked out from balances and transactions; changes in the value of investments, gold and
  property between months are not reflected until you record them.
- The transactions list and the Excel export load everything at once, which is fine for tens of thousands of
  transactions and slows down toward hundreds of thousands.
- Notes are plain text, up to 10,000 characters each: no formatting, pictures or attachments. A note can have up to 10
  tags of up to 30 characters; renaming a tag everywhere is done by editing the notes.
- Importing from Excel works only into a new, empty database (menu > Data > Import from Excel; see [Excel export and import](features/excel-export-import.md)). For a database that is in use, the backups are what you restore from.

The full specification, every rule and a dated list of every decision is in [`SPEC.md`](SPEC.md).
