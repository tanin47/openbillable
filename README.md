# OpenBillable

[![Test (Mac)](https://github.com/tanin47/openbillable/actions/workflows/test-mac.yml/badge.svg?branch=main)](https://github.com/tanin47/openbillable/actions/workflows/test-mac.yml)
[![Test (Windows)](https://github.com/tanin47/openbillable/actions/workflows/test-windows.yml/badge.svg?branch=main)](https://github.com/tanin47/openbillable/actions/workflows/test-windows.yml)
[![Test (Linux)](https://github.com/tanin47/openbillable/actions/workflows/test-linux.yml/badge.svg?branch=main)](https://github.com/tanin47/openbillable/actions/workflows/test-linux.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

OpenBillable is a free, open-source, offline-first time tracker and invoicing desktop app for consultants and freelancers. It runs on Mac, Windows and Linux.

Your data lives in a local SQLite database on your machine. There's no account to sign up for and no server in between.

## Features

- **Time tracking**: organize work into projects and tasks, and start or stop a timer on any task. The running time shows in the status bar and the app badge.
- **Away detection**: when you step away from your computer with a timer running, OpenBillable asks what to do with the idle time when you come back.
- **Invoicing**: turn completed tasks into invoices with from, to and PO number fields, reusing values from past invoices. A task can be split across several invoices.
- **PDF invoices**: export invoices as PDFs, with an optional logo.
- **Backups**: back up your data every 30 minutes while you work to a folder you choose, such as one synced by Google Drive, Dropbox, OneDrive or iCloud Drive. The latest 100 copies are kept, and any of them can be restored from Settings.
- **Mercury**: send invoices through [Mercury](https://mercury.com) with your own API key. The key is encrypted with your operating system's keychain.

More integrations, such as FreshBooks, QuickBooks Online, Xero, Zoho Invoice and Wave, and syncing through your own cloud storage are planned.

## Download

Installers for Mac (`.dmg`), Windows (`Setup.exe`) and Linux (`.deb`, `.rpm`) are attached to each [GitHub release](https://github.com/tanin47/openbillable/releases).

## Development

See [DEVELOP.md](DEVELOP.md) for how to run the app locally and run the tests.

## License

[MIT](LICENSE)
