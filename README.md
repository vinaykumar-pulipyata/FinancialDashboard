# Financial Dashboard

A personal finance app for one person. Everything is counted in Indian rupees (INR); an account can also be held in USD, EUR, GBP or VND. It runs on your own computer, keeps its data in a local file database and shows everything on one web page at `http://finance.localhost:8080/` (`http://localhost:8080/` works too). No cloud, no account to create elsewhere and no live price feeds: you enter your own numbers.

Built with Spring Boot 4.1.1 (Java 17), JPA on a file-based H2 database with Flyway migrations, and a plain HTML/CSS/JavaScript front end with no build step. The only thing you install yourself is **Java 17**; Gradle fetches the rest.

## Download (no Java needed)

**One command, macOS** (Apple silicon; the same command works on Linux; it finds out your system, downloads the right file, checks its checksum and sets up a `financial-dashboard` command):

```
curl -fsSL https://raw.githubusercontent.com/vinaykumar-pulipyata/FinancialDashboard/main/scripts/install.sh | sh
```

**Start it** (the installer changes nothing about your PATH): on macOS and Linux

```
~/.local/bin/financial-dashboard
```

It opens http://localhost:8080/ in your browser (made for desktop, laptop and tablet screens, 768 pixels wide or more, not for phones); the first time it asks you to create a password on its login page. If you want to type just `financial-dashboard`, add the folder to your PATH once (the installer prints the exact line for your shell, for zsh `echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc`) and open a new terminal.

**Uninstall** (your data in `~/.financial-dashboard/data`, `backups` and `logs` stays):

```
curl -fsSL https://raw.githubusercontent.com/vinaykumar-pulipyata/FinancialDashboard/main/scripts/install.sh | sh -s -- --uninstall
```

Add `--purge` to delete the data too (it asks you to type `delete` first). Windows and the details: [Uninstalling](docs/OPERATIONS.md#uninstalling).

**Windows** (PowerShell; the same one-command install, with a copy button on the box below):

```
irm https://raw.githubusercontent.com/vinaykumar-pulipyata/FinancialDashboard/main/scripts/install.ps1 | iex
```

Details and options: [Installing with one command](docs/OPERATIONS.md#installing-with-one-command).

**Start it on Windows** (the installer puts everything in `%LOCALAPPDATA%\FinancialDashboard`):

1. Press `Win + R`, type `%LOCALAPPDATA%\FinancialDashboard` and press Enter. At first it holds only `financial-dashboard.cmd` and `financial-dashboard-app.exe`; `data\`, `backups\` and `logs\` appear after the first start.
2. Double-click **`financial-dashboard.cmd`** (not the `.exe`: the `.cmd` runs the app from this folder and opens the browser). Or use the **Financial Dashboard** shortcut the installer put on your Desktop and in the Start menu.
3. If Windows says "Windows protected your PC", choose **More info**, then **Run anyway**; if a firewall prompt appears, allow it for private networks.
4. A console window opens and stays open: it is the app, so leave it open.
5. After about 8 seconds the browser opens `http://localhost:8080/`; if it does not, open that address yourself. The first time, it asks you to set a password (8 characters or more) and then offers the setup wizard.
6. To stop the app press `Ctrl+C` in the console window, or close it.

Always start it from this folder (the `.cmd` or the shortcut does), because the app keeps `data\`, `backups\` and `logs\` in the folder it starts from; the `.exe` started from another folder makes a new, empty database. From PowerShell: `cd $env:LOCALAPPDATA\FinancialDashboard` then `.\financial-dashboard.cmd` (in a window opened after the install, plain `financial-dashboard` works from anywhere). If nothing happens, start it from PowerShell so the console stays open and shows the error; if the console says port 8080 is in use, run `.\financial-dashboard.cmd --server.port=9090` and open `http://localhost:9090/`.

Or download by hand: each release on the [Releases page](https://github.com/vinaykumar-pulipyata/FinancialDashboard/releases) has a self-contained executable for **Linux (x64 and arm64), macOS (Apple silicon) and Windows (x64)**, each with a `.sha256` checksum file. There is no build for Intel Macs. Put the file in a folder of its own (it keeps `data/`, `backups/` and `logs/` next to where you start it) and run it, then open `http://localhost:8080/`. How to open it on each system, and checking the download: [Running the downloaded executable](docs/OPERATIONS.md#running-the-downloaded-executable). The current release is [v0.1.1](https://github.com/vinaykumar-pulipyata/FinancialDashboard/releases/tag/v0.1.1).

## Quick start (from the source)

```
scripts/check-setup.sh             # says what is missing and how to install it (changes nothing)
scripts/financial-dashboard.sh     # starts the app; open http://localhost:8080/
```

The first time, the app asks you to **set a password** (8 characters or more) and then offers a setup wizard for your accounts. Details, Windows and Linux: [Setup](docs/SETUP.md).

Try it with demo data, without touching your real data (two terminals):

```
scripts/financial-dashboard.sh demo
python3 scripts/load-demo-data.py --years 4
```

## Features

Each line links to a page with the details.

- **[Views](docs/features/views.md)**: Calendar, Transactions, Budgets, Spending Review, Stats, Accounts, Net worth, Notes and Reminders on one card; a shared date range.
- **[Accounts](docs/features/accounts.md)**: cash, bank, wallets, cards, loans you owe, foreign currencies, deactivating and resetting a balance.
- **[Transactions](docs/features/transactions.md)**: income, expense and transfer, search, tags and the balance left after each row.
- **[People and split expenses](docs/features/people-and-splits.md)**: share a bill (or have someone pay it for you), one balance per person, Settle, loans and write-offs.
- **[Funds and investments](docs/features/funds-and-investments.md)**: Emergency Fund, goal funds, the Future Expenses Ledger, Mutual Funds, Shares, Recurring Deposits, Jewellery and net worth history.
- **[Budgets, Spending Review and heatmaps](docs/features/budgets-and-review.md)**: monthly limits, the biggest expense and what changed, and the Calendar heatmaps.
- **[Notes and reminders](docs/features/notes-and-reminders.md)**: a private, encrypted diary, note folders, your own reminders and the Coming up bar.
- **[Look and feel](docs/features/look-and-feel.md)**: side menu, the Snow, Night and Fire themes with their backgrounds and effects, motion.
- **[Security and backups](docs/features/security-and-backups.md)**: a themed login page, one password, sign out, screen lock and automatic checked backups.
- **[Excel export and import](docs/features/excel-export-import.md)** and **[importing from Money Manager](docs/MONEY-MANAGER-IMPORT.md)**.


## More

| Page | What is in it |
|---|---|
| [Setup](docs/SETUP.md) | Installing Java and the optional tools, step by step, for Mac, Windows and Linux |
| [Operations](docs/OPERATIONS.md) | Starting, demo data, forgot the password, restoring a backup, logs, backups in detail, configuration |
| [Development](docs/DEVELOPMENT.md) | Project layout, REST API, tests, CI and releases, the native executable, known limits |
| [Specification](docs/SPEC.md) | Every rule, the data model and a dated list of every decision |

## Tests

```
./gradlew test                      # the everyday run (a few minutes), plus the JaCoCo report in build/reports/jacoco/test/html
./gradlew slowTest                  # the two slowest tests (about nine minutes); ./gradlew build runs everything
node --test src/test/js/*.test.js   # only the JavaScript tests (Node 18 or newer, nothing to install)
```
