# Security and backups

The password and screen lock, and the automatic checked backups. How to restore one is in [Operations](../OPERATIONS.md).

[← Back to the README](../../README.md)

- **Login page, password and screen lock.** One user (`admin`). The dashboard opens at its own **login page**, in the theme (Snow, Night
  or Fire) you used last: a glass card with one password field (and an eye to show what you typed) and a **Sign in** button; a wrong
  password shakes the card and says so, and ten wrong ones in a row lock sign-in for thirty seconds. The very first time, the same page
  asks you to **create a password** (8 characters or more, typed twice); it is stored only as a BCrypt hash. Nothing of your data is
  loaded or shown until you are in. The page keeps your login for **this tab only** (it is gone when the tab closes), so a refresh does
  not ask again and a new tab does; **Account > Sign out** in the menu forgets it at once. Changing the password (Account > Change
  password) keeps you signed in with the new one. A **Screen lock** also covers the page after 15 minutes without activity and when you
  press its button (type the password again to unlock); signing in counts as unlocking, so it does not ask a second time straight away.
  The server only listens on `127.0.0.1`. Forgot it: start the app once with `--reset-password` (your data stays; the diary stays sealed
  until the old password is set again).

- **Automatic checked backups.** A backup of the whole database is made when the app starts, when it closes, and daily
  if it stays open. Each is loaded into a throw-away database and compared with the live data, table by table, before
  it is kept. The last 30 days are kept, plus the first backup of every month for good, and an optional **second
  folder** (iCloud Drive, Dropbox, a USB drive) gets a copy of each. A red bar (under the page title, above Coming up) warns you when a backup fails or is
  more than two days old. Until you choose a second folder, a yellow bar says your backups are only on this computer; its
  **✕** hides it (kept in this browser, and it comes back if a second folder is chosen and later removed). The red
  warnings cannot be hidden. See [Backups in detail](../OPERATIONS.md#backups-in-detail).
