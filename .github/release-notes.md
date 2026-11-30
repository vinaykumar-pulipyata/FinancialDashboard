**Financial Dashboard**: a personal finance app for one person. It runs on your own computer, keeps its data in a local file, and shows everything on a web page. No cloud, no account, no live prices.

## Install

macOS (Apple silicon) and Linux:

```
curl -fsSL https://raw.githubusercontent.com/vinaykumar-pulipyata/FinancialDashboard/main/scripts/install.sh | sh
```

Windows (PowerShell):

```
irm https://raw.githubusercontent.com/vinaykumar-pulipyata/FinancialDashboard/main/scripts/install.ps1 | iex
```

Then run `financial-dashboard` and open http://localhost:8080/. The first time it asks you to set a password. To remove it later: [Uninstalling](https://github.com/vinaykumar-pulipyata/FinancialDashboard/blob/main/docs/OPERATIONS.md#uninstalling) (your data stays unless you ask).

## Or download a file by hand

| File | System |
|---|---|
| `financial-dashboard-linux-x64` | Linux, Intel or AMD |
| `financial-dashboard-linux-arm64` | Linux on ARM |
| `financial-dashboard-macos-arm64` | Mac with Apple silicon (there is no Intel Mac build) |
| `financial-dashboard-windows-x64.exe` | Windows, 64-bit |

Each file has a `.sha256` checksum beside it. The files are self-contained (no Java needed) and **not code-signed**, so macOS and Windows ask once before running them. How to open them and where your data goes: [Running the downloaded executable](https://github.com/vinaykumar-pulipyata/FinancialDashboard/blob/main/docs/OPERATIONS.md#running-the-downloaded-executable).

## Good to know

- Menu > About shows the version and the day it was published.
- Start it from its own folder: it keeps `data/`, `backups/` and `logs/` next to where you start it. The installer sets this up for you.
- Every file was built on its own system and passed a smoke test (pages, password, accounts, transactions, the encrypted diary, backups, Excel export and import) before it was attached here.
- The Windows installer script (`install.ps1`) has not been run on Windows yet.

Full documentation: [README](https://github.com/vinaykumar-pulipyata/FinancialDashboard#readme).
